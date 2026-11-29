// Backend/migrations/reception_enterprise_schema.js
const { getTenantConnection } = require('../config/connectionManager');
const { masterSequelize } = require('../config/database');
const logger = require('../config/logger');

const TENANT_KEYS = ['nib_insurance', 'yashtech', 'nib_insurance_alt'];

async function migrateConnection(conn, name) {
  console.log(`[Migration] Upgrading Receptionist schema on ${name}...`);

  // 1. Add extra columns to visitors table
  const extraColumns = [
    { name: 'alternate_mobile', def: 'VARCHAR(50) NULL' },
    { name: 'gender', def: "VARCHAR(20) NULL DEFAULT 'Male'" },
    { name: 'designation', def: 'VARCHAR(150) NULL' },
    { name: 'country', def: "VARCHAR(100) NULL DEFAULT 'India'" },
    { name: 'state', def: 'VARCHAR(100) NULL' },
    { name: 'city', def: 'VARCHAR(100) NULL' },
    { name: 'area', def: 'VARCHAR(150) NULL' },
    { name: 'address', def: 'TEXT NULL' },
    { name: 'pincode', def: 'VARCHAR(20) NULL' },
    { name: 'visit_type', def: "VARCHAR(100) NOT NULL DEFAULT 'Client Meeting'" },
    { name: 'reporting_manager', def: 'VARCHAR(255) NULL' },
    { name: 'appointment_type', def: "VARCHAR(50) NOT NULL DEFAULT 'Walk-in'" },
    { name: 'appointment_date', def: 'DATE NULL' },
    { name: 'expected_duration', def: "VARCHAR(50) NULL DEFAULT '45 mins'" },
    { name: 'visit_description', def: 'TEXT NULL' },
    { name: 'special_instructions', def: 'TEXT NULL' },
    { name: 'exit_remarks', def: 'TEXT NULL' },
    { name: 'visit_duration_minutes', def: 'INT NOT NULL DEFAULT 0' },
    { name: 'pass_number', def: 'VARCHAR(50) NULL' },
    { name: 'meeting_status', def: "VARCHAR(50) NOT NULL DEFAULT 'Waiting'" },
    { name: 'is_blacklisted', def: 'TINYINT(1) NOT NULL DEFAULT 0' },
    { name: 'blacklist_reason', def: 'TEXT NULL' }
  ];

  for (const col of extraColumns) {
    await conn.query(`ALTER TABLE visitors ADD COLUMN ${col.name} ${col.def}`).catch(() => {});
  }

  // Ensure visitor_status column supports all statuses
  await conn.query(`
    ALTER TABLE visitors MODIFY COLUMN visitor_status 
    VARCHAR(50) NOT NULL DEFAULT 'Expected'
  `).catch(() => {});

  // 2. Create visitor_appointments table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_appointments (
      id CHAR(36) NOT NULL PRIMARY KEY,
      appointment_code VARCHAR(50) NOT NULL,
      visitor_id CHAR(36) NULL,
      visitor_name VARCHAR(255) NOT NULL,
      mobile_number VARCHAR(50) NOT NULL,
      email VARCHAR(255) NULL,
      organization VARCHAR(255) NULL,
      host_employee_id VARCHAR(100) NOT NULL,
      host_employee_name VARCHAR(255) NOT NULL,
      department VARCHAR(150) NULL,
      branch_id CHAR(36) NULL,
      branch VARCHAR(255) NULL,
      appointment_date DATE NOT NULL,
      appointment_time TIME NOT NULL,
      expected_duration VARCHAR(50) NOT NULL DEFAULT '45 mins',
      purpose VARCHAR(255) NOT NULL,
      status ENUM('Scheduled', 'Confirmed', 'In Progress', 'Completed', 'Cancelled', 'Rescheduled', 'Overdue') NOT NULL DEFAULT 'Scheduled',
      notes TEXT NULL,
      created_by VARCHAR(150) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      deleted_at TIMESTAMP NULL,
      INDEX idx_va_date (appointment_date),
      INDEX idx_va_host (host_employee_id),
      INDEX idx_va_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 3. Create visitor_logs / visitor_history table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_logs (
      id CHAR(36) NOT NULL PRIMARY KEY,
      visitor_id CHAR(36) NOT NULL,
      visitor_code VARCHAR(50) NOT NULL,
      pass_number VARCHAR(50) NULL,
      action VARCHAR(100) NOT NULL,
      performed_by VARCHAR(150) NOT NULL,
      performer_role VARCHAR(100) NULL,
      details TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_vl_vis (visitor_id),
      INDEX idx_vl_code (visitor_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 4. Create visitor_notifications table
  await conn.query(`
    CREATE TABLE IF NOT EXISTS visitor_notifications (
      id CHAR(36) NOT NULL PRIMARY KEY,
      visitor_id CHAR(36) NOT NULL,
      visitor_name VARCHAR(255) NOT NULL,
      recipient_employee_id VARCHAR(100) NOT NULL,
      recipient_employee_name VARCHAR(255) NOT NULL,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      type VARCHAR(50) NOT NULL DEFAULT 'VISITOR_ARRIVAL',
      is_read TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_vn_rec (recipient_employee_id),
      INDEX idx_vn_vis (visitor_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 5. Seed realistic appointments and visitors if sparse
  const [visCount] = await conn.query("SELECT COUNT(*) as count FROM visitors WHERE deleted_at IS NULL").catch(() => [[{ count: 0 }]]);
  if (!visCount || visCount[0].count < 5) {
    const today = new Date().toISOString().split('T')[0];
    const sampleVisitors = [
      {
        id: 'vis-seed-01',
        visitor_code: 'VIS-10101',
        visitor_name: 'Rohit Kumar',
        mobile_number: '+91 98765 11223',
        alternate_mobile: '+91 98765 11224',
        email: 'rohit.kumar@fintechcorp.com',
        gender: 'Male',
        organization: 'FinTech Corp Ltd',
        designation: 'VP Corporate Partnerships',
        country: 'India',
        state: 'Delhi',
        city: 'New Delhi',
        area: 'Connaught Place',
        address: 'Tower B, 4th Floor, Barakhamba Road',
        pincode: '110001',
        id_type: 'Aadhaar Card',
        id_number: '5421-9988-1234',
        visit_type: 'Client Meeting',
        purpose_of_visit: 'Corporate Insurance Partnership Renewal',
        person_to_meet: 'Rahul Sharma',
        host_employee_id: 'emp-01',
        department: 'Engineering',
        number_of_visitors: 2,
        expected_arrival: `${today} 09:15:00`,
        check_in_time: `${today} 09:15:00`,
        visitor_status: 'Checked In',
        meeting_status: 'Meeting In Progress',
        pass_number: 'PASS-2025-0912',
        expected_duration: '1 Hour',
        remarks: 'Carried external laptop; guest WiFi access issued.'
      },
      {
        id: 'vis-seed-02',
        visitor_code: 'VIS-10102',
        visitor_name: 'Sneha Gupta',
        mobile_number: '+91 98111 44556',
        alternate_mobile: '',
        email: 'sneha.gupta@talentsearch.in',
        gender: 'Female',
        organization: 'Talent Search Partners',
        designation: 'Senior Technical Recruiter',
        country: 'India',
        state: 'Maharashtra',
        city: 'Mumbai',
        area: 'Bandra Kurla Complex',
        address: 'Platina Tower, Level 8',
        pincode: '400051',
        id_type: 'PAN Card',
        id_number: 'ABCPS9812K',
        visit_type: 'Interview',
        purpose_of_visit: 'Senior Underwriting Candidate Interview',
        person_to_meet: 'Priya Singh',
        host_employee_id: 'emp-02',
        department: 'Human Resources',
        number_of_visitors: 1,
        expected_arrival: `${today} 10:00:00`,
        check_in_time: `${today} 10:05:00`,
        check_out_time: `${today} 11:15:00`,
        visitor_status: 'Checked Out',
        meeting_status: 'Meeting Completed',
        pass_number: 'PASS-2025-0913',
        visit_duration_minutes: 70,
        expected_duration: '45 mins',
        exit_remarks: 'Interview round completed; candidate escorted out.'
      },
      {
        id: 'vis-seed-03',
        visitor_code: 'VIS-10103',
        visitor_name: 'Vikram Singh',
        mobile_number: '+91 99220 88771',
        alternate_mobile: '',
        email: 'vikram.singh@cisco.com',
        gender: 'Male',
        organization: 'Cisco Systems India',
        designation: 'Enterprise Sales Manager',
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        area: 'Outer Ring Road',
        address: 'SEZ Cessna Business Park',
        pincode: '560103',
        id_type: 'Driving License',
        id_number: 'KA-01-2019-00912',
        visit_type: 'Vendor',
        purpose_of_visit: 'Network Firewall Hardware Upgrade Demo',
        person_to_meet: 'Amit Verma',
        host_employee_id: 'emp-03',
        department: 'Finance',
        number_of_visitors: 1,
        expected_arrival: `${today} 11:00:00`,
        check_in_time: `${today} 11:00:00`,
        visitor_status: 'Checked In',
        meeting_status: 'Meeting In Progress',
        pass_number: 'PASS-2025-0914',
        expected_duration: '1.5 Hours',
        remarks: 'Equipment carried: 1 Demo Switch box.'
      },
      {
        id: 'vis-seed-04',
        visitor_code: 'VIS-10104',
        visitor_name: 'Anjali Sharma',
        mobile_number: '+91 97654 33221',
        alternate_mobile: '',
        email: 'anjali.sharma@tata.com',
        gender: 'Female',
        organization: 'Tata Consultancy Services',
        designation: 'Lead Client Partner',
        country: 'India',
        state: 'Delhi',
        city: 'New Delhi',
        area: 'Okhla Phase 3',
        address: 'B-24, Industrial Area',
        pincode: '110020',
        id_type: 'Aadhaar Card',
        id_number: '8812-4412-9901',
        visit_type: 'Official',
        purpose_of_visit: 'Quarterly Vendor Service Level Review',
        person_to_meet: 'Rahul Sharma',
        host_employee_id: 'emp-01',
        department: 'Engineering',
        number_of_visitors: 2,
        expected_arrival: `${today} 14:00:00`,
        visitor_status: 'Pending Approval',
        meeting_status: 'Pending Approval',
        expected_duration: '1 Hour',
        remarks: 'Visitor arrived early in lounge; waiting for host signoff.'
      },
      {
        id: 'vis-seed-05',
        visitor_code: 'VIS-10105',
        visitor_name: 'Rajesh Verma',
        mobile_number: '+91 98450 66778',
        alternate_mobile: '',
        email: 'rajesh.verma@delhivery.com',
        gender: 'Male',
        organization: 'Delhivery Logistics',
        designation: 'Operations Coordinator',
        country: 'India',
        state: 'Haryana',
        city: 'Gurugram',
        area: 'Cyber City',
        address: 'Tower 10, DLF Phase 2',
        pincode: '122002',
        id_type: 'Voter ID',
        id_number: 'DLH1902841',
        visit_type: 'Delivery',
        purpose_of_visit: 'Confidential Client Policy Files Dispatch',
        person_to_meet: 'Priya Singh',
        host_employee_id: 'emp-02',
        department: 'Human Resources',
        number_of_visitors: 1,
        expected_arrival: `${today} 15:30:00`,
        visitor_status: 'Expected',
        meeting_status: 'Waiting',
        expected_duration: '20 mins',
        remarks: 'Dispatched through courier team; scheduled hand-delivery.'
      }
    ];

    for (const v of sampleVisitors) {
      await conn.query(`
        INSERT INTO visitors (
          id, visitor_code, visitor_name, mobile_number, alternate_mobile, email, gender,
          organization, designation, country, state, city, area, address, pincode,
          id_type, id_number, visit_type, purpose_of_visit, person_to_meet, host_employee_id,
          department, number_of_visitors, expected_arrival, check_in_time, check_out_time,
          visitor_status, meeting_status, pass_number, expected_duration, visit_duration_minutes,
          remarks, exit_remarks, created_at, updated_at
        ) VALUES (
          :id, :visitor_code, :visitor_name, :mobile_number, :alternate_mobile, :email, :gender,
          :organization, :designation, :country, :state, :city, :area, :address, :pincode,
          :id_type, :id_number, :visit_type, :purpose_of_visit, :person_to_meet, :host_employee_id,
          :department, :number_of_visitors, :expected_arrival, :check_in_time, :check_out_time,
          :visitor_status, :meeting_status, :pass_number, :expected_duration, :visit_duration_minutes,
          :remarks, :exit_remarks, NOW(), NOW()
        ) ON DUPLICATE KEY UPDATE visitor_name = VALUES(visitor_name)
      `, {
        replacements: {
          id: v.id,
          visitor_code: v.visitor_code,
          visitor_name: v.visitor_name,
          mobile_number: v.mobile_number,
          alternate_mobile: v.alternate_mobile || null,
          email: v.email,
          gender: v.gender || 'Male',
          organization: v.organization,
          designation: v.designation,
          country: v.country || 'India',
          state: v.state,
          city: v.city,
          area: v.area,
          address: v.address,
          pincode: v.pincode,
          id_type: v.id_type,
          id_number: v.id_number,
          visit_type: v.visit_type,
          purpose_of_visit: v.purpose_of_visit,
          person_to_meet: v.person_to_meet,
          host_employee_id: v.host_employee_id,
          department: v.department,
          number_of_visitors: v.number_of_visitors,
          expected_arrival: v.expected_arrival,
          check_in_time: v.check_in_time || null,
          check_out_time: v.check_out_time || null,
          visitor_status: v.visitor_status,
          meeting_status: v.meeting_status,
          pass_number: v.pass_number || null,
          expected_duration: v.expected_duration || '45 mins',
          visit_duration_minutes: v.visit_duration_minutes || 0,
          remarks: v.remarks || null,
          exit_remarks: v.exit_remarks || null
        }
      }).catch(err => console.error("Error seeding visitor:", err.message));

      // Also create a pass for checked-in visitor
      if (v.pass_number && v.check_in_time) {
        await conn.query(`
          INSERT INTO visitor_passes (
            id, pass_number, visitor_id, visitor_name, visitor_organization, person_to_meet,
            department, visit_date, entry_time, expiry_time, qr_code_token, pass_status, created_at, updated_at
          ) VALUES (
            UUID(), :pass_number, :id, :visitor_name, :organization, :person_to_meet,
            :department, CURRENT_DATE(), :check_in_time, DATE_ADD(:check_in_time, INTERVAL 4 HOUR),
            CONCAT('PASS-QR-', :visitor_code), 'Active', NOW(), NOW()
          ) ON DUPLICATE KEY UPDATE pass_number = VALUES(pass_number)
        `, {
          replacements: {
            pass_number: v.pass_number,
            id: v.id,
            visitor_name: v.visitor_name,
            organization: v.organization,
            person_to_meet: v.person_to_meet,
            department: v.department,
            check_in_time: v.check_in_time,
            visitor_code: v.visitor_code
          }
        }).catch(() => {});
      }
    }
  }

  // 6. Seed sample visitor appointments if empty
  const [aptCount] = await conn.query("SELECT COUNT(*) as count FROM visitor_appointments WHERE deleted_at IS NULL").catch(() => [[{ count: 0 }]]);
  if (!aptCount || aptCount[0].count < 3) {
    const today = new Date().toISOString().split('T')[0];
    const sampleAppointments = [
      {
        id: 'apt-seed-01',
        appointment_code: 'APT-2025-01',
        visitor_name: 'Dr. Sameer Malhotra',
        mobile_number: '+91 98221 00998',
        email: 'sameer.malhotra@maxhealthcare.com',
        organization: 'Max Healthcare Network',
        host_employee_id: 'emp-01',
        host_employee_name: 'Rahul Sharma',
        department: 'Engineering',
        appointment_date: today,
        appointment_time: '14:30:00',
        expected_duration: '45 mins',
        purpose: 'Health Benefits API Integration & Claims Telemetry',
        status: 'Scheduled',
        notes: 'Room A booked for presentation.'
      },
      {
        id: 'apt-seed-02',
        appointment_code: 'APT-2025-02',
        visitor_name: 'Meenakshi Sundaram',
        mobile_number: '+91 99401 22334',
        email: 'meenakshi@chennaiaudit.com',
        organization: 'Sundaram & Co Chartered Accountants',
        host_employee_id: 'emp-03',
        host_employee_name: 'Amit Verma',
        department: 'Finance',
        appointment_date: today,
        appointment_time: '16:00:00',
        expected_duration: '1 Hour',
        purpose: 'Half-yearly Statutory Compliance Review',
        status: 'Confirmed',
        notes: 'Audit documents to be kept ready in Finance Room.'
      },
      {
        id: 'apt-seed-03',
        appointment_code: 'APT-2025-03',
        visitor_name: 'Arjun Kapoor',
        mobile_number: '+91 97112 55443',
        email: 'arjun@awsindia.com',
        organization: 'Amazon Internet Services',
        host_employee_id: 'emp-01',
        host_employee_name: 'Rahul Sharma',
        department: 'Engineering',
        appointment_date: today,
        appointment_time: '11:30:00',
        expected_duration: '30 mins',
        purpose: 'Cloud Infrastructure Architecture Review',
        status: 'Completed',
        notes: 'Signed off on architectural specs.'
      }
    ];

    for (const apt of sampleAppointments) {
      await conn.query(`
        INSERT INTO visitor_appointments (
          id, appointment_code, visitor_name, mobile_number, email, organization,
          host_employee_id, host_employee_name, department, appointment_date, appointment_time,
          expected_duration, purpose, status, notes, created_by, created_at, updated_at
        ) VALUES (
          :id, :appointment_code, :visitor_name, :mobile_number, :email, :organization,
          :host_employee_id, :host_employee_name, :department, :appointment_date, :appointment_time,
          :expected_duration, :purpose, :status, :notes, 'Front Desk System', NOW(), NOW()
        ) ON DUPLICATE KEY UPDATE appointment_code = VALUES(appointment_code)
      `, { replacements: apt }).catch(() => {});
    }
  }

  console.log(`[Migration] Completed Receptionist schema on ${name}.`);
}

async function run() {
  for (const t of TENANT_KEYS) {
    try {
      const conn = await getTenantConnection(t);
      await migrateConnection(conn, t);
    } catch (e) {
      console.error(`Error on tenant ${t}:`, e.message);
    }
  }
  process.exit(0);
}

run();
