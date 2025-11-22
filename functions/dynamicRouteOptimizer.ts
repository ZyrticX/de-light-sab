import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { driver_id, origin_location, selected_date, selected_branches } = await req.json();

    const apiKey = Deno.env.get('GOOGLE_DIRECTIONS_API_KEY');
    if (!apiKey) {
      return Response.json(
        { error: 'Google Directions API Key לא מוגדר. הוסף GOOGLE_DIRECTIONS_API_KEY למשתני סביבה.' },
        { status: 500 }
      );
    }

    if (!driver_id) {
      return Response.json({ error: 'לא נבחר נהג' }, { status: 400 });
    }

    if (!selected_branches || selected_branches.length < 2) {
      return Response.json({ error: 'צריך לבחור לפחות 2 סניפים' }, { status: 400 });
    }

    // טוענים נהג
    const driverList = await base44.entities.Driver.filter({ id: driver_id });
    if (!driverList || driverList.length === 0) {
      return Response.json({ error: 'נהג לא נמצא' }, { status: 404 });
    }
    const driver = driverList[0];

    // נקודת התחלה
    const origin =
      origin_location ||
      driver.loading_point ||
      'תל אביב, ישראל';

    const branches = selected_branches;

    // Google API מוגבלת ל-25 waypoints, נחלק למספר מסלולים אם צריך
    const MAX_WAYPOINTS_PER_REQUEST = 23;
    let allStops = [];
    let totalDistance = 0;
    let totalDurationTraffic = 0;
    let currentOrigin = origin;

    // פיצול הסניפים לחלקים של 23 סניפים
    for (let i = 0; i < branches.length; i += MAX_WAYPOINTS_PER_REQUEST) {
      const chunk = branches.slice(i, Math.min(i + MAX_WAYPOINTS_PER_REQUEST, branches.length));
      const isLastChunk = i + MAX_WAYPOINTS_PER_REQUEST >= branches.length;

      // בניית waypoints לחלק הנוכחי
      const waypointsArray = chunk.map(b => `${b.address}, ${b.city}`);
      const waypoints = waypointsArray.map(w => encodeURIComponent(w)).join('|');

      // אם זה הקטע האחרון, חוזרים למקור. אחרת ממשיכים להמשך.
      const destination = isLastChunk ? origin : `${chunk[chunk.length - 1].address}, ${chunk[chunk.length - 1].city}`;

      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(currentOrigin)}&destination=${encodeURIComponent(destination)}&waypoints=optimize:true|${waypoints}&departure_time=now&traffic_model=best_guess&mode=driving&key=${apiKey}`;

      const response = await fetch(url);
      const data = await response.json();

      if (data.status !== 'OK') {
        await base44.asServiceRole.entities.Route.create({
          route_name: `שגיאה - ${new Date().toLocaleString('he-IL')}`,
          route_date: new Date().toISOString().split('T')[0],
          driver_id,
          driver_name: driver.name,
          status: 'בוטל',
          notes: `שגיאת Google API: ${data.status} - ${data.error_message || ''}`
        });

        return Response.json({
          error: `Google Directions API error: ${data.status}`,
          details: data.error_message || 'Unknown error'
        }, { status: 400 });
      }

      const route = data.routes[0];
      const legs = route.legs;
      const waypointOrder = route.waypoint_order || [];

      // בניית עצירות לפי הסדר המיטבי של Google
      legs.forEach((leg, legIndex) => {
        const distanceKm = leg.distance.value / 1000;
        const durationTrafficMin = leg.duration_in_traffic ? leg.duration_in_traffic.value / 60 : leg.duration.value / 60;

        totalDistance += distanceKm;
        totalDurationTraffic += durationTrafficMin;

        // אם זה לא הרגל האחרון (שחוזר למקור), נוסיף עצירה
        if (!(isLastChunk && legIndex === legs.length - 1)) {
          const branchIndex = legIndex < waypointOrder.length ? waypointOrder[legIndex] : legIndex;
          const branch = chunk[branchIndex] || chunk[legIndex] || {};

          allStops.push({
            stop_number: allStops.length + 1,
            customer_name: branch.customer_name || 'לא ידוע',
            branch_name: branch.branch_name || leg.end_address,
            address: leg.end_address,
            distance_km: Math.round(distanceKm * 10) / 10,
            duration_traffic_minutes: Math.round(durationTrafficMin),
            status: 'ממתין',
            boxes_planned: 0,
            phone: branch.phone || ''
          });
        }
      });

      // עדכון נקודת המוצא הבאה
      if (!isLastChunk) {
        currentOrigin = destination;
      }
    }

    const stops = allStops;

    if (data.status !== 'OK') {
      // לוג שגיאה למסלולים
      await base44.asServiceRole.entities.Route.create({
        route_name: `שגיאה - ${new Date().toLocaleString('he-IL')}`,
        route_date: new Date().toISOString().split('T')[0],
        driver_id,
        driver_name: driver.name,
        status: 'בוטל',
        notes: `שגיאת Google API: ${data.status} - ${data.error_message || 'Unknown error'}`
      });

      return Response.json(
        {
          error: `Google Directions API error: ${data.status}`,
          details: data.error_message || 'Unknown error'
        },
        { status: 400 }
      );
    }

    const route = data.routes[0];
    const legs = route.legs;
    const waypointOrder = route.waypoint_order || [];

    let totalDistance = 0;
    let totalDurationTraffic = 0;

    const stops = legs.map((leg, index) => {
      const distanceKm = leg.distance.value / 1000;
      const durationTrafficMin = leg.duration_in_traffic
        ? leg.duration_in_traffic.value / 60
        : leg.duration.value / 60;

      totalDistance += distanceKm;
      totalDurationTraffic += durationTrafficMin;

      const branchIndex =
        index < waypointOrder.length ? waypointOrder[index] : index;
      const branch = branches[branchIndex] || branches[index] || {};

      return {
        stop_number: index + 1,
        customer_name: branch.customer_name || 'לא ידוע',
        branch_name: branch.branch_name || leg.end_address,
        address: leg.end_address,
        distance_km: Math.round(distanceKm * 10) / 10,
        duration_traffic_minutes: Math.round(durationTrafficMin),
        status: 'ממתין',
        boxes_planned: 0,
        phone: branch.phone || ''
      };
    });

    // יצירת מסלול במסד
    const routeResult = await base44.asServiceRole.entities.Route.create({
      route_name: `מסלול אופטימלי - ${driver.name} - ${selected_date || new Date().toLocaleDateString('he-IL')}`,
      route_date: selected_date || new Date().toISOString().split('T')[0],
      driver_id,
      driver_name: driver.name,
      loading_point: origin,
      vehicle_capacity: driver.max_capacity || 0,
      stops,
      status: 'מתוכנן',
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDurationTraffic),
      optimization_score: 95
    });

    return Response.json({
      success: true,
      summary: {
        total_distance_km: Math.round(totalDistance * 10) / 10,
        total_duration_minutes: Math.round(totalDurationTraffic),
        stops_count: stops.length,
        optimized_order: stops.map(s => s.branch_name),
        polyline: route.overview_polyline?.points || ''
      },
      route: routeResult
    });
  } catch (error) {
    console.error('Error in dynamicRouteOptimizer:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});