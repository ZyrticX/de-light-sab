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

    if (selected_branches_with_boxes.length > 25) {
      return new Response(JSON.stringify({ error: "גוגל תומך בעד 25 נקודות במסלול (כולל מוצא ויעד)" }), { status: 400 });
    }

    // 1. שליפת שם הנהג
    let driverName = "";
    try {
      const drivers = await base44.entities.Driver.filter({ id: driver_id });
      if (drivers.length > 0) driverName = drivers[0].name;
    } catch (e) {
      console.error("Driver fetch error", e);
    }

    // 2. ארגון נתוני הסניפים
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
          region: branch.region || customer.region || "לא ידוע"
        });
      }
    }

    if (branchesData.length < 2) {
      return new Response(JSON.stringify({ error: "לא נמצאו נתונים תקינים עבור הסניפים שנבחרו" }), { status: 400 });
    }

    // 3. הגדרת מוצא ויעד
    const origin = origin_location || "תל אביב";
    let destination = destination_location;
    let waypointsList = [...branchesData];
    let destinationBranch = null;

    if (!destination) {
      // לוקחים את האחרון ברשימה המקורית להיות היעד (זמנית, לפני אופטימיזציה)
      destinationBranch = waypointsList.pop();
      // נעדכן את היעד לאחר הגיאוקודינג
    }

    // 4. גיאוקודינג (Batch Geocoding)
    const pointsToGeocode = waypointsList.map(b => ({
      id: b.branch_id,
      address: b.address,
      city: b.city
    }));

    if (destinationBranch) {
      pointsToGeocode.push({
        id: destinationBranch.branch_id,
        address: destinationBranch.address,
        city: destinationBranch.city
      });
    }

    // Helper for geocoding (logic from geocodeBranches)
    const geocodeAddress = async (point) => {
      const cleanAddress = (point.address || '').trim();
      const cleanCity = (point.city || '').trim();
      
      let searchQuery = '';
      if (cleanAddress && cleanCity) {
        searchQuery = `${cleanAddress}, ${cleanCity}`;
      } else if (cleanAddress) {
        searchQuery = cleanAddress;
      } else if (cleanCity) {
        searchQuery = cleanCity;
      } else {
        return null;
      }

      try {
        const geoUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(searchQuery + ', Israel')}&key=${apiKey}&language=he`;
        const geoRes = await fetch(geoUrl);
        const geoData = await geoRes.json();

        if (geoData.status === 'OK' && geoData.results?.length > 0) {
          const res = geoData.results[0];
          const isPrecise = ['ROOFTOP', 'RANGE_INTERPOLATED', 'GEOMETRIC_CENTER'].includes(res.geometry.location_type);
          
          if (isPrecise || (cleanCity && res.formatted_address.includes(cleanCity))) {
             return {
               id: point.id,
               lat: res.geometry.location.lat,
               lng: res.geometry.location.lng
             };
          }
        }
        
        // Text search fallback
        if (cleanAddress) {
          const placesUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(searchQuery)}&region=IL&language=he&key=${apiKey}`;
          const placesRes = await fetch(placesUrl);
          const placesData = await placesRes.json();
          if (placesData.status === 'OK' && placesData.results?.length > 0) {
            const place = placesData.results[0];
            return {
              id: point.id,
              lat: place.geometry.location.lat,
              lng: place.geometry.location.lng
            };
          }
        }
      } catch (e) {
        console.error(`Geocoding error for ${point.id}:`, e);
      }
      return null;
    };

    // Run geocoding in parallel batches
    const locationsMap = {};
    const BATCH_SIZE = 5;
    for (let i = 0; i < pointsToGeocode.length; i += BATCH_SIZE) {
      const batch = pointsToGeocode.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(batch.map(geocodeAddress));
      results.forEach(res => {
        if (res) locationsMap[res.id] = res;
      });
    }

    // 5. בניית ה-URL לגוגל עם קואורדינטות
    const getLocParam = (branch) => {
      const loc = locationsMap[branch.branch_id];
      if (loc && loc.lat && loc.lng) {
        return `${loc.lat},${loc.lng}`;
      }
      // Fallback if geocoding failed completely
      return `${branch.address}, ${branch.city}`;
    };

    const waypointsParams = waypointsList.map(b => getLocParam(b));
    
    let destParam = destination;
    if (destinationBranch) {
      destParam = getLocParam(destinationBranch);
    }

    const googleUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destParam)}&waypoints=optimize:true|${waypointsParams.map(encodeURIComponent).join('|')}&mode=driving&language=he&key=${apiKey}`;

    // 6. קריאה לגוגל
    const googleRes = await fetch(googleUrl);
    const googleData = await googleRes.json();

    if (googleData.status !== "OK") {
      return new Response(JSON.stringify({ 
        error: "Google Maps API Error", 
        details: googleData.error_message || googleData.status 
      }), { status: 400 });
    }

    const route = googleData.routes[0];
    const legs = route.legs;
    const waypointOrder = route.waypoint_order;

    // 7. בניית המסלול הסופי
    const optimizedStops = [];
    let totalDistance = 0;
    let totalDuration = 0;
    let totalBoxes = 0;
    const mapStops = [];

    // Add waypoints in optimized order
    for (let i = 0; i < waypointOrder.length; i++) {
      const originalIndex = waypointOrder[i];
      const branch = waypointsList[originalIndex];
      const leg = legs[i]; // Leg i goes to waypoint i+1 (in optimized order)

      totalDistance += (leg.distance?.value || 0) / 1000;
      totalDuration += (leg.duration?.value || 0) / 60;
      totalBoxes += (branch.boxes_planned || 0);

      const loc = locationsMap[branch.branch_id];
      // Use Google's end_location if our geocoding missing, or verify
      const lat = loc ? loc.lat : leg.end_location.lat;
      const lng = loc ? loc.lng : leg.end_location.lng;

      optimizedStops.push({
        stop_number: i + 1,
        customer_id: branch.customer_id,
        branch_id: branch.branch_id,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: leg.end_address, // Use address from Google for consistency
        latitude: lat,
        longitude: lng,
        distance_km: Math.round((leg.distance?.value || 0) / 1000 * 10) / 10,
        duration_traffic_minutes: Math.round((leg.duration?.value || 0) / 60),
        status: "ממתין",
        phone: branch.phone,
        region: branch.region,
        city: branch.city,
        boxes_planned: branch.boxes_planned,
        _uid: Math.random().toString(36).substr(2, 9)
      });

      mapStops.push({
        stop_number: i + 1,
        latitude: lat,
        longitude: lng,
        address: leg.end_address,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name
      });
    }

    // Add Destination
    if (destinationBranch) {
      const lastLeg = legs[legs.length - 1];
      totalDistance += (lastLeg.distance?.value || 0) / 1000;
      totalDuration += (lastLeg.duration?.value || 0) / 60;
      totalBoxes += (destinationBranch.boxes_planned || 0);

      const loc = locationsMap[destinationBranch.branch_id];
      const lat = loc ? loc.lat : lastLeg.end_location.lat;
      const lng = loc ? loc.lng : lastLeg.end_location.lng;

      const stopNum = optimizedStops.length + 1;

      optimizedStops.push({
        stop_number: stopNum,
        customer_id: destinationBranch.customer_id,
        branch_id: destinationBranch.branch_id,
        customer_name: destinationBranch.customer_name,
        branch_name: destinationBranch.branch_name,
        address: lastLeg.end_address,
        latitude: lat,
        longitude: lng,
        distance_km: Math.round((lastLeg.distance?.value || 0) / 1000 * 10) / 10,
        duration_traffic_minutes: Math.round((lastLeg.duration?.value || 0) / 60),
        status: "ממתין",
        phone: destinationBranch.phone,
        region: destinationBranch.region,
        city: destinationBranch.city,
        boxes_planned: destinationBranch.boxes_planned,
        _uid: Math.random().toString(36).substr(2, 9)
      });

      mapStops.push({
        stop_number: stopNum,
        latitude: lat,
        longitude: lng,
        address: lastLeg.end_address,
        customer_name: destinationBranch.customer_name,
        branch_name: destinationBranch.branch_name
      });
    } else {
      // If destination was just a string location, we add the last leg stats
      const lastLeg = legs[legs.length - 1];
      totalDistance += (lastLeg.distance?.value || 0) / 1000;
      totalDuration += (lastLeg.duration?.value || 0) / 60;
    }

    const routeName = `מסלול חכם - ${driverName} - ${selected_date || new Date().toISOString().split('T')[0]}`;
    
    const newRoute = await base44.asServiceRole.entities.Route.create({
      route_name: routeName,
      route_date: selected_date || new Date().toISOString().split('T')[0],
      driver_id: driver_id,
      driver_name: driverName,
      loading_point: origin,
      stops: optimizedStops,
      boxes_loaded: totalBoxes,
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDuration),
      status: "מתוכנן",
      optimization_score: 100,
      created_date: new Date().toISOString()
    });

    await base44.asServiceRole.entities.RouteMapData.create({
      route_id: newRoute.id,
      overview_polyline: route.overview_polyline?.points || "",
      stops: mapStops,
      center_lat: mapStops.length > 0 ? mapStops[0].latitude : 32.0,
      center_lng: mapStops.length > 0 ? mapStops[0].longitude : 34.8,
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