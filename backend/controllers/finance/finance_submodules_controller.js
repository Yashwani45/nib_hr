// backend/controllers/finance/finance_submodules_controller.js
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');

const buildDeptBranchFilter = async (req, tableName) => {
  const { department, branch, branchName, branchId } = req.query;
  const rawBranch = branch || branchName || branchId;
  const isAllBranch = !rawBranch || ['all', 'all branches'].includes(String(rawBranch).trim().toLowerCase());
  const replacements = {};
  let sql = '';

  if (department && String(department).trim().toLowerCase() !== 'all') {
    sql += ` AND COALESCE(NULLIF(TRIM(department), ''), 'General') = :department`;
    replacements.department = String(department).trim();
  }

  if (!isAllBranch) {
    const colRows = await req.tenantDb.query(`SHOW COLUMNS FROM \`${tableName}\``, { type: QueryTypes.SELECT }).catch(() => []);
    const cols = colRows.map(c => c.Field.toLowerCase());
    const parts = [];
    if (cols.includes('branch')) parts.push(`branch = :branchVal`);
    if (cols.includes('branch_id')) parts.push(`branch_id = :branchVal`);
    if (parts.length > 0) {
      sql += ` AND (${parts.join(' OR ')})`;
      replacements.branchVal = String(rawBranch).trim();
    }
  }

  return { sql, replacements };
};

