// backend/controllers/operations/reception_module.controller.js
const crypto = require('crypto');
const { QueryTypes } = require('sequelize');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const ApiResponse = require('../../utils/apiResponse');
const { sendEmail } = require('../../services/mail.service');

const getBranchFilter = (req, tableAlias = '') => {
  if (req.isAllBranches || !req.branchId) {
    return { sql: '', replacements: {} };
  }
  const p = tableAlias ? `${tableAlias}.` : '';
  return {
    sql: ` AND (${p}branch_id = :branchId OR ${p}branch_id IS NULL)`,
    replacements: { branchId: req.branchId }
  };
};

// Ensure new Receptionist tables exist in active tenant DB (self-healing)
const ensuredDbs = new Set();
async function ensureReceptionModuleTables(tenantDb) {
  const dbKey = tenantDb?.config?.database || 'default';
  if (ensuredDbs.has(dbKey)) return;

  await tenantDb.query(`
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
  `).catch(() => {});

  await tenantDb.query(`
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
  `).catch(() => {});

  await tenantDb.query(`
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
  `).catch(() => {});

  await tenantDb.query(`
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
  `).catch(() => {});

  await tenantDb.query(`ALTER TABLE meetings ADD COLUMN location VARCHAR(255) NULL`).catch(() => {});
  await tenantDb.query(`ALTER TABLE meetings ADD COLUMN purpose TEXT NULL`).catch(() => {});
  await tenantDb.query(`ALTER TABLE expense_claims ADD COLUMN forwarded_to VARCHAR(150) NULL`).catch(() => {});
  await tenantDb.query(`ALTER TABLE expense_claims ADD COLUMN forwarded_by VARCHAR(150) NULL`).catch(() => {});
  await tenantDb.query(`ALTER TABLE expense_claims ADD COLUMN forwarded_at DATETIME NULL`).catch(() => {});

  ensuredDbs.add(dbKey);
}

/**
 * 1. Receptionist Dashboard Summary (Live DB Statistics)
 */
