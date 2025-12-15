/**
 * Import BASE44 data to Supabase
 * Run with: node scripts/import-to-supabase.mjs
 */

const BASE44_APP_ID = '691cad42068e875bfcf8e2dd';
const BASE44_API_KEY = '0c4d4bdce07b4f639b8e7975a02ed640';
const BASE44_URL = `https://app.base44.com/api/apps/${BASE44_APP_ID}/entities`;

const SUPABASE_URL = 'https://mtntxvnfzmvflwfstnxk.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im10bnR4dm5mem12Zmx3ZnN0bnhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU3MTMwODksImV4cCI6MjA4MTI4OTA4OX0.U31RyKvBXxreI7Np_fJDzny5Kt6K68tRc3wZoNQWz7U';

// Cache for table columns
const tableColumnsCache = {};

async function getTableColumns(tableName) {
  if (tableColumnsCache[tableName]) {
    return tableColumnsCache[tableName];
  }
  
  // Get a single row to see what columns exist
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${tableName}?limit=0`, {
    method: 'GET',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Accept': 'application/json',
      'Prefer': 'return=representation'
    }
  });
  
  // Get columns from response headers or make OPTIONS request
  // For now, we'll use a predefined list based on what we know exists
  return null; // Will filter dynamically
}

// Fields to ALWAYS remove (BASE44 internal fields)
const ALWAYS_REMOVE = [
  'id', '_id', 'created_by', 'created_by_id', 'is_sample', '__v',
  'product_id', 'customer_id', 'driver_id', 'route_id', 'config_id'
];

async function fetchFromBase44(entityName) {
  console.log(`📥 Fetching ${entityName}...`);
  const response = await fetch(`${BASE44_URL}/${entityName}`, {
    headers: {
      'api_key': BASE44_API_KEY,
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    console.log(`   ❌ Error: ${response.status}`);
    return [];
  }
  
  const data = await response.json();
  const records = data.value || data || [];
  console.log(`   ✅ Found ${records.length} records`);
  return records;
}

function cleanRecord(record) {
  const cleaned = {};
  for (const [key, value] of Object.entries(record)) {
    if (!ALWAYS_REMOVE.includes(key)) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

async function insertToSupabase(tableName, records) {
  if (!records.length) return { success: 0, failed: 0 };
  
  console.log(`📤 Inserting ${records.length} to ${tableName}...`);
  
  // Try bulk insert first
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${tableName}`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation,resolution=ignore-duplicates'
    },
    body: JSON.stringify(records)
  });
  
  if (response.ok) {
    const result = await response.json();
    console.log(`   ✅ Inserted ${result.length} records`);
    return { success: result.length, failed: 0 };
  }
  
  const error = await response.text();
  console.log(`   ⚠️ Bulk failed: ${error.substring(0, 80)}...`);
  
  // Parse error to find invalid columns
  const columnMatch = error.match(/Could not find the '(\w+)' column/);
  if (columnMatch) {
    const badColumn = columnMatch[1];
    console.log(`   🔧 Removing column '${badColumn}' and retrying...`);
    
    // Remove the bad column from all records and retry
    const filteredRecords = records.map(r => {
      const { [badColumn]: _, ...rest } = r;
      return rest;
    });
    
    return await insertToSupabase(tableName, filteredRecords);
  }
  
  // If not a column issue, try one by one
  console.log(`   🔄 Trying individual inserts...`);
  let success = 0, failed = 0;
  
  for (const record of records) {
    const singleResponse = await fetch(`${SUPABASE_URL}/rest/v1/${tableName}`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(record)
    });
    
    if (singleResponse.ok) {
      success++;
    } else {
      failed++;
      if (failed <= 3) {
        const err = await singleResponse.text();
        console.log(`      ❌ ${err.substring(0, 100)}`);
      }
    }
  }
  
  console.log(`   📊 ${success} inserted, ${failed} failed`);
  return { success, failed };
}

async function migrateEntity(base44Name, supabaseTable) {
  const records = await fetchFromBase44(base44Name);
  if (records.length === 0) {
    return { success: 0, failed: 0 };
  }
  
  const cleanedRecords = records.map(cleanRecord);
  return await insertToSupabase(supabaseTable, cleanedRecords);
}

async function main() {
  console.log('🚀 Starting BASE44 → Supabase Migration (Smart Mode)\n');
  console.log('='.repeat(50));
  
  let totalSuccess = 0, totalFailed = 0;
  
  // Migration order (independent first, then dependent)
  const migrations = [
    // Phase 1: Independent entities
    ['Product', 'products'],
    ['Customer', 'customers'],
    ['Driver', 'drivers'],
    ['LoadingPoint', 'loading_points'],
    // Phase 2: Dependent entities
    ['Order', 'orders'],
    ['Route', 'routes'],
    ['PriceClosing', 'price_closings'],
    ['DriverWorkLog', 'driver_work_logs'],
    ['RouteMapData', 'route_map_data'],
    ['Purchase', 'purchases'],
    ['Wastage', 'wastage'],
    ['DriverPayment', 'driver_payments'],
  ];
  
  for (const [base44Name, supabaseTable] of migrations) {
    const result = await migrateEntity(base44Name, supabaseTable);
    totalSuccess += result.success;
    totalFailed += result.failed;
    console.log('');
  }
  
  // Summary
  console.log('='.repeat(50));
  console.log('📊 MIGRATION SUMMARY');
  console.log('='.repeat(50));
  console.log(`✅ Total inserted: ${totalSuccess}`);
  console.log(`❌ Total failed: ${totalFailed}`);
  console.log('\n✨ Migration complete!');
}

main().catch(console.error);
