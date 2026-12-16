// backend/routes/accountant.routes.js
const express = require('express');
const verifyJWT = require('../middleware/auth.middleware');
const auditLogger = require('../middleware/audit.middleware');
const { authorizeRole } = require('../middleware/role.middleware');
const accountantController = require('../controllers/finance/accountant.controller');
const financeEnterprise = require('../controllers/finance/finance_enterprise_controller');
const financeSubmodules = require('../controllers/finance/finance_submodules_controller');

const router = express.Router();

router.use(verifyJWT);

const accountantRoles = ['Accountant', 'Finance', 'Admin', 'SuperAdmin'];

// ==========================================
// PHASE 1: SALARY & PAYROLL SUITE
// ==========================================

// Salary Master & Structures
router.get('/salary-structures', authorizeRole(accountantRoles), financeEnterprise.getSalaryStructures);
router.post('/salary-structures', authorizeRole(accountantRoles), auditLogger('Create Salary Structure'), financeEnterprise.createSalaryStructure);
router.put('/salary-structures/:id', authorizeRole(accountantRoles), auditLogger('Update Salary Structure'), financeEnterprise.updateSalaryStructure);
router.delete('/salary-structures/:id', authorizeRole(accountantRoles), auditLogger('Delete Salary Structure'), financeEnterprise.deleteSalaryStructure);

// Employee Salary Records
router.get('/employee-salaries', authorizeRole(accountantRoles), financeEnterprise.getEmployeeSalaryRecords);
router.post('/employee-salaries', authorizeRole(accountantRoles), auditLogger('Create Employee Salary Record'), financeEnterprise.createEmployeeSalaryRecord);
router.put('/employee-salaries/:id', authorizeRole(accountantRoles), auditLogger('Update Employee Salary Record'), financeEnterprise.updateEmployeeSalaryRecord);

// Monthly Payroll Batches & Processing
router.get('/payroll-batches', authorizeRole(accountantRoles), financeEnterprise.getPayrollBatches);
router.post('/payroll-batches/generate', authorizeRole(accountantRoles), auditLogger('Generate Payroll Batch'), financeEnterprise.generatePayrollBatch);
router.get('/payroll-batches/:id', authorizeRole(accountantRoles), financeEnterprise.getPayrollBatchDetails);
router.post('/payroll-batches/:id/verify', authorizeRole(accountantRoles), auditLogger('Verify Payroll Batch'), financeEnterprise.verifyPayrollBatch);
router.post('/payroll-batches/:id/approve', authorizeRole(accountantRoles), auditLogger('Approve Payroll Batch'), financeEnterprise.approvePayrollBatch);
router.post('/payroll-batches/:id/disburse', authorizeRole(accountantRoles), auditLogger('Disburse Payroll Batch'), financeEnterprise.disbursePayrollBatch);

// Payslip Records & Audit History
router.get('/payslip-records', authorizeRole(accountantRoles), financeEnterprise.getPayslipRecords);
router.get('/payroll-history', authorizeRole(accountantRoles), financeEnterprise.getPayrollHistory);

// 1. Overview Analytics & Branches
router.get('/overview', authorizeRole(accountantRoles), accountantController.getAccountantOverviewStats);
router.get('/branches', authorizeRole(accountantRoles), financeSubmodules.getBranches);

// Loans & Advances
router.get('/loans', authorizeRole(accountantRoles), financeSubmodules.getLoans);
router.post('/loans', authorizeRole(accountantRoles), auditLogger('Create Loan'), financeSubmodules.createLoan);

// Salary Deductions
router.get('/deductions', authorizeRole(accountantRoles), financeSubmodules.getDeductions);
router.post('/deductions', authorizeRole(accountantRoles), auditLogger('Create Deduction'), financeSubmodules.createDeduction);

// 2. Payroll Processing & Locking
router.post('/payroll/calculate', authorizeRole(accountantRoles), auditLogger('Payroll Calculate'), accountantController.processPayrollCalculation);
router.post('/payroll/lock', authorizeRole(accountantRoles), auditLogger('Payroll Lock'), accountantController.lockPayroll);

// 3. Salary Disbursements
router.get('/disbursements', authorizeRole(accountantRoles), accountantController.getDisbursements);
router.post('/disbursements/:id/pay', authorizeRole(accountantRoles), auditLogger('Disburse Salary'), accountantController.recordPaymentExecution);
router.post('/disbursements/:id/fail', authorizeRole(accountantRoles), auditLogger('Payment Failed'), accountantController.recordPaymentFailure);

// 4. Statutory Compliance (PF)
router.get('/statutory/pf', authorizeRole(accountantRoles), accountantController.getPfContributions);
router.post('/statutory/pf/challan', authorizeRole(accountantRoles), auditLogger('Pay PF Challan'), accountantController.payPfChallan);

// 5. Reimbursements
router.get('/reimbursements', authorizeRole(accountantRoles), accountantController.getReimbursements);
router.post('/reimbursements/:id/verify', authorizeRole(accountantRoles), auditLogger('Verify Reimbursement'), accountantController.verifyReimbursement);
router.post('/reimbursements/:id/pay', authorizeRole(accountantRoles), auditLogger('Disburse Reimbursement'), accountantController.disburseReimbursement);