const getDashboardSummary = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const bf = getBranchFilter(req);

  const safeCount = async (sql) => {
    try {
      const [row] = await req.tenantDb.query(sql, { replacements: bf.replacements, type: QueryTypes.SELECT });
      return Number(row?.cnt || 0);
    } catch {
      return 0;
    }
  };

  const [
    todaysVisitors,
    todaysMeetings,
    totalLeads,
    pendingEnquiries,
    todaysCalls,
    incomingMails,
    outgoingMails,
    pendingRenewals,
    pendingClaims,
    pendingTickets
  ] = await Promise.all([
    safeCount(`SELECT COUNT(*) AS cnt FROM visitors WHERE deleted_at IS NULL ${bf.sql} AND DATE(COALESCE(check_in_time, appointment_date, created_at)) = CURDATE()`),
    safeCount(`SELECT COUNT(*) AS cnt FROM meetings WHERE deleted_at IS NULL ${bf.sql} AND meeting_date = CURDATE() AND meeting_status != 'Cancelled'`),
    safeCount(`SELECT COUNT(*) AS cnt FROM reception_leads WHERE deleted_at IS NULL ${bf.sql}`),
    safeCount(`SELECT COUNT(*) AS cnt FROM reception_leads WHERE deleted_at IS NULL ${bf.sql} AND status IN ('New', 'Contacted', 'In Progress')`),
    safeCount(`SELECT COUNT(*) AS cnt FROM call_logs WHERE deleted_at IS NULL ${bf.sql} AND call_date = CURDATE()`),
    safeCount(`SELECT COUNT(*) AS cnt FROM reception_mails WHERE deleted_at IS NULL ${bf.sql} AND mail_type = 'Incoming'`),
    safeCount(`SELECT COUNT(*) AS cnt FROM reception_mails WHERE deleted_at IS NULL ${bf.sql} AND mail_type = 'Outgoing'`),
    safeCount(`SELECT COUNT(*) AS cnt FROM employee_renewals WHERE deleted_at IS NULL AND status IN ('Pending', 'In Progress')`),
    safeCount(`SELECT COUNT(*) AS cnt FROM expense_claims WHERE LOWER(COALESCE(status, 'pending')) = 'pending'`),
    safeCount(`SELECT COUNT(*) AS cnt FROM hr_tickets WHERE LOWER(COALESCE(status, 'open')) IN ('open', 'pending', 'in progress')`)
  ]);

  let upcomingMeetings = [];
  try {
    upcomingMeetings = await req.tenantDb.query(`
      SELECT id, meeting_title, meeting_type, host_employee_name, guest_name, department,
             meeting_date, start_time, end_time, COALESCE(location, room_name, 'Main Office') AS location,
             COALESCE(purpose, agenda) AS purpose, meeting_status
      FROM meetings
      WHERE deleted_at IS NULL ${bf.sql}
        AND meeting_date >= CURDATE()
        AND meeting_status IN ('Scheduled', 'Rescheduled', 'In Progress')
      ORDER BY meeting_date ASC, start_time ASC
      LIMIT 8
    `, { replacements: bf.replacements, type: QueryTypes.SELECT });
  } catch {}

  let recentActivities = [];
  try {
    const [vis, leads, mails, calls] = await Promise.all([
      req.tenantDb.query(`SELECT id, visitor_name AS title, CONCAT('Visitor • ', COALESCE(purpose_of_visit, 'Visit')) AS subtitle, created_at AS activity_time, 'Visitor' AS type FROM visitors WHERE deleted_at IS NULL ${bf.sql} ORDER BY created_at DESC LIMIT 4`, { replacements: bf.replacements, type: QueryTypes.SELECT }).catch(() => []),
      req.tenantDb.query(`SELECT id, CONCAT(lead_number, ' — ', name) AS title, CONCAT('Lead • ', enquiry_purpose) AS subtitle, created_at AS activity_time, 'Lead' AS type FROM reception_leads WHERE deleted_at IS NULL ${bf.sql} ORDER BY created_at DESC LIMIT 4`, { replacements: bf.replacements, type: QueryTypes.SELECT }).catch(() => []),
      req.tenantDb.query(`SELECT id, CONCAT(mail_ref_no, ' — ', subject) AS title, CONCAT(mail_type, ' Mail • ', sender, ' → ', receiver) AS subtitle, created_at AS activity_time, 'Mail' AS type FROM reception_mails WHERE deleted_at IS NULL ${bf.sql} ORDER BY created_at DESC LIMIT 4`, { replacements: bf.replacements, type: QueryTypes.SELECT }).catch(() => []),
      req.tenantDb.query(`SELECT id, caller_name AS title, CONCAT(call_type, ' Call • ', COALESCE(purpose, 'General')) AS subtitle, created_at AS activity_time, 'Call' AS type FROM call_logs WHERE deleted_at IS NULL ${bf.sql} ORDER BY created_at DESC LIMIT 4`, { replacements: bf.replacements, type: QueryTypes.SELECT }).catch(() => [])
    ]);
    recentActivities = [...vis, ...leads, ...mails, ...calls]
      .sort((a, b) => new Date(b.activity_time) - new Date(a.activity_time))
      .slice(0, 10);
  } catch {}

  return res.status(200).json(new ApiResponse(200, {
    todaysVisitors,
    todaysMeetings,
    totalLeads,
    pendingEnquiries,
    todaysCalls,
    incomingMails,
    outgoingMails,
    pendingEmployeeRequests: pendingRenewals + pendingClaims + pendingTickets,
    pendingRenewals,
    pendingClaims,
    pendingTickets,
    upcomingMeetings,
    recentActivities
  }, 'Receptionist dashboard summary retrieved.'));
});

/**
 * 2. Lead & Enquiry Management
 */
