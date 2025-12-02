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
      const addressString = `${branch.address || ''}, ${branch.city || ''}, Israel`.trim();
      if (addressString === ', Israel') return null;

      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(addressString)}&key=${apiKey}&language=he`;
      
      try {
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.status === 'OK' && data.results && data.results.length > 0) {
          const location = data.results[0].geometry.location;
          return {
            id: branch.id,
            lat: location.lat,
            lng: location.lng,
            formatted_address: data.results[0].formatted_address
          };
        }
      } catch (e) {
        console.error(`Error geocoding ${addressString}:`, e);
      }
      return null;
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