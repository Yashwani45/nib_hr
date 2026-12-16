// backend/controllers/talent/hr_enterprise_controller.js
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * Helper to build branch filter for HR operations
 */
const getBranchFilter = (req, tableAlias = '') => {
  const rawReqBranch = req.query?.branch || req.query?.branchId || req.headers['x-branch-id'];
  const isAllRequested =
    req.isAllBranches === true && (!req.user?.branchId || req.user?.hasCompanyWideAccess);
  const activeBranchId = isAllRequested
    ? 'ALL'
    : (
        req.branchId ||
        (rawReqBranch && String(rawReqBranch).toUpperCase() === 'ALL'
          ? 'ALL'
          : (rawReqBranch || req.user?.branchId))
      );

  let rawBranchName =
    req.branchName ||
    req.query?.branchName ||
    req.headers['x-branch-name'] ||
    req.user?.branchName;
  if (typeof rawBranchName === 'string' && rawBranchName.includes('%')) {
    try {
      rawBranchName = decodeURIComponent(rawBranchName);
    } catch {}
  }
  const activeBranchName = rawBranchName ? String(rawBranchName).trim() : null;

  if (!activeBranchId || String(activeBranchId).toUpperCase() === 'ALL') {
    return { sql: '', replacements: {} };
  }

  const prefix = tableAlias ? `${tableAlias}.` : '';
  return {
    branchId: activeBranchId,
    branchName: activeBranchName,
    sql: `AND (${prefix}branch_id = :branchId OR ${prefix}branch = :branchName OR ${prefix}branch = :branchId OR :branchName IS NULL OR ${prefix}branch IS NULL)`,
    replacements: { branchId: activeBranchId, branchName: activeBranchName || activeBranchId }
  };
};

// ==============================================================
// 1. DASHBOARD OVERVIEW & ANALYTICS
// ==============================================================
const getHrOverviewStats = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { department, branch } = req.query;

  let deptFilterSql = '';
  const replacements = { ...branchFilter.replacements };
  if (department && department !== 'ALL') {
    deptFilterSql = ' AND department = :dept';
    replacements.dept = department;
  }

  const today = new Date().toISOString().split('T')[0];
  replacements.today = today;

  // 1. Employee Metrics
  const [empCounts] = await req.tenantDb.query(`
    SELECT 
      COUNT(*) as totalEmployees,
      SUM(CASE WHEN (employeeStatus = 'Active' OR status = 'Active' OR (employeeStatus IS NULL AND status IS NULL)) THEN 1 ELSE 0 END) as activeEmployees,
      SUM(CASE WHEN (employeeStatus IN ('Inactive', 'Terminated', 'Resigned') OR status IN ('Inactive', 'Terminated', 'Resigned')) THEN 1 ELSE 0 END) as inactiveEmployees,
      SUM(CASE WHEN dateOfJoining >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) as newJoiners
    FROM employees
    WHERE 1=1 ${branchFilter.sql} ${deptFilterSql}
  `, { replacements, type: QueryTypes.SELECT });

  const totalEmployees = parseInt(empCounts?.totalEmployees, 10) || 0;
  const activeEmployees = parseInt(empCounts?.activeEmployees, 10) || totalEmployees;
  const newJoiners = parseInt(empCounts?.newJoiners, 10) || 0;

  // 2. Attendance & Leaves Today
  const [attCounts] = await req.tenantDb.query(`
    SELECT 
      COUNT(DISTINCT CASE WHEN COALESCE(status, attendance_status) IN ('Present', 'Half Day', 'Late', 'P') THEN COALESCE(empId, employeeId, name) END) as presentToday,
      COUNT(DISTINCT CASE WHEN COALESCE(status, attendance_status) = 'Late' OR COALESCE(lateComing, 0) > 0 OR COALESCE(late_minutes, 0) > 0 THEN COALESCE(empId, employeeId, name) END) as lateToday,
      COUNT(DISTINCT CASE WHEN COALESCE(checkIn, check_in_time) IS NOT NULL AND COALESCE(checkOut, check_out_time) IS NULL THEN COALESCE(empId, employeeId, name) END) as missingPunches
    FROM daily_attendance
    WHERE deleted_at IS NULL AND date = :today ${branchFilter.sql}
  `, { replacements, type: QueryTypes.SELECT }).catch(() => [{ presentToday: 0, lateToday: 0, missingPunches: 0 }]);

  const presentToday = parseInt(attCounts?.presentToday, 10) || 0;
  const lateToday = parseInt(attCounts?.lateToday, 10) || 0;
  const missingPunches = parseInt(attCounts?.missingPunches, 10) || 0;

  const [leaveCounts] = await req.tenantDb.query(`
    SELECT COUNT(*) as onLeaveToday
    FROM leave_requests
    WHERE deleted_at IS NULL AND LOWER(COALESCE(status, '')) LIKE '%approved%' AND :today BETWEEN COALESCE(fromDate, from_date) AND COALESCE(toDate, to_date)
  `, { replacements, type: QueryTypes.SELECT }).catch(() => [{ onLeaveToday: 0 }]);

  const employeesOnLeave = parseInt(leaveCounts?.onLeaveToday, 10) || 0;
  const absentToday = Math.max(0, activeEmployees - presentToday - employeesOnLeave);
  const attendancePercentage = activeEmployees > 0 ? Math.round((presentToday / activeEmployees) * 100) : 0;

  // 3. Pending Approvals (Leaves, Expenses, Regularizations)
  const [pendingLeaves] = await req.tenantDb.query(`
    SELECT COUNT(*) as cnt FROM leave_requests WHERE deleted_at IS NULL AND LOWER(COALESCE(status, 'Pending')) LIKE '%pending%'
  `, { type: QueryTypes.SELECT }).catch(() => [{ cnt: 0 }]);

  const [pendingExpenses] = await req.tenantDb.query(`
    SELECT COUNT(*) as cnt FROM expense_claims WHERE deleted_at IS NULL AND LOWER(COALESCE(approval_status, status, 'Pending')) = 'pending'
  `, { type: QueryTypes.SELECT }).catch(() => [{ cnt: 0 }]);

  const [pendingReg] = await req.tenantDb.query(`
    SELECT COUNT(*) as cnt FROM attendance_regularization WHERE deleted_at IS NULL AND LOWER(COALESCE(status, 'Pending')) LIKE '%pending%'
  `, { type: QueryTypes.SELECT }).catch(() => [{ cnt: 0 }]);

  // Helpdesk breakdown (combine/prefer enterprise tickets table, fallback to hr_tickets)
  const [ticketStats] = await req.tenantDb.query(`
    SELECT
      SUM(CASE WHEN LOWER(COALESCE(status, '')) = 'new' THEN 1 ELSE 0 END) as newTickets,
      SUM(CASE WHEN LOWER(COALESCE(status, '')) IN ('open', 'accepted', 'reopened', 'pending') THEN 1 ELSE 0 END) as openTickets,
      SUM(CASE WHEN LOWER(COALESCE(status, '')) IN ('in progress', 'in_progress') THEN 1 ELSE 0 END) as inProgressTickets,
      SUM(CASE WHEN LOWER(COALESCE(status, '')) IN ('resolved', 'closed') THEN 1 ELSE 0 END) as resolvedTickets,
      SUM(CASE WHEN LOWER(COALESCE(status, '')) IN ('open', 'new', 'in progress') AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) as overdueTickets
    FROM tickets
    WHERE deleted_at IS NULL
  `, { type: QueryTypes.SELECT }).catch(() => [null]);

  const [hrTicketFallback] = await req.tenantDb.query(`
    SELECT
      SUM(CASE WHEN LOWER(COALESCE(status, '')) = 'new' THEN 1 ELSE 0 END) as newTickets,
      SUM(CASE WHEN LOWER(COALESCE(status, '')) IN ('open', 'pending') THEN 1 ELSE 0 END) as openTickets,
      SUM(CASE WHEN LOWER(COALESCE(status, '')) = 'in progress' THEN 1 ELSE 0 END) as inProgressTickets,
      SUM(CASE WHEN LOWER(COALESCE(status, '')) IN ('resolved', 'closed') THEN 1 ELSE 0 END) as resolvedTickets
    FROM hr_tickets
    WHERE deleted_at IS NULL
  `, { type: QueryTypes.SELECT }).catch(() => [{}]);

  const newTickets = (parseInt(ticketStats?.newTickets, 10) || 0) + (parseInt(hrTicketFallback?.newTickets, 10) || 0);
  const openTickets = (parseInt(ticketStats?.openTickets, 10) || 0) + (parseInt(hrTicketFallback?.openTickets, 10) || 0);
  const inProgressTickets = (parseInt(ticketStats?.inProgressTickets, 10) || 0) + (parseInt(hrTicketFallback?.inProgressTickets, 10) || 0);
  const resolvedTickets = (parseInt(ticketStats?.resolvedTickets, 10) || 0) + (parseInt(hrTicketFallback?.resolvedTickets, 10) || 0);
  const overdueTickets = parseInt(ticketStats?.overdueTickets, 10) || 0;
  const pendingHelpdeskCount = newTickets + openTickets + inProgressTickets;

  // 4. Salary & Finance Requests
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const [payrollStats] = await req.tenantDb.query(`
    SELECT
      COUNT(*) as totalSalaryRecords,
      SUM(CASE WHEN LOWER(COALESCE(payrollStatus, '')) IN ('processed', 'calculated', 'approved', 'paid') OR LOWER(COALESCE(paymentStatus, '')) = 'paid' THEN 1 ELSE 0 END) as processedSalaries,
      SUM(CASE WHEN LOWER(COALESCE(payrollStatus, '')) NOT IN ('processed', 'calculated', 'approved', 'paid') AND LOWER(COALESCE(paymentStatus, '')) <> 'paid' THEN 1 ELSE 0 END) as pendingSalaries
    FROM payroll_process
    WHERE deleted_at IS NULL
  `, { type: QueryTypes.SELECT }).catch(() => [{ totalSalaryRecords: 0, processedSalaries: 0, pendingSalaries: 0 }]);

  const [finRequests] = await req.tenantDb.query(`
    SELECT 
      COUNT(*) as totalRequests,
      SUM(CASE WHEN status IN ('Submitted', 'Under Finance Review', 'Pending') THEN 1 ELSE 0 END) as pendingFinance,
      SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) as approvedFinance,
      SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completedFinance
    FROM hr_finance_requests
    WHERE deleted_at IS NULL ${branchFilter.sql}
  `, { replacements, type: QueryTypes.SELECT }).catch(() => [{ totalRequests: 0, pendingFinance: 0, approvedFinance: 0, completedFinance: 0 }]);

  const pendingFinanceRequests = parseInt(finRequests?.pendingFinance, 10) || 0;
  const totalRequestsSent = parseInt(finRequests?.totalRequests, 10) || 0;

  // 5. Assets Count
  const [assetCounts] = await req.tenantDb.query(`
    SELECT 
      COUNT(*) as totalAssets,
      SUM(CASE WHEN status IN ('Assigned', 'In Use', 'Allocated') THEN 1 ELSE 0 END) as assignedAssets
    FROM inventory
    WHERE deleted_at IS NULL
  `, { type: QueryTypes.SELECT }).catch(() => [{ totalAssets: 0, assignedAssets: 0 }]);

  const totalAssets = parseInt(assetCounts?.totalAssets, 10) || 0;
  const assignedAssets = parseInt(assetCounts?.assignedAssets, 10) || 0;

  // 5b. Exit Management active separations
  const [exitCounts] = await req.tenantDb.query(`
    SELECT COUNT(*) as activeExits
    FROM exit_requests
    WHERE deleted_at IS NULL AND LOWER(COALESCE(status, '')) NOT IN ('completed', 'closed', 'cancelled', 'rejected')
  `, { type: QueryTypes.SELECT }).catch(() => [{ activeExits: 0 }]);
  const activeExits = parseInt(exitCounts?.activeExits, 10) || 0;

  // 6. Department Breakdown
  const deptBreakdown = await req.tenantDb.query(`
    SELECT 
      COALESCE(department, 'General') as department,
      COUNT(*) as count,
      ROUND((COUNT(*) * 100.0 / NULLIF(:activeEmp, 0)), 1) as percentage
    FROM employees
    WHERE (employeeStatus = 'Active' OR status = 'Active' OR status IS NULL)
    GROUP BY department
    ORDER BY count DESC
    LIMIT 8
  `, { replacements: { activeEmp: activeEmployees || 1 }, type: QueryTypes.SELECT }).catch(() => []);

  // 7. Recent HR Activities
  const recentActivities = await req.tenantDb.query(`
    SELECT id, employee_name, activity, activity_type, performed_by, status, details, created_at
    FROM hr_activity_logs
    ORDER BY created_at DESC
    LIMIT 10
  `, { type: QueryTypes.SELECT }).catch(() => []);

  const pendingLeavesCnt = parseInt(pendingLeaves?.cnt, 10) || 0;
  const pendingExpensesCnt = parseInt(pendingExpenses?.cnt, 10) || 0;
  const otherHrCnt = parseInt(pendingReg?.cnt, 10) || 0;

  return res.status(200).json(new ApiResponse(200, {
    cards: {
      totalEmployees,
      activeEmployees,
      presentToday,
      absentToday,
      employeesOnLeave,
      pendingLeaveApprovals: pendingLeavesCnt,
      pendingExpenseApprovals: pendingExpensesCnt,
      pendingHelpdeskRequests: pendingHelpdeskCount,
      salaryProcessingStatus: pendingFinanceRequests > 0 ? 'Pending Finance' : 'Processed',
      pendingFinanceRequests,
      totalAssets,
      assignedAssets,
      activeExits
    },
    sections: {
      attendanceOverview: {
        presentToday,
        absentToday,
        lateToday,
        employeesOnLeave,
        missingPunches,
        attendancePercentage
      },
      employeeOverview: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees: parseInt(empCounts?.inactiveEmployees, 10) || 0,
        newJoiners,
        departmentBreakdown: deptBreakdown
      },
      salaryOverview: {
        currentPayrollMonth: currentMonth,
        currentMonth,
        totalSalaryRecords: parseInt(payrollStats?.totalSalaryRecords, 10) || 0,
        processedSalaries: parseInt(payrollStats?.processedSalaries, 10) || 0,
        pendingSalaries: parseInt(payrollStats?.pendingSalaries, 10) || 0,
        requestsSentToFinance: totalRequestsSent,
        totalRequests: totalRequestsSent,
        pendingFinance: pendingFinanceRequests,
        approvedFinance: parseInt(finRequests?.approvedFinance, 10) || 0,
        completedFinance: parseInt(finRequests?.completedFinance, 10) || 0,
        financeApprovalStatus: pendingFinanceRequests > 0 ? 'Pending Finance' : (totalRequestsSent > 0 ? 'Approved / Processed' : 'Up to Date')
      },
      pendingApprovals: {
        leaveRequests: pendingLeavesCnt,
        leaves: pendingLeavesCnt,
        expenseRequests: pendingExpensesCnt,
        expenses: pendingExpensesCnt,
        otherHrRequests: otherHrCnt
      },
      helpdeskOverview: {
        newTickets,
        openTickets,
        inProgressTickets,
        resolvedTickets,
        overdueTickets
      },
      recentActivities
    }
  }, 'HR Overview statistics retrieved successfully.'));
});