const getLeads = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const bf = getBranchFilter(req);
  const { search, status } = req.query;

  let sql = `SELECT * FROM reception_leads WHERE deleted_at IS NULL ${bf.sql}`;
  const replacements = { ...bf.replacements };

  if (status && status !== 'ALL') {
    sql += ` AND status = :status`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (LOWER(lead_number) LIKE :q OR LOWER(name) LIKE :q OR LOWER(contact_number) LIKE :q OR LOWER(COALESCE(email,'')) LIKE :q OR LOWER(enquiry_purpose) LIKE :q)`;
    replacements.q = `%${search.toLowerCase().trim()}%`;
  }
  sql += ` ORDER BY created_at DESC`;

  const rows = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, rows, 'Leads retrieved successfully.'));
});

const createLead = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { name, contact_number, email, enquiry_purpose, enquiry_details, status = 'New', follow_up_date, remarks } = req.body;
  if (!name || !contact_number || !enquiry_purpose) {
    throw new ApiError(400, 'Name, contact number, and enquiry purpose are required.');
  }

  // Prevent duplicate active lead for same contact + purpose
  const [dup] = await req.tenantDb.query(`
    SELECT id, lead_number FROM reception_leads
    WHERE contact_number = :contact_number AND LOWER(enquiry_purpose) = LOWER(:enquiry_purpose)
      AND status != 'Closed' AND deleted_at IS NULL LIMIT 1
  `, { replacements: { contact_number: contact_number.trim(), enquiry_purpose: enquiry_purpose.trim() }, type: QueryTypes.SELECT });

  if (dup) {
    throw new ApiError(409, `An active lead (${dup.lead_number}) already exists for this contact and purpose.`);
  }

  const id = crypto.randomUUID();
  const year = new Date().getFullYear();
  const [{ cnt }] = await req.tenantDb.query(`SELECT COUNT(*) AS cnt FROM reception_leads`, { type: QueryTypes.SELECT });
  const seq = String((Number(cnt || 0) + 1)).padStart(4, '0');
  const lead_number = `LEAD-${year}-${seq}-${String(Date.now()).slice(-3)}`;

  const actor = req.user?.name || req.user?.email || 'Receptionist';
  const history = [{ date: new Date().toISOString(), status, remarks: remarks || 'Lead registered', by: actor }];

  await req.tenantDb.query(`
    INSERT INTO reception_leads (
      id, lead_number, name, contact_number, email, enquiry_purpose, enquiry_details,
      status, follow_up_date, remarks, history_json, branch_id, branch, created_by, created_at, updated_at
    ) VALUES (
      :id, :lead_number, :name, :contact_number, :email, :enquiry_purpose, :enquiry_details,
      :status, :follow_up_date, :remarks, :history_json, :branchId, :branch, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id, lead_number, name: name.trim(), contact_number: contact_number.trim(),
      email: email || null, enquiry_purpose: enquiry_purpose.trim(), enquiry_details: enquiry_details || null,
      status, follow_up_date: follow_up_date || null, remarks: remarks || null,
      history_json: JSON.stringify(history),
      branchId: req.user?.branchId || req.branchId || null,
      branch: req.user?.branchName || req.branchName || null,
      createdBy: actor
    }
  });

  const [created] = await req.tenantDb.query(`SELECT * FROM reception_leads WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  return res.status(201).json(new ApiResponse(201, created, `Lead ${lead_number} registered successfully.`));
});

const updateLead = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { id } = req.params;
  const [existing] = await req.tenantDb.query(`SELECT * FROM reception_leads WHERE id = ? AND deleted_at IS NULL LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  if (!existing) throw new ApiError(404, 'Lead not found.');

  const { name, contact_number, email, enquiry_purpose, enquiry_details, status, follow_up_date, remarks } = req.body;
  let history = [];
  try { history = existing.history_json ? JSON.parse(existing.history_json) : []; } catch { history = []; }
  const actor = req.user?.name || req.user?.email || 'Receptionist';
  history.unshift({
    date: new Date().toISOString(),
    status: status || existing.status,
    remarks: remarks || 'Lead updated',
    by: actor
  });

  await req.tenantDb.query(`
    UPDATE reception_leads SET
      name = :name, contact_number = :contact_number, email = :email,
      enquiry_purpose = :enquiry_purpose, enquiry_details = :enquiry_details,
      status = :status, follow_up_date = :follow_up_date, remarks = :remarks,
      history_json = :history_json, updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      name: name ?? existing.name,
      contact_number: contact_number ?? existing.contact_number,
      email: email !== undefined ? email : existing.email,
      enquiry_purpose: enquiry_purpose ?? existing.enquiry_purpose,
      enquiry_details: enquiry_details !== undefined ? enquiry_details : existing.enquiry_details,
      status: status ?? existing.status,
      follow_up_date: follow_up_date !== undefined ? (follow_up_date || null) : existing.follow_up_date,
      remarks: remarks !== undefined ? remarks : existing.remarks,
      history_json: JSON.stringify(history)
    }
  });

  const [updated] = await req.tenantDb.query(`SELECT * FROM reception_leads WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, updated, 'Lead updated successfully.'));
});

