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

    const BATCH_SIZE = 10;
    const results = {};
    
    const geocodeAddress = async (branch) => {
      const cleanAddress = (branch.address || '').trim();
      const cleanCity = (branch.city || '').trim();
      
      if (!cleanCity) {
         // If no city, we can't do the "city first" strategy properly.
         // Just try address if it exists.
         if (!cleanAddress) return null;
         const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cleanAddress)}&components=country:IL&key=${apiKey}&language=he`;
         try {
            const response = await fetch(url);
            const data = await response.json();
            if (data.status === 'OK' && data.results?.[0]) {
                const res = data.results[0];
                return {
                     id: branch.id,
                     lat: res.geometry.location.lat,
                     lng: res.geometry.location.lng,
                     formatted_address: res.formatted_address,
                     precision: 'approximate', // without city we can't be sure
                     location_type: res.geometry.location_type
                 };
            }
         } catch(e) { console.error(e); }
         return null;
      }

      // Strategy: Component Filtering
      // strict match for locality (city) and country (Israel)
      // address is passed as main query
      
      const query = cleanAddress || cleanCity; // if address is empty, just search city
      
      // We construct components string. 
      // locality:city
      // country:IL
      // If address exists, we pass it in 'address' param, and restrict to city via components.
      
      let url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&components=locality:${encodeURIComponent(cleanCity)}|country:IL&key=${apiKey}&language=he`;
      
      try {
        let response = await fetch(url);
        let data = await response.json();
        
        // If Zero Results and we had an address, try relaxing: just search address + city string without strict component (sometimes component filtering is too strict for mismatched spellings)
        if (data.status === 'ZERO_RESULTS' && cleanAddress) {
             const fallbackQuery = `${cleanAddress}, ${cleanCity}`;
             const fallbackUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(fallbackQuery)}&components=country:IL&key=${apiKey}&language=he`;
             response = await fetch(fallbackUrl);
             data = await response.json();
        }

        // If still zero results, try just the city (fallback to city center)
        if ((data.status === 'ZERO_RESULTS' || !data.results?.length) && cleanAddress) {
             const cityUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cleanCity)}&components=country:IL&key=${apiKey}&language=he`;
             response = await fetch(cityUrl);
             data = await response.json();
             if (data.status === 'OK' && data.results?.[0]) {
                 const res = data.results[0];
                 return {
                     id: branch.id,
                     lat: res.geometry.location.lat,
                     lng: res.geometry.location.lng,
                     formatted_address: res.formatted_address,
                     precision: 'city',
                     location_type: res.geometry.location_type
                 };
             }
        }

        if (data.status === 'OK' && data.results && data.results.length > 0) {
          const res = data.results[0];
          
          // Check if result is actually precise
          const isPrecise = ['ROOFTOP', 'RANGE_INTERPOLATED'].includes(res.geometry.location_type);
          const isCityLevel = res.types.includes('locality') || res.types.includes('administrative_area_level_1');
          
          return {
            id: branch.id,
            lat: res.geometry.location.lat,
            lng: res.geometry.location.lng,
            formatted_address: res.formatted_address,
            precision: isPrecise ? 'exact' : (isCityLevel ? 'city' : 'approximate'),
            location_type: res.geometry.location_type
          };
        }
      } catch (e) {
        console.error(`Geocode error for ${branch.id}:`, e);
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