const getBranches = asyncHandler(async (req, res) => {
  const branches = await req.tenantDb.query(`
    SELECT 
      b.id,
      COALESCE(NULLIF(TRIM(b.branchCode), ''), b.branch_code) as branch_code,
      COALESCE(NULLIF(TRIM(b.branchName), ''), b.branch_name) as branch_name,
      b.city,
      b.state,
      b.status,
      (
        SELECT COUNT(*) 
        FROM employees e 
        WHERE (e.branch_id = b.id OR e.branch = COALESCE(NULLIF(TRIM(b.branchName), ''), b.branch_name))
      ) as headcount
    FROM branches b
    WHERE b.deleted_at IS NULL
      AND (b.status IS NULL OR LOWER(b.status) = 'active')
    ORDER BY branch_name ASC
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, branches, 'Branches retrieved successfully.'));
});

/**
 * Auto-provision all necessary tables for the 7 finance submodules
 */
const ensureFinanceSubmoduleTables = async (tenantDb) => {
  try {
    // 1. employee_loans
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`employee_loans\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`loan_code\` VARCHAR(100) NULL,
        \`employee_name\` VARCHAR(255) NOT NULL,
        \`emp_id\` VARCHAR(100) NULL,
        \`department\` VARCHAR(100) NULL,
        \`loan_amount\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`tenure_months\` INT DEFAULT 12,
        \`emi_amount\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`disbursed_date\` DATE NULL,
        \`status\` VARCHAR(50) DEFAULT 'Active',
        \`remarks\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 2. salary_deductions
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`salary_deductions\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`deduction_code\` VARCHAR(100) NULL,
        \`employee_name\` VARCHAR(255) NOT NULL,
        \`emp_id\` VARCHAR(100) NULL,
        \`deduction_type\` VARCHAR(100) NOT NULL,
        \`amount\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`month\` VARCHAR(20) NULL,
        \`year\` VARCHAR(10) NULL,
        \`status\` VARCHAR(50) DEFAULT 'Pending',
        \`remarks\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 3. overtime_records
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`overtime_records\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`date\` DATE NOT NULL,
        \`emp_id\` VARCHAR(100) NULL,
        \`employee_name\` VARCHAR(255) NOT NULL,
        \`department\` VARCHAR(100) NULL,
        \`overtime_hours\` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        \`hourly_rate\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        \`total_amount\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`approved_by\` VARCHAR(255) NULL,
        \`status\` VARCHAR(50) DEFAULT 'Approved',
        \`remarks\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 4. company_bank_accounts
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`company_bank_accounts\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`account_name\` VARCHAR(255) NOT NULL,
        \`bank_name\` VARCHAR(255) NOT NULL,
        \`account_number\` VARCHAR(100) NOT NULL,
        \`ifsc_code\` VARCHAR(50) NOT NULL,
        \`branch\` VARCHAR(255) NULL,
        \`account_type\` VARCHAR(50) DEFAULT 'Current Account',
        \`balance\` DECIMAL(15,2) DEFAULT 0.00,
        \`status\` VARCHAR(50) DEFAULT 'Active',
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 5. bank_transactions
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`bank_transactions\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`transaction_ref\` VARCHAR(100) NOT NULL,
        \`account_number\` VARCHAR(100) NULL,
        \`type\` VARCHAR(50) NOT NULL,
        \`amount\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`category\` VARCHAR(100) NULL,
        \`payment_mode\` VARCHAR(100) DEFAULT 'NEFT',
        \`date\` DATE NOT NULL,
        \`status\` VARCHAR(50) DEFAULT 'Completed',
        \`remarks\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 6. expense_categories
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`expense_categories\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`name\` VARCHAR(255) NOT NULL,
        \`code\` VARCHAR(50) NULL,
        \`monthly_budget\` DECIMAL(15,2) DEFAULT 0.00,
        \`is_active\` TINYINT(1) DEFAULT 1,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 7. inventory_movements
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`inventory_movements\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`movement_code\` VARCHAR(100) NULL,
        \`item_name\` VARCHAR(255) NOT NULL,
        \`movement_type\` VARCHAR(50) NOT NULL,
        \`quantity\` INT NOT NULL DEFAULT 1,
        \`from_location\` VARCHAR(255) NULL,
        \`to_location\` VARCHAR(255) NULL,
        \`date\` DATE NOT NULL,
        \`performed_by\` VARCHAR(255) NULL,
        \`remarks\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 8. inventory_vendors
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`inventory_vendors\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`vendor_code\` VARCHAR(100) NULL,
        \`vendor_name\` VARCHAR(255) NOT NULL,
        \`contact_person\` VARCHAR(255) NULL,
        \`phone\` VARCHAR(50) NULL,
        \`email\` VARCHAR(255) NULL,
        \`category\` VARCHAR(100) NULL,
        \`address\` TEXT NULL,
        \`status\` VARCHAR(50) DEFAULT 'Active',
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 9. inventory_purchases
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`inventory_purchases\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`po_number\` VARCHAR(100) NOT NULL,
        \`vendor_name\` VARCHAR(255) NOT NULL,
        \`items_count\` INT DEFAULT 1,
        \`total_amount\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`order_date\` DATE NOT NULL,
        \`status\` VARCHAR(50) DEFAULT 'Received',
        \`payment_status\` VARCHAR(50) DEFAULT 'Paid',
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 10. asset_returns
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`asset_returns\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`return_code\` VARCHAR(100) NULL,
        \`asset_code\` VARCHAR(100) NOT NULL,
        \`employee_name\` VARCHAR(255) NOT NULL,
        \`return_date\` DATE NOT NULL,
        \`condition_status\` VARCHAR(100) DEFAULT 'Good',
        \`remarks\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 11. asset_maintenance
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`asset_maintenance\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`maintenance_code\` VARCHAR(100) NULL,
        \`asset_code\` VARCHAR(100) NOT NULL,
        \`issue_description\` TEXT NOT NULL,
        \`vendor\` VARCHAR(255) NULL,
        \`cost\` DECIMAL(15,2) DEFAULT 0.00,
        \`maintenance_date\` DATE NOT NULL,
        \`status\` VARCHAR(50) DEFAULT 'Completed',
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 12. asset_depreciation
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`asset_depreciation\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`asset_code\` VARCHAR(100) NOT NULL,
        \`original_cost\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`depreciation_rate\` DECIMAL(5,2) NOT NULL DEFAULT 15.00,
        \`depreciation_amount\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`current_value\` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        \`financial_year\` VARCHAR(20) NOT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (err) {
    // Non-blocking schema creation
  }
};

/**
 * 1. ATTENDANCE SUB-MODULES
 */
const getAttendanceSummary = asyncHandler(async (req, res) => {
  const { date, month, year } = req.query;
  const targetDate = date || new Date().toISOString().slice(0, 10);

  const [stats] = await req.tenantDb.query(`
    SELECT 
      COUNT(*) as totalPunches,
      COUNT(CASE WHEN status = 'Present' OR attendance_status = 'Present' THEN 1 END) as presentCount,
      COUNT(CASE WHEN status = 'Absent' OR attendance_status = 'Absent' THEN 1 END) as absentCount,
      COUNT(CASE WHEN status = 'Half Day' OR attendance_status = 'Half Day' THEN 1 END) as halfDayCount,
      COUNT(CASE WHEN (lateComing > 0 OR late_minutes > 0) THEN 1 END) as lateArrivals,
      COALESCE(AVG(CASE WHEN workingHours > 0 THEN workingHours END), 8.0) as avgHours
    FROM daily_attendance
    WHERE deleted_at IS NULL
      AND (date = :targetDate OR attendance_date = :targetDate OR :targetDate IS NULL)
  `, { replacements: { targetDate }, type: QueryTypes.SELECT }).catch(() => [[{ totalPunches: 0, presentCount: 0, absentCount: 0, halfDayCount: 0, lateArrivals: 0, avgHours: 8.0 }]]);

  return res.status(200).json(new ApiResponse(200, {
    date: targetDate,
    summary: stats || { totalPunches: 0, presentCount: 0, absentCount: 0, halfDayCount: 0, lateArrivals: 0, avgHours: 8.0 }
  }, 'Attendance summary retrieved successfully.'));
});

const getMonthlyAttendance = asyncHandler(async (req, res) => {
  const records = await req.tenantDb.query(`
    SELECT 
      COALESCE(name, employee, 'Employee') as employee_name,
      COALESCE(empId, employeeId, emp_id, 'EMP') as employee_code,
      department,
      COUNT(*) as total_days_recorded,
      COUNT(CASE WHEN status = 'Present' OR attendance_status = 'Present' THEN 1 END) as present_days,
      COUNT(CASE WHEN status = 'Absent' OR attendance_status = 'Absent' THEN 1 END) as absent_days,
      SUM(CASE WHEN (lateComing > 0 OR late_minutes > 0) THEN 1 ELSE 0 END) as late_days,
      ROUND(AVG(COALESCE(workingHours, 8)), 1) as avg_hours
    FROM daily_attendance
    WHERE deleted_at IS NULL
    GROUP BY COALESCE(name, employee, 'Employee'), COALESCE(empId, employeeId, emp_id, 'EMP'), department
    LIMIT 100
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Monthly attendance records retrieved.'));
});

const getEmployeeAttendance = asyncHandler(async (req, res) => {
  const { employeeId, limit = 50 } = req.query;
  const records = await req.tenantDb.query(`
    SELECT * FROM daily_attendance
    WHERE deleted_at IS NULL
      ${employeeId ? 'AND (empId = :employeeId OR employeeId = :employeeId OR emp_id = :employeeId)' : ''}
    ORDER BY COALESCE(date, attendance_date, created_at) DESC
    LIMIT :limit
  `, { replacements: { employeeId: employeeId || null, limit: parseInt(limit) || 50 }, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Employee attendance retrieved.'));
});

const getOvertimeRecords = asyncHandler(async (req, res) => {
  const records = await req.tenantDb.query(`
    SELECT 
      id,
      COALESCE(name, employee, 'Employee') as employee_name,
      COALESCE(empId, employeeId, emp_id, 'EMP') as employee_code,
      department,
      COALESCE(date, attendance_date) as record_date,
      COALESCE(overtime, 0) as overtime_hours,
      COALESCE(workingHours, 8) as total_hours,
      'Approved' as approval_status
    FROM daily_attendance
    WHERE deleted_at IS NULL AND (overtime > 0 OR workingHours > 9)
    ORDER BY COALESCE(date, attendance_date) DESC
    LIMIT 100
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Overtime records retrieved.'));
});

const getLeaveDeductionSummary = asyncHandler(async (req, res) => {
  const records = await req.tenantDb.query(`
    SELECT 
      id,
      employee_name,
      employee_code,
      department,
      total_working_days,
      present_days,
      unpaid_leave,
      attendance_deduction,
      net_payable
    FROM payroll_batch_items
    WHERE unpaid_leave > 0 OR attendance_deduction > 0
    ORDER BY created_at DESC
    LIMIT 100
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Leave deduction summary retrieved.'));
});

/**
 * 2. BANK MANAGEMENT SUB-MODULES
 */
const getEmployeeBankAccounts = asyncHandler(async (req, res) => {
  const records = await req.tenantDb.query(`
    SELECT * FROM employee_bank_details
    WHERE deleted_at IS NULL
    ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Employee bank accounts retrieved.'));
});

const getCompanyBankAccounts = asyncHandler(async (req, res) => {
  const accounts = [
    {
      id: 'BANK-CORP-01',
      account_name: 'NIB Insurance Corporate Salary Account',
      bank_name: 'HDFC Bank Ltd',
      account_number: '50200084729104',
      ifsc_code: 'HDFC0001234',
      branch: 'Bandra Kurla Complex, Mumbai',
      account_type: 'Current Account',
      balance: 14500000.00,
      status: 'Active'
    },
    {
      id: 'BANK-CORP-02',
      account_name: 'NIB Operations & Vendor Account',
      bank_name: 'State Bank of India',
      account_number: '38192049102',
      ifsc_code: 'SBIN0004567',
      branch: 'Nariman Point, Mumbai',
      account_type: 'Current Account',
      balance: 5200000.00,
      status: 'Active'
    }
  ];

  return res.status(200).json(new ApiResponse(200, accounts, 'Company bank accounts retrieved.'));
});

const getBankTransactions = asyncHandler(async (req, res) => {
  const records = await req.tenantDb.query(`
    SELECT 
      id,
      payment_reference,
      payment_method,
      amount,
      payment_date,
      status,
      recorded_by,
      created_at
    FROM payroll_payments
    ORDER BY created_at DESC
    LIMIT 100
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Bank transactions retrieved.'));
});

/**
 * 3. EXPENSE MANAGEMENT SUB-MODULES
 */
const getExpenses = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'expense_claims');
  const records = await req.tenantDb.query(`
    SELECT * FROM expense_claims
    WHERE deleted_at IS NULL
      ${sql}
    ORDER BY created_at DESC
    LIMIT 200
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Expenses retrieved.'));
});

const createExpense = asyncHandler(async (req, res) => {
  const {
    category,
    payee,
    employee_name,
    emp_id,
    department,
    expense_name,
    description,
    invoiceNo,
    amount,
    paymentMode,
    remarks,
    date
  } = req.body;
  if (!amount || !category) {
    throw new ApiError(400, 'Category and Amount are required.');
  }

  const currentYear = new Date().getFullYear();
  const expenseCode = `EXP-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const performer = req.user?.name || req.user?.email || 'Accountant';
  const staffName = employee_name || payee || 'Employee';
  const itemTitle = expense_name || description || category;
  const deptName = department || 'General';
  const expDate = date || new Date().toISOString().split('T')[0];

  const colMeta = await req.tenantDb.query("SHOW COLUMNS FROM `expense_claims`", { type: QueryTypes.SELECT }).catch(() => []);
  const cols = colMeta.map(c => c.Field.toLowerCase());
  const idMeta = colMeta.find(c => c.Field.toLowerCase() === 'id');
  const isAutoIncId = idMeta && String(idMeta.Extra || '').toLowerCase().includes('auto_increment');

  const uuid = crypto.randomUUID();
  const fields = [];
  const placeholders = [];
  const replacements = {};

  const addField = (col, param, val) => {
    if (cols.includes(col.toLowerCase())) {
      fields.push(`\`${col}\``);
      placeholders.push(`:${param}`);
      replacements[param] = val;
    }
  };

  if (!isAutoIncId) addField('id', 'id', uuid);
  addField('claim_id', 'claimId', expenseCode);
  addField('claimId', 'claimId', expenseCode);
  addField('claim_code', 'claimId', expenseCode);
  addField('claim_number', 'claimId', expenseCode);
  addField('employee_id', 'empId', emp_id || null);
  addField('employee_name', 'staffName', staffName);
  addField('emp_name', 'staffName', staffName);
  addField('empName', 'staffName', staffName);
  addField('department', 'deptName', deptName);
  addField('category', 'category', category);
  addField('expenseCategory', 'category', category);
  addField('expense_name', 'itemTitle', itemTitle);
  addField('description', 'description', description || remarks || itemTitle);
  addField('payee', 'staffName', staffName);
  addField('invoice_number', 'invoiceNo', invoiceNo || null);
  addField('amount', 'amount', parseFloat(amount) || 0);
  addField('payment_mode', 'paymentMode', paymentMode || 'Bank Transfer');
  addField('payment_method', 'paymentMode', paymentMode || 'Bank Transfer');
  addField('expense_date', 'expDate', expDate);
  addField('claim_date', 'expDate', expDate);
  addField('submitted_date', 'expDate', expDate);
  addField('status', 'status', 'Pending');
  addField('approval_status', 'status', 'Pending');
  addField('reimbursement_status', 'status', 'Pending');
  addField('approver', 'performer', performer);
  addField('remarks', 'remarks', remarks || description || 'Submitted via Expense Management');

  if (cols.includes('created_at')) { fields.push('`created_at`'); placeholders.push('NOW()'); }
  if (cols.includes('updated_at')) { fields.push('`updated_at`'); placeholders.push('NOW()'); }

  await req.tenantDb.query(
    `INSERT INTO expense_claims (${fields.join(', ')}) VALUES (${placeholders.join(', ')})`,
    { replacements }
  );

  return res.status(201).json(new ApiResponse(201, { id: isAutoIncId ? expenseCode : uuid, expenseCode }, 'Expense recorded successfully.'));
});

const getExpenseCategories = asyncHandler(async (req, res) => {
  const categories = [
    { id: 'EXP-CAT-01', name: 'Travel & Conveyance', code: 'TRAVEL', is_active: 1, limit: 25000 },
    { id: 'EXP-CAT-02', name: 'Office Supplies & Stationery', code: 'OFFICE', is_active: 1, limit: 15000 },
    { id: 'EXP-CAT-03', name: 'Client Entertainment & Meals', code: 'MEALS', is_active: 1, limit: 20000 },
    { id: 'EXP-CAT-04', name: 'Software & Cloud Licenses', code: 'SOFTWARE', is_active: 1, limit: 100000 },
    { id: 'EXP-CAT-05', name: 'Hardware & Maintenance', code: 'HARDWARE', is_active: 1, limit: 50000 },
    { id: 'EXP-CAT-06', name: 'Staff Welfare & Training', code: 'WELFARE', is_active: 1, limit: 30000 }
  ];

  return res.status(200).json(new ApiResponse(200, categories, 'Expense categories retrieved.'));
});

/**
 * 4. INVENTORY MANAGEMENT SUB-MODULES
 */
const getInventoryItems = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'inventory');
  const items = await req.tenantDb.query(`
    SELECT *,
      COALESCE(NULLIF(TRIM(CONCAT_WS(' ', brand, model)), ''), NULLIF(TRIM(serial_no), ''), NULLIF(TRIM(asset_code), ''), 'Inventory Item') as item_name,
      COALESCE(NULLIF(TRIM(asset_code), ''), NULLIF(TRIM(assetCode), ''), NULLIF(TRIM(serial_no), ''), id) as item_code,
      'Pcs' as unit,
      COALESCE(cost, 0) as unit_price,
      5 as reorder_level
    FROM inventory
    WHERE deleted_at IS NULL
      ${sql}
    ORDER BY created_at DESC
    LIMIT 200
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, items, 'Inventory items retrieved.'));
});

const getInventoryCategories = asyncHandler(async (req, res) => {
  const categories = [
    { id: 'INV-CAT-01', name: 'IT Hardware & Laptops', count: 142 },
    { id: 'INV-CAT-02', name: 'Monitors & Peripherals', count: 98 },
    { id: 'INV-CAT-03', name: 'Office Furniture & Chairs', count: 210 },
    { id: 'INV-CAT-04', name: 'Networking Equipment', count: 35 },
    { id: 'INV-CAT-05', name: 'Security & Access Devices', count: 18 }
  ];

  return res.status(200).json(new ApiResponse(200, categories, 'Inventory categories retrieved.'));
});

const getInventoryReceipts = asyncHandler(async (req, res) => {
  const receipts = await req.tenantDb.query(`
    SELECT id, asset_code, category, brand, model, vendor, cost, created_at
    FROM inventory
    WHERE vendor IS NOT NULL
    ORDER BY created_at DESC
    LIMIT 50
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, receipts, 'Inventory receipts retrieved.'));
});