const deleteLead = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  await req.tenantDb.query(`UPDATE reception_leads SET deleted_at = NOW() WHERE id = ?`, { replacements: [req.params.id] });
  return res.status(200).json(new ApiResponse(200, { id: req.params.id }, 'Lead deleted.'));
});

/**
 * 3. Meeting Management (Edit / Reschedule / Status)
 */
const updateMeeting = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { id } = req.params;
  const [existing] = await req.tenantDb.query(`SELECT * FROM meetings WHERE id = ? AND deleted_at IS NULL LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  if (!existing) throw new ApiError(404, 'Meeting not found.');

  const {
    meeting_title, meeting_type, host_employee_name, department, guest_name,
    meeting_date, start_time, end_time, location, room_name, purpose, agenda, meeting_status
  } = req.body;

  const finalStart = start_time || existing.start_time;
  const finalEnd = end_time || existing.end_time;
  if (finalStart >= finalEnd) {
    throw new ApiError(400, 'End time must be after start time.');
  }

  await req.tenantDb.query(`
    UPDATE meetings SET
      meeting_title = :meeting_title,
      meeting_type = :meeting_type,
      host_employee_name = :host_employee_name,
      department = :department,
      guest_name = :guest_name,
      meeting_date = :meeting_date,
      start_time = :start_time,
      end_time = :end_time,
      location = :location,
      room_name = :room_name,
      purpose = :purpose,
      agenda = :agenda,
      meeting_status = :meeting_status,
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      meeting_title: meeting_title ?? existing.meeting_title,
      meeting_type: meeting_type ?? existing.meeting_type,
      host_employee_name: host_employee_name ?? existing.host_employee_name,
      department: department !== undefined ? department : existing.department,
      guest_name: guest_name !== undefined ? guest_name : existing.guest_name,
      meeting_date: meeting_date ?? existing.meeting_date,
      start_time: finalStart,
      end_time: finalEnd,
      location: location !== undefined ? location : (existing.location || existing.room_name),
      room_name: room_name !== undefined ? room_name : (location || existing.room_name),
      purpose: purpose !== undefined ? purpose : (existing.purpose || existing.agenda),
      agenda: agenda !== undefined ? agenda : (purpose || existing.agenda),
      meeting_status: meeting_status ?? existing.meeting_status
    }
  });

  const [updated] = await req.tenantDb.query(`SELECT * FROM meetings WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, updated, 'Meeting updated successfully.'));
});

const updateMeetingStatusDirect = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!['Scheduled', 'In Progress', 'Completed', 'Cancelled', 'Rescheduled'].includes(status)) {
    throw new ApiError(400, 'Invalid meeting status.');
  }
  await req.tenantDb.query(`UPDATE meetings SET meeting_status = :status, updated_at = NOW() WHERE id = :id`, { replacements: { id, status } });
  return res.status(200).json(new ApiResponse(200, { id, status }, `Meeting marked as ${status}.`));
});

/**
 * 4. Mail Management (Incoming & Outgoing)
 */
const getMails = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const bf = getBranchFilter(req);
  const { search, mail_type, status, department } = req.query;

  let sql = `SELECT * FROM reception_mails WHERE deleted_at IS NULL ${bf.sql}`;
  const replacements = { ...bf.replacements };

  if (mail_type && mail_type !== 'ALL') {
    sql += ` AND mail_type = :mail_type`;
    replacements.mail_type = mail_type;
  }
  if (status && status !== 'ALL') {
    sql += ` AND status = :status`;
    replacements.status = status;
  }
  if (department && department !== 'ALL') {
    sql += ` AND department = :department`;
    replacements.department = department;
  }
  if (search) {
    sql += ` AND (LOWER(mail_ref_no) LIKE :q OR LOWER(sender) LIKE :q OR LOWER(receiver) LIKE :q OR LOWER(subject) LIKE :q)`;
    replacements.q = `%${search.toLowerCase().trim()}%`;
  }
  sql += ` ORDER BY mail_date DESC, created_at DESC`;

  const rows = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, rows, 'Mail records retrieved.'));
});

const createMail = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const {
    mail_type = 'Incoming',
    sender,
    receiver,
    receiver_email,
    subject,
    mail_date,
    department,
    purpose,
    status,
    remarks,
    message_body,
    send_email = true
  } = req.body;
  if (!sender || !receiver || !subject) {
    throw new ApiError(400, 'Sender, receiver, and subject are required.');
  }

  const id = crypto.randomUUID();
  const prefix = mail_type === 'Outgoing' ? 'MAIL-OUT' : 'MAIL-IN';
  const mail_ref_no = `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  let finalStatus = status || (mail_type === 'Outgoing' ? 'Dispatched' : 'Received');
  let finalRemarks = remarks || null;
  let emailDelivery = null;

  const targetEmail = receiver_email || (String(receiver).includes('@') ? receiver.trim() : '');
  if (mail_type === 'Outgoing' && send_email && targetEmail) {
    emailDelivery = await sendEmail({
      to: targetEmail,
      subject: `[${mail_ref_no}] ${subject.trim()}`,
      text: message_body || `Sender: ${sender.trim()}\nDepartment: ${department || 'Front Desk'}\nPurpose: ${purpose || '-'}\n\n${remarks || ''}`
    });
    if (emailDelivery.sent) {
      finalStatus = 'Delivered';
      finalRemarks = `Email sent to ${targetEmail} (${emailDelivery.messageId})`;
    } else if (emailDelivery.error) {
      finalRemarks = `${remarks ? remarks + ' | ' : ''}${emailDelivery.error}`;
    }
  }

  await req.tenantDb.query(`
    INSERT INTO reception_mails (
      id, mail_ref_no, mail_type, sender, receiver, subject, mail_date,
      department, purpose, status, remarks, branch_id, branch, created_by, created_at, updated_at
    ) VALUES (
      :id, :mail_ref_no, :mail_type, :sender, :receiver, :subject, :mail_date,
      :department, :purpose, :status, :remarks, :branchId, :branch, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id, mail_ref_no, mail_type, sender: sender.trim(), receiver: targetEmail || receiver.trim(), subject: subject.trim(),
      mail_date: mail_date || new Date().toISOString().split('T')[0],
      department: department || null, purpose: purpose || null,
      status: finalStatus, remarks: finalRemarks,
      branchId: req.user?.branchId || req.branchId || null,
      branch: req.user?.branchName || req.branchName || null,
      createdBy: req.user?.name || req.user?.email || 'Receptionist'
    }
  });

  const [created] = await req.tenantDb.query(`SELECT * FROM reception_mails WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  return res.status(201).json(new ApiResponse(201, { ...created, emailDelivery }, emailDelivery?.sent ? `Mail ${mail_ref_no} sent via email!` : `Mail ${mail_ref_no} recorded.`));
});

