import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  // Handle CORS preflight request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { stops, vehicle_mode = "truck" } = await req.json();
    
    if (!stops || stops.length < 2) {
      return new Response(JSON.stringify({ error: 'At least 2 stops required' }), { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const apiKey = Deno.env.get('GOOGLE_DIRECTIONS_API_KEY');
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Google API key not configured' }), { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const isTruck = vehicle_mode === "truck";
    
    // Build waypoints from stops (excluding first and last)
    const origin = `${stops[0].latitude},${stops[0].longitude}`;
    const destination = `${stops[stops.length - 1].latitude},${stops[stops.length - 1].longitude}`;
    
    let waypointsParam = '';
    if (stops.length > 2) {
      const waypoints = stops.slice(1, -1).map((s: any) => `${s.latitude},${s.longitude}`);
      waypointsParam = `&waypoints=${waypoints.join('|')}`;
    }

    // Add traffic-aware routing with departure_time=now
    // For trucks: avoid ferries, request traffic data
    const avoidParam = isTruck ? "&avoid=ferries" : "";
    const trafficParam = "&departure_time=now&traffic_model=best_guess";

    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}${waypointsParam}${avoidParam}${trafficParam}&key=${apiKey}&language=he`;
    
    console.log(`Fetching route for ${stops.length} stops. Vehicle mode: ${vehicle_mode}`);
    
    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK') {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Google API error: ${data.status}`,
        details: data.error_message 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Extract polyline from the route
    const polyline = data.routes[0]?.overview_polyline?.points || '';
    
    // Time multiplier for trucks (slower on some roads, loading/unloading considerations)
    const timeMultiplier = isTruck ? 1.15 : 1.0;
    
    // Extract leg information for each segment
    // Use duration_in_traffic when available for more accurate times
    const legs = data.routes[0]?.legs?.map((leg: any, index: number) => {
      // Prefer duration_in_traffic over duration for accuracy
      const durationSeconds = leg.duration_in_traffic?.value || leg.duration.value;
      const adjustedDuration = Math.round((durationSeconds / 60) * timeMultiplier);
      
      return {
        stop_number: index + 1,
        distance_km: Math.round(leg.distance.value / 1000 * 10) / 10,
        duration_minutes: adjustedDuration
      };
    }) || [];

    // Calculate totals using traffic-aware duration when available
    const totalDistanceMeters = data.routes[0]?.legs?.reduce((sum: number, leg: any) => sum + leg.distance.value, 0) || 0;
    const totalDurationSeconds = data.routes[0]?.legs?.reduce((sum: number, leg: any) => 
      sum + (leg.duration_in_traffic?.value || leg.duration.value), 0) || 0;
    
    const totalDurationMinutes = Math.round((totalDurationSeconds / 60) * timeMultiplier);

    return new Response(JSON.stringify({
      success: true,
      polyline,
      legs,
      total_distance_km: Math.round(totalDistanceMeters / 1000 * 10) / 10,
      total_duration_minutes: totalDurationMinutes,
      vehicle_mode: vehicle_mode,
      traffic_aware: true
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { 
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
