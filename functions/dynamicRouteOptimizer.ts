import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const { driver_id, origin_location, selected_date, selected_branches } = await req.json();

    const apiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
    if (!apiKey) {
      return Response.json(
        { error: "Missing GOOGLE_DIRECTIONS_API_KEY" },
        { status: 500 }
      );
    }

    if (!driver_id) {
      return Response.json({ error: "לא נבחר נהג" }, { status: 400 });
    }

    if (!selected_branches || selected_branches.length < 2) {
      return Response.json(
        { error: "צריך לבחור לפחות 2 סניפים" },
        { status: 400 }
      );
    }

    // --- שלב חשוב: טוענים את כל הסניפים לפי IDs ---
    const branchRecords = [];

    for (const branchId of selected_branches) {
      const [customerId, index] = branchId.split("_");

      const customers = await base44.entities.Customer.filter({
        id: customerId,
      });

      if (!customers.length) continue;

      const customer = customers[0];
      const branch = customer.branches?.[Number(index)];

      if (!branch) continue;

      branchRecords.push({
        customer_name: customer.name,
        branch_name: branch.branch_name,
        address: branch.address,
        city: branch.city,
        phone: branch.phone || "",
        region: branch.region || "לא ידוע",
      });
    }

    if (branchRecords.length < 2) {
      return Response.json(
        { error: "לא נמצאו נתוני סניפים תקינים" },
        { status: 400 }
      );
    }

    // שימוש בנקודת התחלה
    const origin = origin_location || "תל אביב, ישראל";

    // יצירת רשימת waypoints
    const waypointsArr = branchRecords.map(
      (b) => `${b.address}, ${b.city}`
    );
    const waypoints = waypointsArr.map(encodeURIComponent).join("|");

    // קריאה ל־Google Directions API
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
    const order = route.waypoint_order;

    let totalDistance = 0;
    let totalDuration = 0;

    const stops = legs.map((leg, index) => {
      const distKm = leg.distance.value / 1000;
      const durMin =
        leg.duration_in_traffic?.value / 60 || leg.duration.value / 60;

      totalDistance += distKm;
      totalDuration += durMin;

      const branchIndex = order[index];
      const branch = branchRecords[branchIndex];

      return {
        stop_number: index + 1,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: leg.end_address,
        distance_km: Math.round(distKm * 10) / 10,
        duration_traffic_minutes: Math.round(durMin),
        status: "ממתין",
        phone: branch.phone || "",
      };
    });

    // שמירת המסלול בבסיס נתונים
    await base44.asServiceRole.entities.Route.create({
      route_name: `מסלול אופטימלי - ${driver_id} - ${selected_date}`,
      route_date: selected_date,
      driver_id,
      loading_point: origin,
      stops,
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDuration),
      status: "מתוכנן",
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
      route: { stops },
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});
