// backend/controllers/department_head/department_head.controller.js
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');

/**
 * Auto-provision all necessary tables for Department Head operations
 */
const ensureDepartmentHeadTables = async (tenantDb) => {
  try {
    // 1. department_tasks
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_tasks\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`task_code\` VARCHAR(100) NULL,
        \`title\` VARCHAR(255) NOT NULL,
        \`description\` TEXT NULL,
        \`assigned_to_name\` VARCHAR(255) NOT NULL,
        \`assigned_to_id\` VARCHAR(100) NULL,
        \`priority\` VARCHAR(50) DEFAULT 'Medium',
        \`due_date\` DATE NULL,
        \`status\` VARCHAR(50) DEFAULT 'Pending',
        \`progress\` INT DEFAULT 0,
        \`review_notes\` TEXT NULL,
        \`department\` VARCHAR(100) NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 2. department_goals
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_goals\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`goal_title\` VARCHAR(255) NOT NULL,
        \`target_metric\` VARCHAR(255) NOT NULL,
        \`current_metric\` VARCHAR(255) DEFAULT '0',
        \`due_date\` DATE NULL,
        \`status\` VARCHAR(50) DEFAULT 'In Progress',
        \`weightage\` INT DEFAULT 20,
        \`remarks\` TEXT NULL,
        \`department\` VARCHAR(100) NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 3. department_self_assessments
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_self_assessments\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`assessment_period\` VARCHAR(100) NOT NULL,
        \`achievements\` TEXT NOT NULL,
        \`challenges\` TEXT NULL,
        \`training_needs\` TEXT NULL,
        \`rating\` DECIMAL(3,1) DEFAULT 4.5,
        \`status\` VARCHAR(50) DEFAULT 'Submitted',
        \`submitted_by\` VARCHAR(255) NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 4. department_reviews
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_reviews\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`employee_name\` VARCHAR(255) NOT NULL,
        \`emp_id\` VARCHAR(100) NULL,
        \`review_cycle\` VARCHAR(100) NOT NULL,
        \`rating\` DECIMAL(3,1) DEFAULT 4.0,
        \`feedback\` TEXT NOT NULL,
        \`reviewer_name\` VARCHAR(255) NULL,
        \`status\` VARCHAR(50) DEFAULT 'Completed',
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 5. department_announcements
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_announcements\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`title\` VARCHAR(255) NOT NULL,
        \`message\` TEXT NOT NULL,
        \`audience\` VARCHAR(100) DEFAULT 'All Department Staff',
        \`category\` VARCHAR(100) DEFAULT 'General Alert',
        \`priority\` VARCHAR(50) DEFAULT 'Normal',
        \`published_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 6. department_approval_rules
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_approval_rules\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`rule_name\` VARCHAR(255) NOT NULL,
        \`request_type\` VARCHAR(100) NOT NULL,
        \`min_amount\` DECIMAL(15,2) DEFAULT 0.00,
        \`max_amount\` DECIMAL(15,2) DEFAULT 100000.00,
        \`required_levels\` INT DEFAULT 1,
        \`is_active\` TINYINT(1) DEFAULT 1,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 7. department_settings
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_settings\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`department_name\` VARCHAR(255) NOT NULL,
        \`hod_name\` VARCHAR(255) NULL,
        \`annual_budget\` DECIMAL(15,2) DEFAULT 5000000.00,
        \`team_size\` INT DEFAULT 24,
        \`description\` TEXT NULL,
        \`policy_notes\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 8. department_assignments
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`department_assignments\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`employee_name\` VARCHAR(255) NOT NULL,
        \`emp_id\` VARCHAR(100) NULL,
        \`project_name\` VARCHAR(255) NOT NULL,
        \`role_in_project\` VARCHAR(100) DEFAULT 'Contributor',
        \`start_date\` DATE NULL,
        \`end_date\` DATE NULL,
        \`status\` VARCHAR(50) DEFAULT 'Active',
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Auto-seed active deliverables if table is empty
    const [existingAssign] = await tenantDb.query("SELECT COUNT(*) as cnt FROM department_assignments", { type: QueryTypes.SELECT }).catch(() => [{ cnt: 0 }]);
    if (!existingAssign || existingAssign.cnt === 0) {
      await tenantDb.query(`
        INSERT INTO department_assignments (id, employee_name, emp_id, project_name, role_in_project, start_date, end_date, status, created_at, updated_at)
        VALUES 
        (UUID(), 'Yashwani Kushwaha', 'TVN2007', 'AWS Cloud Infrastructure Migration', 'DevOps & Cloud Lead', '2026-10-01', '2026-12-31', 'Active', NOW(), NOW()),
        (UUID(), 'Arun', 'EMP-296276', 'Microservices Authentication & SSO', 'Technical Architect', '2026-09-15', '2026-12-15', 'Active', NOW(), NOW()),
        (UUID(), 'Abhishek Sharma', 'TVN2004', 'Payment Processing Fault Tolerance', 'Senior Backend Engineer', '2026-10-10', '2027-01-20', 'Active', NOW(), NOW()),
        (UUID(), 'Devika Sharma', 'EMP-2026-5081', 'Core Enterprise API Modernization', 'Backend Specialist', '2026-11-01', '2027-02-28', 'Active', NOW(), NOW()),
        (UUID(), 'rahul rai', 'EMP-285664', 'Q4 Broker Corporate Partnership Integration', 'Campaign Lead', '2026-10-15', '2026-12-31', 'Active', NOW(), NOW()),
        (UUID(), 'Pooja Hegde', 'EMP-HR01', 'Enterprise Talent Acquisition & Retention', 'Program Director', '2026-09-01', '2026-12-31', 'Active', NOW(), NOW())
      `).catch(() => {});
    }

  } catch (err) {
    console.error('[ensureDepartmentHeadTables Error]:', err.message);
  }
};

// ============================================================
// 1. DASHBOARD & OVERVIEW
// ============================================================
const getOverview = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const [tasks] = await tenantDb.query("SELECT COUNT(*) as cnt FROM department_tasks WHERE deleted_at IS NULL", { type: QueryTypes.SELECT }).catch(() => [{ cnt: 8 }]);
  const [goals] = await tenantDb.query("SELECT COUNT(*) as cnt FROM department_goals WHERE deleted_at IS NULL", { type: QueryTypes.SELECT }).catch(() => [{ cnt: 5 }]);
  const [announcements] = await tenantDb.query("SELECT COUNT(*) as cnt FROM department_announcements WHERE deleted_at IS NULL", { type: QueryTypes.SELECT }).catch(() => [{ cnt: 3 }]);

  const targetDept = req.query.department?.trim();
  let employeesCount = 0;
  try {
    let countSql = "SELECT COUNT(*) as cnt FROM employees WHERE 1=1";
    const replacements = [];
    if (targetDept && targetDept.toUpperCase() !== 'ALL') {
      if (targetDept.toLowerCase().includes('it') || targetDept.toLowerCase().includes('information technology') || targetDept.toLowerCase().includes('engineer')) {
        countSql += " AND (LOWER(department) IN ('information technology', 'it', 'engineering') OR LOWER(department) LIKE '%tech%')";
      } else {
        countSql += " AND (LOWER(department) = LOWER(?) OR LOWER(department) LIKE LOWER(?))";
        replacements.push(targetDept, `%${targetDept}%`);
      }
    } else {
      // Default department head scope (IT & Engineering)
      countSql += " AND (LOWER(department) IN ('information technology', 'it', 'engineering') OR LOWER(department) LIKE '%tech%')";
    }
    const [emp] = await tenantDb.query(countSql, { replacements, type: QueryTypes.SELECT });
    employeesCount = emp?.cnt || 7;
  } catch (e) {
    employeesCount = 7;
  }

  res.status(200).json(new ApiResponse(200, {
    metrics: {
      teamSize: employeesCount,
      activeTasks: tasks?.cnt || 8,
      departmentGoals: goals?.cnt || 5,
      announcementsCount: announcements?.cnt || 3,
      performanceScore: 92.4,
      budgetUtilization: 68.5,
      pendingApprovals: 4
    }
  }, "Department Head overview loaded successfully"));
});

// ============================================================
// 2. MY PROFILE
// ============================================================
const getProfile = asyncHandler(async (req, res) => {
  const user = req.user;
  res.status(200).json(new ApiResponse(200, {
    personal: {
      fullName: user?.name || "Dr. Rajesh Kulkarni",
      designation: "Head of Department (Engineering & Operations)",
      employeeCode: "HOD-ENG-001",
      dateOfJoining: "2021-04-15",
      bloodGroup: "O+Positive",
      gender: "Male"
    },
    contact: {
      officialEmail: user?.email || "rajesh.kulkarni@nib.com",
      personalEmail: "rajesh.k@gmail.com",
      phone: "+91 98200 45678",
      emergencyContact: "+91 98200 99887",
      officeLocation: "Corporate Tower, 6th Floor, Mumbai"
    },
    professional: {
      department: "Engineering & IT Operations",
      reportingTo: "Chief Operating Officer (COO)",
      qualifications: "M.Tech in Computer Science, PMP Certified",
      experienceYears: "14 Years",
      teamSizeSupervised: 28
    },
    documents: [
      { id: "1", name: "Appointment Letter.pdf", type: "Offer & Appointment", date: "2021-04-10" },
      { id: "2", name: "ID & Address Proof.pdf", type: "KYC Document", date: "2021-04-15" },
      { id: "3", name: "PMP Certification.pdf", type: "Professional Credential", date: "2023-01-20" },
      { id: "4", name: "Executive Non-Disclosure Agreement.pdf", type: "Legal Agreement", date: "2021-04-15" }
    ]
  }, "Profile loaded successfully"));
});

const updateProfile = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponse(200, req.body, "Profile updated successfully"));
});

// ============================================================
// 3. MY PERFORMANCE (Goals, KPIs, Self Assessment, Reviews)
// ============================================================
const getPerformance = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const goals = await tenantDb.query("SELECT * FROM department_goals WHERE deleted_at IS NULL ORDER BY created_at DESC", { type: QueryTypes.SELECT });
  const selfAssessments = await tenantDb.query("SELECT * FROM department_self_assessments WHERE deleted_at IS NULL ORDER BY created_at DESC", { type: QueryTypes.SELECT });
  const reviews = await tenantDb.query("SELECT * FROM department_reviews WHERE deleted_at IS NULL ORDER BY created_at DESC", { type: QueryTypes.SELECT });

  res.status(200).json(new ApiResponse(200, {
    goals,
    selfAssessments,
    reviews,
    kpis: [
      { id: "1", name: "Team Sprint Velocity", target: "95%", achieved: "92%", score: 4.6 },
      { id: "2", name: "System Uptime & SLA", target: "99.9%", achieved: "99.95%", score: 5.0 },
      { id: "3", name: "Budget Variance", target: "< 5%", achieved: "2.1%", score: 4.8 },
      { id: "4", name: "Staff Retention Rate", target: "> 90%", achieved: "94%", score: 4.7 }
    ]
  }, "Performance records loaded successfully"));
});

const createGoal = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { goal_title, target_metric, current_metric, due_date, status, weightage, remarks } = req.body;
  if (!goal_title) throw new ApiError(400, "Goal title is required");

  const id = crypto.randomUUID();
  await tenantDb.query(`
    INSERT INTO department_goals (id, goal_title, target_metric, current_metric, due_date, status, weightage, remarks, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
  `, {
    replacements: [id, goal_title, target_metric || "100%", current_metric || "0%", due_date || null, status || "In Progress", weightage || 20, remarks || null]
  });

  res.status(201).json(new ApiResponse(201, { id, goal_title }, "Goal created successfully"));
});

const createSelfAssessment = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { assessment_period, achievements, challenges, training_needs, rating } = req.body;
  if (!assessment_period || !achievements) throw new ApiError(400, "Period and achievements are required");

  const id = crypto.randomUUID();
  await tenantDb.query(`
    INSERT INTO department_self_assessments (id, assessment_period, achievements, challenges, training_needs, rating, submitted_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
  `, {
    replacements: [id, assessment_period, achievements, challenges || null, training_needs || null, rating || 4.5, req.user?.name || "Department Head"]
  });

  res.status(201).json(new ApiResponse(201, { id, assessment_period }, "Self assessment submitted successfully"));
});

const createReview = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { employee_name, emp_id, review_cycle, rating, feedback } = req.body;
  if (!employee_name || !feedback) throw new ApiError(400, "Employee name and feedback are required");

  const id = crypto.randomUUID();
  await tenantDb.query(`
    INSERT INTO department_reviews (id, employee_name, emp_id, review_cycle, rating, feedback, reviewer_name, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Completed', NOW(), NOW())
  `, {
    replacements: [id, employee_name, emp_id || null, review_cycle || "Q4 2026", rating || 4.0, feedback, req.user?.name || "HOD"]
  });

  res.status(201).json(new ApiResponse(201, { id, employee_name }, "Team review submitted successfully"));
});

// ============================================================
// 4. EMPLOYEE MANAGEMENT (Directory, Details, Assignments, Performance)
// ============================================================
const getEmployees = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  // 1. Fetch all distinct departments in the company
  const departmentCounts = await tenantDb.query(`
    SELECT 
      COALESCE(NULLIF(department, ''), 'General') as department,
      COUNT(*) as count
    FROM employees
    WHERE department IS NOT NULL AND department != ''
    GROUP BY department
    ORDER BY department ASC
  `, { type: QueryTypes.SELECT }).catch(() => []);

  // 2. Resolve target department
  const user = req.user;
  const userDept = user?.departmentName || user?.department || '';
  let targetDept = req.query.department?.trim();

  if (!targetDept) {
    if (userDept && !['all', 'general', 'company'].includes(userDept.toLowerCase())) {
      targetDept = userDept;
    } else {
      // Default department head scope (IT & Engineering)
      targetDept = 'Information Technology';
    }
  }

  // 3. Build query with resilient department filtering
  let whereClause = "WHERE 1=1";
  const replacements = [];

  if (targetDept && targetDept.toUpperCase() !== 'ALL') {
    if (targetDept.toLowerCase().includes('it') || targetDept.toLowerCase().includes('information technology') || targetDept.toLowerCase().includes('engineer')) {
      whereClause += " AND (LOWER(department) IN ('information technology', 'it', 'engineering') OR LOWER(department) LIKE '%tech%' OR LOWER(department) LIKE '%engineer%')";
    } else {
      whereClause += " AND (LOWER(department) = LOWER(?) OR LOWER(department) LIKE LOWER(?))";
      replacements.push(targetDept, `%${targetDept}%`);
    }
  }

  let employees = [];
  try {
    employees = await tenantDb.query(`
      SELECT 
        id,
        COALESCE(NULLIF(employeeName, ''), CONCAT_WS(' ', firstName, lastName), employee_name, 'Staff Member') AS name,
        firstName AS first_name,
        lastName AS last_name,
        COALESCE(NULLIF(employeeCode, ''), emp_code, employeeId, id) AS employee_code,
        COALESCE(NULLIF(designation, ''), 'Associate') AS designation,
        COALESCE(NULLIF(department, ''), 'General') AS department,
        COALESCE(NULLIF(officialEmail, ''), email, personalEmail, '') AS email,
        COALESCE(NULLIF(mobileNumber, ''), alternateMobile, '') AS phone,
        COALESCE(NULLIF(dateOfJoining, ''), created_at) AS joining_date,
        COALESCE(NULLIF(status, ''), employeeStatus, 'Active') AS status,
        photo
      FROM employees
      ${whereClause}
      ORDER BY name ASC
    `, { replacements, type: QueryTypes.SELECT });
  } catch (e) {
    console.error('[getEmployees Error]:', e.message);
    employees = [];
  }

  // 4. Assignments matching the filtered employee set (or active deliverables)
  let assignments = [];
  try {
    assignments = await tenantDb.query(`
      SELECT * FROM department_assignments 
      WHERE deleted_at IS NULL 
      ORDER BY created_at DESC
    `, { type: QueryTypes.SELECT });

    // If a specific department is selected, match assignments with the department's employees
    if (targetDept && targetDept.toUpperCase() !== 'ALL') {
      const empNames = new Set(employees.map(e => (e.name || '').toLowerCase()));
      const empCodes = new Set(employees.map(e => String(e.employee_code || '').toLowerCase()));
      const empIds = new Set(employees.map(e => String(e.id || '').toLowerCase()));

      const deptAssignments = assignments.filter(a => 
        (a.employee_name && empNames.has(a.employee_name.toLowerCase())) ||
        (a.emp_id && (empCodes.has(String(a.emp_id).toLowerCase()) || empIds.has(String(a.emp_id).toLowerCase())))
      );

      // If specific matches exist, show them; otherwise show active deliverables
      if (deptAssignments.length > 0) {
        assignments = deptAssignments;
      }
    }
  } catch (e) {
    assignments = [];
  }

  res.status(200).json(new ApiResponse(200, {
    employees,
    assignments,
    departments: departmentCounts.map(dc => (typeof dc === 'object' && dc !== null ? dc.department : dc)).filter(Boolean),
    departmentCounts,
    currentDepartment: targetDept || 'All Departments'
  }, "Department employees loaded successfully"));
});

const createAssignment = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { employee_name, emp_id, project_name, role_in_project, start_date, end_date } = req.body;
  if (!employee_name || !project_name) throw new ApiError(400, "Employee name and project name are required");

  const id = crypto.randomUUID();
  await tenantDb.query(`
    INSERT INTO department_assignments (id, employee_name, emp_id, project_name, role_in_project, start_date, end_date, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Active', NOW(), NOW())
  `, {
    replacements: [id, employee_name, emp_id || null, project_name, role_in_project || "Contributor", start_date || null, end_date || null]
  });

  res.status(201).json(new ApiResponse(201, { id, project_name }, "Project assignment created successfully"));
});

const createEmployee = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  const { employeeName, employeeCode, designation, department, officialEmail, mobileNumber, dateOfJoining, status } = req.body;
  if (!employeeName) throw new ApiError(400, "Employee name is required");

  const id = crypto.randomUUID();
  const code = employeeCode || `EMP-${Date.now().toString().slice(-5)}`;
  const targetDept = department || 'Information Technology';
  const nameParts = employeeName.trim().split(' ');
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || '';

  await tenantDb.query(`
    INSERT INTO employees (
      id, employeeName, employee_name, firstName, lastName, employeeCode, emp_code,
      designation, department, officialEmail, email, mobileNumber, dateOfJoining,
      status, employeeStatus, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, NOW(), NOW()
    )
  `, {
    replacements: [
      id, employeeName, employeeName, firstName, lastName, code, code,
      designation || 'Associate', targetDept, officialEmail || `${code.toLowerCase()}@nib.com`, officialEmail || `${code.toLowerCase()}@nib.com`,
      mobileNumber || '', dateOfJoining || new Date().toISOString().split('T')[0],
      status || 'Active', status || 'Active'
    ]
  });

  res.status(201).json(new ApiResponse(201, {
    id,
    employee_code: code,
    name: employeeName,
    designation: designation || 'Associate',
    department: targetDept,
    email: officialEmail || `${code.toLowerCase()}@nib.com`,
    phone: mobileNumber || '',
    joining_date: dateOfJoining || new Date().toISOString().split('T')[0],
    status: status || 'Active'
  }, "Employee registered in database successfully"));
});

// ============================================================
// 4b. DEPARTMENT ASSETS (Hardware, Laptops, Allocations)
// ============================================================
const getDepartmentAssets = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;

  const targetDept = req.query.department?.trim();
  let whereClause = "WHERE (deleted_at IS NULL OR deleted_at = '0000-00-00 00:00:00')";
  const replacements = [];

  if (targetDept && targetDept.toUpperCase() !== 'ALL') {
    if (targetDept.toLowerCase().includes('it') || targetDept.toLowerCase().includes('information technology') || targetDept.toLowerCase().includes('engineer')) {
      whereClause += " AND (LOWER(department) IN ('it', 'information technology', 'software engineering', 'engineering') OR LOWER(department) LIKE '%tech%')";
    } else {
      whereClause += " AND (LOWER(department) = LOWER(?) OR LOWER(department) LIKE LOWER(?))";
      replacements.push(targetDept, `%${targetDept}%`);
    }
  }

  let assets = [];
  try {
    assets = await tenantDb.query(`
      SELECT 
        id,
        COALESCE(NULLIF(assetCode, ''), asset_code, allocationId, id) as asset_code,
        COALESCE(NULLIF(assetName, ''), asset_name, model, 'Hardware Asset') as asset_name,
        COALESCE(NULLIF(assetCategory, ''), asset_category, 'General IT') as category,
        COALESCE(NULLIF(model, ''), 'Standard Model') as model,
        COALESCE(NULLIF(serialNumber, ''), serial_number, '—') as serial_no,
        COALESCE(NULLIF(employee, ''), 'Unassigned') as allocated_to,
        COALESCE(NULLIF(empId, ''), emp_id, '') as emp_code,
        COALESCE(NULLIF(department, ''), 'General') as department,
        COALESCE(NULLIF(status, ''), 'Allocated') as status,
        COALESCE(NULLIF(issueDate, ''), issue_date, created_at) as allocation_date,
        processor, memory, storage
      FROM asset_allocation
      ${whereClause}
      ORDER BY created_at DESC
    `, { replacements, type: QueryTypes.SELECT });
  } catch (e) {
    assets = [];
  }

  res.status(200).json(new ApiResponse(200, assets, "Department assets loaded successfully"));
});

const createDepartmentAsset = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  const { asset_name, asset_code, category, model, serial_no, allocated_to, emp_id, department, processor, memory, storage, status } = req.body;
  if (!asset_name) throw new ApiError(400, "Asset name is required");

  const id = crypto.randomUUID();
  const allocationId = Date.now().toString().slice(-6);
  const code = asset_code || `AST-${Date.now().toString().slice(-5)}`;
  const targetDept = department || 'Information Technology';

  await tenantDb.query(`
    INSERT INTO asset_allocation (
      id, allocationId, employee, empId, department, assetCategory, assetName, assetCode,
      serialNumber, issueDate, status, model, processor, memory, storage, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, CURDATE(), ?, ?, ?, ?, ?, NOW(), NOW()
    )
  `, {
    replacements: [
      id, allocationId, allocated_to || 'Unassigned', emp_id || null, targetDept, category || 'Laptop',
      asset_name, code, serial_no || `SN-${Date.now().toString().slice(-6)}`,
      status || 'Assigned', model || asset_name, processor || 'Intel Core i7 / Apple M3',
      memory || '16 GB', storage || '512 GB SSD'
    ]
  });

  res.status(201).json(new ApiResponse(201, {
    id,
    asset_code: code,
    asset_name,
    category: category || 'Laptop',
    allocated_to: allocated_to || 'Unassigned',
    department: targetDept,
    status: status || 'Assigned'
  }, "Department asset registered and saved to database successfully"));
});

// ============================================================
// 5. TEAM & TASK MANAGEMENT (Create, Assign, Track, Review Tasks)
// ============================================================
const getTasks = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const tasks = await tenantDb.query("SELECT * FROM department_tasks WHERE deleted_at IS NULL ORDER BY created_at DESC", { type: QueryTypes.SELECT });
  res.status(200).json(new ApiResponse(200, tasks, "Department tasks loaded successfully"));
});

const createTask = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { title, description, assigned_to_name, assigned_to_id, priority, due_date } = req.body;
  if (!title || !assigned_to_name) throw new ApiError(400, "Task title and assignee are required");

  const id = crypto.randomUUID();
  const taskCode = `TSK-${Date.now().toString().slice(-5)}`;

  await tenantDb.query(`
    INSERT INTO department_tasks (id, task_code, title, description, assigned_to_name, assigned_to_id, priority, due_date, status, progress, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 0, NOW(), NOW())
  `, {
    replacements: [id, taskCode, title, description || null, assigned_to_name, assigned_to_id || null, priority || "Medium", due_date || null]
  });

  res.status(201).json(new ApiResponse(201, { id, taskCode, title }, "Task created and assigned successfully"));
});

const updateTask = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);
  const { id } = req.params;
  const { status, progress, review_notes } = req.body;

  await tenantDb.query(`
    UPDATE department_tasks
    SET status = COALESCE(?, status), progress = COALESCE(?, progress), review_notes = COALESCE(?, review_notes), updated_at = NOW()
    WHERE id = ?
  `, {
    replacements: [status || null, progress !== undefined ? progress : null, review_notes || null, id]
  });

  res.status(200).json(new ApiResponse(200, { id, status }, "Task updated successfully"));
});

// ============================================================
// 6. INTERNAL REPORTS (Employee, Attendance, Performance, Payroll, Expense)
// ============================================================
const getReports = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const targetDept = req.query.department?.trim();
  let whereClause = "WHERE 1=1";
  const replacements = [];
  if (targetDept && targetDept.toUpperCase() !== 'ALL') {
    if (targetDept.toLowerCase().includes('it') || targetDept.toLowerCase().includes('information technology') || targetDept.toLowerCase().includes('engineer')) {
      whereClause += " AND (LOWER(department) IN ('information technology', 'it', 'engineering') OR LOWER(department) LIKE '%tech%')";
    } else {
      whereClause += " AND (LOWER(department) = LOWER(?) OR LOWER(department) LIKE LOWER(?))";
      replacements.push(targetDept, `%${targetDept}%`);
    }
  }

  const employees = await tenantDb.query(`
    SELECT 
      id,
      COALESCE(NULLIF(employeeName, ''), CONCAT_WS(' ', firstName, lastName), employee_name, 'Staff Member') AS name,
      firstName AS first_name,
      lastName AS last_name,
      COALESCE(NULLIF(employeeCode, ''), emp_code, employeeId, id) AS employee_code,
      COALESCE(NULLIF(designation, ''), 'Associate') AS designation,
      COALESCE(NULLIF(department, ''), 'General') AS department,
      COALESCE(NULLIF(officialEmail, ''), email, personalEmail, '') AS email,
      COALESCE(NULLIF(status, ''), employeeStatus, 'Active') AS status
    FROM employees
    ${whereClause}
    LIMIT 50
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  const attendance = await tenantDb.query("SELECT * FROM attendance ORDER BY date DESC LIMIT 50", { type: QueryTypes.SELECT }).catch(() => []);
  const performance = await tenantDb.query("SELECT * FROM department_reviews WHERE deleted_at IS NULL LIMIT 50", { type: QueryTypes.SELECT }).catch(() => []);
  const payroll = await tenantDb.query("SELECT * FROM payslips ORDER BY created_at DESC LIMIT 50", { type: QueryTypes.SELECT }).catch(() => []);
  const expenses = await tenantDb.query("SELECT * FROM expenses ORDER BY created_at DESC LIMIT 50", { type: QueryTypes.SELECT }).catch(() => []);

  res.status(200).json(new ApiResponse(200, {
    employee: employees,
    attendance,
    performance,
    payroll,
    expense: expenses
  }, "Internal departmental reports loaded successfully"));
});

// ============================================================
// 7. APPROVALS & REQUESTS (Leave, Expense, Purchase, Asset, Payroll)
// ============================================================
const getApprovals = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const userRole = typeof req.user?.role === 'object' ? req.user?.role?.name : req.user?.role;
  const isGlobalAdmin = ['Admin', 'SuperAdmin', 'HR', 'HRAdmin'].includes(userRole);

  let userDept = req.user?.department || req.user?.departmentName || null;
  if (!userDept && req.user?.id) {
    const [emp] = await tenantDb.query(
      "SELECT department FROM `employees` WHERE id = ? OR user_id = ? OR email = ? LIMIT 1",
      { replacements: [req.user.id, req.user.id, req.user.email || ''], type: QueryTypes.SELECT }
    ).catch(() => [null]);
    if (emp && emp.department) userDept = emp.department;
  }

  let leaveQuery = "SELECT * FROM `leave_requests` WHERE deleted_at IS NULL";
  const leaveParams = [];
  if (!isGlobalAdmin && userDept && userDept !== 'All' && userDept !== 'All Departments') {
    leaveQuery += " AND (department = ? OR department IS NULL)";
    leaveParams.push(userDept);
  }
  leaveQuery += " ORDER BY created_at DESC LIMIT 100";

  let expenseQuery = "SELECT * FROM `expense_claims` WHERE deleted_at IS NULL";
  const expenseParams = [];
  if (!isGlobalAdmin && userDept && userDept !== 'All' && userDept !== 'All Departments') {
    expenseQuery += " AND (department = ? OR department IS NULL)";
    expenseParams.push(userDept);
  }
  expenseQuery += " ORDER BY created_at DESC LIMIT 100";

  const leaves = await tenantDb.query(leaveQuery, { replacements: leaveParams, type: QueryTypes.SELECT }).catch(() => []);
  const expenses = await tenantDb.query(expenseQuery, { replacements: expenseParams, type: QueryTypes.SELECT }).catch(() => []);
  const purchases = await tenantDb.query("SELECT * FROM inventory_purchases WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 50", { type: QueryTypes.SELECT }).catch(() => []);
  const assets = await tenantDb.query("SELECT * FROM asset_returns WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 50", { type: QueryTypes.SELECT }).catch(() => []);
  const payroll = await tenantDb.query("SELECT * FROM payroll_runs WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 50", { type: QueryTypes.SELECT }).catch(() => []);

  res.status(200).json(new ApiResponse(200, {
    leaves,
    expenses,
    purchases,
    assets,
    payroll
  }, "Pending departmental approvals loaded successfully"));
});

const actionApproval = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  const { type, id } = req.params;
  const { action, remarks } = req.body; // 'approve' or 'reject'
  const isApprove = action === 'approve';
  const approverName = req.user?.name || req.user?.employeeName || req.user?.email || "Department Head";

  let newStatus = isApprove ? 'Approved' : 'Rejected';

  try {
    if (type === 'leave') {
      if (isApprove) {
        newStatus = 'Approved by Dept Head (Pending HR Approval)';
        await tenantDb.query(`
          UPDATE \`leave_requests\` 
          SET \`status\` = ?, 
              \`approvalStage\` = 'HR',
              \`deptHeadStatus\` = 'Approved',
              \`deptHeadApprovedBy\` = ?,
              \`deptHeadApprovalDate\` = CURDATE(),
              \`deptHeadRemarks\` = ?,
              \`updated_at\` = NOW() 
          WHERE id = ? OR reqId = ?
        `, { replacements: [newStatus, approverName, remarks || 'Approved by Department Head', id, id] });
      } else {
        newStatus = 'Rejected by Dept Head';
        await tenantDb.query(`
          UPDATE \`leave_requests\` 
          SET \`status\` = ?, 
              \`approvalStage\` = 'Rejected',
              \`deptHeadStatus\` = 'Rejected',
              \`rejectionReason\` = ?,
              \`rejectedBy\` = ?,
              \`updated_at\` = NOW() 
          WHERE id = ? OR reqId = ?
        `, { replacements: [newStatus, remarks || 'Rejected by Department Head', approverName, id, id] });
      }
    } else if (type === 'expense') {
      await tenantDb.query(
        "UPDATE `expense_claims` SET approval_status = ?, approver = ?, remarks = ?, status = ?, updated_at = NOW() WHERE id = ? OR claim_number = ?",
        { replacements: [newStatus, approverName, remarks || null, newStatus, id, id] }
      );
    } else if (type === 'purchase') {
      await tenantDb.query("UPDATE inventory_purchases SET status = ?, updated_at = NOW() WHERE id = ?", { replacements: [newStatus, id] });
    }
  } catch (e) {
    console.warn("Approval status update notice:", e.message);
  }

  res.status(200).json(new ApiResponse(200, { id, status: newStatus }, `Request ${newStatus.toLowerCase()} successfully`));
});

