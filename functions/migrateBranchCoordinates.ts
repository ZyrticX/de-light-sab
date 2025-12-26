import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/**
 * One-time Migration Edge Function: Geocode All Existing Branches
 * 
 * This function fetches all customers, geocodes each branch address,
 * and updates the branch JSON with latitude/longitude coordinates.
 * 
 * Call: POST /functions/v1/migrateBranchCoordinates
 * Body: { "dryRun": true } // Set to false to actually update the database
 */

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function geocodeAddress(apiKey: string, address: string, city: string) {
  const searchQuery = [address, city, 'Israel'].filter(Boolean).join(', ');
  
  // Try Geocoding API first
  const geoUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(searchQuery)}&key=${apiKey}&language=he`;
  
  try {
    const geoRes = await fetch(geoUrl);
    const geoData = await geoRes.json();
    
    if (geoData.status === 'OK' && geoData.results?.length > 0) {
      const result = geoData.results[0];
      const isPrecise = ['ROOFTOP', 'RANGE_INTERPOLATED', 'GEOMETRIC_CENTER'].includes(result.geometry.location_type);
      
      return {
        latitude: result.geometry.location.lat,
        longitude: result.geometry.location.lng,
        formatted_address: result.formatted_address,
        precision: isPrecise ? 'exact' : 'approximate',
        source: 'geocoding'
      };
    }
  } catch (e) {
    console.error(`Geocoding error for "${searchQuery}":`, e);
  }

  // Fallback to Places API
  const placesUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(searchQuery)}&region=IL&language=he&key=${apiKey}`;
  
  try {
    const placesRes = await fetch(placesUrl);
    const placesData = await placesRes.json();
    
    if (placesData.status === 'OK' && placesData.results?.length > 0) {
      const place = placesData.results[0];
      return {
        latitude: place.geometry.location.lat,
        longitude: place.geometry.location.lng,
        formatted_address: place.formatted_address,
        precision: 'exact',
        source: 'places'
      };
    }
  } catch (e) {
    console.error(`Places search error for "${searchQuery}":`, e);
  }

  // Final fallback: city-level
  if (city) {
    const cityUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(city + ', Israel')}&key=${apiKey}&language=he`;
    
    try {
      const cityRes = await fetch(cityUrl);
      const cityData = await cityRes.json();
      
      if (cityData.status === 'OK' && cityData.results?.length > 0) {
        const result = cityData.results[0];
        return {
          latitude: result.geometry.location.lat,
          longitude: result.geometry.location.lng,
          formatted_address: result.formatted_address,
          precision: 'city',
          source: 'city_fallback'
        };
      }
    } catch (e) {
      console.error(`City geocoding error for "${city}":`, e);
    }
  }

  return null;
}

Deno.serve(async (req) => {
  // Handle CORS preflight request
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { 
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { dryRun = true } = await req.json().catch(() => ({ dryRun: true }));

    const apiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY") || Deno.env.get("GOOGLE_ROUTE_OPTIMIZATION_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Missing Google API Key" }), { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`Starting migration (dryRun: ${dryRun})...`);

    // Fetch all customers
    const customers = await base44.entities.Customer.list();
    console.log(`Found ${customers.length} customers`);

    const results = {
      totalCustomers: customers.length,
      totalBranches: 0,
      alreadyHadCoords: 0,
      newlyGeocoded: 0,
      failed: 0,
      updatedCustomers: [],
      failedBranches: []
    };

    for (const customer of customers) {
      if (!customer.branches || customer.branches.length === 0) {
        continue;
      }

      let hasChanges = false;
      const updatedBranches = [];

      for (const branch of customer.branches) {
        results.totalBranches++;

        // Skip if already has coordinates
        if (branch.latitude && branch.longitude) {
          results.alreadyHadCoords++;
          updatedBranches.push(branch);
          continue;
        }

        // Geocode the address
        const coords = await geocodeAddress(apiKey, branch.address || '', branch.city || '');

        if (coords) {
          results.newlyGeocoded++;
          hasChanges = true;

          const updatedBranch = {
            ...branch,
            latitude: coords.latitude,
            longitude: coords.longitude,
            coordinates_source: coords.source,
            coordinates_precision: coords.precision
          };

          updatedBranches.push(updatedBranch);
          console.log(`✓ ${customer.name} / ${branch.branch_name || branch.address} - ${coords.precision}`);
        } else {
          results.failed++;
          updatedBranches.push(branch);
          results.failedBranches.push({
            customer: customer.name,
            branch: branch.branch_name || branch.address,
            address: branch.address,
            city: branch.city
          });
          console.log(`✗ ${customer.name} / ${branch.branch_name || branch.address} - FAILED`);
        }

        // Rate limiting: wait 150ms between API calls
        await delay(150);
      }

      // Update customer if there were changes
      if (hasChanges && !dryRun) {
        try {
          await base44.asServiceRole.entities.Customer.update(customer.id, {
            branches: updatedBranches
          });
          results.updatedCustomers.push(customer.name);
          console.log(`💾 Updated ${customer.name}`);
        } catch (e) {
          console.error(`Failed to update ${customer.name}:`, e);
        }
      }
    }

    console.log('Migration complete!');

    return new Response(JSON.stringify({
      success: true,
      dryRun,
      summary: {
        totalCustomers: results.totalCustomers,
        totalBranches: results.totalBranches,
        alreadyHadCoordinates: results.alreadyHadCoords,
        newlyGeocoded: results.newlyGeocoded,
        failed: results.failed,
        updatedCustomers: dryRun ? '(dry run - no updates)' : results.updatedCustomers.length
      },
      failedBranches: results.failedBranches
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error('Migration error:', err);
    return new Response(JSON.stringify({ error: err.message }), { 
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