// ==============================================================
// 2. EMPLOYEE MANAGEMENT (CRUD, DIRECTORY, BANK DETAILS)
// ==============================================================
const createEmployee = asyncHandler(async (req, res) => {
  const {
    // Personal Information
    employee_name, firstName, lastName, photo, dateOfBirth, gender, mobileNumber, email, emergencyContact,
    // Employment Information
    employeeCode, company, branch_id, branch, department, designation, employeeType, dateOfJoining, reportingManager, shift, employeeStatus,
    // Address Information
    currentAddress, permanentAddress, city, state, pincode,
    // Bank Information
    accountHolderName, bankName, accountNumber, ifscCode, bankBranch, accountType,
    // Additional Information
    highestDegree, prevCompany, prevDesignation, remarks, basicSalary, grossSalary
  } = req.body;

  const resolvedName = (employee_name || employeeName || req.body.name || `${firstName || ''} ${lastName || ''}`).trim();
  if (!resolvedName) {
    throw new ApiError(400, 'Employee Name is required.');
  }

  // Prevent duplicate email
  if (email) {
    const [dup] = await req.tenantDb.query(`
      SELECT id FROM employees WHERE (email = :email OR officialEmail = :email) LIMIT 1
    `, { replacements: { email: email.trim() }, type: QueryTypes.SELECT });
    if (dup) {
      throw new ApiError(400, `An employee with email ${email} already exists.`);
    }
  }

  const id = crypto.randomUUID();
  const currentYear = new Date().getFullYear();
  const autoCode = employeeCode || `EMP-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const branchName = branch || req.user?.branchName || 'Main Branch';
  const branchId = branch_id || req.user?.branchId || null;

  // Insert into employees table
  await req.tenantDb.query(`
    INSERT INTO employees (
      id, employeeId, employeeCode, employee_name, employeeName, firstName, lastName,
      photo, dateOfBirth, gender, mobileNumber, email, officialEmail,
      company, branch_id, branch, department, designation,
      employeeType, dateOfJoining, reportingManager, shift, employeeStatus, status,
      currentAddress, permanentAddress, highestDegree, prevCompany, prevDesignation,
      basicSalary, grossSalary, bankName, accountHolderName, accountNumber, ifscCode, branchName,
      created_at, updated_at
    ) VALUES (
      :id, :autoCode, :autoCode, :resolvedName, :resolvedName, :firstName, :lastName,
      :photo, :dateOfBirth, :gender, :mobileNumber, :email, :email,
      :company, :branchId, :branchName, :department, :designation,
      :employeeType, :dateOfJoining, :reportingManager, :shift, :employeeStatus, :employeeStatus,
      :currentAddress, :permanentAddress, :highestDegree, :prevCompany, :prevDesignation,
      :basicSalary, :grossSalary, :bankName, :accountHolderName, :accountNumber, :ifscCode, :bankBranch,
      NOW(), NOW()
    )
  `, {
    replacements: {
      id,
      autoCode,
      resolvedName,
      firstName: firstName || resolvedName.split(' ')[0] || '',
      lastName: lastName || resolvedName.split(' ').slice(1).join(' ') || '',
      photo: photo || null,
      dateOfBirth: dateOfBirth || null,
      gender: gender || 'Male',
      mobileNumber: mobileNumber || null,
      email: email ? email.trim() : null,
      company: company || req.user?.companyName || 'NIB Insurance',
      branchId,
      branchName,
      department: department || 'General',
      designation: designation || 'Staff',
      employeeType: employeeType || 'Full-Time',
      dateOfJoining: dateOfJoining || new Date().toISOString().split('T')[0],
      reportingManager: reportingManager || null,
      shift: shift || 'General Shift',
      employeeStatus: employeeStatus || 'Active',
      currentAddress: currentAddress || null,
      permanentAddress: permanentAddress || null,
      highestDegree: highestDegree || null,
      prevCompany: prevCompany || null,
      prevDesignation: prevDesignation || null,
      basicSalary: basicSalary || '25000',
      grossSalary: grossSalary || '35000',
      bankName: bankName || null,
      accountHolderName: accountHolderName || resolvedName,
      accountNumber: accountNumber || null,
      ifscCode: ifscCode || null,
      bankBranch: bankBranch || branchName
    }
  });

  // Automatically insert Bank Details record
  if (accountNumber || bankName) {
    const bankId = crypto.randomUUID();
    await req.tenantDb.query(`
      INSERT INTO employee_bank_details (
        id, employee_id, employee_name, account_holder_name, bank_name,
        account_number, ifsc_code, branch_name, account_type, verification_status,
        branch_id, branch, created_at, updated_at
      ) VALUES (
        :bankId, :id, :resolvedName, :accountHolder, :bankName,
        :accountNumber, :ifscCode, :bankBranch, :accountType, 'Pending',
        :branchId, :branchName, NOW(), NOW()
      )
    `, {
      replacements: {
        bankId,
        id,
        resolvedName,
        accountHolder: accountHolderName || resolvedName,
        bankName: bankName || 'Standard Bank',
        accountNumber: accountNumber || null,
        ifscCode: ifscCode || null,
        bankBranch: bankBranch || branchName,
        accountType: accountType || 'Savings',
        branchId,
        branchName
      }
    });
  }

  // Provision User login for the new employee
  if (email) {
    const userId = crypto.randomUUID();
    const hash = await bcrypt.hash('welcome123', 10);
    await req.tenantDb.query(`
      INSERT INTO users (id, email, password, name, role, status, company_code, branch_id, created_at, updated_at)
      VALUES (:userId, :email, :hash, :resolvedName, 'Employee', 'Active', :company, :branchId, NOW(), NOW())
      ON DUPLICATE KEY UPDATE updated_at = NOW()
    `, {
      replacements: {
        userId,
        email: email.trim().toLowerCase(),
        hash,
        resolvedName,
        company: req.companyCode || '2731b266-27c4-483d-a699-382b022d6c50',
        branchId
      }
    }).catch(() => {});
  }

  // Log HR Activity
  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, branch_id, branch, created_at)
    VALUES (UUID(), :name, :code, 'Employee Onboarded', 'ONBOARDING', :performer, 'Completed', :details, :branchId, :branchName, NOW())
  `, {
    replacements: {
      name: resolvedName,
      code: autoCode,
      performer: req.user?.name || req.user?.email || 'HR Operations',
      details: `New employee created in department: ${department || 'General'}`,
      branchId,
      branchName
    }
  }).catch(() => {});

  return res.status(201).json(new ApiResponse(201, {
    id,
    employeeCode: autoCode,
    employee_name: resolvedName,
    department,
    designation,
    email
  }, 'Employee created successfully and login credentials provisioned.'));
});

