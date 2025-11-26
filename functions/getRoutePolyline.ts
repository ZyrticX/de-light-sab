import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { stops } = await req.json();
    
    if (!stops || stops.length < 2) {
      return Response.json({ error: 'At least 2 stops required' }, { status: 400 });
    }

    const apiKey = Deno.env.get('GOOGLE_DIRECTIONS_API_KEY');
    if (!apiKey) {
      return Response.json({ error: 'Google API key not configured' }, { status: 500 });
    }

    // Build waypoints from stops (excluding first and last)
    const origin = `${stops[0].latitude},${stops[0].longitude}`;
    const destination = `${stops[stops.length - 1].latitude},${stops[stops.length - 1].longitude}`;
    
    let waypointsParam = '';
    if (stops.length > 2) {
      const waypoints = stops.slice(1, -1).map(s => `${s.latitude},${s.longitude}`);
      waypointsParam = `&waypoints=${waypoints.join('|')}`;
    }

    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}${waypointsParam}&key=${apiKey}&language=he`;
    
    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK') {
      return Response.json({ 
        success: false, 
        error: `Google API error: ${data.status}`,
        details: data.error_message 
      });
    }

    // Extract polyline from the route
    const polyline = data.routes[0]?.overview_polyline?.points || '';
    
    // Extract leg information for each segment
    const legs = data.routes[0]?.legs?.map((leg, index) => ({
      stop_number: index + 1,
      distance_km: Math.round(leg.distance.value / 1000 * 10) / 10,
      duration_minutes: Math.round(leg.duration.value / 60)
    })) || [];

    return Response.json({
      success: true,
      polyline,
      legs,
      total_distance_km: Math.round(data.routes[0]?.legs?.reduce((sum, leg) => sum + leg.distance.value, 0) / 1000 * 10) / 10,
      total_duration_minutes: Math.round(data.routes[0]?.legs?.reduce((sum, leg) => sum + leg.duration.value, 0) / 60)
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});