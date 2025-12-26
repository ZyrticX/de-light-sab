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

  const base44 = createClientFromRequest(req);
  
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { 
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  try {
    // Verify user is authenticated
    const user = await base44.auth.me();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized', details: 'User not authenticated' }), { 
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { branches } = await req.json();
    
    if (!branches || !Array.isArray(branches)) {
      return new Response(JSON.stringify({ error: 'Invalid branches data' }), { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const apiKey = Deno.env.get('GOOGLE_DIRECTIONS_API_KEY') || Deno.env.get('GOOGLE_ROUTE_OPTIMIZATION_API_KEY');
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'Missing Google API Key' }), { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const BATCH_SIZE = 5;
    const resultsArray: any[] = [];
    
    const geocodeAddress = async (branch: any) => {
      // If branch already has valid coordinates, return them directly
      if (branch.latitude && branch.longitude && 
          typeof branch.latitude === 'number' && 
          typeof branch.longitude === 'number') {
        return {
          id: branch.id,
          latitude: branch.latitude,
          longitude: branch.longitude,
          formatted_address: branch.address || '',
          precision: 'stored',
          source: 'database'
        };
      }

      const cleanAddress = (branch.address || '').trim();
      const cleanCity = (branch.city || '').trim();
      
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
               id: branch.id,
               latitude: res.geometry.location.lat,
               longitude: res.geometry.location.lng,
               formatted_address: res.formatted_address,
               precision: isPrecise ? 'exact' : 'approximate',
               source: 'geocoding'
             };
          }
        }
      } catch (e) {
        console.error(`Geocoding error for ${branch.id}:`, e);
      }

      if (cleanAddress) {
        try {
          const placesUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(searchQuery)}&region=IL&language=he&key=${apiKey}`;
          const placesRes = await fetch(placesUrl);
          const placesData = await placesRes.json();

          if (placesData.status === 'OK' && placesData.results?.length > 0) {
            const place = placesData.results[0];
            return {
              id: branch.id,
              latitude: place.geometry.location.lat,
              longitude: place.geometry.location.lng,
              formatted_address: place.formatted_address,
              precision: 'exact',
              source: 'places'
            };
          }
        } catch (e) {
          console.error(`Places search error for ${branch.id}:`, e);
        }
      }

      if (cleanCity) {
         try {
            const cityUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cleanCity + ', Israel')}&key=${apiKey}&language=he`;
            const cityRes = await fetch(cityUrl);
            const cityData = await cityRes.json();
            
            if (cityData.status === 'OK' && cityData.results?.length > 0) {
                const res = cityData.results[0];
                return {
                   id: branch.id,
                   latitude: res.geometry.location.lat,
                   longitude: res.geometry.location.lng,
                   formatted_address: res.formatted_address,
                   precision: 'city',
                   source: 'city_fallback'
                };
            }
         } catch(e) {}
      }
      
      return null;
    };

    for (let i = 0; i < branches.length; i += BATCH_SIZE) {
      const batch = branches.slice(i, i + BATCH_SIZE);
      const batchPromises = batch.map(geocodeAddress);
      const batchResults = await Promise.all(batchPromises);
      
      batchResults.forEach(res => {
        if (res) {
          resultsArray.push(res);
        }
      });
    }

    // Return results as array with latitude/longitude fields
    return new Response(JSON.stringify({ success: true, results: resultsArray }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Geocoding error:', error);
    return new Response(JSON.stringify({ error: error.message || 'Internal server error' }), { 
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
