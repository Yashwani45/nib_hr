const mysql = require('./backend/node_modules/mysql2/promise');
require('./backend/node_modules/dotenv').config({ path: './backend/.env' });

async function run() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'nib_insurance'
  });

  console.log('\n--- VISITOR PURPOSES ---');
  const [colsP] = await db.query('DESCRIBE visitor_purposes');
  console.log('Columns:', colsP.map(c => c.Field));
  const [purposes] = await db.query('SELECT * FROM visitor_purposes');
  console.log('Rows:', purposes);

  console.log('\n--- VISITOR CATEGORIES ---');
  const [colsC] = await db.query('DESCRIBE visitor_categories');
  console.log('Columns:', colsC.map(c => c.Field));
  const [categories] = await db.query('SELECT * FROM visitor_categories');
  console.log('Rows:', categories);

  console.log('\n--- VISITOR SETTINGS ---');
  const [colsS] = await db.query('DESCRIBE visitor_settings');
  console.log('Columns:', colsS.map(c => c.Field));
  const [settings] = await db.query('SELECT * FROM visitor_settings');
  console.log('Rows:', settings);

  await db.end();
}

run().catch(console.error);
