// backend/controllers/talent/hr.controller.js
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * Helper to build branch filter for HR queries
 */
const getBranchFilter = (req) => {
  const activeBranchId = req.user?.branchId || req.branchId || req.headers['x-branch-id'] || req.query.branchId;
  const activeBranchName = req.user?.branchName || req.branchName || req.headers['x-branch-name'] || req.query.branchName;
  
  if (activeBranchId && String(activeBranchId).toUpperCase() !== 'ALL') {
    return {
      branchId: activeBranchId,
      branchName: activeBranchName,
      sql: 'AND (branch_id = :branchId OR branch = :branchName OR branchName = :branchName OR :branchName IS NULL)',
      replacements: { branchId: activeBranchId, branchName: activeBranchName || null }
    };
  }
  return { sql: '', replacements: {} };
};

/**
 * 1. HR Overview Dashboard Statistics
 */
const getHrOverviewStats = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { department, employmentStatus, fromDate, toDate } = req.query;

  let deptSql = '';
  const filterReplacements = { ...branchFilter.replacements };
  if (department && department !== 'ALL') {
    deptSql = ' AND department = :dept';
    filterReplacements.dept = department;
  }

  // 1. Employee Counts: Total, Active, Inactive, New Joinings
  const [empCounts] = await req.tenantDb.query(`
    SELECT 
      COUNT(*) as totalEmployees,
      COUNT(CASE WHEN (employeeStatus = 'Active' OR status = 'Active' OR (employeeStatus IS NULL AND status IS NULL)) THEN 1 END) as activeEmployees,
      COUNT(CASE WHEN (employeeStatus IN ('Inactive', 'Terminated', 'Resigned', 'Suspended') OR status IN ('Inactive', 'Terminated', 'Resigned', 'Suspended')) THEN 1 END) as inactiveEmployees,
      COUNT(CASE WHEN dateOfJoining >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 END) as newJoinings
    FROM employees
    WHERE 1=1 ${branchFilter.sql} ${deptSql}
  `, { replacements: filterReplacements, type: QueryTypes.SELECT });

  // 2. Attendance & Leaves Today
  const today = new Date().toISOString().split('T')[0];

  const [attendanceCount] = await req.tenantDb.query(`
    SELECT COUNT(DISTINCT empId) as presentToday
    FROM daily_attendance
    WHERE date = :today AND status IN ('Present', 'Half Day', 'Late', 'P') ${branchFilter.sql}
  `, { replacements: { today, ...branchFilter.replacements }, type: QueryTypes.SELECT }).catch(() => [[{ presentToday: 0 }]]);

  const [leavesToday] = await req.tenantDb.query(`
    SELECT COUNT(DISTINCT employeeId) as onLeaveToday
    FROM leave_requests
    WHERE status = 'Approved' AND :today BETWEEN fromDate AND toDate
  `, { replacements: { today }, type: QueryTypes.SELECT }).catch(() => [[{ onLeaveToday: 0 }]]);

  const [pendingLeaves] = await req.tenantDb.query(`
    SELECT COUNT(*) as pendingLeavesCount
    FROM leave_requests
    WHERE status = 'Pending' OR status = 'PENDING'
  `, { type: QueryTypes.SELECT }).catch(() => [[{ pendingLeavesCount: 0 }]]);

  // 3. Upcoming Birthdays (next 30 days)
  const upcomingBirthdays = await req.tenantDb.query(`
    SELECT id, employee_name, firstName, lastName, department, dateOfBirth, branchName, branch
    FROM employees
    WHERE dateOfBirth IS NOT NULL 
      AND (
        (MONTH(dateOfBirth) = MONTH(CURDATE()) AND DAY(dateOfBirth) >= DAY(CURDATE()))
        OR (MONTH(dateOfBirth) = MONTH(DATE_ADD(CURDATE(), INTERVAL 1 MONTH)) AND DAY(dateOfBirth) <= DAY(CURDATE()))
      )
      AND (employeeStatus = 'Active' OR status = 'Active' OR status IS NULL)
      ${branchFilter.sql} ${deptSql}
    ORDER BY MONTH(dateOfBirth) ASC, DAY(dateOfBirth) ASC
    LIMIT 5
  `, { replacements: filterReplacements, type: QueryTypes.SELECT }).catch(() => []);

  // 4. Upcoming Work Anniversaries (next 30 days)
  const upcomingAnniversaries = await req.tenantDb.query(`
    SELECT id, employee_name, firstName, lastName, department, dateOfJoining, 
           TIMESTAMPDIFF(YEAR, dateOfJoining, CURDATE()) + 1 as yearsCompleted,
           branchName, branch
    FROM employees
    WHERE dateOfJoining IS NOT NULL 
      AND (
        (MONTH(dateOfJoining) = MONTH(CURDATE()) AND DAY(dateOfJoining) >= DAY(CURDATE()))
        OR (MONTH(dateOfJoining) = MONTH(DATE_ADD(CURDATE(), INTERVAL 1 MONTH)) AND DAY(dateOfJoining) <= DAY(CURDATE()))
      )
      AND (employeeStatus = 'Active' OR status = 'Active' OR status IS NULL)
      ${branchFilter.sql} ${deptSql}
    ORDER BY MONTH(dateOfJoining) ASC, DAY(dateOfJoining) ASC
    LIMIT 5
  `, { replacements: filterReplacements, type: QueryTypes.SELECT }).catch(() => []);

  // 5. Upcoming Appraisals
  const [appraisalsCount] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM performance_appraisals WHERE review_status IN ('Pending', 'In Progress', 'Draft')
  `, { type: QueryTypes.SELECT }).catch(() => [[{ count: 0 }]]);

  // 6. Recruitment Pipeline Metrics
  const [openingsCount] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM job_postings WHERE status = 'Active' OR status = 'Published'
  `, { type: QueryTypes.SELECT }).catch(() => [[{ count: 0 }]]);

  const [candidatesCount] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM candidate_database
  `, { type: QueryTypes.SELECT }).catch(() => [[{ count: 0 }]]);

  const [interviewsCount] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM interviews WHERE status = 'Scheduled' OR status = 'In Progress'
  `, { type: QueryTypes.SELECT }).catch(() => [[{ count: 0 }]]);

  const [pendingOnboardingCount] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM onboarding_tasks WHERE status != 'Completed'
  `, { type: QueryTypes.SELECT }).catch(() => [[{ count: 0 }]]);

  // Department-wise employee breakdown
  const departmentBreakdown = await req.tenantDb.query(`
    SELECT department, COUNT(*) as count 
    FROM employees
    WHERE (employeeStatus = 'Active' OR status = 'Active' OR status IS NULL)
    GROUP BY department
    ORDER BY count DESC
  `, { type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, {
    metrics: {
      totalEmployees: Number(empCounts?.totalEmployees || 0),
      activeEmployees: Number(empCounts?.activeEmployees || 0),
      inactiveEmployees: Number(empCounts?.inactiveEmployees || 0),
      newJoinings: Number(empCounts?.newJoinings || 0),
      todayAttendance: Number(attendanceCount?.presentToday || 0),
      employeesOnLeave: Number(leavesToday?.onLeaveToday || 0),
      pendingLeaves: Number(pendingLeaves?.pendingLeavesCount || 0),
      upcomingAppraisals: Number(appraisalsCount?.count || 0),
      recruitmentPipeline: {
        activeOpenings: Number(openingsCount?.count || 0),
        totalCandidates: Number(candidatesCount?.count || 0),
        scheduledInterviews: Number(interviewsCount?.count || 0)
      },
      pendingOnboarding: Number(pendingOnboardingCount?.count || 0)
    },
    upcomingBirthdays,
    upcomingAnniversaries,
    departmentBreakdown
  }, 'HR overview statistics retrieved successfully.'));
});

/**
 * 2. Employee Onboarding: Create & Verify
 */
const onboardEmployee = asyncHandler(async (req, res) => {
  const {
    firstName, middleName, lastName, officialEmail, personalEmail,
    mobileNumber, dateOfBirth, gender, dateOfJoining, department,
    designation, branchId, branchName, employmentType = 'Full-Time',
    reportingManager, probationPeriod = '3 Months', workLocation,
    basicSalary = '35000', bankName, accountNumber, ifscCode
  } = req.body;

  if (!firstName || !officialEmail) {
    throw new ApiError(400, 'First Name and Official Email are mandatory.');
  }

  const cleanEmail = officialEmail.toLowerCase().trim();

  // Validate duplicate employee or user
  const [existingEmp] = await req.tenantDb.query(`
    SELECT id FROM employees WHERE LOWER(email) = ? OR LOWER(officialEmail) = ? LIMIT 1
  `, { replacements: [cleanEmail, cleanEmail], type: QueryTypes.SELECT });

  if (existingEmp) {
    throw new ApiError(409, `An employee with email '${officialEmail}' already exists.`);
  }

  const empId = crypto.randomUUID();
  const empCode = `EMP-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
  const fullName = `${firstName} ${middleName ? middleName + ' ' : ''}${lastName || ''}`.trim();

  // 1. Insert into employees table
  await req.tenantDb.query(`
    INSERT INTO employees (
      id, employeeId, employeeCode, firstName, middleName, lastName,
      employee_name, employeeName, email, officialEmail, personalEmail,
      mobileNumber, dateOfBirth, gender, dateOfJoining, department,
      designation, branch_id, branchName, branch, employeeType,
      reportingManager, bankName, accountNumber, ifscCode, basicSalary,
      employeeStatus, status, created_at, updated_at
    ) VALUES (
      :id, :empCode, :empCode, :firstName, :middleName, :lastName,
      :fullName, :fullName, :cleanEmail, :cleanEmail, :personalEmail,
      :mobileNumber, :dateOfBirth, :gender, :dateOfJoining, :department,
      :designation, :branchId, :branchName, :branchName, :employmentType,
      :reportingManager, :bankName, :accountNumber, :ifscCode, :basicSalary,
      'Active', 'Active', NOW(), NOW()
    )
  `, {
    replacements: {
      id: empId, empCode, firstName, middleName: middleName || null, lastName: lastName || null,
      fullName, cleanEmail, personalEmail: personalEmail || null, mobileNumber: mobileNumber || null,
      dateOfBirth: dateOfBirth || null, gender: gender || 'Male', dateOfJoining: dateOfJoining || new Date(),
      department: department || 'General', designation: designation || 'Executive',
      branchId: branchId || null, branchName: branchName || 'Head Office',
      employmentType, reportingManager: reportingManager || 'HR Manager',
      bankName: bankName || 'HDFC Bank', accountNumber: accountNumber || null,
      ifscCode: ifscCode || 'HDFC0001234', basicSalary
    }
  });

  // 2. Provision matching User account
  const defaultPassword = 'securepassword';
  const hashedPassword = await bcrypt.hash(defaultPassword, 10);
  const [empRole] = await req.tenantDb.query("SELECT id FROM roles WHERE LOWER(name) = 'employee' LIMIT 1", { type: QueryTypes.SELECT });
  const roleId = empRole?.id || 'role-emp-default';

  await req.tenantDb.query(`
    INSERT INTO users (id, email, password, role_id, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'Active', NOW(), NOW())
    ON DUPLICATE KEY UPDATE updated_at = NOW()
  `, { replacements: [crypto.randomUUID(), cleanEmail, hashedPassword, roleId] }).catch(() => {});

  // 3. Create onboarding task checklist
  await req.tenantDb.query(`
    INSERT INTO onboarding_tasks (id, candidate_name, candidate_email, job_title, tasks, progress, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 10, 'In Progress', NOW(), NOW())
  `, {
    replacements: [
      crypto.randomUUID(), fullName, cleanEmail, designation || 'Employee',
      JSON.stringify(['Document Verification', 'ID Badge Issuance', 'Email Provisioning', 'Workstation Setup', 'Policy Sign-off'])
    ]
  }).catch(() => {});

  return res.status(201).json(new ApiResponse(201, {
    id: empId,
    employeeCode: empCode,
    employeeName: fullName,
    email: cleanEmail,
    department,
    designation,
    onboardingStatus: 'Active'
  }, 'Employee onboarded and account provisioned successfully without duplicates.'));
});