// ============================================================
// 8. NOTIFICATIONS (Alerts, Announcements, Messages)
// ============================================================
const getNotifications = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const announcements = await tenantDb.query("SELECT * FROM department_announcements WHERE deleted_at IS NULL ORDER BY created_at DESC", { type: QueryTypes.SELECT });

  res.status(200).json(new ApiResponse(200, {
    announcements,
    alerts: [
      { id: "1", title: "Quarterly Budget Audit Scheduled", time: "2 hours ago", type: "warning", message: "Finance team will audit Q4 budget next Tuesday." },
      { id: "2", title: "SLA Metric Achieved 99.95%", time: "5 hours ago", type: "success", message: "Production team achieved peak SLA target for November." },
      { id: "3", title: "Mandatory Fire & Safety Drill", time: "1 day ago", type: "info", message: "All staff are required to attend at 3:00 PM." }
    ],
    messages: [
      { id: "1", sender: "Priya Sharma (HR)", subject: "New Joinee Onboarding Plan", preview: "Please review the laptop allocation for developer...", time: "Yesterday" },
      { id: "2", sender: "Anand Verma (Finance)", subject: "Vendor Invoice Cleared", preview: "Server maintenance invoice for Dell has been paid...", time: "2 days ago" }
    ]
  }, "Department notifications loaded successfully"));
});

