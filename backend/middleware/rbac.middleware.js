const ApiError = require('../utils/apiError');
const { User, Role, Permission, Employee } = require('../models');
const { Op } = require('sequelize');

/**
 * Middleware factory to check user's roles and permissions contextually
 * @param {string} module - E.g. "employees", "payroll", "leaves", "recruitment"
 * @param {string} action - E.g. "create", "read", "update", "delete", "approve"
 */
const checkAccess = (module, action) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return next(new ApiError(401, 'Unauthorized access request.'));
      }

      // 1. Resolve role from req.user context (populated in verifyJWT)
      const roleName = String(
        req.user.role?.roleName || 
        req.user.role?.name || 
        (typeof req.user.role === 'string' ? req.user.role : '') || 
        ''
      ).trim();
      const normRole = roleName.toLowerCase();
      const modLower = String(module || '').toLowerCase().trim();
      const actLower = String(action || '').toLowerCase().trim();

      // Org Admins / Super Admins bypass scope boundaries automatically
      if (['Admin', 'SuperAdmin'].includes(roleName) || ['admin', 'superadmin'].includes(normRole)) {
        req.accessScope = 'Global';
        return next();
      }

      // Accountant / Finance functional role checks
      if (['Finance', 'Accountant', 'Payroll', 'Payroll Approver'].includes(roleName) || ['finance', 'accountant', 'payroll'].includes(normRole)) {
        const financialModules = [
          'payroll', 'payroll_process', 'payroll_records', 'payroll_reports', 'salary_structure',
          'salary', 'payslip', 'payslips', 'loan', 'loans', 'loans_advances', 'esi', 'esi_management',
          'professional_tax', 'statutory', 'statutory_compliance', 'expense', 'expenses', 'reimbursement',
          'reimbursements', 'bank_disbursement', 'tds', 'bonus', 'reports'
        ];
        
        // Strict boundary: Accountant cannot access confidential HR documents or ATS interview notes
        const confidentialHrModules = ['recruitment', 'candidate', 'interview', 'offer_letter', 'onboarding_tasks'];
        if (confidentialHrModules.includes(modLower)) {
          return next(new ApiError(403, 'Access denied: Accountant cannot access confidential HR candidate or hiring records.'));
        }

        if (financialModules.includes(modLower)) {
          req.accessScope = 'Company';
          return next();
        }
      }

      // HR / HRAdmin functional role checks
      if (['HR', 'HRAdmin', 'DepartmentHR'].includes(roleName) || ['hr', 'hradmin', 'departmenthr'].includes(normRole)) {
        const hrModules = [
          'employees', 'employee_directory', 'employee', 'profile', 'onboarding', 'onboarding_joining',
          'recruitment', 'candidate', 'interview', 'job', 'jobs', 'document', 'documents', 'document_verification',
          'attendance', 'daily_attendance', 'leaves', 'leave', 'missing_punch', 'overtime', 'shift', 'shifts',
          'holiday', 'holidays', 'performance', 'performance_goals', 'performance_reviews', 'training',
          'training_lms', 'asset', 'assets', 'exit', 'exit_clearance', 'helpdesk', 'ticket', 'reports', 'hr_reports'
        ];

        // Strict boundary: HR cannot access raw bank disbursement execution
        if (modLower === 'bank_disbursement' && ['create', 'execute', 'disburse'].includes(actLower)) {
          return next(new ApiError(403, 'Access denied: HR cannot execute direct financial bank disbursements.'));
        }

        if (hrModules.includes(modLower)) {
          req.accessScope = roleName === 'DepartmentHR' ? 'Department' : 'Company';
          if (roleName === 'DepartmentHR') {
            req.userDeptId = req.user.departmentId || req.user.department;
          }
          return next();
        }
      }

      // Receptionist functional role checks
      if (roleName === 'Receptionist' || normRole === 'receptionist') {
        const receptionAllowedModules = [
          'visitors', 'visitor', 'visitor_passes', 'visitor_pass', 'meeting_rooms', 'meeting_room',
          'meetings', 'meeting', 'room_bookings', 'call_logs', 'call_log', 'enquiries', 'enquiry',
          'courier_records', 'courier', 'directory', 'public_directory', 'employee_directory', 'employees'
        ];

        // Strict boundary: Receptionist must NEVER access salary, bank, payslip, loan, expense, confidential documents
        const forbiddenForReceptionist = [
          'payroll', 'payslip', 'salary', 'salary_structure', 'bank_disbursement', 'loan', 'loans',
          'expense', 'expenses', 'reimbursement', 'statutory', 'esi', 'professional_tax', 'tds',
          'document_verification', 'documents', 'performance', 'exit_clearance'
        ];
        if (forbiddenForReceptionist.includes(modLower)) {
          return next(new ApiError(403, 'Access denied: Receptionist is not authorized to access sensitive financial or HR records.'));
        }

        if (receptionAllowedModules.includes(modLower)) {
          req.accessScope = 'Branch';
          req.userBranchId = req.user.branchId;
          return next();
        }
      }

      // Self-service modules allowed for standard employees
      const employeeSelfServiceModules = [
        'payslip',
        'payroll',
        'attendance',
        'loan',
        'leave',
        'leaves',
        'performance',
        'ticket',
        'support',
        'profile',
        'asset',
        'holiday',
      ];

      if (roleName === 'Employee') {
        const isSelfService =
          employeeSelfServiceModules.includes(String(module || '').toLowerCase()) &&
          ['view', 'read', 'create', 'download', 'submit', 'request'].includes(String(action || '').toLowerCase());

        if (isSelfService) {
          req.accessScope = 'Self';
          if (req.user.employee?.id) {
            req.userEmpId = req.user.employee.id;
            req.userDeptId = req.user.departmentId || req.user.department;
          } else {
            try {
              const employee = await Employee.findOne({
                where: {
                  [Op.or]: [
                    { userId: req.user.id },
                    { id: req.user.id },
                    { email: req.user.email || '' }
                  ]
                }
              });
              if (employee) {
                req.userEmpId = employee.id;
                req.userDeptId = employee.departmentId || employee.department;
              }
            } catch (e) {}
          }
          return next();
        }
      }

      if (roleName === 'Manager') {
        const isManagerAllowed =
          employeeSelfServiceModules.includes(String(module || '').toLowerCase()) ||
          ['approve', 'reject', 'manage', 'review', 'view', 'read'].includes(String(action || '').toLowerCase());

        if (isManagerAllowed) {
          req.accessScope = 'Department';
          if (req.user.employee?.id) {
            req.userEmpId = req.user.employee.id;
            req.userDeptId = req.user.departmentId || req.user.department;
          }
          return next();
        }
      }

      // 2. Try loading granular permissions from database if available
      try {
        const user = await User.findByPk(req.user.id, {
          include: [{
            model: Role,
            as: 'role',
            include: [{
              model: Permission,
              as: 'assignedPermissions',
              required: false,
            }],
          }],
        });

        if (user && user.role) {
          const userRoleName = user.role.name || user.role.roleName;
          if (['Admin', 'SuperAdmin'].includes(userRoleName)) {
            req.accessScope = 'Global';
            return next();
          }

          const permission = (user.role.assignedPermissions || []).find(
            p => p.module === module && p.action === action
          );

          if (permission) {
            req.accessScope = permission.scope || 'Global';
            return next();
          }
        }
      } catch (dbErr) {
        // Table might not exist in tenant DB
      }

      if (!roleName) {
        return next(new ApiError(403, 'Access denied: Role context unassigned.'));
      }

      return next(new ApiError(403, `Access denied: Insufficient permission to perform [${action}] on module [${module}].`));
    } catch (err) {
      console.error('[RBAC Check Error]', err);
      next(new ApiError(500, 'Internal RBAC permission authorization failure.'));
    }
  };
};

module.exports = {
  checkAccess
};