const sendMailNow = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { id } = req.params;
  const [existing] = await req.tenantDb.query(`SELECT * FROM reception_mails WHERE id = ? AND deleted_at IS NULL LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  if (!existing) throw new ApiError(404, 'Mail record not found.');

  const targetEmail = req.body?.to || (String(existing.receiver).includes('@') ? existing.receiver : '');
  if (!targetEmail) {
    throw new ApiError(400, 'Recipient email address is required to send email.');
  }

  const result = await sendEmail({
    to: targetEmail,
    subject: `[${existing.mail_ref_no}] ${existing.subject}`,
    text: req.body?.body || `From: ${existing.sender}\nDepartment: ${existing.department || 'Front Desk'}\nPurpose: ${existing.purpose || '-'}\n\n${existing.remarks || ''}`
  });

  if (!result.sent) {
    throw new ApiError(result.notConfigured ? 400 : 502, result.error || 'Failed to send email.');
  }

  await req.tenantDb.query(`
    UPDATE reception_mails SET status = 'Delivered', remarks = :remarks, updated_at = NOW() WHERE id = :id
  `, { replacements: { id, remarks: `Email sent to ${targetEmail} (${result.messageId})` } });

  return res.status(200).json(new ApiResponse(200, { id, messageId: result.messageId, to: targetEmail }, `Email sent to ${targetEmail}.`));
});

const updateMail = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { id } = req.params;
  const [existing] = await req.tenantDb.query(`SELECT * FROM reception_mails WHERE id = ? AND deleted_at IS NULL LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  if (!existing) throw new ApiError(404, 'Mail record not found.');

  const { status, remarks, receiver, department, purpose } = req.body;
  await req.tenantDb.query(`
    UPDATE reception_mails SET
      status = :status, remarks = :remarks, receiver = :receiver, department = :department, purpose = :purpose, updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      status: status ?? existing.status,
      remarks: remarks !== undefined ? remarks : existing.remarks,
      receiver: receiver ?? existing.receiver,
      department: department !== undefined ? department : existing.department,
      purpose: purpose !== undefined ? purpose : existing.purpose
    }
  });

  const [updated] = await req.tenantDb.query(`SELECT * FROM reception_mails WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, updated, 'Mail record updated.'));
});

