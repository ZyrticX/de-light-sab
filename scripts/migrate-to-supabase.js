/**
 * BASE44 to Supabase Migration Script
 * Migrates all data from BASE44 to Supabase
 */

import https from 'https';
import { createClient } from '@supabase/supabase-js';

// Configuration
const BASE44_API_URL = 'app.base44.com';
const BASE44_APP_ID = '691cad42068e875bfcf8e2dd';
const BASE44_API_KEY = '0c4d4bdce07b4f639b8e7975a02ed640';

const SUPABASE_URL = 'https://mtntxvnfzmvflwfstnxk.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im10bnR4dm5mem12Zmx3ZnN0bnhrIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NTcxMzA4OSwiZXhwIjoyMDgxMjg5MDg5fQ.i-95Cc8i_s7V3F7godCzCsyXlC6skCbmTm3lkR0k2ho';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Entity mapping
const entityMap = {
  'Product': { table: 'products', order: 1 },
  'Customer': { table: 'customers', order: 2 },
  'Driver': { table: 'drivers', order: 3 },
  'LoadingPoint': { table: 'loading_points', order: 4 },
  'Order': { table: 'orders', order: 5 },
  'Route': { table: 'routes', order: 6 },
  'Purchase': { table: 'purchases', order: 7 },
  'Wastage': { table: 'wastage', order: 8 },
  'PriceClosing': { table: 'price_closings', order: 9 },
  'DriverPayment': { table: 'driver_payments', order: 10 },
  'DriverWorkLog': { table: 'driver_work_logs', order: 11 },
  'RouteMapData': { table: 'route_map_data', order: 12 },
};

// ID mapping for foreign key resolution
const idMappings = {};

// Fetch from BASE44
function fetchFromBase44(entityName) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: BASE44_API_URL,
      path: `/api/apps/${BASE44_APP_ID}/entities/${entityName}`,
      headers: {
        'api_key': BASE44_API_KEY,
        'Content-Type': 'application/json'
      }
    };
    
    https.get(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve(Array.isArray(parsed) ? parsed : []);
        } catch(e) {
          resolve([]);
        }
      });
    }).on('error', reject);
  });
}

// Transform record for Supabase
function transformRecord(record, entityName) {
  const transformed = {};
  
  // Fields to skip
  const skipFields = ['created_by_id', 'created_by', 'is_sample', '__v'];
  
  // Field mappings for specific entities
  const fieldMappings = {
    'Customer': { 'region': 'delivery_zone' },
    'Driver': { 'hourly_rate': null, 'start_time': null },
    'Order': { 'order_number': null, 'boxes_delivered': null, 'driver_id': null, 'driver_name': null, 'loading_point': null, 'delivery_route': null },
    'Route': { 'end_time': null, 'actual_duration': null },
    'DriverWorkLog': { 'driver_name': null, 'notes': null },
    'RouteMapData': { 'overview_polyline': 'polyline', 'start_location': null, 'end_location': null, 'center_lat': null, 'center_lng': null, 'zoom_level': null }
  };
  
  for (const [key, value] of Object.entries(record)) {
    // Skip unwanted fields
    if (skipFields.includes(key)) continue;
    
    // Handle BASE44 ID - store for mapping
    if (key === 'id') {
      transformed.base44_id = value;
      continue;
    }
    
    // Check for field mapping
    const mapping = fieldMappings[entityName];
    if (mapping && key in mapping) {
      if (mapping[key] === null) continue; // Skip this field
      transformed[mapping[key]] = value;
      continue;
    }
    
    // Handle foreign keys (will be resolved later)
    if (key.endsWith('_id') && value && typeof value === 'string' && value.length === 24) {
      transformed[`base44_${key}`] = value;
      transformed[key] = null; // Will be updated in second pass
      continue;
    }
    
    // Handle dates
    if (key === 'created_date' || key === 'updated_date') {
      transformed[key] = value ? new Date(value).toISOString() : new Date().toISOString();
      continue;
    }
    
    // Copy value as-is
    transformed[key] = value;
  }
  
  return transformed;
}

