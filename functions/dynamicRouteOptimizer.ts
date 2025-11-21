import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

// ---------------------
//  פונקציית מיון לפי אזור
// ---------------------
const REGION_ORDER = [
  "דרום",
  "שפלה",
  "מרכז",
  "גוש דן",
  "פתח תקווה",
  "שרון",
  "צפון",
  "לא ידוע"
];

function getRegionIndex(region) {
  const i = REGION_ORDER.indexOf(region?.trim());
  return i >= 0 ? i : REGION_ORDER.length - 1;
}

function sortBranches(branches) {
  return [...branches].sort((a, b) => {
    const aR = getRegionIndex(a.region);
    const bR = getRegionIndex(b.region);
    if (aR !== bR) return aR - bR;
    return (a.city || "").localeCompare(b.city || "");
  });
}

// ---------------------
//   MAIN FUNCTION
// ---------------------
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { driver_id, origin_location, selected_date, selected_branches } =
      await req.json();

    const apiKey = Deno.env.get('GOOGLE_DIRECTIONS_API_KEY');
    if (!apiKey) {
      return Response.json(
        { error: "Missing GOOGLE_DIRECTIONS_API_KEY" },
        { status: 500 }
      );
    }

    if (!driver_id) {
      return Response.json(
        { error: "לא נבחר נהג" },
        { status: 400 }
      );
    }

    if (!selected_branches || selected_branches.length < 2) {
      return Response.json(
        { error: "צריך לבחור לפחות 2 סניפים" },
        { status: 400 }
      );
    }

    // נטען את הנהג
    const driver = await base44.entities.Driver.filter({ id: driver_id });
    if (!driver || driver.length === 0) {
      return Response.json({ error: "נהג לא נמצא" }, { status: 404 });
    }

    const origin =
      origin_location || driver[0].loading_point || "תל אביב, ישראל";

    // מיון סניפים לפי אזור
    const sortedBranches = sortBranches(selected_branches);

    const waypointsArr = sortedBranches.map(
      (b) => `${b.address}, ${b.city}`
    );
    const waypoints = waypointsArr.map(encodeURIComponent).join("|");

    const url =
      `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(
        origin
      )}&destination=${encodeURIComponent(
        origin
      )}&waypoints=optimize:true|${waypoints}&departure_time=now&traffic_model=best_guess&mode=driving&key=${apiKey}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== "OK") {
      return Response.json(
        {
          error: "Google Directions API error",
          details: data.error_message || data.status,
        },
        { status: 400 }
      );
    }

    const route = data.routes[0];
    const legs = route.legs;
    const waypointOrder = route.waypoint_order || [];

    let totalDistance = 0;
    let totalDuration = 0;

    const stops = legs.map((leg, idx) => {
      const distKm = leg.distance.value / 1000;
      const durMin =
        leg.duration_in_traffic?.value / 60 || leg.duration.value / 60;

      totalDistance += distKm;
      totalDuration += durMin;

      const branchIndex =
        idx < waypointOrder.length ? waypointOrder[idx] : idx;
      const branch = sortedBranches[branchIndex] || sortedBranches[idx];

      return {
        stop_number: idx + 1,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: leg.end_address,
        distance_km: Math.round(distKm * 10) / 10,
        duration_minutes: Math.round(durMin),
        status: "ממתין",
        phone: branch.phone || "",
      };
    });

    // שמירת המסלול בבסיס נתונים
    await base44.asServiceRole.entities.Route.create({
      route_name: `מסלול אופטימלי - ${driver[0].name} - ${selected_date}`,
      route_date: selected_date,
      driver_id,
      driver_name: driver[0].name,
      loading_point: origin,
      stops,
      status: "מתוכנן",
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDuration),
    });

    return Response.json({
      success: true,
      summary: {
        total_distance_km: Math.round(totalDistance * 10) / 10,
        total_duration_minutes: Math.round(totalDuration),
        stops_count: stops.length,
        optimized_order: stops.map((s) => s.branch_name),
        polyline: route.overview_polyline?.points || "",
      },
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});
