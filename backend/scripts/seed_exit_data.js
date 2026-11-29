const { Sequelize, QueryTypes } = require('sequelize');
const crypto = require('crypto');

async function safeInsertOrUpdate(sequelize, tableName, data, uniqueKeys = ['id']) {
  const [cols] = await sequelize.query(`DESCRIBE \`${tableName}\``);
  const colNames = new Set(cols.map(c => c.Field));

  const validData = {};
  for (const [k, v] of Object.entries(data)) {
    if (colNames.has(k)) {
      validData[k] = v;
    }
  }

  // Check if record exists by uniqueKeys
  const whereClauses = [];
  const whereReplacements = [];
  for (const k of uniqueKeys) {
    if (validData[k] !== undefined) {
      whereClauses.push(`\`${k}\` = ?`);
      whereReplacements.push(validData[k]);
    }
  }

  let existing = null;
  if (whereClauses.length > 0) {
    const [rows] = await sequelize.query(
      `SELECT * FROM \`${tableName}\` WHERE ${whereClauses.join(' AND ')} LIMIT 1`,
      { replacements: whereReplacements, type: QueryTypes.SELECT }
    );
    existing = rows;
  }

  const now = new Date();
  if (colNames.has('updated_at')) validData.updated_at = now;

  if (existing) {
    const setClauses = [];
    const setReplacements = [];
    for (const [k, v] of Object.entries(validData)) {
      if (!uniqueKeys.includes(k) && k !== 'id' && k !== 'created_at') {
        setClauses.push(`\`${k}\` = ?`);
        setReplacements.push(v);
      }
    }
    if (setClauses.length > 0) {
      await sequelize.query(
        `UPDATE \`${tableName}\` SET ${setClauses.join(', ')} WHERE ${whereClauses.join(' AND ')}`,
        { replacements: [...setReplacements, ...whereReplacements] }
      );
    }
    return existing.id || validData.id;
  } else {
    if (colNames.has('created_at')) validData.created_at = now;
    const keys = Object.keys(validData);
    const placeholders = keys.map(() => '?').join(', ');
    const values = Object.values(validData);
    await sequelize.query(
      `INSERT INTO \`${tableName}\` (\`${keys.join('`, `')}\`) VALUES (${placeholders})`,
      { replacements: values }
    );
    return validData.id;
  }
}