const getAllEmployees = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { search, department, status, shift, page = 1, limit = 500 } = req.query;

  const userRole = String(
    typeof req.user?.role === 'object'
      ? (req.user.role.name || req.user.role.roleName || '')
      : (req.user?.role || '')
  ).trim();
  const userDept = String(req.user?.department || req.user?.departmentName || req.user?.employee?.department || '').trim();
  const isCompanyWide = ['SuperAdmin', 'Admin', 'HRAdmin'].includes(userRole);
  const scopedDept =
    !isCompanyWide && userDept && !['all', 'administration', 'general'].includes(userDept.toLowerCase())
      ? userDept
      : null;

  let querySql = `
    SELECT 
      e.*,
      COALESCE(NULLIF(e.employee_name, ''), NULLIF(e.employeeName, ''), NULLIF(TRIM(CONCAT(COALESCE(e.firstName, ''), ' ', COALESCE(e.lastName, ''))), ''), e.email, 'Employee') as employee_name,
      COALESCE(NULLIF(e.department, ''), 'General') as department,
      COALESCE(NULLIF(e.designation, ''), 'Staff') as designation,
      COALESCE(NULLIF(e.branch, ''), NULLIF(e.branchName, ''), 'Headquarters') as branch,
      COALESCE(e.employeeStatus, e.status, 'Active') as employeeStatus,
      COALESCE(e.status, e.employeeStatus, 'Active') as status
    FROM employees e
    WHERE 1=1 ${branchFilter.sql}
  `;
  const replacements = { ...branchFilter.replacements };

  if (scopedDept) {
    querySql += ` AND LOWER(COALESCE(NULLIF(e.department, ''), 'General')) = LOWER(:scopedDept)`;
    replacements.scopedDept = scopedDept;
  } else if (department && department !== 'ALL') {
    querySql += ` AND COALESCE(NULLIF(e.department, ''), 'General') = :department`;
    replacements.department = department;
  }
  if (status && status !== 'ALL') {
    querySql += ` AND COALESCE(e.employeeStatus, e.status, 'Active') = :status`;
    replacements.status = status;
  }
  if (shift && shift !== 'ALL') {
    querySql += ` AND e.shift = :shift`;
    replacements.shift = shift;
  }
  if (search) {
    querySql += ` AND (
      LOWER(COALESCE(e.employee_name, '')) LIKE :search OR
      LOWER(COALESCE(e.employeeName, '')) LIKE :search OR
      LOWER(COALESCE(e.firstName, '')) LIKE :search OR
      LOWER(COALESCE(e.lastName, '')) LIKE :search OR
      LOWER(COALESCE(e.employeeCode, '')) LIKE :search OR
      LOWER(COALESCE(e.email, '')) LIKE :search OR
      LOWER(COALESCE(e.officialEmail, '')) LIKE :search OR
      LOWER(COALESCE(e.mobileNumber, '')) LIKE :search OR
      LOWER(COALESCE(e.department, '')) LIKE :search OR
      LOWER(COALESCE(e.designation, '')) LIKE :search OR
      LOWER(COALESCE(e.branch, '')) LIKE :search OR
      LOWER(COALESCE(e.branchName, '')) LIKE :search
    )`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  querySql += ` ORDER BY e.created_at DESC, employee_name ASC LIMIT :limit OFFSET :offset`;
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 500);
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  replacements.limit = parsedLimit;
  replacements.offset = (parsedPage - 1) * parsedLimit;

  const [employees, allDocs] = await Promise.all([
    req.tenantDb.query(querySql, { replacements, type: QueryTypes.SELECT }),
    req.tenantDb.query(
      'SELECT id, employee_id, employee_name, title, original_file_name, file_name, file_url, storage_key, status, issue_date, created_at FROM documents',
      { type: QueryTypes.SELECT }
    ).catch(() => [])
  ]);

  const enrichedEmployees = employees.map((emp) => {
    const empKeys = [emp.id, emp.employeeCode, emp.employee_name, emp.employeeName, emp.email]
      .filter(Boolean)
      .map((v) => String(v).toLowerCase().trim());
    const empFullName = String(emp.employee_name || emp.employeeName || '').toLowerCase().trim();
    const empFirstName = String(emp.firstName || '').toLowerCase().trim();

    const matchedDocs = (allDocs || []).filter((d) => {
      const dId = String(d.employee_id || '').toLowerCase().trim();
      const dName = String(d.employee_name || '').toLowerCase().trim();
      const dTitle = String(d.title || '').toLowerCase().trim();
      return (
        (dId && empKeys.includes(dId)) ||
        (empFullName && (dName === empFullName || dTitle.includes(empFullName))) ||
        (empFirstName && (dName === empFirstName || dTitle.includes(`- ${empFirstName}`))) ||
        empKeys.some((k) => k && dTitle.includes(k))
      );
    });

    const docsList = matchedDocs.map((d) => ({
      id: d.id,
      title: d.title || 'Document',
      fileName: d.original_file_name || d.file_name || (d.file_url ? String(d.file_url).split('/').pop() : 'Uploaded File'),
      url: d.file_url || d.storage_key || '',
      status: d.status || 'Pending Approval',
      date: d.issue_date || (d.created_at ? String(d.created_at).slice(0, 10) : '')
    }));

    try {
      const pData = typeof emp.profile_data === 'string' ? JSON.parse(emp.profile_data) : emp.profile_data;
      if (pData?.documents && typeof pData.documents === 'object') {
        Object.entries(pData.documents).forEach(([docType, url]) => {
          if (!url) return;
          const normType = docType.toLowerCase().replace(/[^a-z0-9]/g, '');
          const exists = docsList.some((x) => {
            const xt = String(x.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            return xt.includes(normType) || normType.includes(xt);
          });
          if (!exists) {
            docsList.push({
              id: `pd-${docType}`,
              title: docType,
              fileName: String(url).split('/').pop(),
              url,
              status: 'Pending Approval',
              date: ''
            });
          }
        });
      }
    } catch {}

    return {
      ...emp,
      uploaded_documents: docsList
    };
  });

  return res.status(200).json(new ApiResponse(200, enrichedEmployees, 'Employees retrieved successfully.'));
});

const getEmployeeDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [employee] = await req.tenantDb.query(`
    SELECT * FROM employees WHERE (id = :id OR employeeCode = :id) LIMIT 1
  `, { replacements: { id }, type: QueryTypes.SELECT });

  if (!employee) {
    throw new ApiError(404, 'Employee not found.');
  }

  // Associated Bank Details
  const [bank] = await req.tenantDb.query(`
    SELECT * FROM employee_bank_details WHERE employee_id = :empId AND deleted_at IS NULL LIMIT 1
  `, { replacements: { empId: employee.id }, type: QueryTypes.SELECT }).catch(() => [null]);

  // Associated Assets
  const assets = await req.tenantDb.query(`
    SELECT * FROM asset_allocation WHERE (empId = :code OR emp_id = :id) AND deleted_at IS NULL
  `, { replacements: { code: employee.employeeCode, id: employee.id }, type: QueryTypes.SELECT }).catch(() => []);

  // Associated Leaves
  const leaves = await req.tenantDb.query(`
    SELECT * FROM leave_requests WHERE (employeeId = :code OR employee_id = :id) AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 10
  `, { replacements: { code: employee.employeeCode, id: employee.id }, type: QueryTypes.SELECT }).catch(() => []);

  // Performance Reviews
  const reviews = await req.tenantDb.query(`
    SELECT * FROM performance_appraisals WHERE (employee_id = :id OR employeeId = :code) ORDER BY created_at DESC LIMIT 5
  `, { replacements: { id: employee.id, code: employee.employeeCode }, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, {
    employee,
    bank,
    assets,
    leaves,
    reviews
  }, 'Employee profile details retrieved successfully.'));
});

const updateEmployee = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = { ...(req.body || {}) };

  // Keep alias columns in sync when edited from the HR modal
  if (updates.employee_name && updates.employeeName === undefined) {
    updates.employeeName = updates.employee_name;
  } else if (updates.employeeName && updates.employee_name === undefined) {
    updates.employee_name = updates.employeeName;
  }
  if (updates.employeeStatus !== undefined && updates.status === undefined) {
    updates.status = updates.employeeStatus;
  } else if (updates.status !== undefined && updates.employeeStatus === undefined) {
    updates.employeeStatus = updates.status;
  }
  if (updates.branch !== undefined && updates.branchName === undefined) {
    updates.branchName = updates.branch;
  } else if (updates.branchName !== undefined && updates.branch === undefined) {
    updates.branch = updates.branchName;
  }

  const allowedFields = [
    'employeeCode', 'employee_name', 'employeeName', 'firstName', 'lastName', 'photo',
    'dateOfBirth', 'gender', 'alternateMobile', 'mobileNumber', 'email', 'officialEmail',
    'department', 'designation', 'branchName', 'branch', 'employeeType', 'dateOfJoining',
    'reportingManager', 'shift', 'employeeStatus', 'status', 'currentAddress',
    'permanentAddress', 'highestDegree', 'prevCompany', 'prevDesignation', 'basicSalary', 'grossSalary'
  ];

  const nullableFields = new Set(['dateOfBirth', 'dateOfJoining', 'basicSalary', 'grossSalary']);
  const setClauses = [];
  const replacements = { id };

  for (const f of allowedFields) {
    if (updates[f] !== undefined) {
      let val = updates[f];
      if (nullableFields.has(f) && (val === '' || val === null)) {
        val = null;
      } else if ((f === 'basicSalary' || f === 'grossSalary') && val !== null) {
        const num = Number(val);
        val = Number.isFinite(num) ? num : null;
      }
      setClauses.push(`${f} = :${f}`);
      replacements[f] = val;
    }
  }

  if (setClauses.length === 0) {
    throw new ApiError(400, 'No valid fields provided for update.');
  }

  setClauses.push('updated_at = NOW()');

  const [existing] = await req.tenantDb.query(
    `SELECT id, employee_name FROM employees WHERE (id = :id OR employeeCode = :id) LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  if (!existing) {
    throw new ApiError(404, 'Employee not found.');
  }

  replacements.targetId = existing.id;

  await req.tenantDb.query(`
    UPDATE employees SET ${setClauses.join(', ')} WHERE id = :targetId
  `, { replacements });

  const [updatedEmployee] = await req.tenantDb.query(`
    SELECT 
      e.id, e.employeeCode,
      COALESCE(NULLIF(e.employee_name, ''), NULLIF(e.employeeName, ''), e.email, 'Employee') as employee_name,
      e.employeeName, e.email, e.mobileNumber, e.department, e.designation,
      COALESCE(NULLIF(e.branch, ''), NULLIF(e.branchName, ''), 'Headquarters') as branch,
      e.dateOfJoining, e.shift,
      COALESCE(e.employeeStatus, e.status, 'Active') as employeeStatus,
      COALESCE(e.status, e.employeeStatus, 'Active') as status,
      e.employeeType, e.reportingManager, e.basicSalary, e.grossSalary
    FROM employees e WHERE e.id = :targetId LIMIT 1
  `, { replacements: { targetId: existing.id }, type: QueryTypes.SELECT });

  // Log HR Activity
  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), :name, :targetId, 'Employee Profile Updated', 'PROFILE_UPDATE', :performer, 'Completed', 'Details updated by HR', NOW())
  `, {
    replacements: {
      name: updatedEmployee?.employee_name || updates.employee_name || existing.employee_name || 'Employee',
      targetId: existing.id,
      performer: req.user?.name || req.user?.email || 'HR Operations'
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, updatedEmployee || updates, 'Employee updated successfully.'));
});

// Bank Details Management
const getBankDetailsList = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'b');
  const { search, status } = req.query;

  let sql = `
    SELECT 
      b.id, b.employee_id, b.employee_name, b.account_holder_name,
      b.bank_name, b.ifsc_code, b.branch_name, b.account_type,
      b.verification_status, b.verified_by, b.verification_date, b.remarks,
      b.created_at,
      CONCAT('•••• •••• ', RIGHT(COALESCE(b.account_number, '0000'), 4)) as account_number_masked,
      e.department, e.designation, e.employeeCode
    FROM employee_bank_details b
    LEFT JOIN employees e ON b.employee_id = e.id
    WHERE b.deleted_at IS NULL ${branchFilter.sql}
  `;
  const replacements = { ...branchFilter.replacements };

  if (status && status !== 'ALL') {
    sql += ` AND b.verification_status = :status`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (
      LOWER(b.employee_name) LIKE :search OR
      LOWER(b.bank_name) LIKE :search OR
      LOWER(b.ifsc_code) LIKE :search OR
      LOWER(COALESCE(e.employeeCode, '')) LIKE :search
    )`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY b.created_at DESC`;

  const banks = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, banks, 'Bank details retrieved successfully.'));
});

const verifyBankDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, remarks } = req.body; // status: 'Verified' or 'Rejected'

  if (!status || !['Verified', 'Rejected', 'Pending'].includes(status)) {
    throw new ApiError(400, "Status must be 'Verified', 'Rejected', or 'Pending'.");
  }

  const performer = req.user?.name || req.user?.email || 'HR Operations';

  await req.tenantDb.query(`
    UPDATE employee_bank_details SET
      verification_status = :status,
      verified_by = :performer,
      verification_date = NOW(),
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, status, performer, remarks: remarks || null } });

  return res.status(200).json(new ApiResponse(200, { id, status }, `Bank details marked as ${status}.`));
});

// ==============================================================
// 3. ATTENDANCE MANAGEMENT
// ==============================================================
const getDailyAttendance = asyncHandler(async (req, res) => {
  // Run throttled auto-punch sync so due office-timing punches appear automatically
  await processAutoPunchForTenant(req.tenantDb, { throttled: true }).catch(() => {});

  const branchFilter = getBranchFilter(req, 'da');
  const { date, department, status, search } = req.query;

  const replacements = { ...branchFilter.replacements };
  let dateClause = '';
  if (date && date !== 'ALL') {
    dateClause = 'AND da.date = :targetDate';
    replacements.targetDate = date;
  }

  let sql = `
    SELECT 
      da.id, 
      COALESCE(da.empId, da.employeeId, e.employeeCode, '—') as empId, 
      COALESCE(da.name, e.employee_name, 'Employee') as name, 
      da.date, 
      COALESCE(da.checkIn, da.check_in_time) as checkIn, 
      COALESCE(da.checkOut, da.check_out_time) as checkOut,
      COALESCE(da.workingHours, da.working_hours) as workingHours, 
      COALESCE(da.status, da.attendance_status, 'Present') as status, 
      COALESCE(da.lateComing, da.late_minutes, 0) as lateComing, 
      COALESCE(da.earlyLeaving, da.early_departure_minutes, 0) as earlyLeaving,
      COALESCE(da.department, e.department, 'General') as department, 
      COALESCE(da.branch, e.branch, 'Main Branch') as branch, 
      COALESCE(da.shift, e.shift, 'General Shift') as shift, 
      da.remarks, da.verification_method,
      e.employeeCode, e.photo
    FROM daily_attendance da
    LEFT JOIN employees e ON (da.empId = e.id OR da.empId = e.employeeCode OR da.employeeId = e.id OR da.employeeId = e.employeeCode)
    WHERE da.deleted_at IS NULL ${dateClause} ${branchFilter.sql}
  `;

  if (department && department !== 'ALL') {
    sql += ` AND (da.department = :department OR e.department = :department)`;
    replacements.department = department;
  }
  if (status && status !== 'ALL') {
    sql += ` AND (da.status = :status OR da.attendance_status = :status)`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (
      LOWER(COALESCE(da.name, e.employee_name, '')) LIKE :search OR 
      LOWER(COALESCE(da.empId, e.employeeCode, '')) LIKE :search OR
      LOWER(COALESCE(da.department, e.department, '')) LIKE :search
    )`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY da.date DESC, da.checkIn DESC, da.name ASC LIMIT 200`;

  const records = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });

  const enriched = records.map(r => {
    let hours = r.workingHours;
    if ((!hours || hours === '0.00' || hours === 0) && r.checkIn && r.checkOut) {
      try {
        const [h1, m1] = r.checkIn.split(':').map(Number);
        const [h2, m2] = r.checkOut.split(':').map(Number);
        const diffMins = Math.max(0, (h2 * 60 + m2) - (h1 * 60 + m1));
        hours = (diffMins / 60).toFixed(1);
      } catch (e) {}
    }
    return {
      ...r,
      workingHours: hours,
      employee_name: r.name,
      employeeCode: r.empId
    };
  });

  return res.status(200).json(new ApiResponse(200, enriched, 'Daily attendance records retrieved successfully.'));
});

const recordManualCheckIn = asyncHandler(async (req, res) => {
  const employee_id = req.body.employee_id || req.body.employeeId;
  const check_in_time = req.body.check_in_time || req.body.checkInTime;
  const date = req.body.date;
  const remarks = req.body.remarks;
  const source = req.body.source;
  if (!employee_id) {
    throw new ApiError(400, 'Employee ID is required.');
  }

  const [emp] = await req.tenantDb.query(`
    SELECT id, employeeCode, employee_name, department, branch, shift FROM employees WHERE (id = :id OR employeeCode = :id) LIMIT 1
  `, { replacements: { id: employee_id }, type: QueryTypes.SELECT });

  if (!emp) {
    throw new ApiError(404, 'Employee not found.');
  }

  const attDate = date || new Date().toISOString().split('T')[0];
  const inTime = check_in_time || new Date().toLocaleTimeString('en-US', { hour12: false });
  const attSource = source || 'HR Manual';

  // Check if attendance record exists for this employee on this date
  const [existing] = await req.tenantDb.query(`
    SELECT id FROM daily_attendance WHERE (empId = :empId OR empId = :code) AND date = :attDate LIMIT 1
  `, { replacements: { empId: emp.id, code: emp.employeeCode, attDate }, type: QueryTypes.SELECT });

  if (existing) {
    await req.tenantDb.query(`
      UPDATE daily_attendance SET
        checkIn = :inTime,
        status = 'Present',
        remarks = :remarks,
        verification_method = :attSource,
        updated_at = NOW()
      WHERE id = :id
    `, { replacements: { inTime, remarks: remarks || null, attSource, id: existing.id } });
  } else {
    await req.tenantDb.query(`
      INSERT INTO daily_attendance (
        empId, employeeId, name, date, checkIn, status,
        department, branch, shift, remarks, verification_method, created_at, updated_at
      ) VALUES (
        :code, :code, :name, :attDate, :inTime, 'Present',
        :dept, :branch, :shift, :remarks, :attSource, NOW(), NOW()
      )
    `, {
      replacements: {
        code: emp.employeeCode,
        name: emp.employee_name,
        attDate,
        inTime,
        dept: emp.department,
        branch: emp.branch || 'Main Branch',
        shift: emp.shift || 'General Shift',
        remarks: remarks || null,
        attSource
      }
    });
  }

  return res.status(200).json(new ApiResponse(200, { employee_id, date: attDate, inTime }, 'Check-in recorded successfully.'));
});

const recordManualCheckOut = asyncHandler(async (req, res) => {
  const { employee_id, check_out_time, date, remarks } = req.body;
  if (!employee_id) {
    throw new ApiError(400, 'Employee ID is required.');
  }

  const attDate = date || new Date().toISOString().split('T')[0];
  const outTime = check_out_time || new Date().toLocaleTimeString('en-US', { hour12: false });

  const [existing] = await req.tenantDb.query(`
    SELECT id, checkIn FROM daily_attendance WHERE (empId = :id OR employeeId = :id) AND date = :attDate LIMIT 1
  `, { replacements: { id: employee_id, attDate }, type: QueryTypes.SELECT });

  if (!existing) {
    throw new ApiError(400, 'Cannot check out: No check-in record found for this employee today.');
  }

  // Calculate working hours
  let workingHours = 8.0;
  if (existing.checkIn) {
    try {
      const [hIn, mIn] = existing.checkIn.split(':').map(Number);
      const [hOut, mOut] = outTime.split(':').map(Number);
      const mins = Math.max(0, (hOut * 60 + mOut) - (hIn * 60 + mIn));
      workingHours = parseFloat((mins / 60).toFixed(2));
    } catch (e) {}
  }

  await req.tenantDb.query(`
    UPDATE daily_attendance SET
      checkOut = :outTime,
      workingHours = :workingHours,
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { outTime, workingHours, remarks: remarks || null, id: existing.id } });

  return res.status(200).json(new ApiResponse(200, { employee_id, date: attDate, outTime, workingHours }, 'Check-out recorded successfully.'));
});

// ==============================================================
// 4. SALARY & FINANCE WORKFLOW
// ==============================================================
const getSalaryProcessList = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'e');
  const { month, year, department } = req.query;
  const targetYear = parseInt(year, 10) || new Date().getFullYear();
  const targetMonth = month || new Date().toLocaleString('en-US', { month: 'long' });

  let sql = `
    SELECT 
      e.id, e.employeeCode, e.employee_name, e.department, e.designation,
      COALESCE(CAST(e.basicSalary AS DECIMAL(10,2)), 25000) as basicSalary,
      COALESCE(CAST(e.grossSalary AS DECIMAL(10,2)), 35000) as grossSalary,
      e.branchName, e.branch
    FROM employees e
    WHERE (e.employeeStatus = 'Active' OR e.status = 'Active' OR e.status IS NULL)
      ${branchFilter.sql}
  `;
  const replacements = { ...branchFilter.replacements };

  if (department && department !== 'ALL') {
    sql += ` AND e.department = :department`;
    replacements.department = department;
  }

  sql += ` ORDER BY e.department ASC, e.employee_name ASC`;

  const staff = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });

  // Standard Indian Statutory & Allowance Calculation breakdown
  const processedRecords = staff.map((emp) => {
    const basic = parseFloat(emp.basicSalary) || 25000;
    const hra = Math.round(basic * 0.40);
    const conveyance = 1600;
    const specialAllowance = Math.max(0, Math.round(parseFloat(emp.grossSalary) - (basic + hra + conveyance)));
    const gross = basic + hra + conveyance + specialAllowance;

    // Deductions
    const pf = Math.round(Math.min(basic, 15000) * 0.12);
    const esi = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
    const pt = 200;
    const totalDeductions = pf + esi + pt;
    const netSalary = gross - totalDeductions;

    return {
      employeeId: emp.employeeCode || emp.id,
      id: emp.id,
      employee_name: emp.employee_name,
      department: emp.department,
      designation: emp.designation,
      payrollMonth: `${targetMonth} ${targetYear}`,
      basicSalary: basic,
      hra,
      conveyance,
      specialAllowance,
      bonus: 0,
      overtime: 0,
      grossSalary: gross,
      pf,
      esi,
      professionalTax: pt,
      otherDeductions: 0,
      totalDeductions,
      netSalary,
      status: 'Calculated'
    };
  });

  return res.status(200).json(new ApiResponse(200, processedRecords, 'Salary calculations generated successfully.'));
});

