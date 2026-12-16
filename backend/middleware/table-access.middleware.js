const ApiError = require('../utils/apiError');
const { normalizeRoleName } = require('./role.middleware');

const employeeTables = new Set([
  'employees','employee_profile','daily_attendance','attendance_regularization','biometric_logs',
  'leave_requests','leave_types','leave_type_master','leave_type_masters','holidays',
  'payslips','payroll_process','salary_structure','expense_claims','documents',
  'document_types','document_templates','document_versions','document_approvals','document_assignments',
  'document_acknowledgements','document_signatures','document_verifications','document_access_logs',
  'asset_allocation','asset_allocations','notifications','performance_goals','performance_reviews',
  'exit_requests','employee_loans','designation','designations','department','departments','hr_tickets','branch','branches'
]);
const financeTables = new Set([
  'payroll_process','payroll_runs','payslips','salary_structure','salary_payments','employee_loans',
  'esi_management','professional_tax','pf_contributions','reimbursements','expense_claims','expenses',
  'expense_categories','inventory','inventory_items','inventory_categories','inventory_movements',
  'inventory_receipts','inventory_issues','inventory_returns','assets','asset_allocation','asset_allocations',
  'daily_attendance','attendance_regularization','overtime','overtime_requests','branches','departments'
]);
const receptionTables = new Set([
  'visitors','visitor','visitor_passes','meetings','meeting','meeting_rooms','room_bookings',
  'appointments','call_logs','enquiries','courier_records','employees','employee_profile',
  'department','departments','designation','designations','branches','branch','daily_attendance','attendance_regularization','holidays','notifications','hr_tickets'
]);
const sensitiveTables = new Set([
  'users','user','roles','permissions','role_permissions','bank_accounts','employee_bank_details',
  'salary_structure','salary_payments','payroll_process','payroll_runs','payslips','employee_loans',
  'esi_management','professional_tax','pf_contributions','documents','document_versions',
  'document_approvals','document_assignments','document_signatures','document_verifications',
  'exit_clearances','fnf_settlements','performance_reviews'
]);
const departmentHeadBlockedTables = new Set([
  'users','user','roles','permissions','role_permissions','salary_structure','salary_payments',
  'payroll_process','payroll_runs','payslips','employee_loans','esi_management','professional_tax',
  'pf_contributions','bank_accounts','employee_bank_details'
]);
const employeeCreateTables = new Set(['leave_requests','expense_claims','attendance_regularization','exit_requests','hr_tickets','employees','employee_profile']);
const employeeEditTables = new Set(['employees','employee_profile']);
const departmentHeadWriteTables = new Set(['leave_requests','attendance_regularization','shift_assignments','shift_assignment','performance_goals','performance_reviews','tickets','helpdesk_tickets','exit_requests','team_tasks','team_task','task_assignments','documents','document_approvals','document_verifications']);
const departmentHeadReadTables = new Set(['department','departments','branch','branches','employees','employee_profile','designation','designations','daily_attendance','attendance_regularization','biometric_logs','leave_requests','expense_claims','asset_allocation','asset_allocations','exit_requests','exit_clearances','overtime_requests','overtime_records','shift_assignments','performance_goals','performance_reviews','tickets','helpdesk_tickets','hr_tickets','team_tasks','team_task','task_assignments','notifications','documents','document_versions','document_approvals','document_verifications']);
const receptionistWriteTables = new Set(['visitors','visitor','visitor_passes','meetings','meeting','room_bookings','call_logs','enquiries','courier_records']);
const moduleForTable = table => {
  if (/^(department|departments|designation|designations|branches|branch|company)$/.test(table)) return 'Organization Setup';
  if (/^(employees|employee_profile|employee_documents|documents)$/.test(table)) return 'Employee Management';
  if (/attendance|biometric|shift|overtime/.test(table)) return 'Attendance';
  if (/leave|holiday/.test(table)) return 'Leave Management';
  if (/payroll|salary|payslip|loan|esi|professional_tax|pf_contribution/.test(table)) return 'Payroll';
  if (/expense|reimbursement/.test(table)) return 'Expense Claims';
  if (/asset|inventory/.test(table)) return 'Asset Management';
  if (/exit|fnf|clearance/.test(table)) return 'Exit Management';
  if (/ticket|helpdesk/.test(table)) return 'Helpdesk';
  if (/visitor|meeting|appointment|courier|enquir|call_log/.test(table)) return 'Receptionist';
  return 'Settings';
};
const actionForMethod = method => ({GET:'View',POST:'Create',PUT:'Edit',PATCH:'Edit',DELETE:'Delete'}[String(method || 'GET').toUpperCase()] || 'View');
const explicitlyDeniedByMatrix = async (req, roleName, table, method) => {
  if (!req.tenantDb) return false;
  const role=typeof roleName==='string'?roleName:(roleName?.name||roleName?.roleName||'');
  const roleId=req.user?.roleId || req.user?.role?.id;
  const rows=await req.tenantDb.query(
    'SELECT permissions FROM roles WHERE (id = ? OR name = ?) LIMIT 1',
    { replacements:[roleId || '',role], type:require('sequelize').QueryTypes.SELECT }
  ).catch(()=>[]);
  let matrix=rows?.[0]?.permissions;
  if (!matrix) return false;
  try { if (typeof matrix==='string') matrix=JSON.parse(matrix); } catch { return false; }
  const moduleKey=moduleForTable(table);
  const actualModule=Object.keys(matrix || {}).find(key=>key.toLowerCase()===moduleKey.toLowerCase());
  if (!actualModule) return false;
  const action=actionForMethod(method);
  const actualAction=Object.keys(matrix[actualModule] || {}).find(key=>key.toLowerCase()===action.toLowerCase());
  return Boolean(actualAction) && matrix[actualModule][actualAction]===false;
};

