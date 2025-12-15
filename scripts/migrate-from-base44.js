/**
 * Migration Script: BASE44 to Supabase
 * This script fetches all data from BASE44 and imports it to Supabase
 */

import { createClient } from '@supabase/supabase-js';

// BASE44 Configuration
const BASE44_API_URL = 'https://app.base44.com/api/apps/691cad42068e875bfcf8e2dd/entities';
const BASE44_API_KEY = '0c4d4bdce07b4f639b8e7975a02ed640';

// Supabase Configuration
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://mtntxvnfzmvflwfstnxk.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Entity mapping: BASE44 name -> Supabase table name
const entityMapping = {
  'Product': 'products',
  'Customer': 'customers',
  'Order': 'orders',
  'Driver': 'drivers',
  'Route': 'routes',
  'Purchase': 'purchases',
  'Wastage': 'wastage',
  'LoadingPoint': 'loading_points',
  'PriceClosing': 'price_closings',
  'DriverPayment': 'driver_payments',
  'DriverWorkLog': 'driver_work_logs',
  'RouteMapData': 'route_map_data',
};

// Fields to exclude when migrating (BASE44 specific fields)
const excludeFields = ['created_by_id', 'created_by', 'is_sample', '__v'];

// Fetch data from BASE44
async function fetchFromBase44(entityName) {
  try {
    const response = await fetch(`${BASE44_API_URL}/${entityName}`, {
      headers: {
        'api_key': BASE44_API_KEY,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Failed to fetch ${entityName}: ${response.status}`);
    }
    
    const data = await response.json();
    console.log(`✓ Fetched ${data.length} ${entityName} records from BASE44`);
    return data;
  } catch (error) {
    console.error(`✗ Error fetching ${entityName}:`, error.message);
    return [];
  }
}

// Transform BASE44 data for Supabase
function transformData(records, entityName) {
  return records.map(record => {
    const transformed = {};
    
    for (const [key, value] of Object.entries(record)) {
      // Skip excluded fields
      if (excludeFields.includes(key)) continue;
      
      // Convert BASE44 id to Supabase format (keep as string, will be converted if needed)
      if (key === 'id') {
        // BASE44 uses MongoDB ObjectIDs, we'll generate new UUIDs
        // but keep a reference to the old ID
        transformed['base44_id'] = value;
        continue; // Let Supabase generate new UUID
      }
      
      // Convert date fields
      if (key === 'created_date' || key === 'updated_date') {
        transformed[key] = value ? new Date(value).toISOString() : new Date().toISOString();
        continue;
      }
      
      // Handle foreign keys (they reference BASE44 IDs)
      if (key.endsWith('_id') && value) {
        // Store the BASE44 ID reference - we'll need to update these after migration
        transformed[key] = null; // Will be updated in second pass
        transformed[`base44_${key}`] = value;
        continue;
      }
      
      transformed[key] = value;
    }
    
    return transformed;
  });
}

// Insert data into Supabase
async function insertToSupabase(tableName, records) {
  if (records.length === 0) {
    console.log(`  No records to insert for ${tableName}`);
    return { success: 0, errors: 0 };
  }
  
  let successCount = 0;
  let errorCount = 0;
  
  // Insert in batches of 100
  const batchSize = 100;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    
    const { data, error } = await supabase
      .from(tableName)
      .insert(batch)
      .select();
    
    if (error) {
      console.error(`  ✗ Error inserting batch to ${tableName}:`, error.message);
      errorCount += batch.length;
    } else {
      successCount += data.length;
    }
  }
  
  return { success: successCount, errors: errorCount };
}

// Add base44_id column to tables if not exists
async function addBase44IdColumn(tableName) {
  const { error } = await supabase.rpc('exec_sql', {
    sql: `ALTER TABLE ${tableName} ADD COLUMN IF NOT EXISTS base44_id TEXT;`
  });
  
  if (error && !error.message.includes('already exists')) {
    console.log(`  Note: Could not add base44_id column to ${tableName}`);
  }
}

// Main migration function
async function migrate() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('   BASE44 to Supabase Migration');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`BASE44 API: ${BASE44_API_URL}`);
  console.log(`Supabase: ${SUPABASE_URL}`);
  console.log('═══════════════════════════════════════════════════════════════\n');
  
  const results = {};
  
  for (const [base44Entity, supabaseTable] of Object.entries(entityMapping)) {
    console.log(`\n▶ Migrating ${base44Entity} → ${supabaseTable}`);
    
    // Fetch from BASE44
    const base44Data = await fetchFromBase44(base44Entity);
    
    if (base44Data.length === 0) {
      results[base44Entity] = { fetched: 0, inserted: 0, errors: 0 };
      continue;
    }
    
    // Transform data
    const transformedData = transformData(base44Data, base44Entity);
    console.log(`  Transformed ${transformedData.length} records`);
    
    // Insert to Supabase
    const { success, errors } = await insertToSupabase(supabaseTable, transformedData);
    console.log(`  ✓ Inserted: ${success}, ✗ Errors: ${errors}`);
    
    results[base44Entity] = { 
      fetched: base44Data.length, 
      inserted: success, 
      errors: errors 
    };
  }
  
  // Print summary
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('   Migration Summary');
  console.log('═══════════════════════════════════════════════════════════════');
  
  let totalFetched = 0, totalInserted = 0, totalErrors = 0;
  
  for (const [entity, stats] of Object.entries(results)) {
    const status = stats.errors === 0 ? '✓' : '⚠';
    console.log(`${status} ${entity}: ${stats.fetched} fetched, ${stats.inserted} inserted, ${stats.errors} errors`);
    totalFetched += stats.fetched;
    totalInserted += stats.inserted;
    totalErrors += stats.errors;
  }
  
  console.log('───────────────────────────────────────────────────────────────');
  console.log(`Total: ${totalFetched} fetched, ${totalInserted} inserted, ${totalErrors} errors`);
  console.log('═══════════════════════════════════════════════════════════════');
}

// Run migration
migrate().catch(console.error);
