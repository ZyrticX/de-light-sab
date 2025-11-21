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
      return Response.json({ 
        error: 'Google Directions API Key לא מוגדר. הוסף GOOGLE_DIRECTIONS_API_KEY למשתני סביבה.' 
      }, { status: 500 });
    }

    // Get driver info
    const driver = await base44.entities.Driver.filter({ id: driver_id });
    if (!driver || driver.length === 0) {
      return Response.json({ error: 'נהג לא נמצא' }, { status: 404 });
    }

    // Use selected branches from request
    if (!selected_branches || selected_branches.length < 2) {
      return Response.json({ 
        error: 'צריך לבחור לפחות 2 סניפים לאופטימיזציה' 
      }, { status: 400 });
    }

    const branches = selected_branches;

    // Use origin_location or driver's loading point
    const origin = origin_location || driver[0].loading_point || 'תל אביב, ישראל';
    
    // Google API limit is 25 waypoints per request
    const MAX_WAYPOINTS = 25;
    let allStops = [];
    let totalDistance = 0;
    let totalDurationTraffic = 0;
    
    // If branches <= 25, process in one request
    if (branches.length <= MAX_WAYPOINTS) {
      const waypointsArray = branches.map(b => `${b.address}, ${b.city}`);
      const waypoints = waypointsArray.map(w => encodeURIComponent(w)).join('|');
      const destination = origin;
      
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&waypoints=optimize:true|${waypoints}&departure_time=now&traffic_model=best_guess&mode=driving&key=${apiKey}`;
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status !== 'OK') {
        await base44.asServiceRole.entities.Route.create({
          route_name: `שגיאה - ${new Date().toLocaleString('he-IL')}`,
          route_date: new Date().toISOString().split('T')[0],
          driver_id: driver_id,
          driver_name: driver[0].name,
          status: 'בוטל',
          notes: `שגיאת Google API: ${data.status} - ${data.error_message || 'Unknown error'}`
        });
        
        return Response.json({ 
          error: `Google Directions API error: ${data.status}`,
          details: data.error_message || 'Unknown error'
        }, { status: 400 });
      }

      const route = data.routes[0];
      const legs = route.legs;
      const waypointOrder = route.waypoint_order || [];
      
      allStops = legs.map((leg, index) => {
        const distanceKm = leg.distance.value / 1000;
        const durationTrafficMin = leg.duration_in_traffic ? leg.duration_in_traffic.value / 60 : leg.duration.value / 60;
        
        totalDistance += distanceKm;
        totalDurationTraffic += durationTrafficMin;
        
        const branchIndex = index < waypointOrder.length ? waypointOrder[index] : index;
        const branch = branches[branchIndex] || branches[index] || {};
        
        return {
          stop_number: index + 1,
          customer_name: branch.customer_name || 'לא ידוע',
          branch_name: branch.branch_name || leg.end_address,
          address: leg.end_address,
          distance_km: Math.round(distanceKm * 10) / 10,
          duration_minutes: Math.round(leg.duration.value / 60),
          duration_traffic_minutes: Math.round(durationTrafficMin),
          status: 'ממתין',
          boxes_planned: 0,
          phone: branch.phone || ''
        };
      });
    } else {
      // Split into chunks of MAX_WAYPOINTS for routes > 25 branches
      const chunks = [];
      for (let i = 0; i < branches.length; i += MAX_WAYPOINTS) {
        chunks.push(branches.slice(i, i + MAX_WAYPOINTS));
      }
      
      let currentOrigin = origin;
      
      for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
        const chunk = chunks[chunkIndex];
        const isLastChunk = chunkIndex === chunks.length - 1;
        
        const waypointsArray = chunk.map(b => `${b.address}, ${b.city}`);
        const waypoints = waypointsArray.map(w => encodeURIComponent(w)).join('|');
        const destination = isLastChunk ? origin : `${chunk[chunk.length - 1].address}, ${chunk[chunk.length - 1].city}`;
        
        const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(currentOrigin)}&destination=${encodeURIComponent(destination)}&waypoints=optimize:true|${waypoints}&departure_time=now&traffic_model=best_guess&mode=driving&key=${apiKey}`;
        
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.status !== 'OK') {
          await base44.asServiceRole.entities.Route.create({
            route_name: `שגיאה - ${new Date().toLocaleString('he-IL')}`,
            route_date: new Date().toISOString().split('T')[0],
            driver_id: driver_id,
            driver_name: driver[0].name,
            status: 'בוטל',
            notes: `שגיאת Google API בחלק ${chunkIndex + 1}: ${data.status} - ${data.error_message || 'Unknown error'}`
          });
          
          return Response.json({ 
            error: `Google Directions API error in chunk ${chunkIndex + 1}: ${data.status}`,
            details: data.error_message || 'Unknown error'
          }, { status: 400 });
        }

        const route = data.routes[0];
        const legs = route.legs;
        const waypointOrder = route.waypoint_order || [];
        
        const chunkStops = legs.map((leg, index) => {
          const distanceKm = leg.distance.value / 1000;
          const durationTrafficMin = leg.duration_in_traffic ? leg.duration_in_traffic.value / 60 : leg.duration.value / 60;
          
          totalDistance += distanceKm;
          totalDurationTraffic += durationTrafficMin;
          
          const branchIndex = index < waypointOrder.length ? waypointOrder[index] : index;
          const branch = chunk[branchIndex] || chunk[index] || {};
          
          return {
            stop_number: allStops.length + index + 1,
            customer_name: branch.customer_name || 'לא ידוע',
            branch_name: branch.branch_name || leg.end_address,
            address: leg.end_address,
            distance_km: Math.round(distanceKm * 10) / 10,
            duration_minutes: Math.round(leg.duration.value / 60),
            duration_traffic_minutes: Math.round(durationTrafficMin),
            status: 'ממתין',
            boxes_planned: 0,
            phone: branch.phone || ''
          };
        });
        
        allStops = allStops.concat(chunkStops);
        
        // Update origin for next chunk
        if (!isLastChunk && chunkStops.length > 0) {
          currentOrigin = chunkStops[chunkStops.length - 1].address;
        }
      }
    }
    
    const stops = allStops;
    
    // Create optimized route in database
    const routeResult = await base44.asServiceRole.entities.Route.create({
      route_name: `מסלול אופטימלי - ${driver[0].name} - ${new Date().toLocaleDateString('he-IL')}`,
      route_date: selected_date || new Date().toISOString().split('T')[0],
      driver_id: driver_id,
      driver_name: driver[0].name,
      loading_point: origin,
      vehicle_capacity: driver[0].max_capacity || 0,
      stops: stops,
      status: 'מתוכנן',
      total_distance: Math.round(totalDistance * 10) / 10,
      estimated_duration: Math.round(totalDurationTraffic),
      optimization_score: 95
    });
    
    return Response.json({
      success: true,
      route: routeResult,
      summary: {
        total_distance_km: Math.round(totalDistance * 10) / 10,
        total_duration_minutes: Math.round(totalDurationTraffic),
        stops_count: stops.length,
        stops: stops,
        optimized_order: stops.map(s => s.branch_name)
      }
    });
    
  } catch (error) {
    console.error('Error:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});