const submitFinanceRequest = asyncHandler(async (req, res) => {
  const payroll_month = req.body.payroll_month || req.body.payrollMonth;
  const payroll_year = req.body.payroll_year || req.body.payrollYear;
  const total_employees = req.body.total_employees || req.body.totalEmployees;
  const total_gross_salary = req.body.total_gross_salary || req.body.totalGrossSalary;
  const total_deductions = req.body.total_deductions || req.body.totalDeductions;
  const total_net_payable = req.body.total_net_payable || req.body.totalNetPayable;
  const hr_remarks = req.body.hr_remarks || req.body.remarks || req.body.hrRemarks;
  const supporting_documents = req.body.supporting_documents || req.body.supportingDocuments;

  if (!payroll_month || !total_net_payable) {
    throw new ApiError(400, 'Payroll Month and Total Net Payable are required.');
  }

  const currentYear = payroll_year || new Date().getFullYear();
  const requestCode = `FIN-REQ-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const id = crypto.randomUUID();
  const performer = req.user?.name || req.user?.email || 'HR Operations';

  await req.tenantDb.query(`
    INSERT INTO hr_finance_requests (
      id, request_code, payroll_month, payroll_year, total_employees,
      total_gross_salary, total_deductions, total_net_payable, request_date,
      requested_by, hr_remarks, status, branch_id, branch, created_at, updated_at
    ) VALUES (
      :id, :requestCode, :month, :year, :totalEmp,
      :gross, :deductions, :net, CURDATE(),
      :performer, :remarks, 'Submitted', :branchId, :branchName, NOW(), NOW()
    )
  `, {
    replacements: {
      id,
      requestCode,
      month: String(payroll_month),
      year: currentYear,
      totalEmp: parseInt(total_employees, 10) || 0,
      gross: parseFloat(total_gross_salary) || 0,
      deductions: parseFloat(total_deductions) || 0,
      net: parseFloat(total_net_payable) || 0,
      performer,
      remarks: hr_remarks || 'Monthly payroll disbursement authorization request',
      branchId: req.user?.branchId || null,
      branchName: req.user?.branchName || 'Main Branch'
    }
  });

  // Log HR Activity
  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), 'Finance Desk', :code, 'Payroll Authorization Request Submitted', 'FINANCE', :performer, 'Submitted', :details, NOW())
  `, {
    replacements: {
      code: requestCode,
      performer,
      details: `Disbursement Request for ${payroll_month}: ₹${total_net_payable}`
    }
  }).catch(() => {});

  return res.status(201).json(new ApiResponse(201, { id, requestCode, status: 'Submitted' }, 'Finance request submitted successfully.'));
});

const getFinanceRequests = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const sql = `
    SELECT * FROM hr_finance_requests
    WHERE deleted_at IS NULL ${branchFilter.sql}
    ORDER BY created_at DESC
  `;
  const requests = await req.tenantDb.query(sql, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, requests, 'Finance requests retrieved successfully.'));
});

// ==============================================================
// 5. ASSET MANAGEMENT
// ==============================================================
const ensureAssetTables = async (tenantDb) => {
  try {
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`inventory\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`assetCode\` VARCHAR(100) NULL,
        \`asset_code\` VARCHAR(100) NULL,
        \`category\` VARCHAR(255) NULL,
        \`brand\` VARCHAR(255) NULL,
        \`model\` VARCHAR(255) NULL,
        \`serialNo\` VARCHAR(255) NULL,
        \`serial_no\` VARCHAR(255) NULL,
        \`status\` VARCHAR(50) DEFAULT 'Available',
        \`employee\` VARCHAR(255) NULL,
        \`empId\` VARCHAR(100) NULL,
        \`department\` VARCHAR(255) NULL,
        \`vendor\` VARCHAR(255) NULL,
        \`cost\` DECIMAL(15,2) DEFAULT 0.00,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    const invCols = (await tenantDb.query("SHOW COLUMNS FROM `inventory`", { type: QueryTypes.SELECT }).catch(() => [])).map(c => c.Field.toLowerCase());
    if (!invCols.includes('assetcode')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `assetCode` VARCHAR(100) NULL").catch(() => {});
    if (!invCols.includes('asset_code')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `asset_code` VARCHAR(100) NULL").catch(() => {});
    if (!invCols.includes('brand')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `brand` VARCHAR(255) NULL").catch(() => {});
    if (!invCols.includes('model')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `model` VARCHAR(255) NULL").catch(() => {});
    if (!invCols.includes('serialno')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `serialNo` VARCHAR(255) NULL").catch(() => {});
    if (!invCols.includes('serial_no')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `serial_no` VARCHAR(255) NULL").catch(() => {});
    if (!invCols.includes('status')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `status` VARCHAR(50) DEFAULT 'Available'").catch(() => {});
    if (!invCols.includes('employee')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `employee` VARCHAR(255) NULL").catch(() => {});
    if (!invCols.includes('empid')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `empId` VARCHAR(100) NULL").catch(() => {});
    if (!invCols.includes('department')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `department` VARCHAR(255) NULL").catch(() => {});
    if (!invCols.includes('vendor')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `vendor` VARCHAR(255) NULL").catch(() => {});
    if (!invCols.includes('cost')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `cost` DECIMAL(15,2) DEFAULT 0.00").catch(() => {});
    if (!invCols.includes('deleted_at')) await tenantDb.query("ALTER TABLE `inventory` ADD COLUMN `deleted_at` TIMESTAMP NULL").catch(() => {});

    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`asset_allocation\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`allocationId\` VARCHAR(100) NULL,
        \`employee\` VARCHAR(255) NULL,
        \`empId\` VARCHAR(100) NULL,
        \`department\` VARCHAR(255) NULL,
        \`assetCategory\` VARCHAR(255) NULL,
        \`assetName\` VARCHAR(255) NULL,
        \`assetCode\` VARCHAR(100) NULL,
        \`serialNumber\` VARCHAR(255) NULL,
        \`issueDate\` DATE NULL,
        \`status\` VARCHAR(50) DEFAULT 'Assigned',
        \`remarks\` TEXT NULL,
        \`condition\` VARCHAR(100) NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch (err) {
    // Ignore schema check errors
  }
};

const getAllAssets = asyncHandler(async (req, res) => {
  await ensureAssetTables(req.tenantDb);
  const { category, status, search } = req.query;
  let sql = `
    SELECT 
      i.id, i.assetCode, i.category, i.brand, i.model, i.serialNo,
      i.status, i.employee, i.empId, i.department, i.created_at
    FROM inventory i
    WHERE i.deleted_at IS NULL
  `;
  const replacements = {};

  if (category && category !== 'ALL') {
    sql += ` AND i.category = :category`;
    replacements.category = category;
  }
  if (status && status !== 'ALL') {
    sql += ` AND i.status = :status`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (LOWER(i.assetCode) LIKE :search OR LOWER(i.category) LIKE :search OR LOWER(COALESCE(i.employee, '')) LIKE :search)`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY i.created_at DESC`;

  const assets = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, assets, 'Assets retrieved successfully.'));
});

const createAsset = asyncHandler(async (req, res) => {
  await ensureAssetTables(req.tenantDb);
  const { category, brand, model, serialNo, serial_no, serialNumber, department, cost, vendor, assetName, name } = req.body;
  const resolvedBrand = brand || assetName || name || 'General Equipment';
  const resolvedCategory = category || 'IT Equipment';
  const resolvedModel = model || (assetName && brand ? assetName : null);
  const resolvedSerial = serialNo || serial_no || serialNumber || null;

  const id = crypto.randomUUID();
  const currentYear = new Date().getFullYear();
  const assetCode = `AST-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

  await req.tenantDb.query(`
    INSERT INTO inventory (
      id, assetCode, asset_code, category, brand, model, serialNo, serial_no,
      status, department, vendor, cost, created_at, updated_at
    ) VALUES (
      :id, :assetCode, :assetCode, :category, :brand, :model, :serialNo, :serialNo,
      'Available', :department, :vendor, :cost, NOW(), NOW()
    )
  `, {
    replacements: {
      id,
      assetCode,
      category: resolvedCategory,
      brand: resolvedBrand,
      model: resolvedModel,
      serialNo: resolvedSerial,
      department: department || 'General',
      vendor: vendor || null,
      cost: parseFloat(cost) || 0.00
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, assetCode, brand: resolvedBrand }, 'Asset added successfully.'));
});

const assignAsset = asyncHandler(async (req, res) => {
  await ensureAssetTables(req.tenantDb);
  const asset_id = req.body.asset_id || req.body.assetId;
  const employee_id = req.body.employee_id || req.body.employeeId;
  const { condition, remarks } = req.body;
  if (!asset_id || !employee_id) {
    throw new ApiError(400, 'Asset ID and Employee ID are required.');
  }

  const [asset] = await req.tenantDb.query(`SELECT * FROM inventory WHERE (id = :id OR assetCode = :id) LIMIT 1`, { replacements: { id: asset_id }, type: QueryTypes.SELECT });
  const [emp] = await req.tenantDb.query(`SELECT * FROM employees WHERE (id = :id OR employeeCode = :id) LIMIT 1`, { replacements: { id: employee_id }, type: QueryTypes.SELECT });

  if (!asset || !emp) {
    throw new ApiError(404, 'Asset or Employee not found.');
  }

  const allocId = crypto.randomUUID();
  await req.tenantDb.query(`
    INSERT INTO asset_allocation (
      id, allocationId, employee, empId, department, assetCategory, assetName,
      assetCode, serialNumber, issueDate, status, created_at, updated_at
    ) VALUES (
      :allocId, :allocCode, :empName, :empCode, :dept, :category, :assetName,
      :assetCode, :serialNo, CURDATE(), 'Assigned', NOW(), NOW()
    )
  `, {
    replacements: {
      allocId,
      allocCode: `ALC-${Date.now().toString().slice(-6)}`,
      empName: emp.employee_name,
      empCode: emp.employeeCode,
      dept: emp.department,
      category: asset.category,
      assetName: `${asset.brand} ${asset.model || ''}`.trim(),
      assetCode: asset.assetCode,
      serialNo: asset.serialNo || 'N/A'
    }
  });

  // Update inventory record
  await req.tenantDb.query(`
    UPDATE inventory SET status = 'Assigned', employee = :empName, empId = :empCode, department = :dept, updated_at = NOW()
    WHERE id = :assetId
  `, { replacements: { empName: emp.employee_name, empCode: emp.employeeCode, dept: emp.department, assetId: asset.id } });

  return res.status(200).json(new ApiResponse(200, { allocId }, 'Asset assigned successfully.'));
});

const returnAsset = asyncHandler(async (req, res) => {
  await ensureAssetTables(req.tenantDb);
  const asset_id = req.body.asset_id || req.body.assetId;
  const return_remarks = req.body.return_remarks || req.body.remarks || '';
  const return_condition = req.body.return_condition || req.body.condition || 'Good';
  if (!asset_id) {
    throw new ApiError(400, 'Asset ID is required.');
  }

  await req.tenantDb.query(`
    UPDATE inventory SET status = 'Available', employee = NULL, empId = NULL, updated_at = NOW()
    WHERE (id = :id OR assetCode = :id)
  `, { replacements: { id: asset_id } });

  await req.tenantDb.query(`
    UPDATE asset_allocation SET status = 'Returned', updated_at = NOW()
    WHERE (assetCode = :id OR id = :id)
  `, { replacements: { id: asset_id } });

  return res.status(200).json(new ApiResponse(200, { asset_id }, 'Asset returned and marked available.'));
});

const getEmployeeAssetHistory = asyncHandler(async (req, res) => {
  await ensureAssetTables(req.tenantDb);
  const { employee_id } = req.query;
  let sql = `SELECT * FROM asset_allocation WHERE deleted_at IS NULL`;
  const replacements = {};
  if (employee_id) {
    sql += ` AND (empId = :empId OR emp_id = :empId)`;
    replacements.empId = employee_id;
  }
  sql += ` ORDER BY created_at DESC`;
  const allocations = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, allocations, 'Asset assignment history retrieved.'));
});

// ==============================================================
// 6. SHIFT MANAGEMENT
// ==============================================================
const getShiftMasters = asyncHandler(async (req, res) => {
  const shifts = await req.tenantDb.query(`SELECT * FROM shift_master ORDER BY created_at ASC`, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, shifts, 'Shift masters retrieved successfully.'));
});

