// backend/routes/hr.routes.js
const express = require('express');
const verifyJWT = require('../middleware/auth.middleware');
const auditLogger = require('../middleware/audit.middleware');
const { authorizeRole } = require('../middleware/role.middleware');
const hrController = require('../controllers/talent/hr.controller');
const hrEntController = require('../controllers/talent/hr_enterprise_controller');

const router = express.Router();

router.use(verifyJWT);

const hrRoles = ['HR', 'HRAdmin', 'DepartmentHR', 'Admin', 'SuperAdmin'];

// 1. HR Overview Analytics
router.get('/overview', authorizeRole(hrRoles), hrEntController.getHrOverviewStats);

// 2. Employee Management
router.get('/employees', authorizeRole(hrRoles), hrEntController.getAllEmployees);
router.post('/employees', authorizeRole(hrRoles), auditLogger('Create Employee'), hrEntController.createEmployee);
router.post('/onboarding', authorizeRole(hrRoles), auditLogger('Onboard Employee'), hrEntController.createEmployee);
router.get('/employees/:id', authorizeRole(hrRoles), hrEntController.getEmployeeDetails);
router.put('/employees/:id', authorizeRole(hrRoles), auditLogger('Update Employee'), hrEntController.updateEmployee);

// Bank Details
router.get('/banks', authorizeRole(hrRoles), hrEntController.getBankDetailsList);
router.post('/banks/:id/verify', authorizeRole(hrRoles), auditLogger('Verify Bank Details'), hrEntController.verifyBankDetails);

// 3. Attendance Management
router.get('/attendance/daily', authorizeRole(hrRoles), hrEntController.getDailyAttendance);
router.post('/attendance/check-in', authorizeRole(hrRoles), auditLogger('HR Manual Check-In'), hrEntController.recordManualCheckIn);
router.post('/attendance/check-out', authorizeRole(hrRoles), auditLogger('HR Manual Check-Out'), hrEntController.recordManualCheckOut);

// 4. Salary & Finance
router.get('/salary/process', authorizeRole(hrRoles), hrEntController.getSalaryProcessList);
router.post('/finance-requests', authorizeRole(hrRoles), auditLogger('Submit Finance Request'), hrEntController.submitFinanceRequest);
router.get('/finance-requests', authorizeRole(hrRoles), hrEntController.getFinanceRequests);

// 5. Assets Management
router.get('/assets', authorizeRole(hrRoles), hrEntController.getAllAssets);
router.post('/assets', authorizeRole(hrRoles), auditLogger('Create Asset'), hrEntController.createAsset);
router.post('/assets/assign', authorizeRole(hrRoles), auditLogger('Assign Asset'), hrEntController.assignAsset);
router.post('/assets/return', authorizeRole(hrRoles), auditLogger('Return Asset'), hrEntController.returnAsset);
router.get('/assets/history', authorizeRole(hrRoles), hrEntController.getEmployeeAssetHistory);

// 6. Shift Management
router.get('/shifts', authorizeRole(hrRoles), hrEntController.getShiftMasters);
router.post('/shifts/assign', authorizeRole(hrRoles), auditLogger('Assign Employee Shift'), hrEntController.assignEmployeeShift);

// 7. Leave Management
router.get('/leaves', authorizeRole(hrRoles), hrEntController.getAllLeaves);
router.get('/leaves/pending', authorizeRole(hrRoles), (req, res, next) => {
  req.query.status = 'Pending';
  return hrEntController.getAllLeaves(req, res, next);
});
router.post('/leaves/:id/approve', authorizeRole(hrRoles), auditLogger('HR Approve Leave'), hrEntController.approveLeave);
router.post('/leaves/:id/reject', authorizeRole(hrRoles), auditLogger('HR Reject Leave'), hrEntController.rejectLeave);

// 8. Approvals & Expense Claims
router.get('/expenses', authorizeRole(hrRoles), hrEntController.getPendingExpenses);
router.post('/expenses/:id/approve', authorizeRole(hrRoles), auditLogger('HR Approve Expense'), hrEntController.approveExpense);
router.post('/expenses/:id/reject', authorizeRole(hrRoles), auditLogger('HR Reject Expense'), hrEntController.rejectExpense);

// 9. Employee Helpdesk
router.get('/helpdesk', authorizeRole(hrRoles), hrEntController.getHelpdeskTickets);
router.post('/helpdesk/:id/status', authorizeRole(hrRoles), auditLogger('HR Update Ticket Status'), hrEntController.updateHelpdeskTicketStatus);

// 10. Performance Management
router.get('/performance', authorizeRole(hrRoles), hrEntController.getPerformanceRecords);
router.post('/performance', authorizeRole(hrRoles), auditLogger('HR Save Performance Review'), hrEntController.savePerformanceReview);

// 11. Centralized Reports
router.get('/reports', authorizeRole(hrRoles), hrEntController.getCentralizedReport);

// 12. Settings
router.get('/settings', authorizeRole(hrRoles), hrEntController.getHrSettings);
router.put('/settings', authorizeRole(hrRoles), auditLogger('HR Update Settings'), hrEntController.updateHrSettings);

module.exports = router;
