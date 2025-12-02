import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

export default async function handler(req) {
  const base44 = createClientFromRequest(req);
  
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    const { branches } = await req.json();
    
    if (!branches || !Array.isArray(branches)) {
      return new Response(JSON.stringify({ error: 'Invalid branches data' }), { status: 400 });
    }

    const apiKey = Deno.env.get('GOOGLE_DIRECTIONS_API_KEY');
    if (!apiKey) {
      throw new Error('Missing Google API Key');
    }

    const BATCH_SIZE = 5; // Reduced batch size for heavier API calls
    const results = {};
    
    const geocodeAddress = async (branch) => {
      const cleanAddress = (branch.address || '').trim();
      const cleanCity = (branch.city || '').trim();
      
      // Construct the best possible search query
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

      // 1. Try Standard Geocoding API First (Cheaper & Faster)
      try {
        const geoUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(searchQuery + ', Israel')}&key=${apiKey}&language=he`;
        const geoRes = await fetch(geoUrl);
        const geoData = await geoRes.json();

        if (geoData.status === 'OK' && geoData.results?.length > 0) {
          const res = geoData.results[0];
          const isPrecise = ['ROOFTOP', 'RANGE_INTERPOLATED', 'GEOMETRIC_CENTER'].includes(res.geometry.location_type);
          
          // If we got a precise result, or at least a result that matches our city expectation
          if (isPrecise || (cleanCity && res.formatted_address.includes(cleanCity))) {
             return {
               id: branch.id,
               lat: res.geometry.location.lat,
               lng: res.geometry.location.lng,
               formatted_address: res.formatted_address,
               precision: isPrecise ? 'exact' : 'approximate',
               source: 'geocoding'
             };
          }
        }
      } catch (e) {
        console.error(`Geocoding error for ${branch.id}:`, e);
      }

      // 2. Fallback to Places Text Search API (More powerful, finds businesses/landmarks)
      // Only if we have a specific address to look for (not just city)
      if (cleanAddress) {
        try {
          // Bias towards Israel
          const placesUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(searchQuery)}&region=IL&language=he&key=${apiKey}`;
          const placesRes = await fetch(placesUrl);
          const placesData = await placesRes.json();

          if (placesData.status === 'OK' && placesData.results?.length > 0) {
            // Take the first result which is usually the best match
            const place = placesData.results[0];
            return {
              id: branch.id,
              lat: place.geometry.location.lat,
              lng: place.geometry.location.lng,
              formatted_address: place.formatted_address,
              precision: 'exact', // Places search usually returns the exact spot of the business/place
              source: 'places'
            };
          }
        } catch (e) {
          console.error(`Places search error for ${branch.id}:`, e);
        }
      }

      // 3. Last Resort: City Center Geocoding
      if (cleanCity) {
         try {
            const cityUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cleanCity + ', Israel')}&key=${apiKey}&language=he`;
            const cityRes = await fetch(cityUrl);
            const cityData = await cityRes.json();
            
            if (cityData.status === 'OK' && cityData.results?.length > 0) {
                const res = cityData.results[0];
                return {
                   id: branch.id,
                   lat: res.geometry.location.lat,
                   lng: res.geometry.location.lng,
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
          results[res.id] = res;
        }
      });
    }

    return new Response(JSON.stringify({ success: true, locations: results }), {
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
}