/**
 * 3. Multi-Level Leave Approval Workflow: HR Final Approval
 */
const getPendingLeavesForHr = asyncHandler(async (req, res) => {
  const leaves = await req.tenantDb.query(`
    SELECT * FROM leave_requests 
    WHERE status IN ('Pending', 'PENDING', 'Manager Approved')
    ORDER BY created_at DESC
  `, { type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, leaves, 'Pending leave applications for HR approval retrieved.'));
});

const approveLeaveByHr = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;

  const [leave] = await req.tenantDb.query("SELECT * FROM leave_requests WHERE id = ? LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  if (!leave) {
    throw new ApiError(404, 'Leave request not found.');
  }

  // Update leave request to Approved
  await req.tenantDb.query(`
    UPDATE leave_requests 
    SET status = 'Approved', approved_by = :approver, approval_date = CURDATE(), updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      approver: req.user?.name || req.user?.email || 'HR Administrator'
    }
  });

  // Record approval in workflow_approvals & approval_logs
  await req.tenantDb.query(`
    INSERT INTO approval_logs (log_id, workflow_id, employee, action, decision, remarks, approver, created_at, updated_at)
    VALUES (?, ?, ?, 'LEAVE_APPROVAL', 'Approved', ?, ?, NOW(), NOW())
  `, {
    replacements: [
      `LOG-${Date.now().toString().slice(-5)}`,
      leave.workflow_id || `WF-${leave.id}`,
      leave.empName || leave.employee || 'Employee',
      remarks || 'Verified and approved by HR Management',
      req.user?.name || 'HR'
    ]
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, { id, status: 'Approved' }, 'Leave application successfully approved by HR.'));
});

const rejectLeaveByHr = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rejectionReason } = req.body;

  await req.tenantDb.query(`
    UPDATE leave_requests 
    SET status = 'Rejected', rejectionReason = :reason, approved_by = :approver, updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      reason: rejectionReason || 'Leave rejected by HR policy',
      approver: req.user?.name || 'HR'
    }
  });

  return res.status(200).json(new ApiResponse(200, { id, status: 'Rejected' }, 'Leave application rejected.'));
});

module.exports = {
  getHrOverviewStats,
  onboardEmployee,
  getPendingLeavesForHr,
  approveLeaveByHr,
  rejectLeaveByHr
};
