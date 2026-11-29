const { Sequelize } = require('sequelize');

async function check() {
  for (const dbName of ['nib_insurance', 'yashtech']) {
    const sequelize = new Sequelize(dbName, 'root', '', { host: 'localhost', dialect: 'mysql', logging: false });
    try {
      const [tables] = await sequelize.query('SHOW TABLES');
      const tableNames = tables.map(t => Object.values(t)[0]);
      console.log(`=== ${dbName} tables ===`);
      console.log('experience_letters:', tableNames.includes('experience_letters'));
      console.log('termination_letters:', tableNames.includes('termination_letters'));
    } catch (e) {
      console.log(dbName, 'error:', e.message);
    } finally {
      await sequelize.close();
    }
  }
}
check();