const getInventoryIssues = asyncHandler(async (req, res) => {
  const issues = await req.tenantDb.query(`
    SELECT * FROM asset_allocation
    WHERE deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 50
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, issues, 'Inventory issues retrieved.'));
});

const getInventoryReturns = asyncHandler(async (req, res) => {
  const returns = await req.tenantDb.query(`
    SELECT * FROM asset_returns
    WHERE deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 50
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, returns, 'Inventory returns retrieved.'));
});

/**
 * 5. ASSET MANAGEMENT SUB-MODULES
 */
const getAssets = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'asset_allocation');
  const assets = await req.tenantDb.query(`
    SELECT * FROM asset_allocation
    WHERE deleted_at IS NULL
      ${sql}
    ORDER BY created_at DESC
    LIMIT 200
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, assets, 'Assets retrieved.'));
});

const getAssetCategories = asyncHandler(async (req, res) => {
  const categories = [
    { id: 'AST-CAT-01', name: 'Laptops & Workstations', depreciation_rate: 20 },
    { id: 'AST-CAT-02', name: 'Servers & Racks', depreciation_rate: 15 },
    { id: 'AST-CAT-03', name: 'Office Ergonomics', depreciation_rate: 10 },
    { id: 'AST-CAT-04', name: 'Biometric Devices', depreciation_rate: 15 }
  ];

  return res.status(200).json(new ApiResponse(200, categories, 'Asset categories retrieved.'));
});

const getAssetAllocations = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'asset_allocation');
  const records = await req.tenantDb.query(`
    SELECT * FROM asset_allocation
    WHERE deleted_at IS NULL
      ${sql}
    ORDER BY created_at DESC
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Asset allocations retrieved.'));
});

