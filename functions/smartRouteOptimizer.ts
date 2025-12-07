import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";
import { GoogleAuth } from "npm:google-auth-library@9.6.3";

// --- Helper: Normalize Strings for Comparison ---
function normalizeString(str) {
  if (!str) return "";
  return str
    .toString()
    .trim()
    .toLowerCase()
    .replace(/['"״׳]/g, "") // Remove quotes
    .replace(/\s+/g, " "); // Normalize spaces
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized", details: "User not authenticated" }), { 
        status: 401,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Parse request body safely
    let requestBody;
    try {
      requestBody = await req.json();
    } catch (parseError) {
      return new Response(JSON.stringify({ 
        error: "שגיאה בפרסור הבקשה", 
        details: parseError?.message || "Invalid JSON" 
      }), { 
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const {
      driver_id,
      origin_location,
      destination_location, // Optional - defaults to origin
      selected_date,
      selected_branches_with_boxes,
    } = requestBody;

    // --- Configuration & Secrets ---
    const serviceAccountKey = Deno.env.get("GOOGLE_CLOUD_SERVICE_ACCOUNT_KEY");
    const apiKey = Deno.env.get("GOOGLE_ROUTE_OPTIMIZATION_API_KEY") || Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
    const projectId = Deno.env.get("GOOGLE_CLOUD_PROJECT_ID");

    if (!serviceAccountKey) {
      return new Response(JSON.stringify({ error: "חסר Service Account Key", details: "GOOGLE_CLOUD_SERVICE_ACCOUNT_KEY not configured" }), { 
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "חסר מפתח API", details: "GOOGLE_ROUTE_OPTIMIZATION_API_KEY or GOOGLE_DIRECTIONS_API_KEY not configured" }), { 
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (!projectId) {
      return new Response(JSON.stringify({ error: "חסר מזהה פרויקט", details: "GOOGLE_CLOUD_PROJECT_ID not configured" }), { 
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    // --- Get OAuth2 Access Token ---
    let accessToken;
    try {
      const credentials = JSON.parse(serviceAccountKey);
      const auth = new GoogleAuth({
        credentials,
        scopes: ["https://www.googleapis.com/auth/cloud-platform"],
      });
      const client = await auth.getClient();
      const tokenResponse = await client.getAccessToken();
      accessToken = tokenResponse.token;
      
      if (!accessToken) throw new Error("Failed to get access token");
    } catch (e) {
      console.error("OAuth Error:", e);
      return new Response(JSON.stringify({ 
        error: "שגיאה ב-OAuth authentication", 
        details: e?.message || "Failed to authenticate with Google Cloud" 
      }), { 
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    if (!driver_id) {
      return new Response(JSON.stringify({ error: "לא נבחר נהג", details: "driver_id is required" }), { 
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }
    if (!selected_branches_with_boxes || !Array.isArray(selected_branches_with_boxes) || selected_branches_with_boxes.length < 2) {
      return new Response(JSON.stringify({ 
        error: "יש לבחור לפחות 2 סניפים", 
        details: "selected_branches_with_boxes must be an array with at least 2 items" 
      }), { 
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    console.log(`Starting Smart VRP for ${selected_branches_with_boxes.length} branches. Driver: ${driver_id}`);

    // --- 1. Fetch Data (Driver & Customer Details) ---
    let driverName = "General Driver";
    try {
      const drivers = await base44.entities.Driver.filter({ id: driver_id });
      if (drivers.length > 0) driverName = drivers[0].name;
    } catch (e) {
      console.error("Driver fetch error", e);
    }

    const branchesData = [];
    for (const item of selected_branches_with_boxes) {
      const [customerId, idxStr] = String(item.branch_id).split("_");
      const idx = parseInt(idxStr);
      if (!customerId || isNaN(idx)) continue;

      const customers = await base44.entities.Customer.filter({ id: customerId });
      if (customers.length === 0) continue;

      const customer = customers[0];
      const branch = customer.branches?.[idx];

      if (branch) {
        branchesData.push({
          ...item,
          customer_id: customer.id,
          customer_name: customer.name,
          branch_name: branch.branch_name,
          address: branch.address,
          city: branch.city,
          phone: branch.phone || customer.phone,
          region: branch.region || customer.region || "לא ידוע",
          original_id: item.branch_id
        });
      }
    }

    // --- 2. Strict Geocoding Function ---
    const geocodeAddressStrict = async (query, expectedCity, id) => {
      if (!query) return { id, status: 'FAILED', error: 'Empty query' };
      
      try {
        const textSearchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&region=IL&language=he&key=${apiKey}`;
        const res = await fetch(textSearchUrl);
        const data = await res.json();

        if (data.status === 'OK' && data.results?.length > 0) {
          // Find best match
          const validResult = data.results.find(place => {
            if (!expectedCity) return true; // No city check for arbitrary locations like origin
            const addr = normalizeString(place.formatted_address);
            const city = normalizeString(expectedCity);
            return addr.includes(city);
          });

          if (validResult) {
            const loc = validResult.geometry.location;
            return { 
              id, 
              lat: loc.lat, 
              lng: loc.lng, 
              formatted: validResult.formatted_address,
              status: 'VALID'
            };
          } else {
            console.warn(`Geocode mismatch for ${id}: Expected ${expectedCity}, got ${data.results[0].formatted_address}`);
            return { id, status: 'CITY_MISMATCH', error: `לא תואם לעיר המצופה (${expectedCity})` };
          }
        }
        return { id, status: 'NO_RESULTS', error: data.status };
      } catch (e) {
        console.error(`Geocoding exception for ${id}:`, e);
        return { id, status: 'ERROR', error: e?.message || 'Unknown geocoding error' };
      }
    };

    // --- 3. Execute Batch Geocoding ---
    // Origin
    const originStr = origin_location || "תל אביב";
    const originGeocodePromise = geocodeAddressStrict(originStr, null, "ORIGIN");

    // Branches
    const branchGeocodePromises = branchesData.map(b => {
      const queryParts = [b.branch_name, b.address, b.city, "Israel"].filter(Boolean).join(", ");
      return geocodeAddressStrict(queryParts, b.city, b.original_id).then(res => ({ ...res, branch: b }));
    });

    const [originRes, ...branchResults] = await Promise.all([originGeocodePromise, ...branchGeocodePromises]);

    // Validate Origin
    if (originRes.status !== 'VALID') {
      return new Response(JSON.stringify({ 
        error: "שגיאה בזיהוי נקודת מוצא", 
        details: `הכתובת '${originStr}' לא נמצאה או לא תקינה.` 
      }), { status: 400 });
    }

    // Validate Branches
    const validBranches = [];
    const failedBranches = [];
    const locationMap = {}; // id -> { lat, lng }

    branchResults.forEach(res => {
      if (res.status === 'VALID') {
        validBranches.push(res.branch);
        locationMap[res.branch.original_id] = { lat: res.lat, lng: res.lng };
      } else {
        failedBranches.push(`${res.branch.customer_name} - ${res.branch.branch_name} (${res.error || 'לא נמצא'})`);
      }
    });

    if (failedBranches.length > 0) {
      return new Response(JSON.stringify({ 
        error: "חלק מהכתובות לא זוהו בצורה תקינה", 
        details: `נכשל עבור: ${failedBranches.join(", ")}` 
      }), { status: 400 });
    }

    console.log(`Geocoding success. Origin OK. Valid Branches: ${validBranches.length}`);

    // --- 4. Prepare Fleet Routing Request ---
    
    // Define Vehicle
    const maxWorkingHours = 14;
    const travelDurationLimitSeconds = maxWorkingHours * 3600; // Convert hours to seconds
    const formattedDuration = `${travelDurationLimitSeconds}s`; // MUST be string format
    
    console.log("DEBUG fleet duration:", travelDurationLimitSeconds, formattedDuration);
    
    const vehicle = {
      label: "vehicle-1",
      startLocation: {
        latitude: originRes.lat,
        longitude: originRes.lng
      },
      endLocation: {
        latitude: originRes.lat,
        longitude: originRes.lng
      },
      travelDurationLimit: formattedDuration, // 14 hours = 50400s (STRING format)
      costPerKilometer: 1.0,
      loadLimits: {
        "boxes": { "maxLoad": "200" } // Load limit constraint
      }
    };

    // Define Shipments
    const shipments = validBranches.map((b, index) => {
      const loc = locationMap[b.original_id];
      
      // Ensure we have valid coordinates
      if (!loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') {
        console.error(`Invalid location for branch ${b.original_id}:`, loc);
        throw new Error(`Missing coordinates for ${b.customer_name} - ${b.branch_name}`);
      }
      
      return {
        label: b.original_id || `stop-${index + 1}`, // Use original ID as label to map back
        deliveries: [{
          arrivalLocation: {
            latitude: loc.lat,
            longitude: loc.lng
          },
          duration: "300s", // 5 minutes service time
          tags: [b.original_id] // Tag for identification
        }],
        loadDemands: {
          "boxes": { "amount": String(b.boxes_planned || 0) }
        }
      };
    });

    const payload = {
      parent: `projects/${projectId}`,
      model: {
        shipments: shipments,
        vehicles: [vehicle],
        globalStartTime: new Date().toISOString(), // Starts now/today
        globalEndTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // +24h
      },
      populatePolylines: true, // We want the route line
      searchMode: "CONSUME_ALL_AVAILABLE_TIME" // Or RETURN_FAST
    };

    // --- 5. Call optimizeTours API ---
    const fleetUrl = `https://cloudoptimization.googleapis.com/v1/projects/${projectId}:optimizeTours`;
    
    console.log("Calling Google Fleet Routing...");
    console.log("DEBUG Fleet Model:", JSON.stringify(payload.model, null, 2));
    
    let fleetRes, fleetData;
    try {
      fleetRes = await fetch(fleetUrl, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`
        },
        body: JSON.stringify(payload)
      });

      fleetData = await fleetRes.json();

      if (!fleetRes.ok || fleetData.error) {
        console.error("Fleet Routing Error:", fleetData);
        return new Response(JSON.stringify({ 
          error: "שגיאה בביצוע אופטימיזציה (Fleet Routing)", 
          details: fleetData.error?.message || fleetData.error?.status || "Unknown error from Google" 
        }), { 
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }
    } catch (fetchError) {
      console.error("Fleet Routing Fetch Error:", fetchError);
      return new Response(JSON.stringify({ 
        error: "שגיאה בתקשורת עם Google Fleet Routing API", 
        details: fetchError?.message || "Network error" 
      }), { 
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const routeResult = fleetData.routes?.[0];
    if (!routeResult || !routeResult.visits || routeResult.visits.length === 0) {
      return new Response(JSON.stringify({ 
        error: "לא נמצא מסלול חוקי", 
        details: "הסניפים שנבחרו לא יכלו להיות מאורגנים במסלול (אולי עומס יתר או מגבלות זמן)" 
      }), { 
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    console.log(`Fleet Routing success. Visits: ${routeResult.visits.length}. Distance: ${routeResult.metrics?.travelDistanceMeters}m`);

    // --- 6. Process Response & Build Route ---
    
    const optimizedStops = [];
    const mapStops = [];
    let totalBoxes = 0;

    // visits are ordered by sequence
    for (let i = 0; i < routeResult.visits.length; i++) {
      const visit = routeResult.visits[i];
      const shipmentIndex = visit.shipmentIndex; // Index in our shipments array
      
      if (typeof shipmentIndex !== 'number') continue; // Should not happen for deliveries

      const branch = validBranches[shipmentIndex];
      const loc = locationMap[branch.original_id];
      
      // Metrics accumulate
      // Fleet API metrics are per route, but per visit we can infer somewhat or just take the final order.
      // We don't get per-leg distance easily in the main response structure without parsing the polylines/transitions manually.
      // However, simply sequencing them is the main goal.
      
      const boxes = branch.boxes_planned || 0;
      totalBoxes += boxes;

      const stopData = {
        stop_number: i + 1,
        customer_id: branch.customer_id,
        branch_id: branch.branch_id,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: branch.address, // Use our known formatted address or from geocode
        city: branch.city,
        region: branch.region,
        phone: branch.phone,
        latitude: loc.lat,
        longitude: loc.lng,
        boxes_planned: boxes,
        status: "ממתין",
        estimated_arrival: visit.startTime ? new Date(visit.startTime).toLocaleTimeString('he-IL', {hour: '2-digit', minute:'2-digit'}) : "",
        _uid: Math.random().toString(36).substr(2, 9)
      };

      optimizedStops.push(stopData);

      mapStops.push({
        stop_number: i + 1,
        latitude: loc.lat,
        longitude: loc.lng,
        address: branch.address,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name
      });
    }

    // --- 7. Save Entities ---
    const routeName = `מסלול חכם (Fleet) - ${driverName} - ${selected_date || new Date().toISOString().split('T')[0]}`;
    const totalDistKm = (routeResult.metrics?.travelDistanceMeters || 0) / 1000;
    const totalDurMin = (routeResult.metrics?.travelDuration?.replace('s','') || 0) / 60; // Approx

    const newRoute = await base44.asServiceRole.entities.Route.create({
      route_name: routeName,
      route_date: selected_date || new Date().toISOString().split('T')[0],
      driver_id: driver_id,
      driver_name: driverName,
      loading_point: origin_location || "תל אביב",
      stops: optimizedStops,
      boxes_loaded: totalBoxes,
      total_distance: Math.round(totalDistKm * 10) / 10,
      estimated_duration: Math.round(totalDurMin),
      status: "מתוכנן",
      optimization_score: 100, // Fleet optimized
      created_date: new Date().toISOString()
    });

    await base44.asServiceRole.entities.RouteMapData.create({
      route_id: newRoute.id,
      overview_polyline: routeResult.routePolyline?.points || "", // Fleet Routing Polyline
      stops: mapStops,
      center_lat: originRes.lat,
      center_lng: originRes.lng,
      zoom_level: 10
    });

    console.log("Route saved successfully:", newRoute.id);

    return new Response(JSON.stringify({
      success: true,
      summary: {
        total_distance_km: Math.round(totalDistKm * 10) / 10,
        total_duration_minutes: Math.round(totalDurMin),
        stops_count: optimizedStops.length,
        total_boxes: totalBoxes,
        polyline: routeResult.routePolyline?.points || ""
      },
      route: {
        id: newRoute.id,
        stops: optimizedStops
      }
    }), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("Critical Optimizer Error:", error);
    return new Response(JSON.stringify({ 
      error: "שגיאה קריטית במערכת", 
      details: error?.message || "Internal Server Error" 
    }), { 
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
});