const deleteMail = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  await req.tenantDb.query(`UPDATE reception_mails SET deleted_at = NOW() WHERE id = ?`, { replacements: [req.params.id] });
  return res.status(200).json(new ApiResponse(200, { id: req.params.id }, 'Mail record deleted.'));
});

/**
 * 5. Call Management Update (Follow-up & Notes)
 */
const updateCall = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { call_status, follow_up_date, remarks } = req.body;
  await req.tenantDb.query(`
    UPDATE call_logs SET
      call_status = COALESCE(:call_status, call_status),
      follow_up_date = :follow_up_date,
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, call_status: call_status || null, follow_up_date: follow_up_date || null, remarks: remarks || null } });
  return res.status(200).json(new ApiResponse(200, { id }, 'Call record updated.'));
});

/**
 * 6. HR Reports (Safe Employee & Department Basic Information ONLY — NO Salary/Bank/Confidential)
 */
const getHrReports = asyncHandler(async (req, res) => {
  const { search, department } = req.query;
  let sql = `
    SELECT id, employeeCode,
           COALESCE(NULLIF(employee_name, ''), TRIM(CONCAT(COALESCE(firstName,''), ' ', COALESCE(lastName,'')))) AS name,
           department, designation,
           COALESCE(NULLIF(branchName, ''), branch, 'Main Headquarters') AS branch,
           COALESCE(NULLIF(officialEmail, ''), email) AS email,
           mobileNumber, dateOfJoining,
           COALESCE(NULLIF(employeeStatus, ''), status, 'Active') AS status
    FROM employees
    WHERE 1=1
  `;
  const replacements = {};
  if (department && department !== 'ALL') {
    sql += ` AND department = :department`;
    replacements.department = department;
  }
  if (search) {
    sql += ` AND (LOWER(COALESCE(employee_name, firstName, '')) LIKE :q OR LOWER(COALESCE(employeeCode, '')) LIKE :q OR LOWER(COALESCE(department, '')) LIKE :q OR LOWER(COALESCE(designation, '')) LIKE :q)`;
    replacements.q = `%${search.toLowerCase().trim()}%`;
  }
  sql += ` ORDER BY department ASC, name ASC`;

  const employees = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });

  // Department-wise summary
  const deptMap = {};
  for (const e of employees) {
    const d = e.department || 'Unassigned';
    if (!deptMap[d]) deptMap[d] = { department: d, total: 0, active: 0 };
    deptMap[d].total += 1;
    if (String(e.status).toLowerCase() === 'active') deptMap[d].active += 1;
  }

  return res.status(200).json(new ApiResponse(200, {
    employees,
    departmentSummary: Object.values(deptMap)
  }, 'Safe HR reports retrieved.'));
});

/**
 * 7. Employee Requests (Renewals, Claims, Tickets — View & Forward ONLY for Receptionist)
 */
const getRenewals = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { status, search } = req.query;
  let sql = `SELECT * FROM employee_renewals WHERE deleted_at IS NULL`;
  const replacements = {};
  if (status && status !== 'ALL') {
    sql += ` AND status = :status`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (LOWER(employee_name) LIKE :q OR LOWER(renewal_type) LIKE :q OR LOWER(COALESCE(department,'')) LIKE :q)`;
    replacements.q = `%${search.toLowerCase().trim()}%`;
  }
  sql += ` ORDER BY expiry_date ASC`;
  const rows = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, rows, 'Renewal requests retrieved.'));
});

