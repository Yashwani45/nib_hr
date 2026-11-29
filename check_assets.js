const mysql = require('mysql2/promise');

async function check() {
  try {
    const conn = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'nib_insurance'
    });

    const [allocRows] = await conn.query('SELECT * FROM asset_allocation');
    console.log('=== asset_allocation count:', allocRows.length);
    console.log('Statuses in asset_allocation:', allocRows.map(r => ({ id: r.id, name: r.assetName || r.asset_name, status: r.status, emp: r.employee })));

    try {
      const [opRows] = await conn.query('SELECT * FROM assets');
      console.log('=== assets count:', opRows.length);
      console.log('Statuses in assets:', opRows.map(r => ({ id: r.id, name: r.asset_name, status: r.status })));
    } catch (e) {
      console.log('assets table error:', e.message);
    }

    await conn.end();
  } catch (err) {
    console.error('Error:', err.message);
  }
}

check();