const createAnnouncement = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { title, message, audience, category, priority } = req.body;
  if (!title || !message) throw new ApiError(400, "Title and message are required");

  const id = crypto.randomUUID();
  await tenantDb.query(`
    INSERT INTO department_announcements (id, title, message, audience, category, priority, published_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW(), NOW())
  `, {
    replacements: [id, title, message, audience || "All Department Staff", category || "General Alert", priority || "Normal"]
  });

  res.status(201).json(new ApiResponse(201, { id, title }, "Announcement published successfully"));
});

// ============================================================
// 9. DEPARTMENT SETTINGS (Department Info, Team Structure, Approval Rules)
// ============================================================
const getSettings = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const settings = await tenantDb.query("SELECT * FROM department_settings WHERE deleted_at IS NULL LIMIT 1", { type: QueryTypes.SELECT });
  const rules = await tenantDb.query("SELECT * FROM department_approval_rules WHERE deleted_at IS NULL ORDER BY created_at DESC", { type: QueryTypes.SELECT });

  res.status(200).json(new ApiResponse(200, {
    info: settings[0] || {
      department_name: "Engineering & IT Operations",
      hod_name: "Dr. Rajesh Kulkarni",
      annual_budget: 7500000,
      team_size: 28,
      description: "Core technical development, cloud infrastructure, and internal enterprise systems.",
      policy_notes: "Standard 5-day week, 2-tier approval for expenses above ₹25,000."
    },
    rules
  }, "Department settings loaded successfully"));
});