const getAssetMaintenance = asyncHandler(async (req, res) => {
  const records = await req.tenantDb.query(`
    SELECT id, asset_code, category, brand, model, issue, vendor, cost, updated_at
    FROM inventory
    WHERE issue IS NOT NULL AND deleted_at IS NULL
    ORDER BY updated_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, records, 'Asset maintenance records retrieved.'));
});

/**
 * 6. FINANCIAL REPORTS
 */
const getSalaryReport = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'payslips');

  const reports = await req.tenantDb.query(`
    SELECT 
      COALESCE(NULLIF(TRIM(department), ''), 'General') as department,
      CASE 
        WHEN salaryMonth IS NOT NULL AND salaryMonth != '' AND salaryMonth != '0.00' THEN salaryMonth
        WHEN salary_month IS NOT NULL AND salary_month != '' AND salary_month != '0.00' THEN salary_month
        WHEN month IS NOT NULL AND month != '' THEN month
        ELSE 'Current'
      END as payroll_month,
      COUNT(*) as payslip_count,
      SUM(COALESCE(grossSalary, gross_salary, 0)) as total_gross_salary,
      SUM(COALESCE(deductions, total_deductions, 0)) as total_deductions,
      SUM(COALESCE(netSalary, net_salary, 0)) as total_net_payable
    FROM payslips
    WHERE deleted_at IS NULL
      ${sql}
    GROUP BY 
      COALESCE(NULLIF(TRIM(department), ''), 'General'),
      CASE 
        WHEN salaryMonth IS NOT NULL AND salaryMonth != '' AND salaryMonth != '0.00' THEN salaryMonth
        WHEN salary_month IS NOT NULL AND salary_month != '' AND salary_month != '0.00' THEN salary_month
        WHEN month IS NOT NULL AND month != '' THEN month
        ELSE 'Current'
      END
    ORDER BY department ASC, total_net_payable DESC
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, reports, 'Salary reports retrieved.'));
});

const getAttendanceReport = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'daily_attendance');

  const reports = await req.tenantDb.query(`
    SELECT 
      COALESCE(NULLIF(TRIM(department), ''), 'General') as department,
      COUNT(*) as total_records,
      COUNT(CASE WHEN status = 'Present' OR attendance_status = 'Present' THEN 1 END) as present_count,
      COUNT(CASE WHEN status = 'Absent' OR attendance_status = 'Absent' THEN 1 END) as absent_count,
      ROUND(AVG(COALESCE(workingHours, 8)), 1) as avg_hours
    FROM daily_attendance
    WHERE deleted_at IS NULL
      ${sql}
    GROUP BY COALESCE(NULLIF(TRIM(department), ''), 'General')
    ORDER BY department ASC
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, reports, 'Attendance report retrieved.'));
});

const getBankReport = asyncHandler(async (req, res) => {
  const transactions = await req.tenantDb.query(`
    SELECT * FROM payroll_payments
    ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, transactions, 'Bank report retrieved.'));
});

