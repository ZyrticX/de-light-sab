import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";

// סדר האזורים (מהראשון לנהג עד לאחרון)
const REGION_ORDER = [
  "דרום",
  "שפלה",
  "מרכז",
  "גוש דן",
  "פתח תקווה",
  "שרון",
  "צפון",
  "לא ידוע",
];

function getRegionIndex(region) {
  const r = (region || "").trim();
  const i = REGION_ORDER.indexOf(r);
  return i === -1 ? REGION_ORDER.length - 1 : i;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      driver_id,
      origin_location,
      selected_date,
      selected_branches_with_boxes,
    } = await req.json();

    const apiKey = Deno.env.get("GOOGLE_ROUTE_OPTIMIZATION_API_KEY");
    if (!apiKey) {
      return Response.json(
        { error: "Missing GOOGLE_ROUTE_OPTIMIZATION_API_KEY" },
        { status: 500 },
      );
    }

    if (!driver_id) {
      return Response.json({ error: "לא נבחר נהג" }, { status: 400 });
    }

    if (!selected_branches_with_boxes || selected_branches_with_boxes.length < 2) {
      return Response.json(
        { error: "צריך לבחור לפחות 2 סניפים" },
        { status: 400 },
      );
    }

    // מגבלת Cloud Fleet Routing – עד 1000 shipments (הרבה יותר גמיש)
    if (selected_branches_with_boxes.length > 100) {
      return Response.json(
        {
          error: "יותר מדי סניפים למסלול אחד (מקסימום 100). פצל את המסלול.",
        },
        { status: 400 },
      );
    }

    // שליפת הנהג
    let driver = null;
    try {
      const drivers = await base44.entities.Driver.filter({ id: driver_id });
      driver = drivers[0] || null;
    } catch (_) {
      driver = null;
    }

    if (!driver) {
      return Response.json({ error: "נהג לא נמצא" }, { status: 400 });
    }

    // -------------------------
    //  טעינת נתוני הסניפים
    // -------------------------
    const branchRecords = [];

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

      branchRecords.push({
        customer_name: customer.name,
        branch_name: branch.branch_name,
        address: branch.address,
        city: branch.city,
        phone: branch.phone || "",
        boxes_planned: boxesPlanned,
        region:
          branch.region ||
          customer.region ||
          customer.delivery_zone ||
          "לא ידוע",
      });
    }

    if (branchRecords.length < 2) {
      return Response.json(
        { error: "לא נמצאו נתוני סניפים תקינים" },
        { status: 400 },
      );
    }

    // נקודת יציאה
    const origin = origin_location || "תל אביב, ישראל";

    // -------------------------
    //  בניית בקשה ל-Cloud Fleet Routing API
    // -------------------------
    
    // 1. Vehicle - רכב אחד המתחיל וחוזר לאותו מיקום
    const vehicle = {
      startLocation: {
        address: origin,
      },
      endLocation: {
        address: origin,
      },
      startTimeWindows: [{
        startTime: `${selected_date || new Date().toISOString().split('T')[0]}T06:00:00Z`,
        endTime: `${selected_date || new Date().toISOString().split('T')[0]}T20:00:00Z`,
      }],
    };

    // אם יש קיבולת מקסימלית לרכב - נוסיף
    if (driver.max_capacity) {
      vehicle.loadLimits = {
        boxes: {
          maxLoad: driver.max_capacity,
        },
      };
    }

    // 2. Shipments - כל סניף הוא משלוח
    const shipments = branchRecords.map((branch, index) => {
      const shipment = {
        deliveries: [{
          arrivalLocation: {
            address: `${branch.address}, ${branch.city}`,
          },
          duration: "600s", // 10 דקות שירות ברירת מחדל
        }],
        label: `${branch.customer_name} - ${branch.branch_name}`,
      };

      // אם יש קרטונים מתוכננים - נוסיף למשקל
      if (branch.boxes_planned > 0) {
        shipment.loadDemands = {
          boxes: {
            amount: branch.boxes_planned,
          },
        };
      }

      return shipment;
    });

    // 3. בקשה מלאה
    const optimizationRequest = {
      model: {
        shipments,
        vehicles: [vehicle],
        globalStartTime: `${selected_date || new Date().toISOString().split('T')[0]}T06:00:00Z`,
        globalEndTime: `${selected_date || new Date().toISOString().split('T')[0]}T20:00:00Z`,
      },
      populatePolylines: true,
      populateTransitionPolylines: true,
      considerRoadTraffic: true,
    };

    // 4. קריאה ל-Cloud Fleet Routing API
    const apiUrl = `https://cloudoptimization.googleapis.com/v1/projects/${Deno.env.get("GOOGLE_CLOUD_PROJECT_ID") || "default"}:optimizeTours`;
    
    const optimizationResponse = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
      },
      body: JSON.stringify(optimizationRequest),
    });

    if (!optimizationResponse.ok) {
      const errorText = await optimizationResponse.text();
      return Response.json(
        {
          error: "Cloud Fleet Routing API error",
          details: errorText,
          status: optimizationResponse.status,
        },
        { status: 400 },
      );
    }

    const optimizationData = await optimizationResponse.json();

    // 5. עיבוד התשובה
    if (!optimizationData.routes || optimizationData.routes.length === 0) {
      return Response.json(
        { error: "לא נמצא מסלול אופטימלי" },
        { status: 400 },
      );
    }

    const optimizedRoute = optimizationData.routes[0];
    const visits = optimizedRoute.visits || [];

    let totalDistance = 0;
    let totalDuration = 0;
    let totalBoxes = 0;
    const stops = [];
    const mapStops = [];

    // חילוץ מידע על כל ביקור
    for (let i = 0; i < visits.length; i++) {
      const visit = visits[i];
      const shipmentIndex = visit.shipmentIndex || 0;
      const branch = branchRecords[shipmentIndex];

      if (!branch) continue;

      totalBoxes += branch.boxes_planned;

      // חישוב מרחק וזמן מהמעבר (transition)
      const transition = optimizedRoute.transitions?.[i] || {};
      const distanceMeters = transition.travelDistanceMeters || 0;
      const durationSeconds = transition.travelDuration?.replace('s', '') || 0;
      
      const distKm = distanceMeters / 1000;
      const durMin = parseInt(durationSeconds) / 60;

      totalDistance += distKm;
      totalDuration += durMin;

      // מידע על הביקור
      const arrivalLocation = visit.arrivalLocation || {};

      stops.push({
        stop_number: i + 1,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: `${branch.address}, ${branch.city}`,
        distance_km: Math.round(distKm * 10) / 10,
        duration_traffic_minutes: Math.round(durMin),
        status: "ממתין",
        phone: branch.phone,
        region: branch.region,
        city: branch.city,
        boxes_planned: branch.boxes_planned,
      });

      // אם יש קואורדינטות - נשתמש בהן
      if (arrivalLocation.latLng) {
        mapStops.push({
          stop_number: i + 1,
          latitude: arrivalLocation.latLng.latitude,
          longitude: arrivalLocation.latLng.longitude,
          address: `${branch.address}, ${branch.city}`,
          customer_name: branch.customer_name,
          branch_name: branch.branch_name,
        });
      }
    }

    // חישוב סטטיסטיקות כלליות מהמסלול
    const routeMetrics = optimizedRoute.metrics || {};
    if (routeMetrics.travelDistanceMeters) {
      totalDistance = routeMetrics.travelDistanceMeters / 1000;
    }
    if (routeMetrics.travelDuration) {
      totalDuration = parseInt(routeMetrics.travelDuration.replace('s', '')) / 60;
    }

    // שמירת המסלול בבסיס נתונים
    const createdRoute = await base44.asServiceRole.entities.Route.create({
      route_name: `מסלול VRP - ${driver.name} - ${
        selected_date || new Date().toISOString().split("T")[0]
      }`,
      route_date: selected_date || new Date().toISOString().split("T")[0],
      driver_id,
      driver_name: driver.name || "",
      loading_point: origin,
      stops,
      boxes_loaded: totalBoxes,
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDuration),
      status: "מתוכנן",
      optimization_score: 95, // VRP אמיתי = ציון גבוה
    });

    // שמירת נתוני המפה - עם polyline מהתשובה
    const routePolyline = optimizedRoute.routePolyline?.points || "";
    
    // חישוב מרכז המפה
    let centerLat = 32.0853;
    let centerLng = 34.7818;
    
    if (mapStops.length > 0) {
      centerLat = mapStops.reduce((sum, s) => sum + s.latitude, 0) / mapStops.length;
      centerLng = mapStops.reduce((sum, s) => sum + s.longitude, 0) / mapStops.length;
    }

    await base44.asServiceRole.entities.RouteMapData.create({
      route_id: createdRoute.id,
      overview_polyline: routePolyline,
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
        optimized_order: stops.map(
          (s) => `${s.region || ""} - ${s.city || ""} - ${s.branch_name}`,
        ),
        polyline: routePolyline,
      },
      route: { stops },
    });
  } catch (err) {
    return Response.json({ error: err.message, stack: err.stack }, { status: 500 });
  }
});