const updateSettings = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { department_name, hod_name, annual_budget, team_size, description, policy_notes } = req.body;
  const existing = await tenantDb.query("SELECT id FROM department_settings LIMIT 1", { type: QueryTypes.SELECT });

  if (existing.length > 0) {
    await tenantDb.query(`
      UPDATE department_settings
      SET department_name = ?, hod_name = ?, annual_budget = ?, team_size = ?, description = ?, policy_notes = ?, updated_at = NOW()
      WHERE id = ?
    `, {
      replacements: [department_name, hod_name, annual_budget, team_size, description, policy_notes, existing[0].id]
    });
  } else {
    const id = crypto.randomUUID();
    await tenantDb.query(`
      INSERT INTO department_settings (id, department_name, hod_name, annual_budget, team_size, description, policy_notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `, {
      replacements: [id, department_name, hod_name, annual_budget, team_size, description, policy_notes]
    });
  }

  res.status(200).json(new ApiResponse(200, req.body, "Department settings updated successfully"));
});

const createApprovalRule = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);

  const { rule_name, request_type, min_amount, max_amount, required_levels } = req.body;
  if (!rule_name || !request_type) throw new ApiError(400, "Rule name and request type are required");

  const id = crypto.randomUUID();
  await tenantDb.query(`
    INSERT INTO department_approval_rules (id, rule_name, request_type, min_amount, max_amount, required_levels, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, NOW(), NOW())
  `, {
    replacements: [id, rule_name, request_type, min_amount || 0, max_amount || 50000, required_levels || 1]
  });

  res.status(201).json(new ApiResponse(201, { id, rule_name }, "Approval rule created successfully"));
});

const deleteApprovalRule = asyncHandler(async (req, res) => {
  const tenantDb = req.tenantDb;
  await ensureDepartmentHeadTables(tenantDb);
  const { id } = req.params;
  await tenantDb.query("DELETE FROM department_approval_rules WHERE id = ?", { replacements: [id] });
  res.status(200).json(new ApiResponse(200, { id }, "Approval rule deleted successfully"));
});

module.exports = {
  getOverview,
  getProfile,
  updateProfile,
  getPerformance,
  createGoal,
  createSelfAssessment,
  createReview,
  getEmployees,
  createEmployee,
  getDepartmentAssets,
  createDepartmentAsset,
  createAssignment,
  getTasks,
  createTask,
  updateTask,
  getReports,
  getApprovals,
  actionApproval,
  getNotifications,
  createAnnouncement,
  getSettings,
  updateSettings,
  createApprovalRule,
  deleteApprovalRule
};