const createRenewal = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { renewal_type, employee_id, employee_name, department, expiry_date, notes } = req.body;
  if (!renewal_type || !employee_name || !expiry_date) {
    throw new ApiError(400, 'Renewal type, employee name, and expiry date are required.');
  }
  const id = crypto.randomUUID();
  await req.tenantDb.query(`
    INSERT INTO employee_renewals (id, renewal_type, employee_id, employee_name, department, expiry_date, status, notes, created_at, updated_at)
    VALUES (:id, :renewal_type, :employee_id, :employee_name, :department, :expiry_date, 'Pending', :notes, NOW(), NOW())
  `, {
    replacements: { id, renewal_type, employee_id: employee_id || null, employee_name, department: department || null, expiry_date, notes: notes || null }
  });
  const [created] = await req.tenantDb.query(`SELECT * FROM employee_renewals WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  return res.status(201).json(new ApiResponse(201, created, 'Renewal record added.'));
});

const forwardRenewal = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { id } = req.params;
  const { target_department, notes } = req.body;
  const actor = req.user?.name || req.user?.email || 'Receptionist';
  await req.tenantDb.query(`
    UPDATE employee_renewals
    SET status = 'In Progress',
        forwarded_to_department = :targetDept,
        forwarded_by = :actor,
        forwarded_at = NOW(),
        notes = COALESCE(:notes, notes),
        updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, targetDept: target_department || 'HR Department', actor, notes: notes || null } });
  return res.status(200).json(new ApiResponse(200, { id, forwarded_to_department: target_department || 'HR Department' }, 'Renewal request forwarded to concerned department.'));
});

const getClaimRequests = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { status, search } = req.query;
  let sql = `
    SELECT id,
           COALESCE(NULLIF(claim_id, ''), id) AS claim_ref_no,
           employee_id,
           COALESCE(NULLIF(employee_name, ''), employee) AS employee_name,
           department,
           category AS claim_type,
           amount,
           COALESCE(expense_date, DATE(created_at)) AS submission_date,
           status,
           forwarded_to,
           forwarded_by,
           forwarded_at
    FROM expense_claims
    WHERE 1=1
  `;
  const replacements = {};
  if (status && status !== 'ALL') {
    sql += ` AND LOWER(status) = LOWER(:status)`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (LOWER(COALESCE(claim_id, id)) LIKE :q OR LOWER(COALESCE(employee_name, employee, '')) LIKE :q OR LOWER(COALESCE(category, '')) LIKE :q)`;
    replacements.q = `%${search.toLowerCase().trim()}%`;
  }
  sql += ` ORDER BY created_at DESC`;
  const rows = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, rows, 'Claim requests retrieved.'));
});

const forwardClaimRequest = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { id } = req.params;
  const { target_department = 'Accounts & HR' } = req.body;
  const actor = req.user?.name || req.user?.email || 'Receptionist';
  await req.tenantDb.query(`
    UPDATE expense_claims
    SET forwarded_to = :targetDept, forwarded_by = :actor, forwarded_at = NOW()
    WHERE id = :id
  `, { replacements: { id, targetDept: target_department, actor } });
  return res.status(200).json(new ApiResponse(200, { id, forwarded_to: target_department }, `Claim forwarded to ${target_department}.`));
});

const getTicketRequests = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  let sql = `
    SELECT id,
           COALESCE(NULLIF(ticketNo, ''), NULLIF(ticket_no, ''), id) AS ticket_number,
           COALESCE(NULLIF(empName, ''), NULLIF(emp_name, ''), 'Employee') AS employee_name,
           COALESCE(NULLIF(category, ''), NULLIF(assignedTo, ''), 'General') AS department,
           subject,
           priority,
           status,
           created_at
    FROM hr_tickets
    WHERE deleted_at IS NULL
  `;
  const replacements = {};
  if (status && status !== 'ALL') {
    sql += ` AND LOWER(status) = LOWER(:status)`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (LOWER(COALESCE(ticketNo, ticket_no, id)) LIKE :q OR LOWER(COALESCE(empName, emp_name, '')) LIKE :q OR LOWER(COALESCE(subject, '')) LIKE :q OR LOWER(COALESCE(category, '')) LIKE :q)`;
    replacements.q = `%${search.toLowerCase().trim()}%`;
  }
  sql += ` ORDER BY created_at DESC`;
  const rows = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT }).catch(() => []);
  return res.status(200).json(new ApiResponse(200, rows, 'Ticket requests retrieved.'));
});

