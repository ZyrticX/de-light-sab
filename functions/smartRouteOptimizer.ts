import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";
import { GoogleAuth } from "npm:google-auth-library@9.6.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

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
  // Handle CORS preflight request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized", details: "User not authenticated" }), { 
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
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
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const {
      driver_id,
      origin_location,
      destination_location, // Optional - defaults to origin for closed routes
      selected_date,
      selected_branches_with_boxes,
      route_type = "open",    // "open" (no return) or "closed" (return to origin)
      vehicle_mode = "truck", // "truck" or "car" - affects routing
    } = requestBody;

    // --- Configuration & Secrets ---
    const serviceAccountKey = Deno.env.get("GOOGLE_CLOUD_SERVICE_ACCOUNT_KEY");
    const apiKey = Deno.env.get("GOOGLE_ROUTE_OPTIMIZATION_API_KEY") || Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
    const projectId = Deno.env.get("GOOGLE_CLOUD_PROJECT_ID");

    if (!serviceAccountKey) {
      return new Response(JSON.stringify({ error: "חסר Service Account Key", details: "GOOGLE_CLOUD_SERVICE_ACCOUNT_KEY not configured" }), { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "חסר מפתח API", details: "GOOGLE_ROUTE_OPTIMIZATION_API_KEY or GOOGLE_DIRECTIONS_API_KEY not configured" }), { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
    if (!projectId) {
      return new Response(JSON.stringify({ error: "חסר מזהה פרויקט", details: "GOOGLE_CLOUD_PROJECT_ID not configured" }), { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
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
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (!driver_id) {
      return new Response(JSON.stringify({ error: "לא נבחר נהג", details: "driver_id is required" }), { 
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }
    if (!selected_branches_with_boxes || !Array.isArray(selected_branches_with_boxes) || selected_branches_with_boxes.length < 2) {
      return new Response(JSON.stringify({ 
        error: "יש לבחור לפחות 2 סניפים", 
        details: "selected_branches_with_boxes must be an array with at least 2 items" 
      }), { 
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    console.log(`Starting Smart VRP for ${selected_branches_with_boxes.length} branches. Driver: ${driver_id}. Route type: ${route_type}. Vehicle: ${vehicle_mode}`);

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

    // Destination - only needed for closed routes or if explicitly provided
    let destinationGeocodePromise = null;
    let destinationStr = "";
    
    if (route_type === "closed") {
      // For closed routes, destination = origin (return to start)
      destinationStr = destination_location && destination_location.trim() !== "" 
        ? destination_location 
        : originStr;
      destinationGeocodePromise = destinationStr !== originStr 
        ? geocodeAddressStrict(destinationStr, null, "DESTINATION")
        : null;
    }
    // For open routes, no destination is needed - route ends at last stop

    // Branches
    const branchGeocodePromises = branchesData.map(b => {
      const queryParts = [b.branch_name, b.address, b.city, "Israel"].filter(Boolean).join(", ");
      return geocodeAddressStrict(queryParts, b.city, b.original_id).then(res => ({ ...res, branch: b }));
    });

    const geocodeResults = await Promise.all([
      originGeocodePromise, 
      destinationGeocodePromise,
      ...branchGeocodePromises
    ]);
    
    const originRes = geocodeResults[0];
    const destinationRes = destinationGeocodePromise ? geocodeResults[1] : originRes;
    const branchResults = destinationGeocodePromise ? geocodeResults.slice(2) : geocodeResults.slice(1);

    // Validate Origin
    if (originRes.status !== 'VALID') {
      return new Response(JSON.stringify({ 
        error: "שגיאה בזיהוי נקודת מוצא", 
        details: `הכתובת '${originStr}' לא נמצאה או לא תקינה.` 
      }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Validate Destination (only for closed routes with different destination)
    if (route_type === "closed" && destinationRes !== originRes && destinationRes?.status !== 'VALID') {
      return new Response(JSON.stringify({ 
        error: "שגיאה בזיהוי נקודת יעד", 
        details: `הכתובת '${destinationStr}' לא נמצאה או לא תקינה.` 
      }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
      }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    console.log(`Geocoding success. Origin OK. Route type: ${route_type}. ${route_type === 'closed' ? `Destination: ${destinationRes !== originRes ? 'Different from origin' : 'Same as origin'}` : 'Open route (no destination)'}. Valid Branches: ${validBranches.length}`);

    // --- 4. Prepare Fleet Routing Request ---
    
    // Define Vehicle
    const maxWorkingHours = 14;
    const travelDurationLimitSeconds = maxWorkingHours * 3600; // Convert hours to seconds
    
    // For trucks, use a time multiplier (1.2x) to account for slower speeds on some roads
    const isTruck = vehicle_mode === "truck";
    const timeMultiplier = isTruck ? 1.2 : 1.0;
    
    console.log(`DEBUG fleet duration: ${travelDurationLimitSeconds}s. Vehicle mode: ${vehicle_mode}. Time multiplier: ${timeMultiplier}`);
    
    // Build vehicle definition
    const vehicleDefinition: any = {
      label: "vehicle-1",
      startLocation: {
        latitude: originRes.lat,
        longitude: originRes.lng
      },
      // Time constraints
      travelDurationLimit: { seconds: travelDurationLimitSeconds },
      // Cost parameters - higher values = more incentive to minimize
      costPerKilometer: isTruck ? 12.0 : 10.0, // Higher cost for trucks (fuel)
      costPerHour: isTruck ? 40.0 : 35.0,      // Higher hourly cost for trucks
      costPerTraveledHour: isTruck ? 40.0 : 35.0,
      // Load constraints
      loadLimits: {
        "boxes": { "maxLoad": isTruck ? "500" : "200" } // Trucks can carry more
      },
      // Route mode - use driving with traffic
      travelMode: "DRIVING",
      routeModifiers: {
        avoidTolls: false,
        avoidHighways: false,
        avoidFerries: true
      }
    };

    // Only add endLocation for closed routes (return to origin)
    if (route_type === "closed") {
      vehicleDefinition.endLocation = {
        latitude: destinationRes?.lat || originRes.lat,
        longitude: destinationRes?.lng || originRes.lng
      };
      console.log("Closed route: Vehicle will return to origin/destination");
    } else {
      console.log("Open route: Vehicle will end at last stop (no return)");
    }

    const vehicle = vehicleDefinition;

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
          duration: { seconds: 300 }, // 5 minutes service time
          tags: [b.original_id] // Tag for identification
        }],
        loadDemands: {
          "boxes": { "amount": String(b.boxes_planned || 0) }
        }
      };
    });

    console.log("DEBUG Vehicle Model:", JSON.stringify(vehicle, null, 2));
    
    // Set start time for the route (default: now + 30 minutes for preparation)
    const routeStartTime = new Date(Date.now() + 30 * 60 * 1000);
    const routeEndTime = new Date(routeStartTime.getTime() + maxWorkingHours * 60 * 60 * 1000);
    
    const payload = {
      parent: `projects/${projectId}`,
      model: {
        shipments: shipments,
        vehicles: [vehicle],
        globalStartTime: routeStartTime.toISOString(),
        globalEndTime: routeEndTime.toISOString(),
        // Optimization settings for better route quality
        globalDurationCostPerHour: 35, // Cost per hour of travel - encourages shorter routes
      },
      populatePolylines: true,
      populateTransitionPolylines: true,
      // RETURN_FAST finds an optimized solution quickly
      // CONSUME_ALL_AVAILABLE_TIME was causing unnecessary detours!
      searchMode: "RETURN_FAST",
      // Consider real traffic conditions
      considerRoadTraffic: true,
      // Request detailed route information
      populateTravelStepPolylines: false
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
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    } catch (fetchError) {
      console.error("Fleet Routing Fetch Error:", fetchError);
      return new Response(JSON.stringify({ 
        error: "שגיאה בתקשורת עם Google Fleet Routing API", 
        details: fetchError?.message || "Network error" 
      }), { 
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const routeResult = fleetData.routes?.[0];
    if (!routeResult || !routeResult.visits || routeResult.visits.length === 0) {
      return new Response(JSON.stringify({ 
        error: "לא נמצא מסלול חוקי", 
        details: "הסניפים שנבחרו לא יכלו להיות מאורגנים במסלול (אולי עומס יתר או מגבלות זמן)" 
      }), { 
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    console.log(`Fleet Routing success. Visits: ${routeResult.visits.length}. Distance: ${routeResult.metrics?.travelDistanceMeters}m`);

    // --- 6. Process Response & Build Route ---
    
    const optimizedStops = [];
    const mapStops = [];
    let totalBoxes = 0;

    // Get transitions for distance/duration per leg
    const transitions = routeResult.transitions || [];

    // visits are ordered by sequence
    for (let i = 0; i < routeResult.visits.length; i++) {
      const visit = routeResult.visits[i];
      const shipmentIndex = visit.shipmentIndex; // Index in our shipments array
      
      if (typeof shipmentIndex !== 'number') continue; // Should not happen for deliveries

      const branch = validBranches[shipmentIndex];
      const loc = locationMap[branch.original_id];
      
      // Get transition data for this stop (transition[i] is TO stop i, transition[0] is from depot)
      // transitions array includes: depot->stop1, stop1->stop2, ..., lastStop->depot
      const transitionToStop = transitions[i] || {};
      const distanceMeters = transitionToStop.travelDistanceMeters || 0;
      const durationSeconds = transitionToStop.travelDuration?.seconds 
        ? parseInt(transitionToStop.travelDuration.seconds) 
        : 0;
      
      const boxes = branch.boxes_planned || 0;
      totalBoxes += boxes;

      const stopData = {
        stop_number: i + 1,
        customer_id: branch.customer_id,
        branch_id: branch.branch_id,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: branch.address,
        city: branch.city,
        region: branch.region,
        phone: branch.phone,
        latitude: loc.lat,
        longitude: loc.lng,
        boxes_planned: boxes,
        items: branch.items || [], // Product breakdown for this stop
        status: "ממתין",
        estimated_arrival: visit.startTime 
          ? new Date(visit.startTime).toLocaleTimeString('he-IL', {hour: '2-digit', minute:'2-digit'}) 
          : "",
        // Per-leg metrics
        distance_km: Math.round(distanceMeters / 100) / 10, // Round to 1 decimal
        duration_traffic_minutes: Math.round(durationSeconds / 60),
        _uid: Math.random().toString(36).substr(2, 9)
      };

      optimizedStops.push(stopData);

      mapStops.push({
        stop_number: i + 1,
        latitude: loc.lat,
        longitude: loc.lng,
        address: branch.address,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        distance_km: stopData.distance_km,
        duration_minutes: stopData.duration_traffic_minutes
      });
    }

    // --- 7. Save Entities ---
    const routeTypeLabel = route_type === "closed" ? "סגור" : "פתוח";
    const vehicleLabel = vehicle_mode === "truck" ? "משאית" : "רכב";
    const routeName = `מסלול חכם (${routeTypeLabel}, ${vehicleLabel}) - ${driverName} - ${selected_date || new Date().toISOString().split('T')[0]}`;
    const totalDistKm = (routeResult.metrics?.travelDistanceMeters || 0) / 1000;
    const totalDurMin = (routeResult.metrics?.travelDuration?.seconds || 0) / 60;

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
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("Critical Optimizer Error:", error);
    return new Response(JSON.stringify({ 
      error: "שגיאה קריטית במערכת", 
      details: error?.message || "Internal Server Error" 
    }), { 
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