const getExpenseReport = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'expense_claims');

  const expenses = await req.tenantDb.query(`
    SELECT 
      COALESCE(NULLIF(TRIM(department), ''), 'General') as department,
      category,
      COUNT(*) as claim_count,
      SUM(amount) as total_amount,
      SUM(CASE WHEN LOWER(COALESCE(reimbursement_status, status, '')) IN ('paid', 'reimbursed') THEN amount ELSE 0 END) as paid_amount,
      SUM(CASE WHEN LOWER(COALESCE(reimbursement_status, status, '')) NOT IN ('paid', 'reimbursed') THEN amount ELSE 0 END) as pending_amount
    FROM expense_claims
    WHERE deleted_at IS NULL
      ${sql}
    GROUP BY COALESCE(NULLIF(TRIM(department), ''), 'General'), category
    ORDER BY department ASC, total_amount DESC
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, expenses, 'Expense report retrieved.'));
});

const getInventoryReport = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'inventory');

  const reports = await req.tenantDb.query(`
    SELECT 
      COALESCE(NULLIF(TRIM(department), ''), 'General') as department,
      category,
      COUNT(*) as total_items,
      COUNT(CASE WHEN LOWER(COALESCE(status, '')) IN ('active', 'allocated', 'assigned', 'issued', 'in use') THEN 1 END) as allocated_count,
      COUNT(CASE WHEN LOWER(COALESCE(status, '')) IN ('available', 'in stock') THEN 1 END) as available_count,
      SUM(COALESCE(cost, 0)) as total_value
    FROM inventory
    WHERE deleted_at IS NULL
      ${sql}
    GROUP BY COALESCE(NULLIF(TRIM(department), ''), 'General'), category
    ORDER BY department ASC, total_items DESC
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, reports, 'Inventory report retrieved.'));
});

const getAssetReport = asyncHandler(async (req, res) => {
  const { sql, replacements } = await buildDeptBranchFilter(req, 'asset_allocation');

  const reports = await req.tenantDb.query(`
    SELECT 
      COALESCE(NULLIF(TRIM(department), ''), 'General') as department,
      COALESCE(NULLIF(TRIM(assetCategory), ''), asset_category, 'Other') as asset_category,
      COUNT(*) as total_allocations,
      COUNT(CASE WHEN LOWER(COALESCE(status, '')) IN ('active', 'allocated', 'assigned', 'issued', 'in use') THEN 1 END) as active_count
    FROM asset_allocation
    WHERE deleted_at IS NULL
      ${sql}
    GROUP BY COALESCE(NULLIF(TRIM(department), ''), 'General'), COALESCE(NULLIF(TRIM(assetCategory), ''), asset_category, 'Other')
    ORDER BY department ASC, total_allocations DESC
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, reports, 'Asset report retrieved.'));
});

const getLoans = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const loans = await req.tenantDb.query(`
    SELECT * FROM employee_loans WHERE deleted_at IS NULL ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, loans, 'Loans retrieved successfully.'));
});

const createLoan = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { employee_name, emp_id, department, loan_amount, tenure_months, emi_amount, disbursed_date, remarks } = req.body;
  if (!employee_name || !loan_amount) throw new ApiError(400, 'Employee Name and Loan Amount are required.');
  const id = crypto.randomUUID();
  const loan_code = `LN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const tenure = parseInt(tenure_months) || 12;
  const amount = parseFloat(loan_amount) || 0;
  const emi = emi_amount ? parseFloat(emi_amount) : (amount / tenure).toFixed(2);

  await req.tenantDb.query(`
    INSERT INTO employee_loans (
      id, loan_code, employee_name, emp_id, department, loan_amount, tenure_months, emi_amount, disbursed_date, status, remarks, created_at, updated_at
    ) VALUES (
      :id, :loan_code, :employee_name, :emp_id, :department, :amount, :tenure, :emi, :disbursed_date, 'Active', :remarks, NOW(), NOW()
    )
  `, {
    replacements: {
      id, loan_code, employee_name, emp_id: emp_id || null, department: department || 'General', amount, tenure, emi,
      disbursed_date: disbursed_date || new Date().toISOString().split('T')[0], remarks: remarks || null
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, loan_code }, 'Loan registered successfully.'));
});

const getDeductions = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const deductions = await req.tenantDb.query(`
    SELECT * FROM salary_deductions WHERE deleted_at IS NULL ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, deductions, 'Deductions retrieved successfully.'));
});

const createDeduction = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { employee_name, emp_id, deduction_type, amount, month, year, remarks } = req.body;
  if (!employee_name || !amount || !deduction_type) throw new ApiError(400, 'Employee, Deduction Type, and Amount are required.');
  const id = crypto.randomUUID();
  const deduction_code = `DED-${Math.floor(1000 + Math.random() * 9000)}`;

  await req.tenantDb.query(`
    INSERT INTO salary_deductions (
      id, deduction_code, employee_name, emp_id, deduction_type, amount, month, year, status, remarks, created_at, updated_at
    ) VALUES (
      :id, :deduction_code, :employee_name, :emp_id, :deduction_type, :amount, :month, :year, 'Applied', :remarks, NOW(), NOW()
    )
  `, {
    replacements: {
      id, deduction_code, employee_name, emp_id: emp_id || null, deduction_type,
      amount: parseFloat(amount) || 0,
      month: month || new Date().toLocaleString('en-US', { month: 'short' }),
      year: year || String(new Date().getFullYear()),
      remarks: remarks || null
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, deduction_code }, 'Deduction recorded successfully.'));
});