const createTicketRequest = asyncHandler(async (req, res) => {
  const { employee_name, department, subject, priority = 'Medium', category } = req.body;
  if (!employee_name || !subject) {
    throw new ApiError(400, 'Employee name and subject are required.');
  }
  const ticketNumber = `TKT-${String(Date.now()).slice(-6)}`;
  const deptCat = category || department || 'General';
  const [insertId] = await req.tenantDb.query(`
    INSERT INTO hr_tickets (ticketNo, ticket_no, empName, emp_name, category, subject, priority, assignedTo, assigned_to, status, created_at, updated_at)
    VALUES (:ticketNumber, :ticketNumber, :empName, :empName, :category, :subject, :priority, :assignedTo, :assignedTo, 'Open', NOW(), NOW())
  `, {
    replacements: { ticketNumber, empName: employee_name, category: deptCat, subject, priority, assignedTo: deptCat }
  });
  return res.status(201).json(new ApiResponse(201, { id: insertId, ticketNumber }, `Ticket ${ticketNumber} registered.`));
});

const forwardTicketRequest = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { target_department = 'HR Support' } = req.body;
  await req.tenantDb.query(`
    UPDATE hr_tickets SET category = :targetDept, assignedTo = :targetDept, assigned_to = :targetDept, status = 'In Progress', updated_at = NOW() WHERE id = :id
  `, { replacements: { id, targetDept: target_department } });
  return res.status(200).json(new ApiResponse(200, { id, department: target_department }, `Ticket forwarded to ${target_department}.`));
});

/**
 * 8. Department-wise Updates
 */
const getDepartmentUpdates = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { department, search, branch } = req.query;
  const bf = getBranchFilter(req);
  let sql = `SELECT * FROM department_updates WHERE deleted_at IS NULL${bf.sql}`;
  const replacements = { ...bf.replacements };
  if (branch && branch !== 'ALL') {
    sql += ` AND (LOWER(branch) = LOWER(:branchName) OR branch IS NULL OR branch = '')`;
    replacements.branchName = branch;
  }
  if (department && department !== 'ALL') {
    sql += ` AND department = :department`;
    replacements.department = department;
  }
  if (search) {
    sql += ` AND (LOWER(title) LIKE :q OR LOWER(description) LIKE :q OR LOWER(department) LIKE :q OR LOWER(created_by) LIKE :q OR LOWER(COALESCE(branch, '')) LIKE :q)`;
    replacements.q = `%${search.toLowerCase().trim()}%`;
  }
  sql += ` ORDER BY update_date DESC, created_at DESC`;
  const rows = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, rows, 'Department updates retrieved.'));
});

const createDepartmentUpdate = asyncHandler(async (req, res) => {
  await ensureReceptionModuleTables(req.tenantDb);
  const { department, title, description, update_date, branch, branch_id } = req.body;
  if (!department || !title || !description) {
    throw new ApiError(400, 'Department, title, and description are required.');
  }
  const id = crypto.randomUUID();
  const actor = req.user?.name || req.user?.email || 'Staff';
  const role = typeof req.user?.role === 'object' ? req.user?.role?.name : req.user?.role;
  await req.tenantDb.query(`
    INSERT INTO department_updates (id, department, title, description, update_date, created_by, created_by_role, branch_id, branch, created_at, updated_at)
    VALUES (:id, :department, :title, :description, :update_date, :createdBy, :role, :branchId, :branch, NOW(), NOW())
  `, {
    replacements: {
      id, department, title: title.trim(), description: description.trim(),
      update_date: update_date || new Date().toISOString().split('T')[0],
      createdBy: actor, role: role || 'Authorized',
      branchId: branch_id || req.user?.branchId || req.branchId || null,
      branch: branch || req.user?.branchName || req.branchName || null
    }
  });
  const [created] = await req.tenantDb.query(`SELECT * FROM department_updates WHERE id = ? LIMIT 1`, { replacements: [id], type: QueryTypes.SELECT });
  return res.status(201).json(new ApiResponse(201, created, 'Department update published.'));
});

module.exports = {
  getDashboardSummary,
  getLeads,
  createLead,
  updateLead,
  deleteLead,
  updateMeeting,
  updateMeetingStatusDirect,
  getMails,
  createMail,
  sendMailNow,
  updateMail,
  deleteMail,
  updateCall,
  getHrReports,
  getRenewals,
  createRenewal,
  forwardRenewal,
  getClaimRequests,
  forwardClaimRequest,
  getTicketRequests,
  createTicketRequest,
  forwardTicketRequest,
  getDepartmentUpdates,
  createDepartmentUpdate
};
