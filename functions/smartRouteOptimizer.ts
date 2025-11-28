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
      destination_location,
      selected_date,
      selected_branches_with_boxes,
    } = await req.json();

    const apiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
    if (!apiKey) {
      return Response.json(
        { error: "Missing GOOGLE_DIRECTIONS_API_KEY" },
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

    // מגבלת גוגל – עד 23 סניפים במסלול
    if (selected_branches_with_boxes.length > 23) {
      return Response.json(
        {
          error:
            "Google Directions API מאפשר עד 23 סניפים במסלול אחד. פצל את המסלול לשניים.",
        },
        { status: 400 },
      );
    }

    // שליפת הנהג
    let driverName = "";
    try {
      const drivers = await base44.entities.Driver.filter({ id: driver_id });
      driverName = drivers[0]?.name || "";
    } catch (_) {
      driverName = "";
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
        customer_id: customerId,
        branch_id: branchId,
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

    // -------------------------
    //  מיון לפי אזור → עיר
    // -------------------------
    branchRecords.sort((a, b) => {
      const ra = getRegionIndex(a.region);
      const rb = getRegionIndex(b.region);
      if (ra !== rb) return ra - rb;

      const ca = a.city || "";
      const cb = b.city || "";
      return ca.localeCompare(cb, "he");
    });

    // נקודת יציאה ונקודת סיום
    const origin = origin_location || "תל אביב, ישראל";

    // סינון סניפים - אם יש נקודת סיום, מוציאים סניפים בעיר הסיום מה-waypoints
    // כדי שהסניף האחרון בעיר הסיום יהיה התחנה האחרונה
    let waypointBranches = [...branchRecords];
    let destinationBranch = null;

    if (destination_location) {
      // מחפשים סניפים בעיר הסיום
      const destinationCity = destination_location.trim().toLowerCase();
      const branchesInDestCity = branchRecords.filter(
        b => (b.city || "").toLowerCase().includes(destinationCity) || 
             destinationCity.includes((b.city || "").toLowerCase())
      );

      if (branchesInDestCity.length > 0) {
        // הסניף האחרון בעיר הסיום יהיה נקודת הסיום
        destinationBranch = branchesInDestCity[branchesInDestCity.length - 1];
        // מסירים את הסניף הזה מה-waypoints
        waypointBranches = branchRecords.filter(b => b !== destinationBranch);
      }
    }

    // נקודת הסיום - אם יש סניף בעיר הסיום, משתמשים בכתובת שלו
    // אחרת, אם יש נקודת סיום מוגדרת - משתמשים בה
    // אחרת - הסניף האחרון
    let destination;
    if (destinationBranch) {
      destination = `${destinationBranch.address}, ${destinationBranch.city}`;
    } else if (destination_location) {
      destination = destination_location;
    } else {
      const lastBranch = branchRecords[branchRecords.length - 1];
      destination = `${lastBranch.address}, ${lastBranch.city}`;
    }

    // waypoints לפי סדר הממויין שלנו - עם אופטימיזציה של גוגל
    const waypointsArr = waypointBranches.map(
      (b) => `${b.address}, ${b.city}`,
    );
    const waypoints = "optimize:true|" + waypointsArr.map(encodeURIComponent).join("|");

    // ------------------------------------------------
    //  קריאה ל-Google Directions עם optimize:true
    // ------------------------------------------------
    const url =
      `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(
        origin,
      )}&destination=${encodeURIComponent(
        destination,
      )}&waypoints=${waypoints}&departure_time=now&traffic_model=best_guess&mode=driving&key=${apiKey}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== "OK") {
      return Response.json(
        {
          error: "Google Directions API error",
          details: data.error_message || data.status,
        },
        { status: 400 },
      );
    }

    const route = data.routes[0];
    const legs = route.legs || [];
    const waypointOrder = route.waypoint_order || [];

    let totalDistance = 0;
    let totalDuration = 0;
    let totalBoxes = 0;
    const stops = [];
    const mapStops = [];

    // סידור הסניפים לפי הסדר האופטימלי שגוגל החזיר
    const optimizedBranches = waypointOrder.map(i => waypointBranches[i]);

    // אם יש סניף בנקודת הסיום, מוסיפים אותו בסוף
    if (destinationBranch) {
      optimizedBranches.push(destinationBranch);
    }

    legs.forEach((leg, index) => {
      const distKm = leg.distance.value / 1000;
      const durMin =
        (leg.duration_in_traffic?.value || leg.duration.value) / 60;

      totalDistance += distKm;
      totalDuration += durMin;

      // יש תמיד leg אחרון של חזרה למוצא – לא נרשום אותו כ"סניף"
      if (index >= optimizedBranches.length) return;

      const branch = optimizedBranches[index];
      totalBoxes += branch.boxes_planned;

      stops.push({
        stop_number: index + 1,
        customer_id: branch.customer_id,
        branch_id: branch.branch_id,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: leg.end_address,
        latitude: leg.end_location.lat,
        longitude: leg.end_location.lng,
        distance_km: Math.round(distKm * 10) / 10,
        duration_traffic_minutes: Math.round(durMin),
        status: "ממתין",
        phone: branch.phone,
        region: branch.region,
        city: branch.city,
        boxes_planned: branch.boxes_planned,
      });

      mapStops.push({
        stop_number: index + 1,
        latitude: leg.end_location.lat,
        longitude: leg.end_location.lng,
        address: leg.end_address,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
      });
    });

    // שמירת המסלול בבסיס נתונים
    const createdRoute = await base44.asServiceRole.entities.Route.create({
      route_name: `מסלול חכם - ${driverName || driver_id} - ${
        selected_date || new Date().toISOString().split("T")[0]
      }`,
      route_date: selected_date || new Date().toISOString().split("T")[0],
      driver_id,
      driver_name: driverName || "",
      loading_point: origin,
      stops,
      boxes_loaded: totalBoxes,
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDuration),
      status: "מתוכנן",
      optimization_score: 95,
    });

    // שמירת נתוני המפה
    const polyline = route.overview_polyline?.points || "";
    const centerLat = mapStops.length > 0 
      ? mapStops.reduce((sum, s) => sum + s.latitude, 0) / mapStops.length 
      : 32.0853;
    const centerLng = mapStops.length > 0 
      ? mapStops.reduce((sum, s) => sum + s.longitude, 0) / mapStops.length 
      : 34.7818;

    await base44.asServiceRole.entities.RouteMapData.create({
      route_id: createdRoute.id,
      overview_polyline: polyline,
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
        polyline: route.overview_polyline?.points || "",
      },
      route: { stops },
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});