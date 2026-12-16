// backend/utils/departmentCascade.js
const { QueryTypes } = require('sequelize');

/**
 * Cascades a department rename across all related tenant tables that store
 * department name or department code/id references.
 */
async function cascadeDepartmentUpdate(db, { oldName, newName, oldCode, newCode, departmentId } = {}) {
  if (!db) return;

  const cleanOld = oldName ? String(oldName).trim() : '';
  const cleanNew = newName ? String(newName).trim() : '';

  if (!cleanOld || !cleanNew || cleanOld === cleanNew) {
    return;
  }

  const targets = [
    { table: 'employees', cols: ['department', 'departmentName', 'deptName'] },
    { table: 'employee_profile', cols: ['department', 'departmentName', 'deptName'] },
    { table: 'designations', cols: ['dept_name', 'deptName', 'department'] },
    { table: 'documents', cols: ['department'] },
    { table: 'daily_attendance', cols: ['department'] },
    { table: 'leave_requests', cols: ['department'] },
    { table: 'expense_claims', cols: ['department'] },
    { table: 'payroll_process', cols: ['department'] },
    { table: 'exit_requests', cols: ['department'] },
    { table: 'assets', cols: ['department'] },
    { table: 'job_requisition', cols: ['department'] },
    { table: 'job_postings', cols: ['department'] },
    { table: 'salary_structures', cols: ['department_name', 'department'] },
    { table: 'shift_assignment_history', cols: ['department'] },
    { table: 'biometric_logs', cols: ['department'] },
  ];

  for (const target of targets) {
    try {
      const [colRows] = await db.query(`SHOW COLUMNS FROM \`${target.table}\``).catch(() => [[]]);
      if (!colRows || colRows.length === 0) continue;
      const existingCols = new Set(colRows.map(c => c.Field));

      for (const col of target.cols) {
        if (existingCols.has(col)) {
          await db.query(
            `UPDATE \`${target.table}\` SET \`${col}\` = :newName WHERE LOWER(TRIM(\`${col}\`)) = LOWER(:oldName)`,
            { replacements: { newName: cleanNew, oldName: cleanOld } }
          ).catch(() => {});
        }
      }

      if (departmentId && existingCols.has('department_id')) {
        // Also ensure rows matching department_id get updated name
        for (const col of target.cols) {
          if (existingCols.has(col)) {
            await db.query(
              `UPDATE \`${target.table}\` SET \`${col}\` = :newName WHERE department_id = :deptId`,
              { replacements: { newName: cleanNew, deptId: departmentId } }
            ).catch(() => {});
          }
        }
      }
    } catch (e) {}
  }
}

module.exports = { cascadeDepartmentUpdate };