const assignEmployeeShift = asyncHandler(async (req, res) => {
  const { employee_id, shift_name, effective_from, remarks } = req.body;
  if (!employee_id || !shift_name) {
    throw new ApiError(400, 'Employee ID and Shift Name are required.');
  }

  await req.tenantDb.query(`
    UPDATE employees SET shift = :shift_name, updated_at = NOW()
    WHERE (id = :id OR employeeCode = :id)
  `, { replacements: { shift_name, id: employee_id } });

  return res.status(200).json(new ApiResponse(200, { employee_id, shift_name }, 'Shift assigned successfully.'));
});

// ==============================================================
// 7. LEAVE MANAGEMENT & APPROVALS
// ==============================================================
const getAllLeaves = asyncHandler(async (req, res) => {
  const { status, department, search } = req.query;
  let sql = `
    SELECT 
      lr.id, lr.reqId,
      COALESCE(lr.leaveType, lr.leave_type) as leaveType,
      COALESCE(lr.leave_type, lr.leaveType) as leave_type,
      COALESCE(lr.fromDate, lr.from_date) as fromDate,
      COALESCE(lr.toDate, lr.to_date) as toDate,
      COALESCE(lr.from_date, lr.fromDate) as from_date,
      COALESCE(lr.to_date, lr.toDate) as to_date,
      COALESCE(lr.totalDays, lr.total_days, lr.days) as totalDays,
      COALESCE(lr.total_days, lr.totalDays, lr.days) as total_days,
      lr.reason, lr.status,
      COALESCE(lr.empName, lr.emp_name, lr.employee, e.employee_name, e.employeeName) as employee_name,
      COALESCE(e.employeeCode, lr.employeeId, lr.employee_id) as employeeCode,
      COALESCE(lr.department, e.department, 'General') as department,
      e.photo
    FROM leave_requests lr
    LEFT JOIN employees e ON (lr.employeeId = e.employeeCode OR lr.employee_id = e.employeeCode OR lr.employee_id = e.id OR lr.employee = e.employee_name)
    WHERE lr.deleted_at IS NULL
  `;
  const replacements = {};

  if (status && status !== 'ALL') {
    if (String(status).toLowerCase() === 'pending') {
      sql += ` AND LOWER(COALESCE(lr.status, 'Pending')) LIKE '%pending%'`;
    } else {
      sql += ` AND LOWER(lr.status) = LOWER(:status)`;
      replacements.status = status;
    }
  }
  if (department && department !== 'ALL') {
    sql += ` AND COALESCE(lr.department, e.department) = :department`;
    replacements.department = department;
  }
  if (search) {
    sql += ` AND (LOWER(COALESCE(lr.empName, lr.emp_name, lr.employee, '')) LIKE :search OR LOWER(COALESCE(e.employee_name, '')) LIKE :search)`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY lr.created_at DESC`;

  const leaves = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, leaves, 'Leave requests retrieved successfully.'));
});

const approveLeave = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;
  const performer = req.user?.name || req.user?.email || 'HR Operations';

  const [leaveRow] = await req.tenantDb.query(
    `SELECT COALESCE(empName, emp_name, employee, 'Employee') as empName, COALESCE(leaveType, leave_type, 'Leave') as leaveType FROM leave_requests WHERE id = :id OR reqId = :id LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  ).catch(() => [null]);

  await req.tenantDb.query(`
    UPDATE \`leave_requests\` SET
      \`status\` = 'Approved',
      \`approvalStage\` = 'Completed',
      \`hrStatus\` = 'Approved',
      \`hrApprovedBy\` = :performer,
      \`hrApprovalDate\` = CURDATE(),
      \`hrRemarks\` = :remarks,
      \`approved_by\` = :performer,
      \`approval_date\` = CURDATE(),
      \`updated_at\` = NOW()
    WHERE id = :id OR reqId = :id
  `, { replacements: { id, performer, remarks: remarks || 'HR Final Approval Granted' } });

  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), :name, :id, :act, 'LEAVE', :performer, 'Approved', :details, NOW())
  `, {
    replacements: {
      name: leaveRow?.empName || 'Employee',
      id: String(id),
      act: `Approved ${leaveRow?.leaveType || 'Leave'} Request`,
      performer,
      details: remarks || 'HR Final Approval Granted'
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, { id, status: 'Approved' }, 'Leave approved successfully by HR.'));
});

const rejectLeave = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;
  const performer = req.user?.name || req.user?.email || 'HR Operations';

  const [leaveRow] = await req.tenantDb.query(
    `SELECT COALESCE(empName, emp_name, employee, 'Employee') as empName, COALESCE(leaveType, leave_type, 'Leave') as leaveType FROM leave_requests WHERE id = :id OR reqId = :id LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  ).catch(() => [null]);

  await req.tenantDb.query(`
    UPDATE \`leave_requests\` SET
      \`status\` = 'Rejected by HR',
      \`approvalStage\` = 'Rejected',
      \`hrStatus\` = 'Rejected',
      \`rejectionReason\` = :remarks,
      \`rejectedBy\` = :performer,
      \`updated_at\` = NOW()
    WHERE id = :id OR reqId = :id
  `, { replacements: { id, performer, remarks: remarks || 'Rejected by HR' } });

  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), :name, :id, :act, 'LEAVE', :performer, 'Rejected', :details, NOW())
  `, {
    replacements: {
      name: leaveRow?.empName || 'Employee',
      id: String(id),
      act: `Rejected ${leaveRow?.leaveType || 'Leave'} Request`,
      performer,
      details: remarks || 'Rejected by HR'
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, { id, status: 'Rejected' }, 'Leave rejected by HR.'));
});

// ==============================================================
// 8. EXPENSE APPROVALS (CENTRALIZED)
// ==============================================================
const getPendingExpenses = asyncHandler(async (req, res) => {
  const expenses = await req.tenantDb.query(`
    SELECT *,
      COALESCE(employee_name, emp_name, employee, 'Employee') as employee_name,
      COALESCE(approval_status, status, 'Pending') as status,
      COALESCE(claim_number, claim_id, CONCAT('EXP-', id)) as claim_number
    FROM expense_claims
    WHERE deleted_at IS NULL
    ORDER BY FIELD(LOWER(COALESCE(approval_status, status, 'Pending')), 'pending', 'approved', 'rejected'), created_at DESC
  `, { type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, expenses, 'Expense claims retrieved successfully.'));
});

const approveExpense = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;
  const performer = req.user?.name || req.user?.email || 'HR Operations';

  const [expRow] = await req.tenantDb.query(
    `SELECT COALESCE(employee_name, emp_name, 'Employee') as empName, expense_name, amount FROM expense_claims WHERE id = :id LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  ).catch(() => [null]);

  await req.tenantDb.query(`
    UPDATE expense_claims SET
      status = 'Approved',
      approval_status = 'Approved',
      approver = :performer,
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, performer, remarks: remarks || null } });

  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), :name, :id, 'Expense Claim Approved', 'EXPENSE', :performer, 'Approved', :details, NOW())
  `, {
    replacements: {
      name: expRow?.empName || 'Employee',
      id: String(id),
      performer,
      details: `${expRow?.expense_name || 'Expense'} (₹${expRow?.amount || 0}) approved by HR`
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, { id, status: 'Approved' }, 'Expense approved and forwarded to Finance.'));
});

const rejectExpense = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;
  const performer = req.user?.name || req.user?.email || 'HR Operations';

  const [expRow] = await req.tenantDb.query(
    `SELECT COALESCE(employee_name, emp_name, 'Employee') as empName, expense_name, amount FROM expense_claims WHERE id = :id LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  ).catch(() => [null]);

  await req.tenantDb.query(`
    UPDATE expense_claims SET
      status = 'Rejected',
      approval_status = 'Rejected',
      approver = :performer,
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, performer, remarks: remarks || 'Rejected by HR' } });

  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), :name, :id, 'Expense Claim Rejected', 'EXPENSE', :performer, 'Rejected', :details, NOW())
  `, {
    replacements: {
      name: expRow?.empName || 'Employee',
      id: String(id),
      performer,
      details: remarks || 'Rejected by HR'
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, { id, status: 'Rejected' }, 'Expense claim rejected.'));
});

// ==============================================================
// 9. EMPLOYEE HELPDESK
// ==============================================================
const getHelpdeskTickets = asyncHandler(async (req, res) => {
  const { status, category, search } = req.query;
  let sql = `SELECT * FROM hr_tickets WHERE deleted_at IS NULL`;
  const replacements = {};

  if (status && status !== 'ALL') {
    sql += ` AND status = :status`;
    replacements.status = status;
  }
  if (category && category !== 'ALL') {
    sql += ` AND category = :category`;
    replacements.category = category;
  }
  if (search) {
    sql += ` AND (LOWER(subject) LIKE :search OR LOWER(COALESCE(empName, '')) LIKE :search OR LOWER(COALESCE(ticketNo, '')) LIKE :search)`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY created_at DESC`;

  const tickets = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, tickets, 'Helpdesk tickets retrieved successfully.'));
});

const updateHelpdeskTicketStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, assigned_to, reply } = req.body;

  await req.tenantDb.query(`
    UPDATE hr_tickets SET
      status = COALESCE(:status, status),
      assignedTo = COALESCE(:assigned_to, assignedTo),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, status: status || null, assigned_to: assigned_to || null } });

  return res.status(200).json(new ApiResponse(200, { id, status }, 'Helpdesk ticket updated successfully.'));
});

// ==============================================================
// 10. EMPLOYEE PERFORMANCE
// ==============================================================
const getPerformanceRecords = asyncHandler(async (req, res) => {
  const { department, search } = req.query;
  let sql = `
    SELECT 
      pa.id, pa.employee_id, pa.cycle_name, pa.review_period,
      pa.self_rating, pa.manager_rating, pa.hr_rating, pa.final_rating,
      pa.strengths, pa.improvement_areas, pa.hr_comments,
      COALESCE(e.employee_name, e.employeeName, CONCAT(COALESCE(e.firstName, ''), ' ', COALESCE(e.lastName, ''))) as employee_name,
      e.employeeCode, e.department, e.designation
    FROM performance_appraisals pa
    LEFT JOIN employees e ON (CONVERT(pa.employee_id USING utf8mb4) = CONVERT(e.id USING utf8mb4) COLLATE utf8mb4_unicode_ci OR CONVERT(pa.employee_id USING utf8mb4) = CONVERT(e.employeeCode USING utf8mb4) COLLATE utf8mb4_unicode_ci)
    WHERE pa.deleted_at IS NULL AND pa.employee_id IS NOT NULL
  `;
  const replacements = {};

  if (department && department !== 'ALL') {
    sql += ` AND e.department = :department`;
    replacements.department = department;
  }
  if (search) {
    sql += ` AND (LOWER(COALESCE(e.employee_name, e.employeeName, '')) LIKE :search OR LOWER(COALESCE(e.employeeCode, '')) LIKE :search)`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY pa.created_at DESC`;

  const reviews = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, reviews, 'Performance appraisal records retrieved.'));
});