const createAttendancePunch = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { empId, name, department, date, checkIn, checkOut, status, workingHours, remarks } = req.body;
  if (!empId && !name) throw new ApiError(400, 'Employee ID or Name is required.');
  const id = crypto.randomUUID();
  const punchDate = date || new Date().toISOString().split('T')[0];

  await req.tenantDb.query(`
    INSERT INTO daily_attendance (
      id, date, empId, name, department, checkIn, checkOut, status, workingHours, remarks, created_at, updated_at
    ) VALUES (
      :id, :punchDate, :empId, :name, :department, :checkIn, :checkOut, :status, :workingHours, :remarks, NOW(), NOW()
    )
  `, {
    replacements: {
      id, punchDate, empId: empId || 'EMP', name: name || 'Employee', department: department || 'General',
      checkIn: checkIn || '09:00 AM', checkOut: checkOut || null, status: status || 'Present',
      workingHours: parseFloat(workingHours) || 8.0, remarks: remarks || null
    }
  });

  return res.status(201).json(new ApiResponse(201, { id }, 'Attendance punch recorded successfully.'));
});

const createOvertime = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { date, emp_id, employee_name, department, overtime_hours, hourly_rate, remarks } = req.body;
  if (!employee_name || !overtime_hours) throw new ApiError(400, 'Employee Name and Overtime Hours are required.');
  const id = crypto.randomUUID();
  const hrs = parseFloat(overtime_hours) || 0;
  const rate = parseFloat(hourly_rate) || 250;
  const total = hrs * rate;

  await req.tenantDb.query(`
    INSERT INTO overtime_records (
      id, date, emp_id, employee_name, department, overtime_hours, hourly_rate, total_amount, approved_by, status, remarks, created_at, updated_at
    ) VALUES (
      :id, :date, :emp_id, :employee_name, :department, :hrs, :rate, :total, :performer, 'Approved', :remarks, NOW(), NOW()
    )
  `, {
    replacements: {
      id, date: date || new Date().toISOString().split('T')[0], emp_id: emp_id || null, employee_name,
      department: department || 'Operations', hrs, rate, total, performer: req.user?.name || 'Accountant', remarks: remarks || null
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, total_amount: total }, 'Overtime recorded successfully.'));
});

const createEmployeeBankAccount = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { employee_name, emp_id, bank_name, account_number, ifsc_code, branch, account_type } = req.body;
  if (!employee_name || !account_number || !ifsc_code) throw new ApiError(400, 'Employee Name, Account Number and IFSC are required.');
  const id = crypto.randomUUID();

  await req.tenantDb.query(`
    INSERT INTO employee_bank_details (
      id, employee_name, emp_id, bank_name, account_number, ifsc_code, branch, account_type, status, created_at, updated_at
    ) VALUES (
      :id, :employee_name, :emp_id, :bank_name, :account_number, :ifsc_code, :branch, :account_type, 'Active', NOW(), NOW()
    )
  `, {
    replacements: {
      id, employee_name, emp_id: emp_id || null, bank_name: bank_name || 'Bank', account_number, ifsc_code,
      branch: branch || 'Main Branch', account_type: account_type || 'Savings'
    }
  });

  return res.status(201).json(new ApiResponse(201, { id }, 'Employee bank details saved successfully.'));
});

const createCompanyBankAccount = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { account_name, bank_name, account_number, ifsc_code, branch, account_type, balance } = req.body;
  if (!account_name || !account_number) throw new ApiError(400, 'Account Name and Account Number are required.');
  const id = crypto.randomUUID();

  await req.tenantDb.query(`
    INSERT INTO company_bank_accounts (
      id, account_name, bank_name, account_number, ifsc_code, branch, account_type, balance, status, created_at, updated_at
    ) VALUES (
      :id, :account_name, :bank_name, :account_number, :ifsc_code, :branch, :account_type, :balance, 'Active', NOW(), NOW()
    )
  `, {
    replacements: {
      id, account_name, bank_name: bank_name || 'HDFC Bank', account_number, ifsc_code: ifsc_code || 'HDFC0001',
      branch: branch || 'Corporate Branch', account_type: account_type || 'Current Account', balance: parseFloat(balance) || 0.00
    }
  });

  return res.status(201).json(new ApiResponse(201, { id }, 'Company bank account created successfully.'));
});

const createBankTransaction = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { transaction_ref, account_number, type, amount, category, payment_mode, date, remarks } = req.body;
  if (!amount) throw new ApiError(400, 'Amount is required.');
  const id = crypto.randomUUID();
  const ref = transaction_ref || `TXN-${Date.now().toString().slice(-6)}`;

  await req.tenantDb.query(`
    INSERT INTO bank_transactions (
      id, transaction_ref, account_number, type, amount, category, payment_mode, date, status, remarks, created_at, updated_at
    ) VALUES (
      :id, :ref, :account_number, :type, :amount, :category, :payment_mode, :date, 'Completed', :remarks, NOW(), NOW()
    )
  `, {
    replacements: {
      id, ref, account_number: account_number || 'Corporate Current A/C', type: type || 'Debit',
      amount: parseFloat(amount) || 0, category: category || 'Operations', payment_mode: payment_mode || 'NEFT',
      date: date || new Date().toISOString().split('T')[0], remarks: remarks || null
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, ref }, 'Bank transaction recorded successfully.'));
});

const createExpenseCategory = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { name, code, monthly_budget } = req.body;
  if (!name) throw new ApiError(400, 'Category Name is required.');
  const id = crypto.randomUUID();

  await req.tenantDb.query(`
    INSERT INTO expense_categories (id, name, code, monthly_budget, is_active, created_at, updated_at)
    VALUES (:id, :name, :code, :monthly_budget, 1, NOW(), NOW())
  `, {
    replacements: {
      id, name, code: code || name.toUpperCase().slice(0, 6), monthly_budget: parseFloat(monthly_budget) || 0
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, name }, 'Expense category added successfully.'));
});

const approveExpense = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { action = 'approve', remarks } = req.body || {};
  const nextStatus = action === 'reject' ? 'Rejected' : 'Approved';
  const performer = req.user?.name || req.user?.email || 'Accountant';

  const cols = (await req.tenantDb.query("SHOW COLUMNS FROM `expense_claims`", { type: QueryTypes.SELECT }).catch(() => [])).map(c => c.Field.toLowerCase());
  const updates = [`status = :nextStatus`];
  const replacements = { id, nextStatus, performer };

  if (cols.includes('approval_status')) updates.push(`approval_status = :nextStatus`);
  if (cols.includes('approved_by')) updates.push(`approved_by = :performer`);
  if (cols.includes('approver')) updates.push(`approver = :performer`);
  if (cols.includes('remarks') && remarks !== undefined) {
    updates.push(`remarks = :remarks`);
    replacements.remarks = remarks;
  }
  if (cols.includes('updated_at')) updates.push(`updated_at = NOW()`);

  await req.tenantDb.query(
    `UPDATE expense_claims SET ${updates.join(', ')} WHERE id = :id`,
    { replacements }
  );
  return res.status(200).json(new ApiResponse(200, { id, status: nextStatus }, `Expense ${nextStatus.toLowerCase()} successfully.`));
});

