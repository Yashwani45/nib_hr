const mysql = require('./backend/node_modules/mysql2/promise');
require('./backend/node_modules/dotenv').config({ path: './backend/.env' });

async function run() {
  const dbs = ['nib_insurance', 'yashtech', 'system_master_db'];

  for (const dbName of dbs) {
    try {
      const db = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: dbName
      });

      console.log(`\n=== Database: ${dbName} ===`);
      const [vstTables] = await db.query('SHOW TABLES LIKE "%visitor%"');
      console.log('Visitor tables:', vstTables.map(t => Object.values(t)[0]));

      for (const t of vstTables.map(t => Object.values(t)[0])) {
        const [cnt] = await db.query(`SELECT COUNT(*) as c FROM \`${t}\``);
        console.log(`Table ${t}: ${cnt[0].c} rows`);
      }

      await db.end();
    } catch(e) {
      console.log(`Database ${dbName} error:`, e.message);
    }
  }
}

run().catch(console.error);
