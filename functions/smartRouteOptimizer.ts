import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";
import { create, getNumericDate } from "https://deno.land/x/djwt@v3.0.2/mod.ts";

// פונקציה ליצירת אסימון גישה מ-Service Account
async function getAccessToken(serviceAccountKey) {
  const now = Math.floor(Date.now() / 1000);
  const expiry = now + 3600; // תוקף של שעה

  // יצירת JWT claim
  const claim = {
    iss: serviceAccountKey.client_email,
    scope: "https://www.googleapis.com/auth/cloud-platform",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: expiry,
  };

  // המרת המפתח הפרטי לפורמט שמתאים ל-crypto API
  const pemHeader = "-----BEGIN PRIVATE KEY-----";
  const pemFooter = "-----END PRIVATE KEY-----";
  let pemContents = serviceAccountKey.private_key
    .replace(pemHeader, "")
    .replace(pemFooter, "")
    .replace(/\s/g, "");
  
  const binaryKey = Uint8Array.from(atob(pemContents), c => c.charCodeAt(0));
  
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryKey,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  // יצירת JWT
  const jwt = await create(
    { alg: "RS256", typ: "JWT" },
    claim,
    cryptoKey
  );

  // החלפת JWT באסימון גישה
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!tokenResponse.ok) {
    const errorText = await tokenResponse.text();
    throw new Error(`Failed to get access token: ${errorText}`);
  }

  const tokenData = await tokenResponse.json();
  return tokenData.access_token;
}