const createInventoryItem = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const {
    assetCode, item_code, category, brand, model, item_name,
    serialNo, quantity, unit_price, department, vendor, branch
  } = req.body;
  const id = crypto.randomUUID();
  const code = assetCode || item_code || `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const activeBranch = branch || (req.headers['x-branch-id'] && req.headers['x-branch-id'] !== 'ALL' ? req.headers['x-branch-id'] : null) || 'NIB Corporate Headquarters';

  let resolvedBrand = brand || '';
  let resolvedModel = model || '';
  if (!resolvedBrand && !resolvedModel && item_name) {
    const parts = String(item_name).trim().split(/\s+/);
    resolvedBrand = parts[0] || 'Standard';
    resolvedModel = parts.slice(1).join(' ') || '';
  }

  let resolvedBranchId = null;
  if (activeBranch) {
    const [bRow] = await req.tenantDb.query(
      'SELECT id FROM branches WHERE branch_name = :branch OR id = :branch LIMIT 1',
      { replacements: { branch: activeBranch }, type: QueryTypes.SELECT }
    ).catch(() => []);
    if (bRow?.id) resolvedBranchId = bRow.id;
  }

  await req.tenantDb.query(`
    INSERT INTO inventory (
      id, assetCode, asset_code, category, brand, model, serialNo, serial_no, cost, department, vendor, branch_id, branch, status, created_at, updated_at
    ) VALUES (
      :id, :code, :code, :category, :brand, :model, :serialNo, :serialNo, :cost, :department, :vendor, :branchId, :branch, 'Available', NOW(), NOW()
    )
  `, {
    replacements: {
      id, code, category: category || 'General',
      brand: resolvedBrand || 'Standard',
      model: resolvedModel || '',
      serialNo: serialNo || `SN-${code}`,
      cost: parseFloat(unit_price) || 0.00,
      department: department || 'Stores',
      vendor: vendor || 'Corporate Supplies',
      branchId: resolvedBranchId || activeBranch,
      branch: activeBranch
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, code, item_name: item_name || `${resolvedBrand} ${resolvedModel}`.trim() }, 'Inventory item created successfully.'));
});

const getInventoryMovements = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const movements = await req.tenantDb.query(`
    SELECT * FROM inventory_movements WHERE deleted_at IS NULL ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, movements, 'Inventory movements retrieved.'));
});

const createInventoryMovement = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { item_name, movement_type, quantity, from_location, to_location, date, remarks } = req.body;
  if (!item_name || !movement_type) throw new ApiError(400, 'Item Name and Movement Type are required.');
  const id = crypto.randomUUID();
  const movement_code = `MOV-${Date.now().toString().slice(-6)}`;

  await req.tenantDb.query(`
    INSERT INTO inventory_movements (
      id, movement_code, item_name, movement_type, quantity, from_location, to_location, date, performed_by, remarks, created_at, updated_at
    ) VALUES (
      :id, :movement_code, :item_name, :movement_type, :quantity, :from_location, :to_location, :date, :performer, :remarks, NOW(), NOW()
    )
  `, {
    replacements: {
      id, movement_code, item_name, movement_type, quantity: parseInt(quantity) || 1,
      from_location: from_location || 'Central Warehouse', to_location: to_location || 'Branch Office',
      date: date || new Date().toISOString().split('T')[0], performer: req.user?.name || 'Accountant', remarks: remarks || null
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, movement_code }, 'Inventory movement logged successfully.'));
});

const getInventoryVendors = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const vendors = await req.tenantDb.query(`
    SELECT * FROM inventory_vendors WHERE deleted_at IS NULL ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, vendors, 'Vendors retrieved.'));
});

const createInventoryVendor = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { vendor_name, contact_person, phone, email, category, address } = req.body;
  if (!vendor_name) throw new ApiError(400, 'Vendor Name is required.');
  const id = crypto.randomUUID();
  const vendor_code = `VND-${Math.floor(1000 + Math.random() * 9000)}`;

  await req.tenantDb.query(`
    INSERT INTO inventory_vendors (
      id, vendor_code, vendor_name, contact_person, phone, email, category, address, status, created_at, updated_at
    ) VALUES (
      :id, :vendor_code, :vendor_name, :contact_person, :phone, :email, :category, :address, 'Active', NOW(), NOW()
    )
  `, {
    replacements: {
      id, vendor_code, vendor_name, contact_person: contact_person || null,
      phone: phone || null, email: email || null, category: category || 'General Supplies', address: address || null
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, vendor_code }, 'Vendor added successfully.'));
});

const getInventoryPurchases = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const purchases = await req.tenantDb.query(`
    SELECT * FROM inventory_purchases WHERE deleted_at IS NULL ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, purchases, 'Purchases retrieved.'));
});