const savePerformanceReview = asyncHandler(async (req, res) => {
  const employee_id = req.body.employee_id || req.body.employeeId;
  const review_period = req.body.review_period || req.body.reviewPeriod;
  const hr_rating = req.body.hr_rating || req.body.hrRating || req.body.rating;
  const hr_comments = req.body.hr_comments || req.body.hrComments || req.body.comments;
  const strengths = req.body.strengths;
  const improvement_areas = req.body.improvement_areas || req.body.improvementAreas;
  const final_rating = req.body.final_rating || req.body.finalRating || hr_rating;
  if (!employee_id) {
    throw new ApiError(400, 'Employee ID is required.');
  }

  const id = crypto.randomUUID();
  await req.tenantDb.query(`
    INSERT INTO performance_appraisals (
      id, employee_id, review_period, hr_rating, hr_comments,
      strengths, improvement_areas, final_rating, status, created_at, updated_at
    ) VALUES (
      :id, :employee_id, :review_period, :hr_rating, :hr_comments,
      :strengths, :improvement_areas, :final_rating, 'Completed', NOW(), NOW()
    )
  `, {
    replacements: {
      id,
      employee_id,
      review_period: review_period || 'Q4 2026',
      hr_rating: parseFloat(hr_rating) || 4.0,
      hr_comments: hr_comments || 'Good overall performance and reliability.',
      strengths: strengths || null,
      improvement_areas: improvement_areas || null,
      final_rating: final_rating || '4.0'
    }
  });

  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), :empId, :empId, 'Performance Appraisal Recorded', 'PERFORMANCE', :performer, 'Completed', :details, NOW())
  `, {
    replacements: {
      empId: String(employee_id),
      performer: req.user?.name || req.user?.email || 'HR Operations',
      details: `${review_period || 'Q4 2026'} Rating: ${final_rating || hr_rating || '4.0'}`
    }
  }).catch(() => {});

  return res.status(201).json(new ApiResponse(201, { id }, 'Performance review saved successfully.'));
});

// ==============================================================
// 11. CENTRALIZED REPORTS GENERATOR
// ==============================================================
const getCentralizedReport = asyncHandler(async (req, res) => {
  const { reportType, department } = req.query;
  const branchFilter = getBranchFilter(req);

  let data = [];
  const replacements = { ...branchFilter.replacements };
  let deptClause = '';
  if (department && department !== 'ALL') {
    deptClause = ' AND department = :department';
    replacements.department = department;
  }

  if (reportType === 'employees') {
    data = await req.tenantDb.query(`
      SELECT employeeCode, COALESCE(employee_name, employeeName) as employee_name, department, designation, branchName, dateOfJoining, COALESCE(employeeStatus, status, 'Active') as status
      FROM employees WHERE 1=1 ${branchFilter.sql} ${deptClause} ORDER BY dateOfJoining DESC
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'attendance') {
    data = await req.tenantDb.query(`
      SELECT COALESCE(empId, employeeId) as empId, name, date, checkIn, checkOut, workingHours, COALESCE(status, attendance_status) as status, department
      FROM daily_attendance WHERE deleted_at IS NULL ${branchFilter.sql} ${deptClause} ORDER BY date DESC LIMIT 200
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'salary') {
    data = await req.tenantDb.query(`
      SELECT payrollId, employee, employeeCode, department, payrollMonth, payrollYear, grossSalary, totalDeductions, netSalary, payrollStatus, paymentStatus
      FROM payroll_process WHERE deleted_at IS NULL ${deptClause} ORDER BY created_at DESC LIMIT 200
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'finance') {
    data = await req.tenantDb.query(`
      SELECT request_code, payroll_month, payroll_year, total_employees, total_gross_salary, total_deductions, total_net_payable, status, request_date
      FROM hr_finance_requests WHERE deleted_at IS NULL ${branchFilter.sql} ORDER BY created_at DESC
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'assets') {
    data = await req.tenantDb.query(`
      SELECT COALESCE(assetCode, asset_code) as assetCode, category, brand, model, status, employee, department
      FROM inventory WHERE deleted_at IS NULL ${deptClause} ORDER BY created_at DESC
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'shifts') {
    data = await req.tenantDb.query(`
      SELECT employeeCode, COALESCE(employee_name, employeeName) as employee_name, department, designation, COALESCE(shift, 'General Shift') as shift, branchName
      FROM employees WHERE (employeeStatus = 'Active' OR status = 'Active' OR status IS NULL) ${branchFilter.sql} ${deptClause} ORDER BY department ASC
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'leaves') {
    data = await req.tenantDb.query(`
      SELECT COALESCE(empName, emp_name, employee) as employee_name, COALESCE(leaveType, leave_type) as leaveType, COALESCE(fromDate, from_date) as fromDate, COALESCE(toDate, to_date) as toDate, COALESCE(totalDays, total_days) as totalDays, status, reason
      FROM leave_requests WHERE deleted_at IS NULL ${deptClause} ORDER BY created_at DESC
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'expenses') {
    data = await req.tenantDb.query(`
      SELECT COALESCE(claim_number, claim_id) as claim_number, COALESCE(employee_name, emp_name) as employee_name, department, expense_name, category, amount, COALESCE(expense_date, claim_date) as expense_date, COALESCE(approval_status, status) as approval_status, reimbursement_status
      FROM expense_claims WHERE deleted_at IS NULL ${deptClause} ORDER BY created_at DESC
    `, { replacements, type: QueryTypes.SELECT });
  } else if (reportType === 'helpdesk') {
    data = await req.tenantDb.query(`
      SELECT ticket_number as ticketNo, raised_by_name as employee_name, raised_by_dept as department, category, subject, priority, status, assigned_to_name as assignedTo, created_at
      FROM tickets WHERE deleted_at IS NULL ORDER BY created_at DESC
    `, { type: QueryTypes.SELECT }).catch(() => []);
  } else if (reportType === 'performance') {
    data = await req.tenantDb.query(`
      SELECT pa.employee_id, COALESCE(e.employee_name, e.employeeName) as employee_name, e.department, pa.review_period, pa.self_rating, pa.manager_rating, pa.hr_rating, pa.final_rating, pa.status
      FROM performance_appraisals pa
      LEFT JOIN employees e ON (CONVERT(pa.employee_id USING utf8mb4) = CONVERT(e.id USING utf8mb4) COLLATE utf8mb4_unicode_ci OR CONVERT(pa.employee_id USING utf8mb4) = CONVERT(e.employeeCode USING utf8mb4) COLLATE utf8mb4_unicode_ci)
      WHERE pa.deleted_at IS NULL AND pa.employee_id IS NOT NULL ORDER BY pa.created_at DESC
    `, { type: QueryTypes.SELECT });
  } else {
    data = await req.tenantDb.query(`
      SELECT employeeCode, COALESCE(employee_name, employeeName) as employee_name, department, designation, basicSalary, grossSalary
      FROM employees WHERE 1=1 ${branchFilter.sql} ${deptClause} LIMIT 100
    `, { replacements, type: QueryTypes.SELECT });
  }

  return res.status(200).json(new ApiResponse(200, data, `${reportType || 'Standard'} report generated successfully.`));
});

// ==============================================================
// 12. HR SETTINGS & CONFIGURATIONS
// ==============================================================
const getHrSettings = asyncHandler(async (req, res) => {
  const configs = await req.tenantDb.query(`
    SELECT * FROM hr_configurations ORDER BY config_group ASC, config_key ASC
  `, { type: QueryTypes.SELECT }).catch(() => []);

  const configMap = {};
  (configs || []).forEach((row) => {
    if (row.config_key) {
      configMap[row.config_key] = row.config_value;
    }
  });

  return res.status(200).json(new ApiResponse(200, configMap, 'HR configurations retrieved successfully.'));
});

const updateHrSettings = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const groupByKey = {
    leave_requires_hr_final: 'APPROVAL_CONFIG',
    expense_auto_forward_finance: 'APPROVAL_CONFIG',
    multi_level_approvals: 'APPROVAL_CONFIG',
    payslip_dual_approval: 'APPROVAL_CONFIG',
    expense_auto_approve_limit: 'APPROVAL_CONFIG',
    custom_approval_workflows: 'APPROVAL_CONFIG',
    email_alerts_leaves: 'NOTIFICATION_CONFIG',
    email_alerts_expenses: 'NOTIFICATION_CONFIG',
    email_alerts_finance: 'NOTIFICATION_CONFIG',
    email_on_leave_apply: 'NOTIFICATION_CONFIG',
    sms_on_salary_credit: 'NOTIFICATION_CONFIG',
    employee_id_prefix: 'EMPLOYEE_CONFIG',
    probation_period_days: 'EMPLOYEE_CONFIG',
    probation_period_months: 'EMPLOYEE_CONFIG',
    default_annual_leaves: 'EMPLOYEE_CONFIG',
    notice_period_days: 'EMPLOYEE_CONFIG',
    employee_custom_rules: 'EMPLOYEE_CONFIG',
    document_categories: 'DOCUMENT_CONFIG'
  };

  const entries = Array.isArray(body.settings)
    ? body.settings.map((s) => ({ group: s.group || groupByKey[s.key] || 'HR_CONFIG', key: s.key, value: s.value }))
    : Object.entries(body)
        .filter(([k]) => k && typeof k === 'string')
        .map(([k, v]) => ({ group: groupByKey[k] || 'HR_CONFIG', key: k, value: v }));

  for (const s of entries) {
    const serialized =
      s.value !== null && typeof s.value === 'object'
        ? JSON.stringify(s.value)
        : String(s.value ?? '');

    const [existing] = await req.tenantDb.query(
      `SELECT id FROM hr_configurations WHERE config_key = :key LIMIT 1`,
      { replacements: { key: s.key }, type: QueryTypes.SELECT }
    ).catch(() => [null]);

    if (existing?.id) {
      await req.tenantDb.query(
        `UPDATE hr_configurations SET config_value = :val, updated_at = NOW() WHERE id = :id`,
        { replacements: { val: serialized, id: existing.id } }
      );
    } else {
      await req.tenantDb.query(`
        INSERT INTO hr_configurations (id, config_group, config_key, config_value, description, updated_at)
        VALUES (UUID(), :group, :key, :val, 'Configured via HR Settings', NOW())
      `, { replacements: { group: s.group, key: s.key, val: serialized } });
    }
  }

  await req.tenantDb.query(`
    INSERT INTO hr_activity_logs (id, employee_name, employee_id, activity, activity_type, performed_by, status, details, created_at)
    VALUES (UUID(), 'HR Policy Engine', 'SYSTEM', 'HR Settings Updated', 'CONFIG_UPDATE', :performer, 'Completed', :details, NOW())
  `, {
    replacements: {
      performer: req.user?.name || req.user?.email || 'HR Operations',
      details: `Updated ${entries.length} HR configuration parameter(s)`
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, body, 'Settings updated successfully.'));
});

// ==============================================================
// 13. AUTO PUNCH-IN / AUTO PUNCH-OUT AT OFFICE TIMING
// ==============================================================
const AUTO_PUNCH_CONFIG_KEY = 'auto_punch_rules';
const autoPunchLastRunMap = new Map();

const parseTimeTo24H = (rawTime, fallback = '09:00:00') => {
  if (!rawTime) return fallback;
  const s = String(rawTime).trim().toUpperCase();
  const m12 = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (m12) {
    let hh = parseInt(m12[1], 10);
    const mm = m12[2];
    const ss = m12[3] || '00';
    const mer = m12[4];
    if (mer === 'PM' && hh < 12) hh += 12;
    if (mer === 'AM' && hh === 12) hh = 0;
    return `${String(hh).padStart(2, '0')}:${mm}:${ss}`;
  }
  const m24 = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (m24) {
    return `${String(parseInt(m24[1], 10)).padStart(2, '0')}:${m24[2]}:${m24[3] || '00'}`;
  }
  return fallback;
};