async function seedDb(dbName) {
  const sequelize = new Sequelize(dbName, 'root', '', { host: 'localhost', dialect: 'mysql', logging: false });
  try {
    console.log(`\n================ Seeding ${dbName} ================`);

    // 1. Ensure termination_letters table exists
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS \`termination_letters\` (
        \`id\` VARCHAR(36) NOT NULL PRIMARY KEY,
        \`employee_id\` VARCHAR(50) NOT NULL,
        \`employee_name\` VARCHAR(100) NULL,
        \`department\` VARCHAR(100) NULL,
        \`designation\` VARCHAR(100) NULL,
        \`email\` VARCHAR(100) NULL,
        \`joining_date\` DATE NULL,
        \`termination_type\` VARCHAR(50) NOT NULL DEFAULT 'Restructuring',
        \`termination_date\` DATE NOT NULL,
        \`effective_date\` DATE NOT NULL,
        \`notice_period\` VARCHAR(50) NOT NULL DEFAULT '30 Days Notice Pay',
        \`severance_amount\` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
        \`reason\` TEXT NULL,
        \`remarks\` TEXT NULL,
        \`ref_number\` VARCHAR(50) NULL,
        \`authorized_by\` VARCHAR(100) NULL,
        \`status\` VARCHAR(50) NOT NULL DEFAULT 'Issued',
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Ensure experience_letters table exists
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS \`experience_letters\` (
        \`id\` VARCHAR(36) NOT NULL PRIMARY KEY,
        \`exit_request_id\` VARCHAR(36) NULL,
        \`employee_id\` VARCHAR(50) NOT NULL,
        \`letter_number\` VARCHAR(50) NULL,
        \`issue_date\` DATE NULL,
        \`designation\` VARCHAR(100) NULL,
        \`department\` VARCHAR(100) NULL,
        \`doj\` DATE NULL,
        \`lwd\` DATE NULL,
        \`file_url\` VARCHAR(255) NULL,
        \`status\` VARCHAR(50) NOT NULL DEFAULT 'Issued',
        \`letter_type\` VARCHAR(50) NOT NULL DEFAULT 'Experience Letter',
        \`duration\` VARCHAR(50) NULL,
        \`generated_by\` VARCHAR(100) NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` DATETIME NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    const exitCandidates = [
      {
        code: "EMP-HR01",
        name: "Pooja Hegde",
        dept: "Human Resources",
        desig: "Senior HR Manager",
        email: "hr@nib.com",
        resDate: "2026-10-15",
        proposedLwd: "2026-11-15",
        approvedLwd: "2026-11-15",
        reason: "Higher Studies",
        remarks: "Admitted into Master of Business Administration program at IIM Ahmedabad.",
        status: "Approved",
        stage: "Notice Period",
        progress: 45,
        npDays: 30,
        completedDays: 20,
        remainingDays: 10,
        npStatus: "Active",
        gross: 85000,
        net: 76000,
        fnfStatus: "Draft"
      },
      {
        code: "EMP-REC01",
        name: "Sneha Patel",
        dept: "Front Desk & Administration",
        desig: "Front Desk Executive",
        email: "receptionist@nib.com",
        resDate: "2026-11-01",
        proposedLwd: "2026-12-01",
        approvedLwd: "2026-12-01",
        reason: "Relocation",
        remarks: "Moving to Pune permanently due to spouse relocation.",
        status: "Submitted",
        stage: "Resignation",
        progress: 15,
        npDays: 30,
        completedDays: 5,
        remainingDays: 25,
        npStatus: "Active",
        gross: 35000,
        net: 31000,
        fnfStatus: "Draft"
      },
      {
        code: "TVN2007",
        name: "Yashwani Kushwaha",
        dept: "Information Technology",
        desig: "IT Support Specialist",
        email: "yashwani@gmail.com",
        resDate: "2026-09-10",
        proposedLwd: "2026-10-10",
        approvedLwd: "2026-10-10",
        reason: "Better Opportunity",
        remarks: "Accepted Senior Systems Architect position with improved compensation package.",
        status: "Completed",
        stage: "Completed",
        progress: 100,
        npDays: 30,
        completedDays: 30,
        remainingDays: 0,
        npStatus: "Completed",
        gross: 95000,
        net: 142000,
        fnfStatus: "Paid"
      },
      {
        code: "EMP-TEST-6733",
        name: "Priya Sundaram",
        dept: "Information Technology",
        desig: "Staff Security Engineer",
        email: "priya.s.6733@nib.com",
        resDate: "2026-10-20",
        proposedLwd: "2026-11-20",
        approvedLwd: "2026-11-20",
        reason: "Personal Reasons",
        remarks: "Taking a career sabbatical to support family health requirements.",
        status: "Approved",
        stage: "No Dues",
        progress: 75,
        npDays: 30,
        completedDays: 28,
        remainingDays: 2,
        npStatus: "Active",
        gross: 110000,
        net: 125000,
        fnfStatus: "Under Review"
      },
      {
        code: "EMP-296276",
        name: "Arun",
        dept: "Information Technology",
        desig: "IT Team Leader",
        email: "arun2345@gmail.com",
        resDate: "2026-10-01",
        proposedLwd: "2026-11-01",
        approvedLwd: "2026-10-25",
        reason: "Career Growth",
        remarks: "Transitioning to enterprise cloud architecture consultancy.",
        status: "Approved",
        stage: "F&F Settlement",
        progress: 85,
        npDays: 30,
        completedDays: 25,
        remainingDays: 0,
        npStatus: "Completed",
        gross: 120000,
        net: 138000,
        fnfStatus: "Approved"
      },
      {
        code: "EMP-1004",
        name: "Rohan Verma",
        dept: "Information Technology",
        desig: "Associate Software Developer",
        email: "rohan.verma@nib.com",
        resDate: "2026-11-05",
        proposedLwd: "2026-12-05",
        approvedLwd: "2026-12-05",
        reason: "Higher Studies",
        remarks: "Enrolling in Master of Science in Data Science program.",
        status: "Submitted",
        stage: "Resignation",
        progress: 20,
        npDays: 30,
        completedDays: 8,
        remainingDays: 22,
        npStatus: "Active",
        gross: 48000,
        net: 44000,
        fnfStatus: "Draft"
      },
      {
        code: "TVN2004",
        name: "Abhishek Sharma",
        dept: "Information Technology",
        desig: "Senior Software Engineer",
        email: "abhishek@gmail.com",
        resDate: "2026-08-15",
        proposedLwd: "2026-09-15",
        approvedLwd: "2026-09-15",
        reason: "Better Opportunity",
        remarks: "Joining global fintech platform as Lead Engineer.",
        status: "Completed",
        stage: "Completed",
        progress: 100,
        npDays: 30,
        completedDays: 30,
        remainingDays: 0,
        npStatus: "Completed",
        gross: 105000,
        net: 168000,
        fnfStatus: "Paid"
      },
      {
        code: "EMP-071440",
        name: "Akansha Mishra",
        dept: "Sales & Marketing",
        desig: "Sales Executive",
        email: "akanshamishra@gmail.com",
        resDate: "2026-10-18",
        proposedLwd: "2026-11-18",
        approvedLwd: "2026-11-10",
        reason: "Better Opportunity",
        remarks: "Early release requested with 8 days notice buyout approved.",
        status: "Approved",
        stage: "No Dues",
        progress: 70,
        npDays: 30,
        completedDays: 22,
        remainingDays: 0,
        npStatus: "Completed",
        gross: 42000,
        net: 39500,
        fnfStatus: "Under Review"
      },
      {
        code: "EMP-698604",
        name: "Palak Malviya",
        dept: "Sales & Marketing",
        desig: "Digital Marketing Manager",
        email: "malviya@gmail.com",
        resDate: "2026-11-10",
        proposedLwd: "2026-12-10",
        approvedLwd: "2026-12-10",
        reason: "Personal",
        remarks: "Moving overseas for personal commitments.",
        status: "Approved",
        stage: "Notice Period",
        progress: 35,
        npDays: 30,
        completedDays: 12,
        remainingDays: 18,
        npStatus: "Active",
        gross: 78000,
        net: 71000,
        fnfStatus: "Draft"
      },
      {
        code: "EMP-414500",
        name: "Deepu Verma",
        dept: "Human Resources",
        desig: "HR Coordinator",
        email: "deepu@gmail.com",
        resDate: "2026-09-28",
        proposedLwd: "2026-10-28",
        approvedLwd: "2026-10-28",
        reason: "Higher Studies",
        remarks: "Pursuing executive certification in People Analytics.",
        status: "Completed",
        stage: "Completed",
        progress: 100,
        npDays: 30,
        completedDays: 30,
        remainingDays: 0,
        npStatus: "Completed",
        gross: 38000,
        net: 45000,
        fnfStatus: "Paid"
      }
    ];

    for (const cand of exitCandidates) {
      // 1. exit_requests
      const exitId = await safeInsertOrUpdate(sequelize, 'exit_requests', {
        id: crypto.randomUUID(),
        employee_id: cand.code,
        employee_name: cand.name,
        employeeName: cand.name,
        resignation_date: cand.resDate,
        resignationDate: cand.resDate,
        proposed_lwd: cand.proposedLwd,
        proposedLastWorkingDate: cand.proposedLwd,
        approved_lwd: cand.approvedLwd,
        lastWorkingDate: cand.approvedLwd,
        reason: cand.reason,
        remarks: cand.remarks,
        status: cand.status,
        stage: cand.stage,
        progress_percent: cand.progress,
        hr_remarks: cand.remarks,
        created_by: 'HR Admin'
      }, ['employee_id']);

      // 2. notice_periods
      await safeInsertOrUpdate(sequelize, 'notice_periods', {
        id: crypto.randomUUID(),
        exit_request_id: exitId,
        employee_id: cand.code,
        notice_start_date: cand.resDate,
        start_date: cand.resDate,
        startDate: cand.resDate,
        original_lwd: cand.proposedLwd,
        revised_lwd: cand.approvedLwd,
        revisedLwd: cand.approvedLwd,
        notice_days: cand.npDays,
        notice_period_days: cand.npDays,
        noticePeriodDays: cand.npDays,
        completed_days: cand.completedDays,
        remaining_days: cand.remainingDays,
        status: cand.npStatus,
        early_release: cand.remainingDays === 0 ? 1 : 0,
        notice_buyout: 0,
        buyout_amount: 0,
        extension_days: 0,
        remarks: 'Notice period progress verified'
      }, ['employee_id']);

      // 3. exit_clearances (HR, Finance, IT, Admin, Manager)
      const depClearances = ['HR', 'Finance', 'IT', 'Admin', 'Manager'];
      for (const dep of depClearances) {
        const isCleared = cand.stage === 'Completed' || cand.stage === 'F&F Settlement' || (cand.stage === 'No Dues' && dep !== 'Finance');
        await safeInsertOrUpdate(sequelize, 'exit_clearances', {
          id: crypto.randomUUID(),
          exit_request_id: exitId,
          employee_id: cand.code,
          department: dep,
          clearance_type: `${dep} Clearance`,
          status: isCleared ? 'Cleared' : 'Pending',
          comments: isCleared ? 'All clearances approved' : 'Inspection pending',
          remarks: isCleared ? 'All clearances approved' : 'Inspection pending',
          cleared_by: isCleared ? 'HR Admin' : null,
          assigned_to: 'HR Admin',
          cleared_at: isCleared ? new Date() : null,
          cleared_date: isCleared ? new Date() : null
        }, ['exit_request_id', 'department']);
      }

      // 4. no_dues
      const ndCleared = cand.stage === 'Completed' || cand.stage === 'F&F Settlement';
      await safeInsertOrUpdate(sequelize, 'no_dues', {
        id: crypto.randomUUID(),
        exit_request_id: exitId,
        employee_id: cand.code,
        department: cand.dept,
        due_amount: 0.00,
        recovery_mode: 'Salary Deduction',
        status: ndCleared ? 'Cleared' : 'Pending',
        remarks: ndCleared ? 'All departmental dues verified and resolved.' : 'Pending clearance audit.',
        cleared_date: ndCleared ? new Date() : null,
        approved_by: ndCleared ? 'HR Admin' : null,
        certificate_number: `NOD-${cand.code}-2026`,
        certificateNumber: `NOD-${cand.code}-2026`
      }, ['employee_id']);

      // 5. fnf_settlements
      await safeInsertOrUpdate(sequelize, 'fnf_settlements', {
        id: crypto.randomUUID(),
        exit_request_id: exitId,
        employee_id: cand.code,
        gross_salary: cand.gross,
        salary_due: cand.gross,
        gratuity: 0.00,
        leave_encashment: 15000.00,
        bonus: 10000.00,
        reimbursements: 0.00,
        notice_recovery: 0.00,
        loan_recovery: 0.00,
        asset_recovery: 0.00,
        other_deductions: 0.00,
        gross_amount: cand.gross + 25000.00,
        total_deductions: 0.00,
        net_payable: cand.net,
        netPayable: cand.net,
        payment_status: cand.fnfStatus,
        paymentStatus: cand.fnfStatus,
        status: cand.fnfStatus === 'Paid' ? 'Paid' : 'Pending',
        settlement_date: cand.approvedLwd,
        settlementDate: cand.approvedLwd,
        payment_date: cand.fnfStatus === 'Paid' ? new Date() : null,
        remarks: 'Full and final compensation calculation approved.'
      }, ['employee_id']);
    }

    // 6. Experience Letters
    const expCandidates = [
      { code: "TVN2007", name: "Yashwani Kushwaha", dept: "Information Technology", desig: "IT Support Specialist", doj: "2023-09-10", lwd: "2026-10-10", type: "Experience Letter", num: "NIB/EXP/2026/2007" },
      { code: "TVN2004", name: "Abhishek Sharma", dept: "Information Technology", desig: "Senior Software Engineer", doj: "2022-04-15", lwd: "2026-09-15", type: "Relieving Letter", num: "NIB/REL/2026/2004" },
      { code: "EMP-414500", name: "Deepu Verma", dept: "Human Resources", desig: "HR Coordinator", doj: "2023-01-10", lwd: "2026-10-28", type: "Service Certificate", num: "NIB/SER/2026/4145" }
    ];
    for (const exp of expCandidates) {
      const [exReq] = await sequelize.query('SELECT id FROM exit_requests WHERE employee_id = ? LIMIT 1', {
        replacements: [exp.code],
        type: QueryTypes.SELECT
      });
      const exId = exReq ? exReq.id : crypto.randomUUID();
      await safeInsertOrUpdate(sequelize, 'experience_letters', {
        id: crypto.randomUUID(),
        exit_request_id: exId,
        employee_id: exp.code,
        letter_number: exp.num,
        issue_date: new Date(),
        designation: exp.desig,
        department: exp.dept,
        doj: exp.doj,
        lwd: exp.lwd,
        status: 'Issued',
        letter_type: exp.type,
        letterType: exp.type,
        duration: '3 Years, 1 Month',
        generated_by: 'HR Admin'
      }, ['employee_id']);
    }

    // 7. Termination Letters
    const termCandidates = [
      { code: "EMP-TECH-401", name: "Rohan Mehra", dept: "Information Technology", desig: "Systems Engineer", email: "rohan.mehra@nib.com", doj: "2023-04-10", type: "Restructuring", tDate: "2026-10-25", eDate: "2026-11-25", notice: "30 Days Notice Pay", sev: 120000, reason: "Corporate cloud infrastructure modernization and technical consolidation.", ref: "NIB/TERM/2026/041" },
      { code: "EMP-MKT-302", name: "Sanya Malhotra", dept: "Sales & Marketing", desig: "Marketing Associate", email: "sanya.malhotra@nib.com", doj: "2024-01-15", type: "Mutual Separation", tDate: "2026-10-10", eDate: "2026-10-25", notice: "15 Days Notice Pay", sev: 85000, reason: "Mutual agreement regarding geographic shift of regional marketing operations.", ref: "NIB/TERM/2026/042" },
      { code: "EMP-FIN-205", name: "Vikram Saxena", dept: "Finance & Accounts", desig: "Senior Billing Analyst", email: "vikram.saxena@nib.com", doj: "2022-08-01", type: "Restructuring", tDate: "2026-09-30", eDate: "2026-10-30", notice: "30 Days Notice Pay", sev: 145000, reason: "Finance billing automation and centralization to shared service hub.", ref: "NIB/TERM/2026/043" },
      { code: "EMP-OPS-512", name: "Kunal Deshmukh", dept: "Underwriting & Operations", desig: "Operations Associate", email: "kunal.deshmukh@nib.com", doj: "2025-12-01", type: "Contract Expiry", tDate: "2026-11-15", eDate: "2026-11-30", notice: "15 Days Notice Pay", sev: 45000, reason: "Scheduled completion of temporary fixed-term underwriting project.", ref: "NIB/TERM/2026/044" }
    ];
    for (const term of termCandidates) {
      await safeInsertOrUpdate(sequelize, 'termination_letters', {
        id: crypto.randomUUID(),
        employee_id: term.code,
        employee_name: term.name,
        department: term.dept,
        designation: term.desig,
        email: term.email,
        joining_date: term.doj,
        termination_type: term.type,
        termination_date: term.tDate,
        effective_date: term.eDate,
        notice_period: term.notice,
        severance_amount: term.sev,
        reason: term.reason,
        remarks: term.reason,
        ref_number: term.ref,
        authorized_by: 'Anjali Mehta (Director - HR)',
        status: 'Issued'
      }, ['employee_id']);
    }

    console.log(`✓ Completed clean seeding for ${dbName}`);
  } catch (err) {
    console.error(`Error seeding ${dbName}:`, err.message);
  } finally {
    await sequelize.close();
  }
}

async function run() {
  await seedDb('nib_insurance');
  await seedDb('yashtech');
  console.log('\nAll databases seeded successfully!');
}

run();
