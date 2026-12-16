// backend/migrations/enterprise_dashboards_schema.js
const { masterSequelize } = require('../config/database');
const { getTenantConnection } = require('../config/connectionManager');
const logger = require('../config/logger');
const bcrypt = require('bcryptjs');

const ROLES_TO_SEED = [
  { name: 'SuperAdmin', description: 'SaaS Platform Owner with unrestricted global administrative access.' },
  { name: 'Admin', description: 'Company Admin with full organizational management rights.' },
  { name: 'HR', description: 'HR Manager handling employee lifecycle, recruitment, attendance, and talent operations.' },
  { name: 'HRAdmin', description: 'HR Administrator with complete human resources authority.' },
  { name: 'Accountant', description: 'Accountant managing authorized financial, payroll, and expense operations.' },
  { name: 'Finance', description: 'Finance Manager overseeing compensation, loans, and statutory compliance.' },
  { name: 'Receptionist', description: 'Receptionist managing front desk, visitors, passes, appointments, and couriers.' },
  { name: 'Manager', description: 'Department Head / Team Manager with team approval and performance review privileges.' },
  { name: 'DepartmentHead', description: 'Department Head with functional authority over assigned department.' },
  { name: 'Employee', description: 'Standard employee with self-service portal rights.' }
];

async function ensureRolesInConnection(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS roles (
      id CHAR(36) NOT NULL PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      roleName VARCHAR(100) NULL,
      description TEXT NULL,
      status VARCHAR(50) NOT NULL DEFAULT 'Active',
      permissions JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `).catch(() => {});

  // Add missing columns if they do not exist
  await conn.query("ALTER TABLE roles ADD COLUMN roleName VARCHAR(100) NULL").catch(() => {});
  await conn.query("ALTER TABLE roles ADD COLUMN status VARCHAR(50) NOT NULL DEFAULT 'Active'").catch(() => {});

  const [cols] = await conn.query("SHOW COLUMNS FROM roles").catch(() => [[]]);
  const colNames = (cols || []).map(c => c.Field.toLowerCase());
  const hasRoleName = colNames.includes('rolename');
  const hasStatus = colNames.includes('status');

  for (const r of ROLES_TO_SEED) {
    const roleId = require('crypto').createHash('md5').update(r.name).digest('hex');
    const formattedId = `${roleId.substring(0,8)}-${roleId.substring(8,12)}-${roleId.substring(12,16)}-${roleId.substring(16,20)}-${roleId.substring(20)}`;
    
    // Check if role exists
    const [existing] = await conn.query("SELECT id FROM roles WHERE LOWER(name) = ? OR LOWER(roleName) = ?", { replacements: [r.name.toLowerCase(), r.name.toLowerCase()] }).catch(() => [[]]);
    if (existing && existing.length > 0) {
      if (hasRoleName) {
        await conn.query("UPDATE roles SET roleName = ? WHERE id = ?", { replacements: [r.name, existing[0].id] }).catch(() => {});
      }
      continue;
    }

    if (hasRoleName && hasStatus) {
      await conn.query(`
        INSERT INTO roles (id, name, roleName, description, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'Active', NOW(), NOW())
      `, { replacements: [formattedId, r.name, r.name, r.description] }).catch(() => {});
    } else if (hasRoleName) {
      await conn.query(`
        INSERT INTO roles (id, name, roleName, description, created_at, updated_at)
        VALUES (?, ?, ?, ?, NOW(), NOW())
      `, { replacements: [formattedId, r.name, r.name, r.description] }).catch(() => {});
    } else {
      await conn.query(`
        INSERT INTO roles (id, name, description, created_at, updated_at)
        VALUES (?, ?, ?, NOW(), NOW())
      `, { replacements: [formattedId, r.name, r.description] }).catch(() => {});
    }
  }
}

async function migrateTenantDb(tenantKey) {
  logger.info(`[Enterprise Schema Migration] Verifying database schema on: ${tenantKey}`);
  const conn = await getTenantConnection(tenantKey);

  // 1. Roles & Multi-role tables
  await ensureRolesInConnection(conn);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS user_role_assignments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      user_id CHAR(36) NOT NULL,
      company_id VARCHAR(100) NOT NULL,
      branch_id CHAR(36) NULL,
      department_id CHAR(36) NULL,
      role_id CHAR(36) NOT NULL,
      role_name VARCHAR(100) NOT NULL,
      assigned_by CHAR(36) NULL,
      assignment_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ura_user (user_id),
      INDEX idx_ura_comp (company_id),
      INDEX idx_ura_role (role_name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS user_branch_assignments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      user_id CHAR(36) NOT NULL,
      company_id VARCHAR(100) NOT NULL,
      branch_id CHAR(36) NOT NULL,
      branch_name VARCHAR(255) NULL,
      is_primary TINYINT(1) NOT NULL DEFAULT 0,
      assigned_by CHAR(36) NULL,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_uba_user (user_id),
      INDEX idx_uba_branch (branch_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS employee_reporting_relations (
      id CHAR(36) NOT NULL PRIMARY KEY,
      employee_id CHAR(36) NOT NULL,
      manager_id CHAR(36) NOT NULL,
      relation_type VARCHAR(100) NOT NULL DEFAULT 'Direct',
      department_id CHAR(36) NULL,
      effective_from DATE NULL,
      effective_to DATE NULL,
      status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_err_emp (employee_id),
      INDEX idx_err_mgr (manager_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 2. Approval Workflows & Actions
  await conn.query(`
    CREATE TABLE IF NOT EXISTS approval_workflows (
      id CHAR(36) NOT NULL PRIMARY KEY,
      workflow_type VARCHAR(100) NOT NULL,
      entity_type VARCHAR(100) NOT NULL,
      entity_id VARCHAR(100) NOT NULL,
      requester_id VARCHAR(100) NULL,
      requester_name VARCHAR(255) NULL,
      current_step INT NOT NULL DEFAULT 1,
      total_steps INT NOT NULL DEFAULT 2,
      status ENUM('Pending', 'In Review', 'Approved', 'Rejected', 'Returned for Correction', 'Cancelled') NOT NULL DEFAULT 'Pending',
      current_approver_role VARCHAR(100) NULL,
      current_approver_id VARCHAR(100) NULL,
      workflow_data JSON NULL,
      company_id VARCHAR(100) NULL,
      branch_id CHAR(36) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_wf_ent (entity_type, entity_id),
      INDEX idx_wf_stat (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS approval_actions (
      id CHAR(36) NOT NULL PRIMARY KEY,
      workflow_id CHAR(36) NOT NULL,
      step_number INT NOT NULL,
      approver_id VARCHAR(100) NOT NULL,
      approver_name VARCHAR(255) NULL,
      approver_role VARCHAR(100) NOT NULL,
      action ENUM('SUBMIT', 'APPROVE', 'REJECT', 'RETURN', 'FORWARD', 'DELEGATE') NOT NULL,
      previous_status VARCHAR(100) NULL,
      new_status VARCHAR(100) NULL,
      comments TEXT NULL,
      action_timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_aa_wf (workflow_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 3. Receptionist Tables
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitors (
      id CHAR(36) NOT NULL PRIMARY KEY,
      visitor_code VARCHAR(50) NOT NULL,
      visitor_name VARCHAR(255) NOT NULL,
      mobile_number VARCHAR(50) NULL,
      email VARCHAR(255) NULL,
      organization VARCHAR(255) NULL,
      photo LONGTEXT NULL,
      id_type VARCHAR(100) NULL,
      id_number VARCHAR(100) NULL,
      purpose_of_visit VARCHAR(100) NOT NULL DEFAULT 'Business Meeting',
      person_to_meet VARCHAR(255) NOT NULL,
      host_employee_id VARCHAR(100) NULL,
      department VARCHAR(150) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      number_of_visitors INT NOT NULL DEFAULT 1,
      expected_arrival DATETIME NULL,
      check_in_time DATETIME NULL,
      check_out_time DATETIME NULL,
      visitor_status ENUM('Expected', 'Pending Approval', 'Approved', 'Rejected', 'Checked In', 'Checked Out', 'Cancelled') NOT NULL DEFAULT 'Expected',
      remarks TEXT NULL,
      created_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_v_status (visitor_status),
      INDEX idx_v_branch (branch_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_approvals (
      id CHAR(36) NOT NULL PRIMARY KEY,
      visitor_id CHAR(36) NOT NULL,
      approver_id VARCHAR(100) NULL,
      approver_name VARCHAR(255) NULL,
      approver_email VARCHAR(255) NULL,
      status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
      remarks TEXT NULL,
      action_time DATETIME NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_va_vis (visitor_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_passes (
      id CHAR(36) NOT NULL PRIMARY KEY,
      pass_number VARCHAR(50) NOT NULL,
      visitor_id CHAR(36) NOT NULL,
      visitor_name VARCHAR(255) NOT NULL,
      visitor_organization VARCHAR(255) NULL,
      visitor_photo LONGTEXT NULL,
      person_to_meet VARCHAR(255) NOT NULL,
      department VARCHAR(150) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      visit_date DATE NOT NULL,
      entry_time DATETIME NULL,
      expiry_time DATETIME NOT NULL,
      qr_code_token TEXT NOT NULL,
      pass_status ENUM('Active', 'Expired', 'Revoked', 'Completed') NOT NULL DEFAULT 'Active',
      revocation_reason TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_vp_num (pass_number),
      INDEX idx_vp_vis (visitor_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS meeting_rooms (
      id CHAR(36) NOT NULL PRIMARY KEY,
      room_name VARCHAR(150) NOT NULL,
      room_code VARCHAR(50) NOT NULL,
      floor VARCHAR(50) NULL,
      capacity INT NOT NULL DEFAULT 10,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      facilities JSON NULL,
      status ENUM('Available', 'Occupied', 'Maintenance', 'Inactive') NOT NULL DEFAULT 'Available',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS meetings (
      id CHAR(36) NOT NULL PRIMARY KEY,
      meeting_title VARCHAR(255) NOT NULL,
      meeting_type ENUM('Internal', 'Client', 'Interview', 'Vendor', 'Board', 'Other') NOT NULL DEFAULT 'Internal',
      host_employee_id VARCHAR(100) NULL,
      host_employee_name VARCHAR(255) NOT NULL,
      department VARCHAR(150) NULL,
      guest_name VARCHAR(255) NULL,
      guest_organization VARCHAR(255) NULL,
      meeting_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      room_id CHAR(36) NULL,
      room_name VARCHAR(150) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      participants_count INT NOT NULL DEFAULT 1,
      agenda TEXT NULL,
      meeting_status ENUM('Scheduled', 'In Progress', 'Completed', 'Cancelled', 'Rescheduled') NOT NULL DEFAULT 'Scheduled',
      notes TEXT NULL,
      created_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_m_date_room (meeting_date, room_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS call_logs (
      id CHAR(36) NOT NULL PRIMARY KEY,
      caller_name VARCHAR(255) NOT NULL,
      mobile_number VARCHAR(50) NULL,
      organization VARCHAR(255) NULL,
      call_type ENUM('Incoming', 'Outgoing') NOT NULL DEFAULT 'Incoming',
      purpose VARCHAR(255) NULL,
      target_employee_id VARCHAR(100) NULL,
      target_employee_name VARCHAR(255) NULL,
      department VARCHAR(150) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      call_date DATE NOT NULL,
      call_time TIME NOT NULL,
      call_status ENUM('Connected', 'Missed', 'Transferred', 'Left Message', 'Follow-up Required') NOT NULL DEFAULT 'Connected',
      follow_up_date DATE NULL,
      remarks TEXT NULL,
      created_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS enquiries (
      id CHAR(36) NOT NULL PRIMARY KEY,
      enquiry_code VARCHAR(50) NOT NULL,
      contact_person VARCHAR(255) NOT NULL,
      contact_number VARCHAR(50) NULL,
      email VARCHAR(255) NULL,
      subject VARCHAR(255) NOT NULL,
      description TEXT NULL,
      assigned_department VARCHAR(150) NULL,
      assigned_employee_id VARCHAR(100) NULL,
      assigned_employee_name VARCHAR(255) NULL,
      priority ENUM('Low', 'Medium', 'High', 'Urgent') NOT NULL DEFAULT 'Medium',
      status ENUM('Open', 'In Progress', 'Resolved', 'Closed') NOT NULL DEFAULT 'Open',
      follow_up_date DATE NULL,
      resolution_notes TEXT NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      created_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS courier_records (
      id CHAR(36) NOT NULL PRIMARY KEY,
      courier_code VARCHAR(50) NOT NULL,
      sender_name VARCHAR(255) NOT NULL,
      courier_company VARCHAR(255) NOT NULL,
      tracking_number VARCHAR(100) NULL,
      receiver_employee_id VARCHAR(100) NULL,
      receiver_employee_name VARCHAR(255) NOT NULL,
      department VARCHAR(150) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      received_date DATE NOT NULL,
      received_by VARCHAR(150) NOT NULL,
      delivery_status ENUM('Received at Desk', 'Notified Receiver', 'Handed Over', 'Returned') NOT NULL DEFAULT 'Received at Desk',
      handover_date DATETIME NULL,
      handover_confirmation TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 4. Accountant / Finance Tables
  await conn.query(`
    CREATE TABLE IF NOT EXISTS salary_payments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      payment_number VARCHAR(50) NOT NULL,
      payroll_id VARCHAR(100) NULL,
      payroll_run_id VARCHAR(100) NULL,
      employee_id VARCHAR(100) NOT NULL,
      employee_name VARCHAR(255) NOT NULL,
      department VARCHAR(150) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      bank_name VARCHAR(255) NULL,
      bank_account_masked VARCHAR(50) NULL,
      ifsc_code VARCHAR(50) NULL,
      payment_mode ENUM('Bank Transfer', 'NEFT', 'RTGS', 'IMPS', 'Cheque', 'UPI', 'Cash') NOT NULL DEFAULT 'Bank Transfer',
      payment_date DATE NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      transaction_reference VARCHAR(150) NULL,
      utr_number VARCHAR(150) NULL,
      payment_status ENUM('Draft', 'Pending Approval', 'Approved', 'Processing', 'Paid', 'Failed', 'Reversed') NOT NULL DEFAULT 'Pending Approval',
      failure_reason TEXT NULL,
      remarks TEXT NULL,
      processed_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_sp_emp (employee_id),
      INDEX idx_sp_status (payment_status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS pf_contributions (
      id CHAR(36) NOT NULL PRIMARY KEY,
      employee_id VARCHAR(100) NOT NULL,
      employee_name VARCHAR(255) NOT NULL,
      uan VARCHAR(50) NULL,
      pf_eligible_salary DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      employee_contribution DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      employer_contribution DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      contribution_period VARCHAR(50) NOT NULL,
      financial_year VARCHAR(20) NOT NULL DEFAULT '2026-2027',
      challan_reference VARCHAR(100) NULL,
      payment_status ENUM('Pending', 'Challan Generated', 'Paid', 'Overdue') NOT NULL DEFAULT 'Pending',
      paid_date DATE NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_pf_emp (employee_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS reimbursements (
      id CHAR(36) NOT NULL PRIMARY KEY,
      reimbursement_number VARCHAR(50) NOT NULL,
      expense_claim_id VARCHAR(100) NULL,
      employee_id VARCHAR(100) NOT NULL,
      employee_name VARCHAR(255) NOT NULL,
      expense_type VARCHAR(100) NOT NULL,
      claim_amount DECIMAL(12,2) NOT NULL,
      approved_amount DECIMAL(12,2) NOT NULL,
      supporting_documents TEXT NULL,
      manager_approval ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
      hr_verification ENUM('Pending', 'Verified', 'Rejected', 'Not Applicable') NOT NULL DEFAULT 'Pending',
      accountant_verification ENUM('Pending', 'Verified', 'Rejected') NOT NULL DEFAULT 'Pending',
      payment_reference VARCHAR(100) NULL,
      payment_date DATE NULL,
      reimbursement_status ENUM('Submitted', 'Under Review', 'Verified', 'Approved for Payment', 'Paid', 'Rejected') NOT NULL DEFAULT 'Submitted',
      remarks TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_reimb_emp (employee_id),
      INDEX idx_reimb_stat (reimbursement_status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 5. Seed default meeting rooms if none exist
  const [existingRooms] = await conn.query("SELECT COUNT(*) as count FROM meeting_rooms").catch(() => [[{ count: 0 }]]);
  if (!existingRooms || existingRooms[0].count === 0) {
    const defaultRooms = [
      { id: 'room-conf-a', name: 'Conference Room Alpha', code: 'CONF-A', floor: '1st Floor', capacity: 16, facilities: JSON.stringify(['Projector', 'Video Conference', 'Audio System', 'Whiteboard']) },
      { id: 'room-board-b', name: 'Executive Boardroom', code: 'BOARD-B', floor: '2nd Floor', capacity: 24, facilities: JSON.stringify(['4K Display', 'Polycom VC', 'Surround Sound', 'Smart Board']) },
      { id: 'room-interview-1', name: 'Interview Pod 1', code: 'INT-01', floor: 'Ground Floor', capacity: 4, facilities: JSON.stringify(['Screen', 'Whiteboard']) },
      { id: 'room-interview-2', name: 'Interview Pod 2', code: 'INT-02', floor: 'Ground Floor', capacity: 4, facilities: JSON.stringify(['Screen', 'Whiteboard']) }
    ];
    for (const rm of defaultRooms) {
      await conn.query(
        `INSERT INTO meeting_rooms (id, room_name, room_code, floor, capacity, facilities, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'Available', NOW(), NOW())
         ON DUPLICATE KEY UPDATE room_name = VALUES(room_name)`,
        { replacements: [rm.id, rm.name, rm.code, rm.floor, rm.capacity, rm.facilities] }
      ).catch(() => {});
    }
  }

  // 6. Seed Functional Users (HR, Accountant, Receptionist) ONLY for primary demo tenant 'nib_insurance'
  const isPrimaryDemoTenant =
    tenantKey === '2731b266-27c4-483d-a699-382b022d6c50' ||
    String(tenantKey).toLowerCase() === 'nib_insurance';

  if (isPrimaryDemoTenant) {
  const defaultPassword = 'securepassword';
  const hashedPassword = await bcrypt.hash(defaultPassword, 10);

  const defaultStaff = [
    {
      email: 'hr@nib.com',
      firstName: 'Pooja',
      lastName: 'Hegde',
      name: 'Pooja Hegde',
      role: 'HR',
      dept: 'Human Resources',
      code: 'EMP-HR01',
      designation: 'Senior HR Manager'
    },
    {
      email: 'accountant@nib.com',
      firstName: 'Ramesh',
      lastName: 'Gupta',
      name: 'Ramesh Gupta',
      role: 'Accountant',
      dept: 'Finance & Accounts',
      code: 'EMP-ACC01',
      designation: 'Chief Accountant'
    },
    {
      email: 'receptionist@nib.com',
      firstName: 'Sneha',
      lastName: 'Patel',
      name: 'Sneha Patel',
      role: 'Receptionist',
      dept: 'Front Desk & Administration',
      code: 'EMP-REC01',
      designation: 'Front Desk Executive'
    }
  ];

  // Retrieve Role IDs
  const [roleRows] = await conn.query("SELECT id, name FROM roles").catch(() => [[]]);
  const roleMap = {};
  for (const r of roleRows || []) {
    roleMap[r.name.toLowerCase()] = r.id;
  }

  // Retrieve default branch
  const [branchRows] = await conn.query("SELECT id, branch_name, branchName FROM branches LIMIT 1").catch(() => [[]]);
  const defaultBranch = branchRows && branchRows.length > 0 ? branchRows[0] : null;
  const branchId = defaultBranch ? defaultBranch.id : null;
  const branchName = defaultBranch ? (defaultBranch.branch_name || defaultBranch.branchName || 'NIB Head Office') : 'NIB Head Office';

  for (const staff of defaultStaff) {
    const roleId = roleMap[staff.role.toLowerCase()] || roleMap['employee'] || 'role-default';
    
    // Find or create in users table
    const [existingUser] = await conn.query("SELECT id FROM users WHERE LOWER(email) = ?", { replacements: [staff.email.toLowerCase()] });
    let userId = existingUser && existingUser.length > 0 ? existingUser[0].id : require('crypto').randomUUID();

    if (existingUser && existingUser.length > 0) {
      await conn.query(
        "UPDATE users SET password = ?, role_id = ?, status = 'Active', updated_at = NOW() WHERE id = ?",
        { replacements: [hashedPassword, roleId, userId] }
      );
    } else {
      await conn.query(
        "INSERT INTO users (id, email, password, role_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'Active', NOW(), NOW())",
        { replacements: [userId, staff.email.toLowerCase(), hashedPassword, roleId] }
      );
    }

    // Ensure matching employee record
    const [existingEmp] = await conn.query("SELECT id FROM employees WHERE LOWER(email) = ? OR LOWER(officialEmail) = ?", { replacements: [staff.email.toLowerCase(), staff.email.toLowerCase()] });
    const empId = existingEmp && existingEmp.length > 0 ? existingEmp[0].id : require('crypto').randomUUID();

    // Ensure employees table has status column if desired
    await conn.query("ALTER TABLE employees ADD COLUMN status VARCHAR(50) NULL DEFAULT 'Active'").catch(() => {});

    if (existingEmp && existingEmp.length > 0) {
      await conn.query(`
        UPDATE employees SET 
          firstName = ?, lastName = ?, employee_name = ?, employeeName = ?, 
          department = ?, designation = ?, branch_id = ?, branchName = ?, branch = ?,
          employeeCode = ?, officialEmail = ?, employeeStatus = 'Active'
        WHERE id = ?
      `, { replacements: [staff.firstName, staff.lastName, staff.name, staff.name, staff.dept, staff.designation, branchId, branchName, branchName, staff.code, staff.email, empId] });
    } else {
      await conn.query(`
        INSERT INTO employees (
          id, employeeId, employeeCode, firstName, lastName, employee_name, employeeName,
          email, officialEmail, department, designation, branch_id, branchName, branch,
          employeeStatus, dateOfJoining, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?,
          'Active', CURDATE(), NOW(), NOW()
        )
      `, { replacements: [empId, staff.code, staff.code, staff.firstName, staff.lastName, staff.name, staff.name, staff.email, staff.email, staff.dept, staff.designation, branchId, branchName, branchName] });
    }

    // Create user_role_assignment
    await conn.query(`
      INSERT INTO user_role_assignments (id, user_id, company_id, branch_id, role_id, role_name, status, assignment_date)
      VALUES (?, ?, ?, ?, ?, ?, 'Active', NOW())
      ON DUPLICATE KEY UPDATE status = 'Active'
    `, { replacements: [require('crypto').randomUUID(), userId, tenantKey, branchId, roleId, staff.role] }).catch(() => {});

    // Create user_branch_assignment
    if (branchId) {
      await conn.query(`
        INSERT INTO user_branch_assignments (id, user_id, company_id, branch_id, branch_name, is_primary, status)
        VALUES (?, ?, ?, ?, ?, 1, 'Active')
        ON DUPLICATE KEY UPDATE status = 'Active'
      `, { replacements: [require('crypto').randomUUID(), userId, tenantKey, branchId, branchName] }).catch(() => {});
    }
  }
  } // end if (isPrimaryDemoTenant)

  // Receptionist Module Extended Tables (Leads, Mails, Renewals, Department Updates)
  await conn.query(`
    CREATE TABLE IF NOT EXISTS reception_leads (
      id CHAR(36) NOT NULL PRIMARY KEY,
      lead_number VARCHAR(50) NOT NULL UNIQUE,
      name VARCHAR(255) NOT NULL,
      contact_number VARCHAR(50) NOT NULL,
      email VARCHAR(255) NULL,
      enquiry_purpose VARCHAR(255) NOT NULL,
      enquiry_details TEXT NULL,
      status ENUM('New', 'Contacted', 'In Progress', 'Qualified', 'Converted', 'Closed') NOT NULL DEFAULT 'New',
      follow_up_date DATE NULL,
      remarks TEXT NULL,
      history_json LONGTEXT NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      created_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_rl_status (status),
      INDEX idx_rl_followup (follow_up_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS reception_mails (
      id CHAR(36) NOT NULL PRIMARY KEY,
      mail_ref_no VARCHAR(50) NOT NULL UNIQUE,
      mail_type ENUM('Incoming', 'Outgoing') NOT NULL DEFAULT 'Incoming',
      sender VARCHAR(255) NOT NULL,
      receiver VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      mail_date DATE NOT NULL,
      department VARCHAR(150) NULL,
      purpose VARCHAR(255) NULL,
      status ENUM('Received', 'Dispatched', 'Delivered', 'Pending', 'Returned') NOT NULL DEFAULT 'Received',
      remarks TEXT NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      created_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_rm_type (mail_type),
      INDEX idx_rm_date (mail_date),
      INDEX idx_rm_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS employee_renewals (
      id CHAR(36) NOT NULL PRIMARY KEY,
      renewal_type VARCHAR(150) NOT NULL,
      employee_id VARCHAR(100) NULL,
      employee_name VARCHAR(255) NOT NULL,
      department VARCHAR(150) NULL,
      expiry_date DATE NOT NULL,
      status ENUM('Pending', 'In Progress', 'Completed') NOT NULL DEFAULT 'Pending',
      forwarded_to_department VARCHAR(150) NULL,
      forwarded_by VARCHAR(150) NULL,
      forwarded_at DATETIME NULL,
      notes TEXT NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_er_status (status),
      INDEX idx_er_expiry (expiry_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS department_updates (
      id CHAR(36) NOT NULL PRIMARY KEY,
      department VARCHAR(150) NOT NULL,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      update_date DATE NOT NULL,
      created_by VARCHAR(150) NOT NULL,
      created_by_role VARCHAR(100) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_du_dept (department),
      INDEX idx_du_date (update_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Safe extra columns for meetings & expense_claims forwarding
  await conn.query(`ALTER TABLE meetings ADD COLUMN location VARCHAR(255) NULL`).catch(() => {});
  await conn.query(`ALTER TABLE meetings ADD COLUMN purpose TEXT NULL`).catch(() => {});
  await conn.query(`ALTER TABLE expense_claims ADD COLUMN forwarded_to VARCHAR(150) NULL`).catch(() => {});
  await conn.query(`ALTER TABLE expense_claims ADD COLUMN forwarded_by VARCHAR(150) NULL`).catch(() => {});
  await conn.query(`ALTER TABLE expense_claims ADD COLUMN forwarded_at DATETIME NULL`).catch(() => {});

  // Hook HR V2 Enterprise Schema Migration
  try {
    const { migrateHrV2EnterpriseSchema } = require('./hr_v2_enterprise_migration');
    await migrateHrV2EnterpriseSchema(conn, tenantKey);
  } catch (hrMigErr) {
    logger.warn(`[HR Enterprise V2 Migration Warning on ${tenantKey}]: ${hrMigErr.message}`);
  }

  logger.info(`[Enterprise Schema Migration] Completed successfully on: ${tenantKey}`);
}

async function runEnterpriseMigrations() {
  // 1. Ensure roles in master database
  await ensureRolesInConnection(masterSequelize);

  // 2. Fetch all registered tenant databases
  const [tenants] = await masterSequelize.query("SELECT id, db_name, company_name FROM tenants WHERE status = 'Active'");
  for (const t of tenants || []) {
    try {
      await migrateTenantDb(t.id);
    } catch (err) {
      logger.error(`Error migrating tenant ${t.id} (${t.db_name}): ${err.message}`);
    }
  }
}

if (require.main === module) {
  runEnterpriseMigrations().then(() => {
    logger.info('Enterprise dashboards schema migration completed successfully.');
    process.exit(0);
  }).catch(e => {
    logger.error('Fatal migration failure:', e);
    process.exit(1);
  });
}

module.exports = {
  migrateTenantDb,
  runEnterpriseMigrations
};