const canAccessTable = ({ role, table, method }) => {
  const r=normalizeRoleName(role), t=String(table || '').toLowerCase().replace(/[\s-]+/g,'_'), m=String(method || 'GET').toUpperCase();
  if (r==='admin'||r==='superadmin') return true;
  if (r==='employee' || r==='staff' || r==='generalstaff' || r==='user') return employeeTables.has(t) && (m==='GET' || (m==='POST' && employeeCreateTables.has(t)) || (m==='PUT' && employeeEditTables.has(t)));
  if (r==='receptionist') return receptionTables.has(t) && (m==='GET' || ((m==='POST'||m==='PUT') && receptionistWriteTables.has(t)));
  if (r==='accountant'||r==='finance') {
    if (m==='GET' && (financeTables.has(t) || ['employees','employee_profile','department','branch','notifications','hr_tickets'].includes(t))) return true;
    return financeTables.has(t) && (m==='POST'||m==='PUT');
  }
  if (r==='manager'||r==='departmenthead') return !departmentHeadBlockedTables.has(t) && !/(?:^|_)(user|users|role|roles|permission|permissions|salary|payroll|payslip|payslips|bank|loan|loans|esi|tax|pf_contribution)/.test(t) && ((m==='GET' && departmentHeadReadTables.has(t)) || ((m==='POST'||m==='PUT') && departmentHeadWriteTables.has(t)));
  if (r==='hr'||r==='hradmin'||r==='departmenthr') {
    if (['users','user','roles','permissions','role_permissions'].includes(t)) return false;
    return m!=='DELETE' || r==='hradmin';
  }
  return false;
};
const authorizeTableAccess = (req,res,next) => {
  const roleValue=req.user?.role;
  const role=typeof roleValue==='string'?roleValue:(roleValue?.name||roleValue?.roleName||'');
  const tableName = req.params?.tableName || String(req.path || '').split('/').filter(Boolean)[0] || '';
  if (!role) return next(new ApiError(403,'Access denied. Role not assigned.'));
  if (!canAccessTable({role,table:tableName,method:req.method})) {
    console.error(`[TableAccess Denied] role=${role} norm=${normalizeRoleName(role)} table=${tableName} method=${req.method} email=${req.user?.email}`);
    return next(new ApiError(403, `Access denied. Your role (${role}) cannot perform ${req.method} on ${tableName}.`));
  }
  explicitlyDeniedByMatrix(req, role, String(tableName).toLowerCase(), req.method)
    .then(denied => denied ? next(new ApiError(403,'Access denied by the assigned role permissions.')) : next())
    .catch(() => next(new ApiError(403,'Unable to verify assigned role permissions.')));
};
module.exports={authorizeTableAccess,canAccessTable};
