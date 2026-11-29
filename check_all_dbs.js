const mysql = require('./backend/node_modules/mysql2/promise');
require('./backend/node_modules/dotenv').config({ path: './backend/.env' });

async function run() {
  const dbs = ['nib_insurance', 'nib_insurance_alt', 'technovani', 'yashtech', 'system_master_db'];

  for (const dbName of dbs) {
    try {
      const db = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: dbName
      });

      const [tables] = await db.query('SHOW TABLES LIKE "asset_allocation"');
      if (tables.length > 0) {
        const [counts] = await db.query('SELECT status, COUNT(*) as cnt FROM asset_allocation GROUP BY status');
        const [total] = await db.query('SELECT COUNT(*) as total FROM asset_allocation');
        console.log(`Database ${dbName}: total=${total[0].total}`, counts);
      } else {
        console.log(`Database ${dbName}: No asset_allocation table`);
      }

      await db.end();
    } catch(e) {
      console.log(`Database ${dbName} error:`, e.message);
    }
  }
}
run().catch(console.error);