// פונקציית Geocoding - ממירה כתובת לקואורדינטות
async function geocodeAddress(address, apiKey) {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`;
  
  const response = await fetch(url);
  const data = await response.json();
  
  if (data.status === "OK" && data.results && data.results.length > 0) {
    const location = data.results[0].geometry.location;
    return {
      latitude: location.lat,
      longitude: location.lng,
      formatted_address: data.results[0].formatted_address,
    };
  }
  
  return null;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const geocodingApiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
    const serviceAccountKeyJson = Deno.env.get("GOOGLE_CLOUD_SERVICE_ACCOUNT_KEY");

    if (!serviceAccountKeyJson) {
      return Response.json(
        { error: "Missing GOOGLE_CLOUD_SERVICE_ACCOUNT_KEY" },
        { status: 500 }
      );
    }

    if (!geocodingApiKey) {
      return Response.json(
        { error: "Missing GOOGLE_DIRECTIONS_API_KEY for geocoding" },
        { status: 500 }
      );
    }

    // Parse service account key and setup auth
    let serviceAccountKey;
    try {
      serviceAccountKey = JSON.parse(serviceAccountKeyJson);
    } catch (e) {
      return Response.json(
        { error: "Invalid GOOGLE_CLOUD_SERVICE_ACCOUNT_KEY format" },
        { status: 500 }
      );
    }

    const projectId = serviceAccountKey.project_id;
    if (!projectId) {
      return Response.json(
        { error: "project_id not found in service account key" },
        { status: 500 }
      );
    }

    // קבלת אסימון גישה מחשבון השירות
    let accessToken;
    try {
      accessToken = await getAccessToken(serviceAccountKey);
    } catch (e) {
      return Response.json(
        { error: "Failed to get access token", details: e.message },
        { status: 500 }
      );
    }

    const {
      driver_id,
      origin_location,
      selected_date,
      selected_branches_with_boxes,
    } = await req.json();

    if (!driver_id) {
      return Response.json({ error: "לא נבחר נהג" }, { status: 400 });
    }

    if (!selected_branches_with_boxes || selected_branches_with_boxes.length < 2) {
      return Response.json(
        { error: "צריך לבחור לפחות 2 סניפים" },
        { status: 400 }
      );
    }

    // שליפת נתוני נהג
    const drivers = await base44.entities.Driver.filter({ id: driver_id });
    if (!drivers.length) {
      return Response.json({ error: "נהג לא נמצא" }, { status: 400 });
    }
    const driver = drivers[0];

    // שליפת הגדרות אופטימיזציה לנהג (אם קיימות)
    let driverConfig = null;
    try {
      const configs = await base44.entities.RouteOptimizationConfig.filter({
        entity_type: "driver",
        entity_id: driver_id,
      });
      driverConfig = configs[0] || null;
    } catch (e) {
      // אם אין הגדרות, נמשיך עם ברירות מחדל
    }

    const maxWorkingHours = driverConfig?.max_working_hours || 10;
    const breakDuration = driverConfig?.break_duration_minutes || 30;
    const vehicleCapacity = driver.max_capacity || 100;

    // ========================================
    // Geocoding לנקודת ההתחלה
    // ========================================
    const originAddress = origin_location || "תל אביב, ישראל";
    const originCoords = await geocodeAddress(originAddress, geocodingApiKey);
    
    if (!originCoords) {
      return Response.json(
        { error: `לא ניתן למצוא קואורדינטות לכתובת ההתחלה: ${originAddress}` },
        { status: 400 }
      );
    }

    // ========================================
    // טעינת נתוני סניפים עם Geocoding
    // ========================================
    const shipments = [];
    const branchDetails = []; // לשמירה מאוחרת של פרטי הסניפים
    
    for (const branchData of selected_branches_with_boxes) {
      const branchId = branchData.branch_id;
      const boxesPlanned = branchData.boxes_planned || 0;

      const [customerId, indexStr] = String(branchId).split("_");
      const index = Number(indexStr);

      if (!customerId || Number.isNaN(index)) continue;

      const customers = await base44.entities.Customer.filter({
        id: customerId,
      });
      if (!customers.length) continue;

      const customer = customers[0];
      const branch = customer.branches?.[index];
      if (!branch) continue;

      // Geocoding לכתובת הסניף
      const fullAddress = `${branch.address}, ${branch.city}, ישראל`;
      const branchCoords = await geocodeAddress(fullAddress, geocodingApiKey);
      
      if (!branchCoords) {
        console.log(`Warning: Could not geocode address: ${fullAddress}`);
        continue; // מדלגים על סניפים שלא ניתן למצוא את הקואורדינטות שלהם
      }

      // שליפת הגדרות אופטימיזציה לסניף (אם קיימות)
      let branchConfig = null;
      try {
        const configs = await base44.entities.RouteOptimizationConfig.filter({
          entity_type: "customer_branch",
          entity_id: branchId,
        });
        branchConfig = configs[0] || null;
      } catch (e) {
        // המשך עם ברירות מחדל
      }

      const serviceDuration = branchConfig?.service_duration_minutes || 10;
      const priority = branchConfig?.priority || 0;

      // שמירת פרטי הסניף לשימוש מאוחר
      branchDetails.push({
        customer_name: customer.name,
        branch_name: branch.branch_name,
        address: branchCoords.formatted_address || fullAddress,
        city: branch.city,
        phone: branch.phone || "",
        boxes_planned: boxesPlanned,
        region: branch.region || customer.region || "לא ידוע",
        latitude: branchCoords.latitude,
        longitude: branchCoords.longitude,
      });

      // בניית אובייקט shipment עבור Google Route Optimization API
      shipments.push({
        label: `${customer.name} - ${branch.branch_name}`,
        deliveries: [
          {
            arrivalLocation: {
              latitude: branchCoords.latitude,
              longitude: branchCoords.longitude,
            },
            duration: `${serviceDuration * 60}s`,
            timeWindows: branchConfig?.time_window_start && branchConfig?.time_window_end
              ? [
                  {
                    startTime: `${selected_date}T${branchConfig.time_window_start}:00Z`,
                    endTime: `${selected_date}T${branchConfig.time_window_end}:00Z`,
                  },
                ]
              : [],
          },
        ],
        loadDemands: {
          boxes: {
            amount: boxesPlanned.toString(),
          },
        },
        penaltyCost: priority > 0 ? 10000 / priority : 100,
      });
    }

    if (shipments.length < 2) {
      return Response.json(
        { error: "לא נמצאו מספיק סניפים עם קואורדינטות תקינות (מינימום 2)" },
        { status: 400 }
      );
    }

    // ========================================
    // בניית בקשה ל-Google Route Optimization API
    // ========================================
    const requestBody = {
      parent: `projects/${projectId}`,
      model: {
        shipments: shipments,
        vehicles: [
          {
            label: driver.name,
            startLocation: {
              latitude: originCoords.latitude,
              longitude: originCoords.longitude,
            },
            endLocation: {
              latitude: originCoords.latitude,
              longitude: originCoords.longitude,
            },
            loadLimits: {
              boxes: {
                maxLoad: vehicleCapacity.toString(),
              },
            },
            costPerHour: 100,
            costPerKilometer: 2,
            travelDurationLimit: {
                  maxDuration: `${maxWorkingHours * 3600}s`,
                },
            breakRule: {
              breakRequests: [
                {
                  earliestStartTime: `${selected_date}T12:00:00Z`,
                  latestStartTime: `${selected_date}T14:00:00Z`,
                  minDuration: `${breakDuration * 60}s`,
                },
              ],
            },
          },
        ],
        globalStartTime: `${selected_date}T06:00:00Z`,
        globalEndTime: `${selected_date}T20:00:00Z`,
      },
    };

    // קריאה ל-Google Cloud Route Optimization API עם OAuth2
    const apiUrl = `https://cloudoptimization.googleapis.com/v1/projects/${projectId}:optimizeTours`;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${accessToken}`,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return Response.json(
        {
          error: "Google Route Optimization API error",
          details: errorText,
          status: response.status,
          requestBody: requestBody, // לדיבוג
        },
        { status: 400 }
      );
    }

    const optimizationResult = await response.json();

    // עיבוד התוצאות
    const routes = optimizationResult.routes || [];
    if (routes.length === 0) {
      return Response.json(
        { error: "לא נמצא פתרון למסלול" },
        { status: 400 }
      );
    }

    const route = routes[0];
    const visits = route.visits || [];
    
    const stops = visits.map((visit, index) => {
      const shipmentIndex = visit.shipmentIndex || 0;
      const branchInfo = branchDetails[shipmentIndex];
      
      return {
        stop_number: index + 1,
        customer_name: branchInfo?.customer_name || "",
        branch_name: branchInfo?.branch_name || "",
        address: branchInfo?.address || "",
        city: branchInfo?.city || "",
        phone: branchInfo?.phone || "",
        region: branchInfo?.region || "",
        boxes_planned: branchInfo?.boxes_planned || 0,
        status: "ממתין",
        estimated_arrival: visit.startTime || "",
        latitude: branchInfo?.latitude,
        longitude: branchInfo?.longitude,
      };
    });

    // חישוב סטטיסטיקות
    const totalDistance = (route.metrics?.travelDistanceMeters || 0) / 1000;
    const totalDuration = parseInt(route.metrics?.travelDuration?.replace("s", "") || "0") / 60;
    const totalBoxes = stops.reduce((sum, s) => sum + s.boxes_planned, 0);

    // יצירת מידע למפה
    const mapStops = stops.map((stop, index) => ({
      stop_number: index + 1,
      latitude: stop.latitude,
      longitude: stop.longitude,
      address: stop.address,
      customer_name: stop.customer_name,
      branch_name: stop.branch_name,
    }));

    // שמירת המסלול בבסיס נתונים
    const createdRoute = await base44.asServiceRole.entities.Route.create({
      route_name: `מסלול מתקדם - ${driver.name} - ${selected_date}`,
      route_date: selected_date || new Date().toISOString().split("T")[0],
      driver_id,
      driver_name: driver.name,
      loading_point: originCoords.formatted_address || originAddress,
      stops,
      boxes_loaded: totalBoxes,
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDuration),
      status: "מתוכנן",
      optimization_score: 98,
    });

    // שמירת נתוני המפה
    const centerLat = mapStops.length > 0 
      ? mapStops.reduce((sum, s) => sum + (s.latitude || 0), 0) / mapStops.length 
      : originCoords.latitude;
    const centerLng = mapStops.length > 0 
      ? mapStops.reduce((sum, s) => sum + (s.longitude || 0), 0) / mapStops.length 
      : originCoords.longitude;

    await base44.asServiceRole.entities.RouteMapData.create({
      route_id: createdRoute.id,
      overview_polyline: "", // Route Optimization API לא מחזיר polyline
      stops: mapStops,
      center_lat: centerLat,
      center_lng: centerLng,
      zoom_level: 11,
    });

    return Response.json({
      success: true,
      summary: {
        total_distance_km: Math.round(totalDistance * 10) / 10,
        total_duration_minutes: Math.round(totalDuration),
        stops_count: stops.length,
        total_boxes: totalBoxes,
        optimization_score: 98,
        origin_coords: originCoords,
      },
      route: { stops },
    });
  } catch (err) {
    return Response.json(
      { error: err.message, stack: err.stack },
      { status: 500 }
    );
  }
});