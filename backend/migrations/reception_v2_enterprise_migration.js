// backend/migrations/reception_v2_enterprise_migration.js
const { getTenantConnection } = require('../config/connectionManager');
const { masterSequelize } = require('../config/database');
const logger = require('../config/logger');

const TENANT_KEYS = ['nib_insurance', 'yashtech', 'nib_insurance_alt'];

async function migrateTenant(conn, tenantName) {
  console.log(`[Migration] Starting Reception v2 Enterprise Migration on ${tenantName}...`);

  // 1. Add vehicle_number and visitor_category to visitors table
  await conn.query(`ALTER TABLE visitors ADD COLUMN vehicle_number VARCHAR(50) NULL`).catch(() => {});
  await conn.query(`ALTER TABLE visitors ADD COLUMN visitor_category VARCHAR(100) NOT NULL DEFAULT 'Guest'`).catch(() => {});
  await conn.query(`ALTER TABLE visitors ADD COLUMN full_name VARCHAR(255) NULL`).catch(() => {});
  await conn.query(`UPDATE visitors SET full_name = visitor_name WHERE full_name IS NULL OR full_name = ''`).catch(() => {});

  // 2. Modify visitor_appointments status column to support all statuses including 'No Show'
  await conn.query(`
    ALTER TABLE visitor_appointments MODIFY COLUMN status 
    VARCHAR(50) NOT NULL DEFAULT 'Scheduled'
  `).catch(() => {});
  await conn.query(`ALTER TABLE visitor_appointments ADD COLUMN start_time TIME NULL`).catch(() => {});
  await conn.query(`ALTER TABLE visitor_appointments ADD COLUMN end_time TIME NULL`).catch(() => {});
  await conn.query(`ALTER TABLE visitor_appointments ADD COLUMN description TEXT NULL`).catch(() => {});
  await conn.query(`UPDATE visitor_appointments SET start_time = appointment_time WHERE start_time IS NULL`).catch(() => {});

  // 3. Create visitor_categories table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_categories (
      id CHAR(36) NOT NULL PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      description VARCHAR(255) NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Seed default visitor categories
  const defaultCategories = [
    { id: 'cat-01', name: 'Guest', description: 'General personal or corporate guest' },
    { id: 'cat-02', name: 'Client', description: 'Client meeting, policyholder, or VIP account partner' },
    { id: 'cat-03', name: 'Vendor', description: 'External vendor, hardware contractor, service provider' },
    { id: 'cat-04', name: 'Interview Candidate', description: 'Talent acquisition & recruitment candidates' },
    { id: 'cat-05', name: 'Delivery / Courier', description: 'Courier, document dispatch, parcel delivery' },
    { id: 'cat-06', name: 'Other', description: 'General visitor' }
  ];
  for (const c of defaultCategories) {
    await conn.query(`
      INSERT INTO visitor_categories (id, name, description, is_active, created_at, updated_at)
      VALUES (:id, :name, :description, 1, NOW(), NOW())
      ON DUPLICATE KEY UPDATE description = VALUES(description), is_active = VALUES(is_active)
    `, { replacements: c }).catch(() => {});
  }

  // 4. Create visitor_purposes table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_purposes (
      id CHAR(36) NOT NULL PRIMARY KEY,
      name VARCHAR(150) NOT NULL UNIQUE,
      description VARCHAR(255) NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Seed default visit purposes
  const defaultPurposes = [
    { id: 'purp-01', name: 'Business Meeting', description: 'Scheduled corporate or strategic partnership discussion' },
    { id: 'purp-02', name: 'Client Consultation', description: 'Insurance advisory, claims review, policy purchase' },
    { id: 'purp-03', name: 'Interview', description: 'HR and Technical talent evaluation round' },
    { id: 'purp-04', name: 'Vendor Demonstration / Demo', description: 'Software or hardware equipment evaluation' },
    { id: 'purp-05', name: 'Maintenance & Inspection', description: 'Facility inspection, electrical/IT repair' },
    { id: 'purp-06', name: 'Document Delivery / Pickup', description: 'Handover of signed legal policy files' },
    { id: 'purp-07', name: 'Other', description: 'General front desk visit' }
  ];
  for (const p of defaultPurposes) {
    await conn.query(`
      INSERT INTO visitor_purposes (id, name, description, is_active, created_at, updated_at)
      VALUES (:id, :name, :description, 1, NOW(), NOW())
      ON DUPLICATE KEY UPDATE description = VALUES(description), is_active = VALUES(is_active)
    `, { replacements: p }).catch(() => {});
  }

  // 5. Create visitor_visits table (Enterprise-grade visit lifecycle)
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_visits (
      id CHAR(36) NOT NULL PRIMARY KEY,
      visit_code VARCHAR(50) NOT NULL,
      visitor_id CHAR(36) NOT NULL,
      visitor_name VARCHAR(255) NOT NULL,
      mobile_number VARCHAR(50) NULL,
      email VARCHAR(255) NULL,
      company_name VARCHAR(255) NULL,
      visitor_category VARCHAR(100) NOT NULL DEFAULT 'Guest',
      person_to_meet_id VARCHAR(100) NULL,
      person_to_meet VARCHAR(255) NOT NULL,
      department_id VARCHAR(100) NULL,
      department VARCHAR(150) NULL,
      appointment_id CHAR(36) NULL,
      visit_purpose VARCHAR(255) NOT NULL DEFAULT 'Business Meeting',
      meeting_description TEXT NULL,
      expected_visit_date DATE NOT NULL,
      expected_visit_time TIME NULL,
      expected_duration INT NOT NULL DEFAULT 60,
      check_in_at DATETIME NULL,
      check_out_at DATETIME NULL,
      visit_status ENUM('Registered', 'Inside', 'Checked Out', 'Cancelled', 'No Show') NOT NULL DEFAULT 'Registered',
      check_in_by VARCHAR(150) NULL,
      check_out_by VARCHAR(150) NULL,
      check_in_remarks TEXT NULL,
      check_out_remarks TEXT NULL,
      total_duration_minutes INT NOT NULL DEFAULT 0,
      visitor_feedback VARCHAR(100) NULL,
      pass_number VARCHAR(50) NULL,
      vehicle_number VARCHAR(50) NULL,
      company_id CHAR(36) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_vv_visitor (visitor_id),
      INDEX idx_vv_status (visit_status),
      INDEX idx_vv_date (expected_visit_date),
      INDEX idx_vv_host (person_to_meet)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 6. Create visitor_settings table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_settings (
      id VARCHAR(50) NOT NULL PRIMARY KEY,
      pass_format VARCHAR(100) NOT NULL DEFAULT 'PASS-YYYY-XXXX',
      company_name VARCHAR(255) NOT NULL DEFAULT 'NIB Insurance',
      company_logo TEXT NULL,
      show_qr_code TINYINT(1) NOT NULL DEFAULT 1,
      show_photo TINYINT(1) NOT NULL DEFAULT 1,
      auto_print_badge TINYINT(1) NOT NULL DEFAULT 0,
      notify_on_registration TINYINT(1) NOT NULL DEFAULT 1,
      notify_on_checkin TINYINT(1) NOT NULL DEFAULT 1,
      notify_on_checkout TINYINT(1) NOT NULL DEFAULT 1,
      notify_on_appointment TINYINT(1) NOT NULL DEFAULT 1,
      notify_host_arrival TINYINT(1) NOT NULL DEFAULT 1,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await conn.query(`
    INSERT INTO visitor_settings (id, pass_format, company_name, show_qr_code, auto_print_badge)
    VALUES ('default_config', 'PASS-YYYY-XXXX', 'NIB Insurance', 1, 0)
    ON DUPLICATE KEY UPDATE pass_format = VALUES(pass_format)
  `).catch(() => {});

  // 7. Seed initial visits from existing visitors table if visitor_visits is empty
  const [existingVisitCount] = await conn.query(`SELECT COUNT(*) as count FROM visitor_visits WHERE deleted_at IS NULL`).catch(() => [[{ count: 0 }]]);
  if (!existingVisitCount || existingVisitCount[0].count === 0) {
    const [existingVisitors] = await conn.query(`SELECT * FROM visitors WHERE deleted_at IS NULL LIMIT 100`).catch(() => [[]]);
    for (const v of existingVisitors) {
      let visitStatus = 'Registered';
      if (v.visitor_status === 'Checked In') visitStatus = 'Inside';
      else if (v.visitor_status === 'Checked Out') visitStatus = 'Checked Out';
      else if (v.visitor_status === 'Cancelled') visitStatus = 'Cancelled';

      const visitCode = `VST-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

      await conn.query(`
        INSERT INTO visitor_visits (
          id, visit_code, visitor_id, visitor_name, mobile_number, email, company_name,
          visitor_category, person_to_meet_id, person_to_meet, department,
          visit_purpose, expected_visit_date, expected_duration, check_in_at, check_out_at,
          visit_status, check_in_by, check_out_by, check_in_remarks, check_out_remarks,
          total_duration_minutes, pass_number, branch_id, branch, created_at, updated_at
        ) VALUES (
          UUID(), :visitCode, :visitorId, :visitorName, :mobile, :email, :company,
          :category, :hostId, :hostName, :dept,
          :purpose, :visitDate, :duration, :checkIn, :checkOut,
          :status, :checkInBy, :checkOutBy, :inRemarks, :outRemarks,
          :durationMins, :passNumber, :branchId, :branch, :createdAt, :updatedAt
        )
      `, {
        replacements: {
          visitCode,
          visitorId: v.id,
          visitorName: v.visitor_name,
          mobile: v.mobile_number || null,
          email: v.email || null,
          company: v.organization || 'Guest',
          category: v.visit_type === 'Interview' ? 'Interview Candidate' : (v.visit_type === 'Vendor' ? 'Vendor' : (v.visit_type === 'Client Meeting' ? 'Client' : 'Guest')),
          hostId: v.host_employee_id || null,
          hostName: v.person_to_meet || 'General Reception',
          dept: v.department || 'Administration',
          purpose: v.purpose_of_visit || 'Business Meeting',
          visitDate: v.appointment_date || (v.check_in_time ? v.check_in_time.toISOString().split('T')[0] : new Date().toISOString().split('T')[0]),
          duration: parseInt(v.expected_duration, 10) || 60,
          checkIn: v.check_in_time || null,
          checkOut: v.check_out_time || null,
          status: visitStatus,
          checkInBy: v.created_by || 'Front Desk',
          checkOutBy: v.visitor_status === 'Checked Out' ? 'Front Desk' : null,
          inRemarks: v.remarks || null,
          outRemarks: v.exit_remarks || null,
          durationMins: v.visit_duration_minutes || 0,
          passNumber: v.pass_number || null,
          branchId: v.branch_id || null,
          branch: v.branch || 'Headquarters',
          createdAt: v.created_at || new Date(),
          updatedAt: v.updated_at || new Date()
        }
      }).catch(err => console.error('Seed visit error:', err.message));
    }
  }

  console.log(`[Migration] Reception v2 Enterprise Migration completed on ${tenantName}!`);
}

async function run() {
  for (const t of TENANT_KEYS) {
    try {
      const conn = await getTenantConnection(t);
      await migrateTenant(conn, t);
    } catch (e) {
      console.error(`Error on tenant ${t}:`, e.message);
    }
  }
  process.exit(0);
}

run();
