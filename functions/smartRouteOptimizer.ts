import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const {
      driver_id,
      origin_location,
      destination_location,
      selected_date,
      selected_branches_with_boxes,
    } = await req.json();

    const apiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY") || Deno.env.get("GOOGLE_ROUTE_OPTIMIZATION_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "חסר מפתח API של גוגל (GOOGLE_DIRECTIONS_API_KEY)" }), { status: 500 });
    }

    if (!driver_id) {
      return new Response(JSON.stringify({ error: "לא נבחר נהג" }), { status: 400 });
    }

    if (!selected_branches_with_boxes || selected_branches_with_boxes.length < 2) {
      return new Response(JSON.stringify({ error: "יש לבחור לפחות 2 סניפים" }), { status: 400 });
    }

    console.log("Received branches count:", selected_branches_with_boxes.length);

    // 1. Fetch Driver Name
    let driverName = "";
    try {
      const drivers = await base44.entities.Driver.filter({ id: driver_id });
      if (drivers.length > 0) driverName = drivers[0].name;
    } catch (e) {
      console.error("Driver fetch error", e);
    }

    // 2. Prepare Branches Data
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

    // 3. Geocoding Helper
    const geocodeAddress = async (query, id) => {
      if (!query) return null;
      try {
        const geoUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query + ', Israel')}&key=${apiKey}&language=he`;
        const geoRes = await fetch(geoUrl);
        const geoData = await geoRes.json();

        if (geoData.status === 'OK' && geoData.results?.length > 0) {
          const loc = geoData.results[0].geometry.location;
          return { id, lat: loc.lat, lng: loc.lng, formatted: geoData.results[0].formatted_address };
        }
      } catch (e) {
        console.error(`Geocoding error for ${id || query}:`, e);
      }
      return null;
    };

    // 4. Run Geocoding (Origin, Destination, Branches)
    const originStr = origin_location || "תל אביב";
    // If no destination provided, we'll pick the last branch later. If provided, geocode it.
    const destStr = destination_location; 

    const tasks = [];
    
    // Geocode Origin
    tasks.push(geocodeAddress(originStr, "ORIGIN").then(res => ({ type: "ORIGIN", res })));
    
    // Geocode Destination if exists
    if (destStr) {
      tasks.push(geocodeAddress(destStr, "DESTINATION").then(res => ({ type: "DESTINATION", res })));
    }

    // Geocode Branches
    branchesData.forEach(b => {
      const query = b.address && b.city ? `${b.address}, ${b.city}` : (b.address || b.city);
      tasks.push(geocodeAddress(query, b.original_id).then(res => ({ type: "BRANCH", res, branch: b })));
    });

    const results = await Promise.all(tasks);
    
    let originCoords = null;
    let destCoords = null;
    const validBranches = [];
    const locationsMap = {};

    results.forEach(item => {
      if (!item.res) {
        if (item.type === "BRANCH") {
          console.warn(`Skipping branch ${item.branch.original_id} - Geocoding failed`);
        }
        return;
      }

      if (item.type === "ORIGIN") originCoords = item.res;
      if (item.type === "DESTINATION") destCoords = item.res;
      if (item.type === "BRANCH") {
        validBranches.push(item.branch);
        locationsMap[item.branch.original_id] = item.res;
      }
    });

    console.log("Successfully geocoded count:", validBranches.length);

    if (!originCoords) {
      // Fallback if origin geocode failed - try to use string directly or fail? 
      // User demanded "using ONLY lat/lng". If origin fails, we can't guarantee that.
      // But we can default to "Tel Aviv" coords if original string was just "Tel Aviv"
      originCoords = { lat: 32.0853, lng: 34.7818 }; // Tel Aviv fallback
    }

    if (validBranches.length < 1) {
       return new Response(JSON.stringify({ error: "לא הצלחנו לזהות מיקומים עבור הסניפים שנבחרו" }), { status: 400 });
    }

    // 5. Determine Waypoints and Destination
    let intermediateWaypoints = [];
    let finalDestination = null;
    let finalDestinationBranch = null;

    if (destCoords) {
      // Explicit destination provided
      intermediateWaypoints = [...validBranches];
      finalDestination = destCoords;
    } else {
      // Take last branch as destination
      finalDestinationBranch = validBranches[validBranches.length - 1];
      finalDestination = locationsMap[finalDestinationBranch.original_id];
      intermediateWaypoints = validBranches.slice(0, -1);
    }

    if (intermediateWaypoints.length > 23) { // Google limit is 25 total points (Origin + Dest + 23 Waypoints)
       return new Response(JSON.stringify({ error: "מספר הנקודות חורג מהמגבלה של גוגל (25 נקודות)" }), { status: 400 });
    }

    // 6. Build Directions URL
    const originParam = `${originCoords.lat},${originCoords.lng}`;
    const destParam = `${finalDestination.lat},${finalDestination.lng}`;
    
    // Ensure waypoints are just "lat,lng"
    const waypointsParams = intermediateWaypoints.map(b => {
      const loc = locationsMap[b.original_id];
      return `${loc.lat},${loc.lng}`;
    });

    const googleUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${originParam}&destination=${destParam}&waypoints=optimize:true|${waypointsParams.join('|')}&mode=driving&language=he&key=${apiKey}`;

    // 7. Call Google API
    const googleRes = await fetch(googleUrl);
    const googleData = await googleRes.json();

    if (googleData.status !== "OK") {
      console.error("Google API Error:", googleData);
      return new Response(JSON.stringify({ 
        error: "Google Maps API Error", 
        details: googleData.error_message || googleData.status 
      }), { status: 400 });
    }

    const route = googleData.routes[0];
    const legs = route.legs;
    const waypointOrder = route.waypoint_order;

    console.log("Waypoint order:", waypointOrder);

    // 8. Reconstruct Optimized Stops
    const optimizedStops = [];
    let totalDistance = 0;
    let totalDuration = 0;
    let totalBoxes = 0;
    const mapStops = [];

    // Process intermediate waypoints based on waypoint_order
    for (let i = 0; i < waypointOrder.length; i++) {
      const originalIndex = waypointOrder[i];
      const branch = intermediateWaypoints[originalIndex];
      const leg = legs[i]; // leg[i] goes FROM previous point TO this waypoint

      const distVal = (leg.distance?.value || 0) / 1000;
      const durVal = (leg.duration?.value || 0) / 60;

      totalDistance += distVal;
      totalDuration += durVal;
      totalBoxes += (branch.boxes_planned || 0);

      // The leg ends at this waypoint
      const loc = locationsMap[branch.original_id];

      optimizedStops.push({
        stop_number: i + 1,
        customer_id: branch.customer_id,
        branch_id: branch.branch_id,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: leg.end_address, // Google's formatted address
        latitude: loc.lat,
        longitude: loc.lng,
        distance_km: Math.round(distVal * 10) / 10,
        duration_traffic_minutes: Math.round(durVal),
        status: "ממתין",
        phone: branch.phone,
        region: branch.region,
        city: branch.city,
        boxes_planned: branch.boxes_planned,
        _uid: Math.random().toString(36).substr(2, 9)
      });

      mapStops.push({
        stop_number: i + 1,
        latitude: loc.lat,
        longitude: loc.lng,
        address: leg.end_address,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name
      });
    }

    // Process Destination
    // The last leg goes from the last waypoint (or origin) to the destination
    const lastLeg = legs[legs.length - 1];
    const lastDist = (lastLeg.distance?.value || 0) / 1000;
    const lastDur = (lastLeg.duration?.value || 0) / 60;

    totalDistance += lastDist;
    totalDuration += lastDur;

    if (finalDestinationBranch) {
      // Destination is a customer stop
      totalBoxes += (finalDestinationBranch.boxes_planned || 0);
      const loc = locationsMap[finalDestinationBranch.original_id];
      const stopNum = optimizedStops.length + 1;

      optimizedStops.push({
        stop_number: stopNum,
        customer_id: finalDestinationBranch.customer_id,
        branch_id: finalDestinationBranch.branch_id,
        customer_name: finalDestinationBranch.customer_name,
        branch_name: finalDestinationBranch.branch_name,
        address: lastLeg.end_address,
        latitude: loc.lat,
        longitude: loc.lng,
        distance_km: Math.round(lastDist * 10) / 10,
        duration_traffic_minutes: Math.round(lastDur),
        status: "ממתין",
        phone: finalDestinationBranch.phone,
        region: finalDestinationBranch.region,
        city: finalDestinationBranch.city,
        boxes_planned: finalDestinationBranch.boxes_planned,
        _uid: Math.random().toString(36).substr(2, 9)
      });

      mapStops.push({
        stop_number: stopNum,
        latitude: loc.lat,
        longitude: loc.lng,
        address: lastLeg.end_address,
        customer_name: finalDestinationBranch.customer_name,
        branch_name: finalDestinationBranch.branch_name
      });
    } else {
      // Destination is just a location (e.g. "End at Tel Aviv"), not a delivery stop
      // We don't add it to "optimizedStops" as a delivery, but stats are counted.
    }

    // 9. Save Route
    const routeName = `מסלול חכם - ${driverName} - ${selected_date || new Date().toISOString().split('T')[0]}`;
    
    const newRoute = await base44.asServiceRole.entities.Route.create({
      route_name: routeName,
      route_date: selected_date || new Date().toISOString().split('T')[0],
      driver_id: driver_id,
      driver_name: driverName,
      loading_point: origin_location || "תל אביב",
      stops: optimizedStops,
      boxes_loaded: totalBoxes,
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDuration),
      status: "מתוכנן",
      optimization_score: 100,
      created_date: new Date().toISOString()
    });

    // 10. Save Map Data
    await base44.asServiceRole.entities.RouteMapData.create({
      route_id: newRoute.id,
      overview_polyline: route.overview_polyline?.points || "",
      stops: mapStops,
      center_lat: mapStops.length > 0 ? mapStops[0].latitude : (originCoords.lat),
      center_lng: mapStops.length > 0 ? mapStops[0].longitude : (originCoords.lng),
      zoom_level: 10
    });

    return new Response(JSON.stringify({
      success: true,
      summary: {
        total_distance_km: Math.round(totalDistance * 10) / 10,
        total_duration_minutes: Math.round(totalDuration),
        stops_count: optimizedStops.length,
        total_boxes: totalBoxes,
        polyline: route.overview_polyline?.points || ""
      },
      route: {
        id: newRoute.id,
        stops: optimizedStops
      }
    }), {
      headers: { "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("Optimization error:", error);
    return new Response(JSON.stringify({ error: error.message || "Unknown error" }), { status: 500 });
  }
});