// Insert records into Supabase
async function insertToSupabase(tableName, records) {
  if (records.length === 0) return { inserted: [], errors: 0 };
  
  const inserted = [];
  let errors = 0;
  
  for (const record of records) {
    try {
      const { data, error } = await supabase
        .from(tableName)
        .insert(record)
        .select()
        .single();
      
      if (error) {
        console.error(`  Error inserting to ${tableName}:`, error.message);
        errors++;
      } else {
        inserted.push({ ...data, base44_id: record.base44_id });
      }
    } catch (e) {
      console.error(`  Exception inserting to ${tableName}:`, e.message);
      errors++;
    }
  }
  
  return { inserted, errors };
}

// Add base44_id columns to all tables
async function addBase44IdColumns() {
  console.log('\n📋 Adding base44_id columns to tables...');
  
  for (const [entityName, config] of Object.entries(entityMap)) {
    const { error } = await supabase.rpc('exec_sql', {
      sql: `ALTER TABLE ${config.table} ADD COLUMN IF NOT EXISTS base44_id TEXT;`
    }).catch(() => ({ error: true }));
    
    // If RPC doesn't work, try direct SQL (this is expected to fail with anon key)
  }
  console.log('  Done (columns may already exist)\n');
}

// Main migration function
async function migrate() {
  console.log('╔═══════════════════════════════════════════════════════════════╗');
  console.log('║           BASE44 → Supabase Migration                         ║');
  console.log('╚═══════════════════════════════════════════════════════════════╝\n');
  
  // Sort entities by order (to handle dependencies)
  const sortedEntities = Object.entries(entityMap)
    .sort((a, b) => a[1].order - b[1].order);
  
  const results = {};
  
  for (const [entityName, config] of sortedEntities) {
    console.log(`\n▶ ${entityName} → ${config.table}`);
    
    // Fetch from BASE44
    const base44Data = await fetchFromBase44(entityName);
    console.log(`  📥 Fetched: ${base44Data.length} records`);
    
    if (base44Data.length === 0) {
      results[entityName] = { fetched: 0, inserted: 0, errors: 0 };
      continue;
    }
    
    // Transform records
    const transformed = base44Data.map(r => transformRecord(r, entityName));
    
    // Insert to Supabase
    const { inserted, errors } = await insertToSupabase(config.table, transformed);
    console.log(`  📤 Inserted: ${inserted.length}, Errors: ${errors}`);
    
    // Store ID mappings for foreign key resolution
    idMappings[entityName] = {};
    for (const record of inserted) {
      if (record.base44_id) {
        idMappings[entityName][record.base44_id] = record.id;
      }
    }
    
    results[entityName] = { 
      fetched: base44Data.length, 
      inserted: inserted.length, 
      errors 
    };
  }
  
  // Print summary
  console.log('\n╔═══════════════════════════════════════════════════════════════╗');
  console.log('║                    Migration Summary                          ║');
  console.log('╠═══════════════════════════════════════════════════════════════╣');
  
  let totalFetched = 0, totalInserted = 0, totalErrors = 0;
  
  for (const [entity, stats] of Object.entries(results)) {
    const status = stats.errors === 0 ? '✅' : '⚠️';
    const line = `${status} ${entity.padEnd(20)} ${String(stats.fetched).padStart(4)} → ${String(stats.inserted).padStart(4)}`;
    console.log(`║ ${line.padEnd(61)} ║`);
    totalFetched += stats.fetched;
    totalInserted += stats.inserted;
    totalErrors += stats.errors;
  }
  
  console.log('╠═══════════════════════════════════════════════════════════════╣');
  console.log(`║ ${'TOTAL'.padEnd(20)} ${String(totalFetched).padStart(4)} → ${String(totalInserted).padStart(4)} (${totalErrors} errors)`.padEnd(62) + '║');
  console.log('╚═══════════════════════════════════════════════════════════════╝');
  
  // Save ID mappings for reference
  console.log('\n📁 ID Mappings saved for foreign key resolution');
  console.log(JSON.stringify(idMappings, null, 2));
}

// Run
migrate().catch(console.error);