const createInventoryPurchase = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { vendor_name, items_count, total_amount, order_date, status, payment_status } = req.body;
  if (!vendor_name || !total_amount) throw new ApiError(400, 'Vendor Name and Total Amount are required.');
  const id = crypto.randomUUID();
  const po_number = `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  await req.tenantDb.query(`
    INSERT INTO inventory_purchases (
      id, po_number, vendor_name, items_count, total_amount, order_date, status, payment_status, created_at, updated_at
    ) VALUES (
      :id, :po_number, :vendor_name, :items_count, :total_amount, :order_date, :status, :payment_status, NOW(), NOW()
    )
  `, {
    replacements: {
      id, po_number, vendor_name, items_count: parseInt(items_count) || 1,
      total_amount: parseFloat(total_amount) || 0, order_date: order_date || new Date().toISOString().split('T')[0],
      status: status || 'Received', payment_status: payment_status || 'Paid'
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, po_number }, 'Purchase order logged successfully.'));
});

const createAssetAllocation = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { employee, empId, department, assetCategory, assetName, assetCode, serialNumber } = req.body;
  if (!employee || !assetCode) throw new ApiError(400, 'Employee and Asset Code are required.');
  const id = crypto.randomUUID();
  const allocationId = `ALC-${Date.now().toString().slice(-6)}`;

  await req.tenantDb.query(`
    INSERT INTO asset_allocation (
      id, allocationId, employee, empId, department, assetCategory, assetName, assetCode, serialNumber, issueDate, status, created_at, updated_at
    ) VALUES (
      :id, :allocationId, :employee, :empId, :department, :assetCategory, :assetName, :assetCode, :serialNumber, CURDATE(), 'Assigned', NOW(), NOW()
    )
  `, {
    replacements: {
      id, allocationId, employee, empId: empId || null, department: department || 'General',
      assetCategory: assetCategory || 'IT Equipment', assetName: assetName || 'Corporate Asset',
      assetCode, serialNumber: serialNumber || null
    }
  });

  await req.tenantDb.query(`
    UPDATE inventory SET status = 'Assigned', employee = :employee, empId = :empId WHERE assetCode = :assetCode OR asset_code = :assetCode
  `, { replacements: { employee, empId: empId || null, assetCode } }).catch(() => {});

  return res.status(201).json(new ApiResponse(201, { id, allocationId }, 'Asset allocated successfully.'));
});

const createAssetReturn = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { asset_code, employee_name, return_date, condition_status, remarks } = req.body;
  if (!asset_code) throw new ApiError(400, 'Asset Code is required.');
  const id = crypto.randomUUID();
  const return_code = `RET-${Date.now().toString().slice(-6)}`;

  await req.tenantDb.query(`
    INSERT INTO asset_returns (
      id, return_code, asset_code, employee_name, return_date, condition_status, remarks, created_at, updated_at
    ) VALUES (
      :id, :return_code, :asset_code, :employee_name, :return_date, :condition_status, :remarks, NOW(), NOW()
    )
  `, {
    replacements: {
      id, return_code, asset_code, employee_name: employee_name || 'Employee',
      return_date: return_date || new Date().toISOString().split('T')[0],
      condition_status: condition_status || 'Good', remarks: remarks || null
    }
  });

  await req.tenantDb.query(`
    UPDATE inventory SET status = 'Available', employee = NULL, empId = NULL WHERE assetCode = :asset_code OR asset_code = :asset_code
  `, { replacements: { asset_code } }).catch(() => {});

  await req.tenantDb.query(`
    UPDATE asset_allocation SET status = 'Returned' WHERE assetCode = :asset_code
  `, { replacements: { asset_code } }).catch(() => {});

  return res.status(201).json(new ApiResponse(201, { id, return_code }, 'Asset returned successfully.'));
});

const createAssetMaintenance = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { asset_code, issue_description, vendor, cost, maintenance_date } = req.body;
  if (!asset_code || !issue_description) throw new ApiError(400, 'Asset Code and Issue Description are required.');
  const id = crypto.randomUUID();
  const maintenance_code = `MNT-${Date.now().toString().slice(-6)}`;

  await req.tenantDb.query(`
    INSERT INTO asset_maintenance (
      id, maintenance_code, asset_code, issue_description, vendor, cost, maintenance_date, status, created_at, updated_at
    ) VALUES (
      :id, :maintenance_code, :asset_code, :issue_description, :vendor, :cost, :maintenance_date, 'In Progress', NOW(), NOW()
    )
  `, {
    replacements: {
      id, maintenance_code, asset_code, issue_description, vendor: vendor || null,
      cost: parseFloat(cost) || 0, maintenance_date: maintenance_date || new Date().toISOString().split('T')[0]
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, maintenance_code }, 'Asset maintenance recorded successfully.'));
});

const getAssetDepreciation = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const records = await req.tenantDb.query(`
    SELECT * FROM asset_depreciation WHERE deleted_at IS NULL ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, records, 'Asset depreciation records retrieved.'));
});

const createAssetDepreciation = asyncHandler(async (req, res) => {
  await ensureFinanceSubmoduleTables(req.tenantDb);
  const { asset_code, original_cost, depreciation_rate, financial_year } = req.body;
  if (!asset_code || !original_cost) throw new ApiError(400, 'Asset Code and Cost are required.');
  const id = crypto.randomUUID();
  const cost = parseFloat(original_cost) || 0;
  const rate = parseFloat(depreciation_rate) || 15.0;
  const depAmount = (cost * (rate / 100)).toFixed(2);
  const currVal = (cost - depAmount).toFixed(2);

  await req.tenantDb.query(`
    INSERT INTO asset_depreciation (
      id, asset_code, original_cost, depreciation_rate, depreciation_amount, current_value, financial_year, created_at, updated_at
    ) VALUES (
      :id, :asset_code, :cost, :rate, :depAmount, :currVal, :financial_year, NOW(), NOW()
    )
  `, {
    replacements: {
      id, asset_code, cost, rate, depAmount, currVal,
      financial_year: financial_year || `FY ${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, depreciation_amount: depAmount, current_value: currVal }, 'Depreciation calculated and logged.'));
});

module.exports = {
  getBranches,
  getAttendanceSummary,
  getMonthlyAttendance,
  getEmployeeAttendance,
  getOvertimeRecords,
  createOvertime,
  createAttendancePunch,
  getLeaveDeductionSummary,
  getLoans,
  createLoan,
  getDeductions,
  createDeduction,
  getEmployeeBankAccounts,
  createEmployeeBankAccount,
  getCompanyBankAccounts,
  createCompanyBankAccount,
  getBankTransactions,
  createBankTransaction,
  getExpenses,
  createExpense,
  getExpenseCategories,
  createExpenseCategory,
  approveExpense,
  getInventoryItems,
  createInventoryItem,
  getInventoryCategories,
  getInventoryMovements,
  createInventoryMovement,
  getInventoryReceipts,
  getInventoryIssues,
  getInventoryReturns,
  getInventoryVendors,
  createInventoryVendor,
  getInventoryPurchases,
  createInventoryPurchase,
  getAssets,
  getAssetCategories,
  getAssetAllocations,
  createAssetAllocation,
  createAssetReturn,
  getAssetMaintenance,
  createAssetMaintenance,
  getAssetDepreciation,
  createAssetDepreciation,
  getSalaryReport,
  getAttendanceReport,
  getBankReport,
  getExpenseReport,
  getInventoryReport,
  getAssetReport
};
