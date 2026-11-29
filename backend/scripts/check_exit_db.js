const { Sequelize } = require('sequelize');

async function check() {
  const sequelize = new Sequelize('nib_insurance', 'root', '', { host: 'localhost', dialect: 'mysql', logging: false });
  try {
    const [reqs] = await sequelize.query('SELECT * FROM exit_requests LIMIT 10');
    console.log('exit_requests:', reqs);

    const [notices] = await sequelize.query('SELECT * FROM notice_periods LIMIT 10');
    console.log('notice_periods count:', notices.length, notices[0]);

    const [nodues] = await sequelize.query('SELECT * FROM no_dues LIMIT 10');
    console.log('no_dues count:', nodues.length, nodues[0]);

    const [fnf] = await sequelize.query('SELECT * FROM fnf_settlements LIMIT 10');
    console.log('fnf_settlements count:', fnf.length, fnf[0]);

    const [clearances] = await sequelize.query('SELECT * FROM exit_clearances LIMIT 10');
    console.log('exit_clearances count:', clearances.length);
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await sequelize.close();
  }
}
check();
