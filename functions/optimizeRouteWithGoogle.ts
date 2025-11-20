import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { origin, destination, waypoints, route_name } = await req.json();
    
    const apiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
    
    if (!apiKey) {
      return Response.json({ 
        error: 'Google Maps API Key is not configured. Please add GOOGLE_MAPS_API_KEY to environment variables.' 
      }, { status: 500 });
    }

    // Build the waypoints string
    const waypointsStr = waypoints && waypoints.length > 0 
      ? `&waypoints=optimize:true|${waypoints.join('|')}`
      : '';
    
    // Call Google Directions API
    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}${waypointsStr}&departure_time=now&traffic_model=best_guess&key=${apiKey}`;
    
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.status !== 'OK') {
      return Response.json({ 
        error: `Google Directions API error: ${data.status}`,
        details: data.error_message || 'Unknown error'
      }, { status: 400 });
    }

    const route = data.routes[0];
    const legs = route.legs;
    
    // Calculate totals
    let totalDistance = 0;
    let totalDuration = 0;
    let totalDurationTraffic = 0;
    
    const processedLegs = legs.map((leg, index) => {
      const distanceKm = leg.distance.value / 1000;
      const durationMin = leg.duration.value / 60;
      const durationTrafficMin = leg.duration_in_traffic ? leg.duration_in_traffic.value / 60 : durationMin;
      
      totalDistance += distanceKm;
      totalDuration += durationMin;
      totalDurationTraffic += durationTrafficMin;
      
      return {
        stop_number: index + 1,
        start_address: leg.start_address,
        end_address: leg.end_address,
        distance_km: Math.round(distanceKm * 10) / 10,
        duration_minutes: Math.round(durationMin),
        duration_traffic_minutes: Math.round(durationTrafficMin)
      };
    });
    
    // Create route result in database
    const routeResult = await base44.entities.RouteResult.create({
      route_name: route_name || `מסלול ${new Date().toLocaleDateString('he-IL')}`,
      origin,
      destination,
      total_distance_km: Math.round(totalDistance * 10) / 10,
      total_duration_minutes: Math.round(totalDuration),
      total_duration_traffic_minutes: Math.round(totalDurationTraffic),
      legs: processedLegs,
      overview_polyline: route.overview_polyline.points,
      calculated_at: new Date().toISOString()
    });
    
    return Response.json({
      success: true,
      route_result: routeResult,
      optimized_waypoint_order: route.waypoint_order || []
    });
    
  } catch (error) {
    console.error('Error:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});