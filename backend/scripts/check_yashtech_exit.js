const { Sequelize } = require('sequelize');

async function check() {
  const sequelize = new Sequelize('yashtech', 'root', '', { host: 'localhost', dialect: 'mysql', logging: false });
  try {
    const [tables] = await sequelize.query('SHOW TABLES');
    const tableNames = tables.map(t => Object.values(t)[0]);
    console.log('yashtech tables:', tableNames.filter(t => t.includes('exit') || t.includes('due') || t.includes('notice') || t.includes('fnf')));
    
    if (tableNames.includes('exit_requests')) {
      const [rows] = await sequelize.query('SELECT COUNT(*) as count FROM exit_requests');
      console.log('yashtech exit_requests count:', rows[0].count);
    }
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await sequelize.close();
  }
}
check();
