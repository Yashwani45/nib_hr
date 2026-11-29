// backend/controllers/core/rbac.controller.js
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');
const asyncHandler = require('../../utils/asyncHandler');
const { QueryTypes } = require('sequelize');

const MODULES_LIST = [
  'Company Profile',
  'Department Master',
  'Designation Master',
  'Branch Master',
  'Employee Management',
  'Attendance',
  'Leave Management',
  'Payroll',
  'Asset Management',
  'Expense Claims',
  'Exit Management',
  'Helpdesk',
  'Reports',
  'Dynamic Calendar',
  'Audit Logs',
  'Settings'
];

const ACTIONS_LIST = ['View', 'Create', 'Edit', 'Delete', 'Approve', 'Export'];

/**
 * Get Permission Matrix for a Role (Defaults to Company Admin / Admin)
 */
const getRolePermissions = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const roleName = req.query.role || 'Admin';

  // Fetch from roles table
  let roleRow = null;
  if (activeTenantDb) {
    const [roles] = await activeTenantDb.query(
      "SELECT * FROM roles WHERE name = :role OR roleName = :role LIMIT 1",
      { replacements: { role: roleName }, type: QueryTypes.SELECT }
    ).catch(() => [null]);
    roleRow = roles;
  }

  let assignedMatrix = {};

  if (roleRow && roleRow.permissions) {
    try {
      assignedMatrix = typeof roleRow.permissions === 'string'
        ? JSON.parse(roleRow.permissions)
        : roleRow.permissions;
    } catch (e) {
      assignedMatrix = {};
    }
  }

  // Ensure all 16 modules have default booleans (all true for full admin unless toggled off)
  const fullMatrix = {};
  MODULES_LIST.forEach(mod => {
    fullMatrix[mod] = {};
    ACTIONS_LIST.forEach(act => {
      if (assignedMatrix[mod] && assignedMatrix[mod][act] !== undefined) {
        fullMatrix[mod][act] = Boolean(assignedMatrix[mod][act]);
      } else {
        // By default, Admin has View/Create/Edit/Approve/Export; Delete can be restricted
        fullMatrix[mod][act] = true;
      }
    });
  });

  res.status(200).json(new ApiResponse(200, {
    role: roleName,
    modules: MODULES_LIST,
    actions: ACTIONS_LIST,
    matrix: fullMatrix
  }, 'Role permission matrix retrieved.'));
});

/**
 * SuperAdmin: Save / Update Permission Matrix for Company Admin
 */
const updateRolePermissions = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { role = 'Admin', matrix } = req.body;

  if (!matrix || typeof matrix !== 'object') {
    throw new ApiError(400, 'Valid permission matrix is required.');
  }

  const matrixJson = JSON.stringify(matrix);

  if (activeTenantDb) {
    await activeTenantDb.query(`
      UPDATE roles SET permissions = :matrix, updated_at = NOW()
      WHERE name = :role OR roleName = :role
    `, { replacements: { matrix: matrixJson, role } });
  }

  res.status(200).json(new ApiResponse(200, { success: true }, `Permissions for role '${role}' updated successfully.`));
});

module.exports = {
  MODULES_LIST,
  ACTIONS_LIST,
  getRolePermissions,
  updateRolePermissions
};