// ==========================================
// PHASE 2: ATTENDANCE & DEDUCTIONS
// ==========================================
router.get('/attendance-summary', authorizeRole(accountantRoles), financeSubmodules.getAttendanceSummary);
router.get('/monthly-attendance', authorizeRole(accountantRoles), financeSubmodules.getMonthlyAttendance);
router.get('/employee-attendance', authorizeRole(accountantRoles), financeSubmodules.getEmployeeAttendance);
router.post('/attendance/punch', authorizeRole(accountantRoles), auditLogger('Attendance Punch'), financeSubmodules.createAttendancePunch);
router.get('/overtime-records', authorizeRole(accountantRoles), financeSubmodules.getOvertimeRecords);
router.post('/overtime', authorizeRole(accountantRoles), auditLogger('Record Overtime'), financeSubmodules.createOvertime);
router.get('/leave-deduction-summary', authorizeRole(accountantRoles), financeSubmodules.getLeaveDeductionSummary);

// ==========================================
// PHASE 3: BANKING & PAYMENTS
// ==========================================
router.get('/bank-accounts/employees', authorizeRole(accountantRoles), financeSubmodules.getEmployeeBankAccounts);
router.post('/bank-accounts/employees', authorizeRole(accountantRoles), auditLogger('Create Employee Bank Account'), financeSubmodules.createEmployeeBankAccount);
router.get('/bank-accounts/company', authorizeRole(accountantRoles), financeSubmodules.getCompanyBankAccounts);
router.post('/bank-accounts/company', authorizeRole(accountantRoles), auditLogger('Create Company Bank Account'), financeSubmodules.createCompanyBankAccount);
router.get('/bank-transactions', authorizeRole(accountantRoles), financeSubmodules.getBankTransactions);
router.post('/bank-transactions', authorizeRole(accountantRoles), auditLogger('Create Bank Transaction'), financeSubmodules.createBankTransaction);

// ==========================================
// PHASE 4: EXPENSE MANAGEMENT
// ==========================================
router.get('/expenses', authorizeRole(accountantRoles), financeSubmodules.getExpenses);
router.post('/expenses', authorizeRole(accountantRoles), auditLogger('Create Expense'), financeSubmodules.createExpense);
router.post('/expenses/:id/approve', authorizeRole(accountantRoles), auditLogger('Approve Expense'), financeSubmodules.approveExpense);
router.get('/expenses/categories', authorizeRole(accountantRoles), financeSubmodules.getExpenseCategories);
router.post('/expenses/categories', authorizeRole(accountantRoles), auditLogger('Create Expense Category'), financeSubmodules.createExpenseCategory);

// ==========================================
// PHASE 5: INVENTORY SUITE
// ==========================================
router.get('/inventory/items', authorizeRole(accountantRoles), financeSubmodules.getInventoryItems);
router.post('/inventory/items', authorizeRole(accountantRoles), auditLogger('Create Inventory Item'), financeSubmodules.createInventoryItem);
router.get('/inventory/categories', authorizeRole(accountantRoles), financeSubmodules.getInventoryCategories);
router.get('/inventory/movements', authorizeRole(accountantRoles), financeSubmodules.getInventoryMovements);
router.post('/inventory/movements', authorizeRole(accountantRoles), auditLogger('Create Inventory Movement'), financeSubmodules.createInventoryMovement);
router.get('/inventory/receipts', authorizeRole(accountantRoles), financeSubmodules.getInventoryReceipts);
router.get('/inventory/issues', authorizeRole(accountantRoles), financeSubmodules.getInventoryIssues);
router.get('/inventory/returns', authorizeRole(accountantRoles), financeSubmodules.getInventoryReturns);
router.get('/inventory/vendors', authorizeRole(accountantRoles), financeSubmodules.getInventoryVendors);
router.post('/inventory/vendors', authorizeRole(accountantRoles), auditLogger('Create Vendor'), financeSubmodules.createInventoryVendor);
router.get('/inventory/purchases', authorizeRole(accountantRoles), financeSubmodules.getInventoryPurchases);
router.post('/inventory/purchases', authorizeRole(accountantRoles), auditLogger('Create Purchase Order'), financeSubmodules.createInventoryPurchase);

// ==========================================
// PHASE 6: ASSET SUITE
// ==========================================
router.get('/assets', authorizeRole(accountantRoles), financeSubmodules.getAssets);
router.post('/assets/allocate', authorizeRole(accountantRoles), auditLogger('Allocate Asset'), financeSubmodules.createAssetAllocation);
router.post('/assets/return', authorizeRole(accountantRoles), auditLogger('Return Asset'), financeSubmodules.createAssetReturn);
router.get('/assets/categories', authorizeRole(accountantRoles), financeSubmodules.getAssetCategories);
router.get('/assets/allocations', authorizeRole(accountantRoles), financeSubmodules.getAssetAllocations);
router.get('/assets/maintenance', authorizeRole(accountantRoles), financeSubmodules.getAssetMaintenance);
router.post('/assets/maintenance', authorizeRole(accountantRoles), auditLogger('Create Asset Maintenance'), financeSubmodules.createAssetMaintenance);
router.get('/assets/depreciation', authorizeRole(accountantRoles), financeSubmodules.getAssetDepreciation);
router.post('/assets/depreciation', authorizeRole(accountantRoles), auditLogger('Create Asset Depreciation'), financeSubmodules.createAssetDepreciation);

// ==========================================
// PHASE 7: FINANCIAL REPORTS
// ==========================================
router.get('/reports/salary', authorizeRole(accountantRoles), financeSubmodules.getSalaryReport);
router.get('/reports/attendance', authorizeRole(accountantRoles), financeSubmodules.getAttendanceReport);
router.get('/reports/bank', authorizeRole(accountantRoles), financeSubmodules.getBankReport);
router.get('/reports/expense', authorizeRole(accountantRoles), financeSubmodules.getExpenseReport);
router.get('/reports/inventory', authorizeRole(accountantRoles), financeSubmodules.getInventoryReport);
router.get('/reports/asset', authorizeRole(accountantRoles), financeSubmodules.getAssetReport);

module.exports = router;
