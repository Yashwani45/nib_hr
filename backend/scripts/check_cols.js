const { Sequelize } = require('sequelize');

async function checkCols() {
  for (const db of ['nib_insurance', 'yashtech']) {
    const s = new Sequelize(db, 'root', '', { host: 'localhost', dialect: 'mysql', logging: false });
    console.log(`\n=== ${db} schemas ===`);
    try {
      const [c1] = await s.query('DESCRIBE exit_clearances');
      console.log('exit_clearances:', c1.map(c => c.Field));
      const [c2] = await s.query('DESCRIBE no_dues');
      console.log('no_dues:', c2.map(c => c.Field));
      const [c3] = await s.query('DESCRIBE notice_periods');
      console.log('notice_periods:', c3.map(c => c.Field));
    } catch (e) {
      console.log(e.message);
    }
    await s.close();
  }
}
checkCols();
