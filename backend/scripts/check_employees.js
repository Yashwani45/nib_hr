const { Sequelize } = require('sequelize');

async function check() {
  const sequelize = new Sequelize('nib_insurance', 'root', '', { host: 'localhost', dialect: 'mysql', logging: false });
  try {
    const [employees] = await sequelize.query('SELECT id, employeeCode, employeeName, department, designation, officialEmail FROM employees LIMIT 15');
    console.log('Employees in nib_insurance:', employees);
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await sequelize.close();
  }
}
check();
