const { Sequelize } = require('sequelize');

async function check() {
  const sequelize = new Sequelize('nib_insurance', 'root', '', { host: 'localhost', dialect: 'mysql', logging: false });
  try {
    const [cols] = await sequelize.query('DESCRIBE experience_letters');
    console.log('experience_letters cols:', cols.map(c => c.Field));
    const [rows] = await sequelize.query('SELECT COUNT(*) as count FROM experience_letters');
    console.log('experience_letters count:', rows[0].count);
  } catch (e) {
    console.log('error:', e.message);
  } finally {
    await sequelize.close();
  }
}
check();