const resolveShiftTiming = (shiftStr, shiftMasters = []) => {
  const s = String(shiftStr || '').trim();
  const matched = shiftMasters.find((sm) => {
    const n = String(sm.shiftName || sm.shift_name || '').toLowerCase();
    const c = String(sm.shiftCode || sm.shift_code || '').toLowerCase();
    return s && (s.toLowerCase().includes(n) || (c && s.toLowerCase() === c));
  });
  if (matched) {
    return {
      checkInTime: parseTimeTo24H(matched.startTime || matched.start_time, '09:00:00'),
      checkOutTime: parseTimeTo24H(matched.endTime || matched.end_time, '18:00:00')
    };
  }
  const rangeMatch = s.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)\s*[-–]\s*(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
  if (rangeMatch) {
    return {
      checkInTime: parseTimeTo24H(rangeMatch[1], '09:00:00'),
      checkOutTime: parseTimeTo24H(rangeMatch[2], '18:00:00')
    };
  }
  return { checkInTime: '09:00:00', checkOutTime: '18:00:00' };
};

const readAutoPunchRules = async (tenantDb) => {
  const [row] = await tenantDb.query(
    `SELECT config_value FROM hr_configurations WHERE config_key = :key LIMIT 1`,
    { replacements: { key: AUTO_PUNCH_CONFIG_KEY }, type: QueryTypes.SELECT }
  ).catch(() => [null]);
  if (!row?.config_value) return [];
  try {
    const parsed = JSON.parse(row.config_value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeAutoPunchRules = async (tenantDb, rules) => {
  const serialized = JSON.stringify(rules);
  const [existing] = await tenantDb.query(
    `SELECT id FROM hr_configurations WHERE config_key = :key LIMIT 1`,
    { replacements: { key: AUTO_PUNCH_CONFIG_KEY }, type: QueryTypes.SELECT }
  ).catch(() => [null]);

  if (existing?.id) {
    await tenantDb.query(
      `UPDATE hr_configurations SET config_value = :val, updated_at = NOW() WHERE id = :id`,
      { replacements: { val: serialized, id: existing.id } }
    );
  } else {
    await tenantDb.query(
      `INSERT INTO hr_configurations (id, config_group, config_key, config_value, description, updated_at)
       VALUES (UUID(), 'AUTO_ATTENDANCE', :key, :val, 'Per-employee automatic punch-in/out at office timing', NOW())`,
      { replacements: { key: AUTO_PUNCH_CONFIG_KEY, val: serialized } }
    );
  }
};

const processAutoPunchForTenant = async (tenantDb, { throttled = false } = {}) => {
  if (!tenantDb) return { checkedIn: 0, checkedOut: 0 };
  const cacheKey = tenantDb.config?.database || 'default';
  const nowMs = Date.now();
  if (throttled && nowMs - (autoPunchLastRunMap.get(cacheKey) || 0) < 55000) {
    return { checkedIn: 0, checkedOut: 0, skipped: true };
  }
  autoPunchLastRunMap.set(cacheKey, nowMs);

  const rules = await readAutoPunchRules(tenantDb);
  const activeRules = rules.filter((r) => r && r.enabled && (r.autoCheckIn || r.autoCheckOut));
  if (activeRules.length === 0) return { checkedIn: 0, checkedOut: 0 };

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;
  const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  let checkedIn = 0;
  let checkedOut = 0;

  for (const rule of activeRules) {
    const [emp] = await tenantDb.query(
      `SELECT id, employeeCode, COALESCE(NULLIF(employee_name, ''), employeeName, 'Employee') as employee_name, department, branch, branch_id, shift
       FROM employees WHERE (id = :id OR employeeCode = :code) LIMIT 1`,
      { replacements: { id: rule.employeeId || '', code: rule.employeeCode || '' }, type: QueryTypes.SELECT }
    ).catch(() => [null]);

    if (!emp) continue;

    const inTime = parseTimeTo24H(rule.checkInTime, '09:00:00');
    const outTime = parseTimeTo24H(rule.checkOutTime, '18:00:00');

    const [att] = await tenantDb.query(
      `SELECT id, checkIn, checkOut FROM daily_attendance
       WHERE (empId = :empId OR empId = :code OR employeeId = :empId OR employeeId = :code)
         AND date = :todayStr AND deleted_at IS NULL LIMIT 1`,
      { replacements: { empId: emp.id, code: emp.employeeCode || emp.id, todayStr }, type: QueryTypes.SELECT }
    ).catch(() => [null]);

    // Auto Punch-In when current time >= office start time
    if (rule.autoCheckIn && currentTimeStr >= inTime && (!att || !att.checkIn)) {
      if (att?.id) {
        await tenantDb.query(
          `UPDATE daily_attendance SET checkIn = :inTime, status = 'Present', verification_method = 'Auto-Timing',
             remarks = COALESCE(remarks, 'Auto Punch-In at Office Timing'), updated_at = NOW()
           WHERE id = :id`,
          { replacements: { inTime, id: att.id } }
        );
      } else {
        await tenantDb.query(
          `INSERT INTO daily_attendance (
             empId, employeeId, name, date, checkIn, status,
             department, branch, branch_id, shift, remarks, verification_method, created_at, updated_at
           ) VALUES (
             :code, :code, :name, :todayStr, :inTime, 'Present',
             :dept, :branch, :branchId, :shift, 'Auto Punch-In at Office Timing', 'Auto-Timing', NOW(), NOW()
           )`,
          {
            replacements: {
              code: emp.employeeCode || emp.id,
              name: emp.employee_name,
              todayStr,
              inTime,
              dept: emp.department || 'General',
              branch: emp.branch || 'NIB Corporate Headquarters',
              branchId: emp.branch_id || null,
              shift: emp.shift || 'General Shift'
            }
          }
        );
      }
      checkedIn++;
    }

    // Auto Punch-Out when current time >= office end time
    if (rule.autoCheckOut && currentTimeStr >= outTime) {
      const [latestAtt] = await tenantDb.query(
        `SELECT id, checkIn, checkOut FROM daily_attendance
         WHERE (empId = :empId OR empId = :code OR employeeId = :empId OR employeeId = :code)
           AND date = :todayStr AND deleted_at IS NULL LIMIT 1`,
        { replacements: { empId: emp.id, code: emp.employeeCode || emp.id, todayStr }, type: QueryTypes.SELECT }
      ).catch(() => [null]);

      if (latestAtt?.id && latestAtt.checkIn && !latestAtt.checkOut) {
        const [hIn, mIn] = String(latestAtt.checkIn).split(':').map(Number);
        const [hOut, mOut] = String(outTime).split(':').map(Number);
        const mins = Math.max(0, (hOut * 60 + mOut) - (hIn * 60 + mIn));
        const workingHours = parseFloat((mins / 60).toFixed(2));
        await tenantDb.query(
          `UPDATE daily_attendance SET checkOut = :outTime, workingHours = :workingHours,
             verification_method = COALESCE(NULLIF(verification_method, ''), 'Auto-Timing'),
             remarks = COALESCE(remarks, 'Auto Punch-Out at Office Timing'), updated_at = NOW()
           WHERE id = :id`,
          { replacements: { outTime, workingHours, id: latestAtt.id } }
        );
        checkedOut++;
      }
    }
  }

  return { checkedIn, checkedOut, date: todayStr, time: currentTimeStr };
};

const getAutoPunchRules = asyncHandler(async (req, res) => {
  const rules = await readAutoPunchRules(req.tenantDb);
  const shifts = await req.tenantDb.query(`SELECT * FROM shift_master ORDER BY created_at ASC`, { type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, { rules, shifts }, 'Auto punch rules retrieved successfully.'));
});

const saveAutoPunchRule = asyncHandler(async (req, res) => {
  const { employeeId, employeeCode, autoCheckIn = true, autoCheckOut = true, checkInTime, checkOutTime, enabled = true } = req.body || {};
  if (!employeeId && !employeeCode) {
    throw new ApiError(400, 'Employee ID or Employee Code is required.');
  }

  const [emp] = await req.tenantDb.query(
    `SELECT id, employeeCode, COALESCE(NULLIF(employee_name, ''), employeeName, 'Employee') as employee_name, department, branch, shift
     FROM employees WHERE (id = :id OR employeeCode = :code) LIMIT 1`,
    { replacements: { id: employeeId || '', code: employeeCode || employeeId || '' }, type: QueryTypes.SELECT }
  );

  if (!emp) {
    throw new ApiError(404, 'Employee not found.');
  }

  const shifts = await req.tenantDb.query(`SELECT * FROM shift_master ORDER BY created_at ASC`, { type: QueryTypes.SELECT }).catch(() => []);
  const defaults = resolveShiftTiming(emp.shift, shifts);

  const nextRule = {
    employeeId: emp.id,
    employeeCode: emp.employeeCode,
    employeeName: emp.employee_name,
    department: emp.department || 'General',
    branch: emp.branch || 'NIB Corporate Headquarters',
    shift: emp.shift || 'General Shift',
    checkInTime: parseTimeTo24H(checkInTime, defaults.checkInTime),
    checkOutTime: parseTimeTo24H(checkOutTime, defaults.checkOutTime),
    autoCheckIn: Boolean(autoCheckIn),
    autoCheckOut: Boolean(autoCheckOut),
    enabled: Boolean(enabled),
    updatedBy: req.user?.name || req.user?.email || 'HR Operations',
    updatedAt: new Date().toISOString()
  };

  const rules = await readAutoPunchRules(req.tenantDb);
  const idx = rules.findIndex((r) => String(r.employeeId) === String(emp.id) || (emp.employeeCode && r.employeeCode === emp.employeeCode));
  if (idx >= 0) {
    rules[idx] = nextRule;
  } else {
    rules.push(nextRule);
  }

  await writeAutoPunchRules(req.tenantDb, rules);

  // If enabled, run immediate check for this tenant so due punches apply right away
  let syncResult = { checkedIn: 0, checkedOut: 0 };
  if (nextRule.enabled) {
    syncResult = await processAutoPunchForTenant(req.tenantDb, { throttled: false }).catch(() => ({ checkedIn: 0, checkedOut: 0 }));
  }

  return res.status(200).json(new ApiResponse(200, { rule: nextRule, rules, syncResult }, 'Auto punch-in/out rule saved successfully.'));
});

const runAutoPunchNow = asyncHandler(async (req, res) => {
  const result = await processAutoPunchForTenant(req.tenantDb, { throttled: false });
  return res.status(200).json(new ApiResponse(200, result, `Auto-punch sync completed (${result.checkedIn} check-in, ${result.checkedOut} check-out).`));
});

module.exports = {
  getHrOverviewStats,
  createEmployee,
  getAllEmployees,
  getEmployeeDetails,
  updateEmployee,
  getBankDetailsList,
  verifyBankDetails,
  getDailyAttendance,
  recordManualCheckIn,
  recordManualCheckOut,
  getAutoPunchRules,
  saveAutoPunchRule,
  runAutoPunchNow,
  processAutoPunchForTenant,
  getSalaryProcessList,
  submitFinanceRequest,
  getFinanceRequests,
  getAllAssets,
  createAsset,
  assignAsset,
  returnAsset,
  getEmployeeAssetHistory,
  getShiftMasters,
  assignEmployeeShift,
  getAllLeaves,
  approveLeave,
  rejectLeave,
  getPendingExpenses,
  approveExpense,
  rejectExpense,
  getHelpdeskTickets,
  updateHelpdeskTicketStatus,
  getPerformanceRecords,
  savePerformanceReview,
  getCentralizedReport,
  getHrSettings,
  updateHrSettings
};
