import https from 'https';

const entities = ['Product', 'Customer', 'Order', 'Driver', 'Route', 'Purchase', 'Wastage', 'LoadingPoint', 'PriceClosing', 'DriverPayment', 'DriverWorkLog', 'RouteMapData'];

async function fetchEntity(name) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'app.base44.com',
      path: '/api/apps/691cad42068e875bfcf8e2dd/entities/' + name,
      headers: {
        'api_key': '0c4d4bdce07b4f639b8e7975a02ed640',
        'Content-Type': 'application/json'
      }
    };
    
    https.get(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ name, count: Array.isArray(parsed) ? parsed.length : 0, data: parsed });
        } catch(e) {
          resolve({ name, count: 0, error: e.message });
        }
      });
    }).on('error', reject);
  });
}

(async () => {
  console.log('═══════════════════════════════════════════════');
  console.log('   Fetching data from BASE44');
  console.log('═══════════════════════════════════════════════\n');
  
  const allData = {};
  
  for (const entity of entities) {
    const result = await fetchEntity(entity);
    console.log(`${entity}: ${result.count} records`);
    allData[entity] = result.data || [];
  }
  
  console.log('\n═══════════════════════════════════════════════');
  console.log('   Sample Data');
  console.log('═══════════════════════════════════════════════\n');
  
  // Show sample of each entity with data
  for (const [entity, data] of Object.entries(allData)) {
    if (data.length > 0) {
      console.log(`\n--- ${entity} (${data.length} records) ---`);
      console.log(JSON.stringify(data[0], null, 2));
    }
  }
})();
