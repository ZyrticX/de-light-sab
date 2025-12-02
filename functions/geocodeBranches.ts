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

    // Process in batches to be nice to the API
    const BATCH_SIZE = 10;
    const results = {};
    
    // Helper function to geocode a single address
    const geocodeAddress = async (branch) => {
      const cleanAddress = (branch.address || '').trim();
      const cleanCity = (branch.city || '').trim();
      
      if (!cleanAddress && !cleanCity) return null;

      let result = null;

      // Strategy 1: Full Address (Address + City)
      if (cleanAddress && cleanCity) {
          // Add 'Israel' to context, and try to be specific
          const fullQuery = `${cleanAddress}, ${cleanCity}, Israel`;
          const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(fullQuery)}&key=${apiKey}&language=he`;
          
          try {
             const response = await fetch(url);
             const data = await response.json();
             
             if (data.status === 'OK' && data.results && data.results.length > 0) {
                 const res = data.results[0];
                 // Check if it actually found the city we asked for (fuzzy match)
                 const foundAddress = res.formatted_address || '';
                 if (foundAddress.includes(cleanCity) || foundAddress.includes(cleanAddress)) {
                     result = {
                         id: branch.id,
                         lat: res.geometry.location.lat,
                         lng: res.geometry.location.lng,
                         formatted_address: res.formatted_address,
                         precision: ['ROOFTOP', 'RANGE_INTERPOLATED'].includes(res.geometry.location_type) ? 'exact' : 'approximate',
                         location_type: res.geometry.location_type
                     };
                 }
             }
          } catch(e) { console.error(`Error geocoding full address for ${branch.id}:`, e); }
      }

      // Strategy 2: City Only (Fallback if full address failed or didn't return good result)
      if (!result && cleanCity) {
          const cityQuery = `${cleanCity}, Israel`;
          const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cityQuery)}&key=${apiKey}&language=he`;
          
          try {
             const response = await fetch(url);
             const data = await response.json();
             if (data.status === 'OK' && data.results && data.results.length > 0) {
                 const res = data.results[0];
                 result = {
                     id: branch.id,
                     lat: res.geometry.location.lat,
                     lng: res.geometry.location.lng,
                     formatted_address: res.formatted_address,
                     precision: 'city',
                     location_type: res.geometry.location_type
                 };
             }
          } catch(e) { console.error(`Error geocoding city for ${branch.id}:`, e); }
      }
      
      return result;
    };

    // Execute batches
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