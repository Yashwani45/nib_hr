// backend/controllers/operations/reception_enterprise_v2.js
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');
const QRCode = require('qrcode');

const getBranchFilter = (req, tableAlias = '') => {
  const reqBranch = req.query?.branch || req.query?.branchId || req.headers['x-branch-id'];
  const activeBranchId = (reqBranch && String(reqBranch).toUpperCase() === 'ALL')
    ? 'ALL'
    : (reqBranch || req.user?.branchId || req.branchId);
  const activeBranchName = req.query?.branchName || req.headers['x-branch-name'] || req.user?.branchName || req.branchName;
  
  const prefix = tableAlias ? `${tableAlias}.` : '';
  if (activeBranchId && String(activeBranchId).toUpperCase() !== 'ALL') {
    return {
      branchId: activeBranchId,
      branchName: activeBranchName,
      sql: `AND (${prefix}branch_id = :branchId OR ${prefix}branch = :branchName OR ${prefix}branch_id IS NULL OR :branchName IS NULL)`,
      replacements: { branchId: activeBranchId, branchName: activeBranchName || null }
    };
  }
  return { sql: '', replacements: {} };
};

/**
 * 1. Create or Register Visitor (Supports New & Repeat Visitors)
 */
const registerEnterpriseVisitor = asyncHandler(async (req, res) => {
  const {
    // Personal Information
    visitor_name, mobile_number, alternate_mobile, email, gender, photo,
    // Company Information
    organization, visitor_category, designation,
    // Contact Information
    address, city, state, country, pincode,
    // Visit Information
    person_to_meet, host_employee_id, department, visit_purpose, meeting_description,
    expected_visit_date, expected_visit_time, expected_duration, remarks,
    // Identity Information
    id_type, id_number, vehicle_number,
    // Check-in trigger
    check_in_now
  } = req.body;

  if (!visitor_name || !person_to_meet) {
    throw new ApiError(400, 'Visitor Name and Person to Meet are required.');
  }

  const performerName = req.user?.employee?.first_name 
    ? `${req.user.employee.first_name} ${req.user.employee.last_name || ''}`.trim()
    : req.user?.name || req.user?.email || 'Reception Desk';

  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || 'Headquarters';
  const currentYear = new Date().getFullYear();

  // 1. Check if visitor already exists by mobile number or email
  let visitorId = null;
  let visitorCode = null;

  if (mobile_number) {
    const [existing] = await req.tenantDb.query(`
      SELECT * FROM visitors 
      WHERE (mobile_number = :mobile OR (email = :email AND :email IS NOT NULL AND :email != '')) 
        AND deleted_at IS NULL 
      LIMIT 1
    `, {
      replacements: { mobile: mobile_number.trim(), email: email ? email.trim() : null },
      type: QueryTypes.SELECT
    });

    if (existing) {
      visitorId = existing.id;
      visitorCode = existing.visitor_code;

      // Check if blacklisted
      if (existing.is_blacklisted) {
        throw new ApiError(403, `Visitor is BLACKLISTED. Reason: ${existing.blacklist_reason || 'Security Protocol'}. Entry Restricted.`);
      }

      // Update existing visitor details with latest info
      await req.tenantDb.query(`
        UPDATE visitors SET
          visitor_name = :visitor_name,
          full_name = :visitor_name,
          alternate_mobile = COALESCE(:alternate_mobile, alternate_mobile),
          email = COALESCE(:email, email),
          gender = COALESCE(:gender, gender),
          organization = COALESCE(:organization, organization),
          designation = COALESCE(:designation, designation),
          photo = COALESCE(:photo, photo),
          id_type = COALESCE(:id_type, id_type),
          id_number = COALESCE(:id_number, id_number),
          country = COALESCE(:country, country),
          state = COALESCE(:state, state),
          city = COALESCE(:city, city),
          address = COALESCE(:address, address),
          pincode = COALESCE(:pincode, pincode),
          vehicle_number = COALESCE(:vehicle_number, vehicle_number),
          visitor_category = COALESCE(:visitor_category, visitor_category),
          person_to_meet = :personToMeet,
          host_employee_id = :hostId,
          department = :dept,
          purpose_of_visit = :purpose,
          visitor_status = :status,
          branch_id = COALESCE(:branchId, branch_id),
          branch = COALESCE(:branch, branch),
          updated_at = NOW()
        WHERE id = :id
      `, {
        replacements: {
          id: visitorId,
          visitor_name,
          alternate_mobile: alternate_mobile || null,
          email: email || null,
          gender: gender || 'Male',
          organization: organization || 'Guest',
          designation: designation || null,
          photo: photo || null,
          id_type: id_type || 'Aadhaar',
          id_number: id_number || null,
          country: country || 'India',
          state: state || null,
          city: city || null,
          address: address || null,
          pincode: pincode || null,
          vehicle_number: vehicle_number || null,
          visitor_category: visitor_category || 'Guest',
          personToMeet: person_to_meet,
          hostId: host_employee_id || null,
          dept: department || 'General',
          purpose: visit_purpose || 'Business Meeting',
          status: check_in_now ? 'Checked In' : 'Registered',
          branchId,
          branch
        }
      });
    }
  }

  // If new visitor, insert into visitors table
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    visitorCode = `VIS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

    await req.tenantDb.query(`
      INSERT INTO visitors (
        id, visitor_code, visitor_name, full_name, mobile_number, alternate_mobile, email, gender,
        organization, designation, photo, id_type, id_number,
        country, state, city, address, pincode,
        visitor_category, vehicle_number,
        purpose_of_visit, person_to_meet, host_employee_id, department,
        visitor_status, created_by, branch_id, branch, created_at, updated_at
      ) VALUES (
        :id, :visitorCode, :visitor_name, :visitor_name, :mobile, :altMobile, :email, :gender,
        :org, :desig, :photo, :idType, :idNum,
        :country, :state, :city, :address, :pincode,
        :category, :vehNum,
        :purpose, :personToMeet, :hostId, :dept,
        :status, :createdBy, :branchId, :branch, NOW(), NOW()
      )
    `, {
      replacements: {
        id: visitorId,
        visitorCode,
        visitor_name,
        mobile: mobile_number || null,
        altMobile: alternate_mobile || null,
        email: email || null,
        gender: gender || 'Male',
        org: organization || 'Guest',
        desig: designation || null,
        photo: photo || null,
        idType: id_type || 'Aadhaar',
        idNum: id_number || null,
        country: country || 'India',
        state: state || null,
        city: city || null,
        address: address || null,
        pincode: pincode || null,
        category: visitor_category || 'Guest',
        vehNum: vehicle_number || null,
        purpose: visit_purpose || 'Business Meeting',
        personToMeet: person_to_meet,
        hostId: host_employee_id || null,
        dept: department || 'General',
        status: check_in_now ? 'Checked In' : 'Registered',
        createdBy: performerName,
        branchId,
        branch
      }
    });
  }

  // 2. Create separate visit record in visitor_visits
  const visitId = crypto.randomUUID();
  const visitCode = `VST-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const passNumber = check_in_now ? `PASS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}` : null;
  const visitStatus = check_in_now ? 'Inside' : 'Registered';
  const checkInAt = check_in_now ? new Date() : null;

  await req.tenantDb.query(`
    INSERT INTO visitor_visits (
      id, visit_code, visitor_id, visitor_name, mobile_number, email, company_name,
      visitor_category, person_to_meet_id, person_to_meet, department,
      visit_purpose, meeting_description, expected_visit_date, expected_visit_time,
      expected_duration, check_in_at, visit_status, check_in_by, check_in_remarks,
      pass_number, vehicle_number, branch_id, branch, created_at, updated_at
    ) VALUES (
      :visitId, :visitCode, :visitorId, :visitorName, :mobile, :email, :company,
      :category, :hostId, :hostName, :dept,
      :purpose, :desc, :visitDate, :visitTime,
      :duration, :checkInAt, :visitStatus, :checkInBy, :inRemarks,
      :passNumber, :vehNum, :branchId, :branch, NOW(), NOW()
    )
  `, {
    replacements: {
      visitId,
      visitCode,
      visitorId,
      visitorName: visitor_name,
      mobile: mobile_number || null,
      email: email || null,
      company: organization || 'Guest',
      category: visitor_category || 'Guest',
      hostId: host_employee_id || null,
      hostName: person_to_meet,
      dept: department || 'General',
      purpose: visit_purpose || 'Business Meeting',
      desc: meeting_description || null,
      visitDate: expected_visit_date || new Date().toISOString().split('T')[0],
      visitTime: expected_visit_time || null,
      duration: parseInt(expected_duration, 10) || 60,
      checkInAt,
      visitStatus,
      checkInBy: check_in_now ? performerName : null,
      inRemarks: remarks || null,
      passNumber,
      vehNum: vehicle_number || null,
      branchId,
      branch
    }
  });

  // If checked in now: generate Pass record
  let passQrToken = null;
  let passQrDataUrl = null;
  if (check_in_now && passNumber) {
    const passId = crypto.randomUUID();
    const durationHours = Math.ceil((parseInt(expected_duration, 10) || 60) / 60) + 4;
    const expiry_time = new Date(Date.now() + durationHours * 3600 * 1000);

    const tokenPayload = {
      passId,
      passNumber,
      visitorId,
      visitId,
      exp: expiry_time.getTime(),
      nonce: crypto.randomBytes(8).toString('hex')
    };
    const secretKey = process.env.ACCESS_TOKEN_SECRET || 'secure_hrms_visitor_secret_key_123';
    const rawPayload = JSON.stringify(tokenPayload);
    const signature = crypto.createHmac('sha256', secretKey).update(rawPayload).digest('hex');
    passQrToken = Buffer.from(JSON.stringify({ p: rawPayload, s: signature })).toString('base64url');

    try {
      passQrDataUrl = await QRCode.toDataURL(passQrToken, { width: 250, margin: 2, color: { dark: '#1e293b', light: '#ffffff' } });
    } catch (e) {}

    await connSafeInsertPass(req.tenantDb, {
      passId,
      passNumber,
      visitorId,
      visitorName: visitor_name,
      organization: organization || 'Guest',
      photo,
      personToMeet: person_to_meet,
      department,
      branchId,
      branch,
      checkInAt,
      expiry_time,
      passQrToken
    });
  }

  // Update visitors latest status & pass
  await req.tenantDb.query(`
    UPDATE visitors SET 
      visitor_status = :status,
      pass_number = COALESCE(:passNumber, pass_number),
      check_in_time = COALESCE(:checkInAt, check_in_time),
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      status: check_in_now ? 'Checked In' : 'Registered',
      passNumber,
      checkInAt,
      id: visitorId
    }
  });

  // Host notification
  if (host_employee_id || person_to_meet) {
    await connSafeInsertNotification(req.tenantDb, {
      visitorId,
      visitorName: visitor_name,
      hostId: host_employee_id,
      hostName: person_to_meet,
      title: check_in_now ? `Visitor Checked In: ${visitor_name}` : `Visitor Registered: ${visitor_name}`,
      message: `${visitor_name} from ${organization || 'Guest'} has registered for ${visit_purpose || 'Meeting'} with ${person_to_meet}.`,
      type: check_in_now ? 'VISITOR_ARRIVED' : 'VISITOR_REGISTERED'
    });
  }

  return res.status(201).json(new ApiResponse(201, {
    visitor_id: visitorId,
    visitor_code: visitorCode,
    visit_id: visitId,
    visit_code: visitCode,
    visitor_name,
    mobile_number,
    pass_number: passNumber,
    qrCodeToken: passQrToken,
    qrCodeDataUrl: passQrDataUrl,
    visit_status: visitStatus
  }, 'Visitor registered and visit record created successfully.'));
});

// Helper for safe pass insertion
async function connSafeInsertPass(db, data) {
  try {
    await db.query(`
      INSERT INTO visitor_passes (
        id, pass_number, visitor_id, visitor_name, visitor_organization,
        visitor_photo, person_to_meet, department, branch_id, branch,
        visit_date, entry_time, expiry_time, qr_code_token, pass_status, created_at, updated_at
      ) VALUES (
        :passId, :passNumber, :visitorId, :visitorName, :organization,
        :photo, :personToMeet, :department, :branchId, :branch,
        CURDATE(), :checkInAt, :expiry_time, :passQrToken, 'Active', NOW(), NOW()
      )
    `, { replacements: data });
  } catch (err) {
    console.error('Error inserting pass badge:', err.message);
  }
}

// Helper for safe notification insertion
async function connSafeInsertNotification(db, data) {
  try {
    await db.query(`
      INSERT INTO visitor_notifications (
        id, visitor_id, visitor_name, recipient_employee_id, recipient_employee_name,
        title, message, type, is_read, created_at
      ) VALUES (
        UUID(), :visitorId, :visitorName, :hostId, :hostName,
        :title, :message, :type, 0, NOW()
      )
    `, { replacements: {
      visitorId: data.visitorId || null,
      visitorName: data.visitorName || 'Guest',
      hostId: data.hostId || null,
      hostName: data.hostName || 'Host',
      title: data.title,
      message: data.message,
      type: data.type
    }});
  } catch (err) {}
}

/**
 * 2. Get All Visits (Enterprise Visit Management & History)
 */
const getAllVisits = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const {
    search, status, visitorId, department, personToMeet,
    startDate, endDate, date, month, category,
    page = 1, limit = 50, sortBy = 'created_at', sortOrder = 'DESC'
  } = req.query;

  let querySql = `
    SELECT vv.*, v.photo as visitor_photo, v.id_type, v.id_number, v.address, v.city, v.state
    FROM visitor_visits vv
    LEFT JOIN visitors v ON vv.visitor_id = v.id
    WHERE vv.deleted_at IS NULL ${branchFilter.sql}
  `;
  const replacements = { ...branchFilter.replacements };

  if (visitorId) {
    querySql += ` AND vv.visitor_id = :visitorId`;
    replacements.visitorId = visitorId;
  }

  if (status && status !== 'ALL') {
    querySql += ` AND vv.visit_status = :status`;
    replacements.status = status;
  }

  if (category && category !== 'ALL') {
    querySql += ` AND vv.visitor_category = :category`;
    replacements.category = category;
  }

  if (department && department !== 'ALL') {
    querySql += ` AND vv.department = :department`;
    replacements.department = department;
  }

  if (personToMeet && personToMeet !== 'ALL') {
    querySql += ` AND (vv.person_to_meet LIKE :personToMeet OR vv.person_to_meet_id = :personToMeetExact)`;
    replacements.personToMeet = `%${personToMeet}%`;
    replacements.personToMeetExact = personToMeet;
  }

  if (date) {
    querySql += ` AND (DATE(vv.expected_visit_date) = :date OR DATE(vv.check_in_at) = :date OR DATE(vv.created_at) = :date)`;
    replacements.date = date;
  } else if (startDate && endDate) {
    querySql += ` AND DATE(vv.expected_visit_date) BETWEEN :startDate AND :endDate`;
    replacements.startDate = startDate;
    replacements.endDate = endDate;
  } else if (month && month.includes('-')) {
    const [y, m] = month.split('-');
    querySql += ` AND YEAR(vv.expected_visit_date) = :mYear AND MONTH(vv.expected_visit_date) = :mMonth`;
    replacements.mYear = parseInt(y, 10);
    replacements.mMonth = parseInt(m, 10);
  }

  if (search) {
    querySql += ` AND (
      LOWER(vv.visitor_name) LIKE :search OR
      LOWER(vv.visit_code) LIKE :search OR
      LOWER(COALESCE(vv.mobile_number, '')) LIKE :search OR
      LOWER(COALESCE(vv.company_name, '')) LIKE :search OR
      LOWER(COALESCE(vv.person_to_meet, '')) LIKE :search OR
      LOWER(COALESCE(vv.pass_number, '')) LIKE :search OR
      LOWER(COALESCE(vv.visit_purpose, '')) LIKE :search
    )`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  const validSortCols = ['created_at', 'expected_visit_date', 'check_in_at', 'visitor_name', 'visit_status', 'total_duration_minutes'];
  const sortCol = validSortCols.includes(sortBy) ? `vv.${sortBy}` : 'vv.created_at';
  const sortDir = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  querySql += ` ORDER BY ${sortCol} ${sortDir}`;

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const offset = (parsedPage - 1) * parsedLimit;

  querySql += ` LIMIT :limit OFFSET :offset`;
  replacements.limit = parsedLimit;
  replacements.offset = offset;

  const visits = await req.tenantDb.query(querySql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, visits, 'Visits retrieved successfully.'));
});

/**
 * 3. Get Currently Inside Visitors (For Check-Out Page & Dashboard)
 */
const getCurrentlyInsideVisits = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const sql = `
    SELECT vv.*, v.photo as visitor_photo, v.id_type, v.id_number,
           TIMESTAMPDIFF(MINUTE, vv.check_in_at, NOW()) as live_duration_mins,
           CONCAT(FLOOR(TIMESTAMPDIFF(MINUTE, vv.check_in_at, NOW()) / 60), 'h ', MOD(TIMESTAMPDIFF(MINUTE, vv.check_in_at, NOW()), 60), 'm') as time_spent
    FROM visitor_visits vv
    LEFT JOIN visitors v ON vv.visitor_id = v.id
    WHERE vv.visit_status = 'Inside' AND vv.check_out_at IS NULL AND vv.deleted_at IS NULL ${branchFilter.sql}
    ORDER BY vv.check_in_at ASC
  `;
  const insideVisits = await req.tenantDb.query(sql, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, insideVisits, 'Currently inside visitors retrieved successfully.'));
});

/**
 * 4. Get Visitors Eligible for Check-In (For Check-In Desk)
 */
const getEligibleCheckinVisits = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const { search, category, date } = req.query;

  let sql = `
    SELECT vv.*, v.photo as visitor_photo, v.id_type, v.id_number, v.vehicle_number as v_vehicle
    FROM visitor_visits vv
    LEFT JOIN visitors v ON vv.visitor_id = v.id
    WHERE vv.visit_status IN ('Registered', 'Expected', 'Approved', 'Waiting', 'Scheduled')
      AND vv.check_in_at IS NULL
      AND vv.deleted_at IS NULL ${branchFilter.sql}
  `;
  const replacements = { ...branchFilter.replacements };

  if (date) {
    sql += ` AND (DATE(vv.expected_visit_date) = :date OR DATE(vv.created_at) = :date)`;
    replacements.date = date;
  }

  if (category && category !== 'ALL') {
    sql += ` AND vv.visitor_category = :category`;
    replacements.category = category;
  }

  if (search) {
    sql += ` AND (
      LOWER(vv.visitor_name) LIKE :search OR
      LOWER(vv.visit_code) LIKE :search OR
      LOWER(COALESCE(vv.mobile_number, '')) LIKE :search OR
      LOWER(COALESCE(vv.company_name, '')) LIKE :search OR
      LOWER(COALESCE(vv.person_to_meet, '')) LIKE :search
    )`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY vv.created_at DESC LIMIT 100`;

  const eligibleVisits = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, eligibleVisits, 'Eligible check-in visitors retrieved successfully.'));
});

/**
 * 5. Check-In Visit (Validates, Updates Status to 'Inside', Logs Audit, Dispatches Pass)
 */
const checkInVisitRecord = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;

  const [visit] = await req.tenantDb.query(`
    SELECT * FROM visitor_visits WHERE id = :id AND deleted_at IS NULL LIMIT 1
  `, { replacements: { id }, type: QueryTypes.SELECT });

  if (!visit) {
    throw new ApiError(404, 'Visit record not found.');
  }

  if (visit.visit_status === 'Inside') {
    throw new ApiError(400, 'This visitor is already checked in (Status: Inside).');
  }

  // Prevent duplicate check-in if visitor is already inside under another visit
  const [activeInside] = await req.tenantDb.query(`
    SELECT id, visit_code FROM visitor_visits 
    WHERE visitor_id = :visitorId AND visit_status = 'Inside' AND check_out_at IS NULL AND deleted_at IS NULL
    LIMIT 1
  `, { replacements: { visitorId: visit.visitor_id }, type: QueryTypes.SELECT });

  if (activeInside) {
    throw new ApiError(400, `Cannot check in: Visitor already has an active visit inside premises (Code: ${activeInside.visit_code}). Please check out the active visit first.`);
  }

  const performerName = req.user?.employee?.first_name 
    ? `${req.user.employee.first_name} ${req.user.employee.last_name || ''}`.trim()
    : req.user?.name || req.user?.email || 'Reception Desk';

  const checkInTime = new Date();
  const currentYear = new Date().getFullYear();
  const passNumber = visit.pass_number || `PASS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

  // Update visit record
  await req.tenantDb.query(`
    UPDATE visitor_visits SET
      visit_status = 'Inside',
      check_in_at = :checkInTime,
      check_in_by = :checkInBy,
      check_in_remarks = COALESCE(:remarks, check_in_remarks),
      pass_number = :passNumber,
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      checkInTime,
      checkInBy: performerName,
      remarks: remarks || null,
      passNumber
    }
  });

  // Update parent visitor profile
  await req.tenantDb.query(`
    UPDATE visitors SET
      visitor_status = 'Checked In',
      check_in_time = :checkInTime,
      check_out_time = NULL,
      pass_number = :passNumber,
      updated_at = NOW()
    WHERE id = :visitorId
  `, { replacements: { checkInTime, passNumber, visitorId: visit.visitor_id } });

  // Generate QR pass code
  const passId = crypto.randomUUID();
  const durationHours = Math.ceil((visit.expected_duration || 60) / 60) + 4;
  const expiry_time = new Date(Date.now() + durationHours * 3600 * 1000);

  const tokenPayload = {
    passId,
    passNumber,
    visitorId: visit.visitor_id,
    visitId: id,
    exp: expiry_time.getTime(),
    nonce: crypto.randomBytes(8).toString('hex')
  };
  const secretKey = process.env.ACCESS_TOKEN_SECRET || 'secure_hrms_visitor_secret_key_123';
  const rawPayload = JSON.stringify(tokenPayload);
  const signature = crypto.createHmac('sha256', secretKey).update(rawPayload).digest('hex');
  const passQrToken = Buffer.from(JSON.stringify({ p: rawPayload, s: signature })).toString('base64url');

  let passQrDataUrl = null;
  try {
    passQrDataUrl = await QRCode.toDataURL(passQrToken, { width: 250, margin: 2, color: { dark: '#1e293b', light: '#ffffff' } });
  } catch (e) {}

  await connSafeInsertPass(req.tenantDb, {
    passId,
    passNumber,
    visitorId: visit.visitor_id,
    visitorName: visit.visitor_name,
    organization: visit.company_name || 'Guest',
    photo: null,
    personToMeet: visit.person_to_meet,
    department: visit.department,
    branchId: visit.branch_id,
    branch: visit.branch,
    checkInAt: checkInTime,
    expiry_time,
    passQrToken
  });

  // Notify host
  await connSafeInsertNotification(req.tenantDb, {
    visitorId: visit.visitor_id,
    visitorName: visit.visitor_name,
    hostId: visit.person_to_meet_id,
    hostName: visit.person_to_meet,
    title: `Visitor Checked In: ${visit.visitor_name}`,
    message: `${visit.visitor_name} from ${visit.company_name || 'Guest'} has officially checked in at front desk to meet you.`,
    type: 'VISITOR_ARRIVED'
  });

  return res.status(200).json(new ApiResponse(200, {
    visit_id: id,
    visit_status: 'Inside',
    check_in_at: checkInTime,
    pass_number: passNumber,
    qrCodeToken: passQrToken,
    qrCodeDataUrl: passQrDataUrl
  }, 'Visitor checked in successfully. Pass badge generated.'));
});

/**
 * 6. Check-Out Visit (Validates 'Inside', Calculates Duration, Sets 'Checked Out')
 */
const checkOutVisitRecord = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { check_out_remarks, visitor_feedback } = req.body;

  const [visit] = await req.tenantDb.query(`
    SELECT * FROM visitor_visits WHERE id = :id AND deleted_at IS NULL LIMIT 1
  `, { replacements: { id }, type: QueryTypes.SELECT });

  if (!visit) {
    throw new ApiError(404, 'Visit record not found.');
  }

  if (visit.visit_status !== 'Inside') {
    throw new ApiError(400, `Cannot check out: Visit status is '${visit.visit_status}'. Only visitors currently Inside premises can check out.`);
  }

  const performerName = req.user?.employee?.first_name 
    ? `${req.user.employee.first_name} ${req.user.employee.last_name || ''}`.trim()
    : req.user?.name || req.user?.email || 'Reception Desk';

  const checkOutTime = new Date();
  const checkInDate = new Date(visit.check_in_at || visit.created_at);
  const durationMins = Math.max(1, Math.round((checkOutTime.getTime() - checkInDate.getTime()) / (1000 * 60)));

  // Update visit record
  await req.tenantDb.query(`
    UPDATE visitor_visits SET
      visit_status = 'Checked Out',
      check_out_at = :checkOutTime,
      check_out_by = :checkOutBy,
      check_out_remarks = :remarks,
      visitor_feedback = :feedback,
      total_duration_minutes = :durationMins,
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      checkOutTime,
      checkOutBy: performerName,
      remarks: check_out_remarks || 'Normal departure via front desk',
      feedback: visitor_feedback || null,
      durationMins
    }
  });

  // Update parent visitor profile
  await req.tenantDb.query(`
    UPDATE visitors SET
      visitor_status = 'Checked Out',
      check_out_time = :checkOutTime,
      visit_duration_minutes = :durationMins,
      exit_remarks = :remarks,
      updated_at = NOW()
    WHERE id = :visitorId
  `, {
    replacements: {
      checkOutTime,
      durationMins,
      remarks: check_out_remarks || 'Normal departure',
      visitorId: visit.visitor_id
    }
  });

  // Expire pass
  if (visit.pass_number) {
    await req.tenantDb.query(`
      UPDATE visitor_passes SET pass_status = 'Expired', updated_at = NOW()
      WHERE pass_number = :passNumber
    `, { replacements: { passNumber: visit.pass_number } }).catch(() => {});
  }

  return res.status(200).json(new ApiResponse(200, {
    visit_id: id,
    visitor_id: visit.visitor_id,
    visit_status: 'Checked Out',
    check_out_at: checkOutTime,
    total_duration_minutes: durationMins,
    formatted_duration: `${Math.floor(durationMins / 60)}h ${durationMins % 60}m`
  }, 'Visitor checked out successfully.'));
});

/**
 * 7. Start New Visit for Existing Visitor (Repeat Visit Flow)
 */
const startNewVisitForVisitor = asyncHandler(async (req, res) => {
  const { visitor_id } = req.body;
  if (!visitor_id) {
    throw new ApiError(400, 'visitor_id is required.');
  }

  const [visitor] = await req.tenantDb.query(`
    SELECT * FROM visitors WHERE id = :visitor_id AND deleted_at IS NULL LIMIT 1
  `, { replacements: { visitor_id }, type: QueryTypes.SELECT });

  if (!visitor) {
    throw new ApiError(404, 'Visitor profile not found.');
  }

  // Delegate to registerEnterpriseVisitor with existing visitor details
  req.body.visitor_name = visitor.visitor_name;
  req.body.mobile_number = visitor.mobile_number;
  req.body.email = visitor.email;
  req.body.organization = req.body.organization || visitor.organization;
  req.body.visitor_category = req.body.visitor_category || visitor.visitor_category;
  req.body.address = visitor.address;
  req.body.city = visitor.city;
  req.body.state = visitor.state;
  req.body.country = visitor.country;
  req.body.pincode = visitor.pincode;
  req.body.id_type = visitor.id_type;
  req.body.id_number = visitor.id_number;
  req.body.vehicle_number = req.body.vehicle_number || visitor.vehicle_number;

  return registerEnterpriseVisitor(req, res);
});

/**
 * 8. Get Visitor By ID (Includes Profile + Complete Visit History)
 */
const getVisitorByIdWithHistory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [visitor] = await req.tenantDb.query(`
    SELECT * FROM visitors WHERE id = :id AND deleted_at IS NULL LIMIT 1
  `, { replacements: { id }, type: QueryTypes.SELECT });

  if (!visitor) {
    throw new ApiError(404, 'Visitor record not found.');
  }

  const visits = await req.tenantDb.query(`
    SELECT * FROM visitor_visits 
    WHERE visitor_id = :id AND deleted_at IS NULL 
    ORDER BY created_at DESC
  `, { replacements: { id }, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, {
    ...visitor,
    visits_count: visits.length,
    visits
  }, 'Visitor details and visit history retrieved successfully.'));
});

/**
 * 9. Delete Visitor Record (Soft Delete)
 */
const deleteVisitorRecord = asyncHandler(async (req, res) => {
  const { id } = req.params;

  await req.tenantDb.query(`
    UPDATE visitors SET deleted_at = NOW() WHERE id = :id
  `, { replacements: { id } });

  await req.tenantDb.query(`
    UPDATE visitor_visits SET deleted_at = NOW() WHERE visitor_id = :id
  `, { replacements: { id } });

  return res.status(200).json(new ApiResponse(200, { id }, 'Visitor and associated visit history deleted successfully.'));
});

/**
 * 10. Appointments: Confirm, No-Show, and Direct Check-In Workflow
 */
const confirmAppointment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await req.tenantDb.query(`
    UPDATE visitor_appointments SET status = 'Confirmed', updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id } });
  return res.status(200).json(new ApiResponse(200, { id, status: 'Confirmed' }, 'Appointment confirmed.'));
});

const markAppointmentNoShow = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await req.tenantDb.query(`
    UPDATE visitor_appointments SET status = 'No Show', updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id } });
  return res.status(200).json(new ApiResponse(200, { id, status: 'No Show' }, 'Appointment marked as No Show.'));
});

const checkInAppointment = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [appointment] = await req.tenantDb.query(`
    SELECT * FROM visitor_appointments WHERE id = :id AND deleted_at IS NULL LIMIT 1
  `, { replacements: { id }, type: QueryTypes.SELECT });

  if (!appointment) {
    throw new ApiError(404, 'Appointment record not found.');
  }

  // Check if visitor exists or create
  let visitorId = appointment.visitor_id;
  let visitorCode = null;

  if (appointment.mobile_number) {
    const [existing] = await req.tenantDb.query(`
      SELECT id, visitor_code FROM visitors WHERE mobile_number = :mobile AND deleted_at IS NULL LIMIT 1
    `, { replacements: { mobile: appointment.mobile_number }, type: QueryTypes.SELECT });
    if (existing) {
      visitorId = existing.id;
      visitorCode = existing.visitor_code;
    }
  }

  const currentYear = new Date().getFullYear();
  const performerName = req.user?.employee?.first_name 
    ? `${req.user.employee.first_name} ${req.user.employee.last_name || ''}`.trim()
    : req.user?.name || req.user?.email || 'Reception Desk';

  if (!visitorId) {
    visitorId = crypto.randomUUID();
    visitorCode = `VIS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

    await req.tenantDb.query(`
      INSERT INTO visitors (
        id, visitor_code, visitor_name, full_name, mobile_number, email, organization,
        purpose_of_visit, person_to_meet, host_employee_id, department,
        visitor_status, created_by, branch_id, branch, created_at, updated_at
      ) VALUES (
        :id, :code, :name, :name, :mobile, :email, :org,
        :purpose, :hostName, :hostId, :dept,
        'Checked In', :createdBy, :branchId, :branch, NOW(), NOW()
      )
    `, {
      replacements: {
        id: visitorId,
        code: visitorCode,
        name: appointment.visitor_name,
        mobile: appointment.mobile_number,
        email: appointment.email,
        org: appointment.organization || 'Guest',
        purpose: appointment.purpose,
        hostName: appointment.host_employee_name,
        hostId: appointment.host_employee_id,
        dept: appointment.department,
        createdBy: performerName,
        branchId: appointment.branch_id || null,
        branch: appointment.branch || 'Headquarters'
      }
    });
  }

  // Create visit linked to this appointment
  const visitId = crypto.randomUUID();
  const visitCode = `VST-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const passNumber = `PASS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const checkInAt = new Date();

  await req.tenantDb.query(`
    INSERT INTO visitor_visits (
      id, visit_code, visitor_id, visitor_name, mobile_number, email, company_name,
      visitor_category, person_to_meet_id, person_to_meet, department, appointment_id,
      visit_purpose, meeting_description, expected_visit_date, expected_duration,
      check_in_at, visit_status, check_in_by, pass_number, branch_id, branch, created_at, updated_at
    ) VALUES (
      :visitId, :visitCode, :visitorId, :name, :mobile, :email, :org,
      'Client', :hostId, :hostName, :dept, :appointmentId,
      :purpose, :desc, CURDATE(), 60,
      :checkInAt, 'Inside', :checkInBy, :passNumber, :branchId, :branch, NOW(), NOW()
    )
  `, {
    replacements: {
      visitId,
      visitCode,
      visitorId,
      name: appointment.visitor_name,
      mobile: appointment.mobile_number,
      email: appointment.email,
      org: appointment.organization || 'Guest',
      hostId: appointment.host_employee_id,
      hostName: appointment.host_employee_name,
      dept: appointment.department,
      appointmentId: id,
      purpose: appointment.purpose,
      desc: appointment.notes || appointment.description || 'Checked in from appointment',
      checkInAt,
      checkInBy: performerName,
      passNumber,
      branchId: appointment.branch_id || null,
      branch: appointment.branch || 'Headquarters'
    }
  });

  // Update appointment status to 'In Progress' / 'Confirmed'
  await req.tenantDb.query(`
    UPDATE visitor_appointments SET status = 'In Progress', visitor_id = :visitorId, updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, visitorId } });

  return res.status(200).json(new ApiResponse(200, {
    appointment_id: id,
    visit_id: visitId,
    visitor_id: visitorId,
    pass_number: passNumber,
    status: 'Inside'
  }, 'Appointment checked in successfully. Visit record created.'));
});

/**
 * 11. Reports Endpoints (8 Distinct Categories)
 */
// A. Department-Wise Reports
const getDepartmentWiseReport = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const sql = `
    SELECT 
      COALESCE(vv.department, 'Administration') as department_name,
      COUNT(*) as total_visitors,
      SUM(CASE WHEN vv.visit_status = 'Inside' THEN 1 ELSE 0 END) as active_visitors,
      SUM(CASE WHEN vv.visit_status = 'Checked Out' THEN 1 ELSE 0 END) as completed_visits,
      ROUND(AVG(CASE WHEN vv.total_duration_minutes > 0 THEN vv.total_duration_minutes ELSE 45 END), 0) as avg_duration_minutes
    FROM visitor_visits vv
    WHERE vv.deleted_at IS NULL ${branchFilter.sql}
    GROUP BY COALESCE(vv.department, 'Administration')
    ORDER BY total_visitors DESC
  `;
  const report = await req.tenantDb.query(sql, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, report, 'Department-wise visitor report retrieved.'));
});

// B. Employee-Wise Reports
const getEmployeeWiseReport = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const sql = `
    SELECT 
      vv.person_to_meet as employee_name,
      vv.person_to_meet_id as employee_id,
      COALESCE(vv.department, 'General') as department,
      COUNT(*) as total_visitors_received,
      MAX(vv.check_in_at) as last_visit_date
    FROM visitor_visits vv
    WHERE vv.deleted_at IS NULL ${branchFilter.sql}
    GROUP BY vv.person_to_meet, vv.person_to_meet_id, vv.department
    ORDER BY total_visitors_received DESC
  `;
  const report = await req.tenantDb.query(sql, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, report, 'Employee-wise visitor report retrieved.'));
});

// C. Visitor Category Report
const getCategoryWiseReport = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const sql = `
    SELECT 
      COALESCE(vv.visitor_category, 'Guest') as category_name,
      COUNT(*) as total_count,
      SUM(CASE WHEN vv.visit_status = 'Inside' THEN 1 ELSE 0 END) as inside_count,
      SUM(CASE WHEN vv.visit_status = 'Checked Out' THEN 1 ELSE 0 END) as completed_count
    FROM visitor_visits vv
    WHERE vv.deleted_at IS NULL ${branchFilter.sql}
    GROUP BY COALESCE(vv.visitor_category, 'Guest')
    ORDER BY total_count DESC
  `;
  const report = await req.tenantDb.query(sql, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, report, 'Visitor category report retrieved.'));
});

// D. Check-In / Check-Out Logs Report
const getCheckinCheckoutReport = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const { date, startDate, endDate, dateFilter, customMonth, month: qMonth } = req.query;
  const targetMonth = customMonth || (dateFilter === 'custom_month' ? qMonth : null);
  let sql = `
    SELECT vv.visit_code, vv.visitor_name, vv.company_name, vv.person_to_meet, vv.department,
           COALESCE(DATE_FORMAT(vv.check_in_at, '%Y-%m-%d %H:%i'), '—') as check_in_time,
           COALESCE(DATE_FORMAT(vv.check_out_at, '%Y-%m-%d %H:%i'), '—') as check_out_time,
           CASE WHEN vv.total_duration_minutes > 0 THEN CONCAT(vv.total_duration_minutes, ' mins') ELSE '—' END as duration,
           vv.check_in_by, vv.check_out_by,
           vv.visit_status, vv.pass_number
    FROM visitor_visits vv
    WHERE vv.check_in_at IS NOT NULL AND vv.deleted_at IS NULL ${branchFilter.sql}
  `;
  const replacements = { ...branchFilter.replacements };
  if (targetMonth && targetMonth.includes('-')) {
    const [y, m] = targetMonth.split('-');
    sql += ` AND YEAR(vv.check_in_at) = :yearNum AND MONTH(vv.check_in_at) = :monthNum`;
    replacements.yearNum = parseInt(y, 10);
    replacements.monthNum = parseInt(m, 10);
  } else if (dateFilter === 'today') {
    sql += ` AND DATE(vv.check_in_at) = CURDATE()`;
  } else if (dateFilter === 'yesterday') {
    sql += ` AND DATE(vv.check_in_at) = SUBDATE(CURDATE(), 1)`;
  } else if (dateFilter === 'this_week') {
    sql += ` AND YEARWEEK(vv.check_in_at, 1) = YEARWEEK(CURDATE(), 1)`;
  } else if (dateFilter === 'this_month') {
    sql += ` AND YEAR(vv.check_in_at) = YEAR(CURDATE()) AND MONTH(vv.check_in_at) = MONTH(CURDATE())`;
  } else if (dateFilter === 'previous_month') {
    sql += ` AND vv.check_in_at >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH) AND vv.check_in_at < DATE_FORMAT(CURDATE(), '%Y-%m-01')`;
  } else if (date) {
    sql += ` AND DATE(vv.check_in_at) = :date`;
    replacements.date = date;
  } else if (startDate && endDate) {
    sql += ` AND DATE(vv.check_in_at) BETWEEN :startDate AND :endDate`;
    replacements.startDate = startDate;
    replacements.endDate = endDate;
  }
  sql += ` ORDER BY vv.check_in_at DESC LIMIT 100`;
  const report = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, report, 'Check-in/Check-out report retrieved.'));
});

// E. Pending Check-Out Report (Currently inside with overstay indicator)
const getPendingCheckoutReport = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req, 'vv');
  const sql = `
    SELECT vv.id, vv.visit_code, vv.visitor_name, vv.mobile_number, vv.company_name,
           vv.person_to_meet, vv.department, vv.check_in_at, vv.expected_duration,
           vv.pass_number, vv.check_in_by,
           TIMESTAMPDIFF(MINUTE, vv.check_in_at, NOW()) as live_duration_mins,
           CASE WHEN TIMESTAMPDIFF(MINUTE, vv.check_in_at, NOW()) > vv.expected_duration THEN 1 ELSE 0 END as is_overstay
    FROM visitor_visits vv
    WHERE vv.visit_status = 'Inside' AND vv.check_out_at IS NULL AND vv.deleted_at IS NULL ${branchFilter.sql}
    ORDER BY live_duration_mins DESC
  `;
  const report = await req.tenantDb.query(sql, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, report, 'Pending check-out report retrieved.'));
});

// F. Appointment Analytics Report
const getAppointmentAnalyticsReport = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const [counts] = await req.tenantDb.query(`
    SELECT 
      COUNT(*) as total_appointments,
      SUM(CASE WHEN status IN ('Scheduled', 'Confirmed') AND appointment_date >= CURDATE() THEN 1 ELSE 0 END) as upcoming_count,
      SUM(CASE WHEN status = 'Completed' OR status = 'In Progress' THEN 1 ELSE 0 END) as completed_count,
      SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled_count,
      SUM(CASE WHEN status = 'No Show' THEN 1 ELSE 0 END) as no_show_count
    FROM visitor_appointments
    WHERE deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  const recentAppointments = await req.tenantDb.query(`
    SELECT * FROM visitor_appointments
    WHERE deleted_at IS NULL ${branchFilter.sql}
    ORDER BY appointment_date DESC, appointment_time DESC LIMIT 20
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, {
    summary: counts,
    records: recentAppointments,
    appointments: recentAppointments
  }, 'Appointment analytics report retrieved.'));
});

/**
 * 12. Settings Endpoints (Categories, Purposes, Pass & Notifications CRUD)
 */
// Categories
const getCategories = asyncHandler(async (req, res) => {
  const categories = await req.tenantDb.query(`
    SELECT * FROM visitor_categories ORDER BY is_active DESC, name ASC
  `, { type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, categories, 'Visitor categories retrieved.'));
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw new ApiError(400, 'Category Name is required.');
  const id = crypto.randomUUID();
  await req.tenantDb.query(`
    INSERT INTO visitor_categories (id, name, description, is_active, created_at, updated_at)
    VALUES (:id, :name, :description, 1, NOW(), NOW())
  `, { replacements: { id, name: name.trim(), description: description || null } });
  return res.status(201).json(new ApiResponse(201, { id, name }, 'Category created successfully.'));
});

const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description, is_active } = req.body;
  await req.tenantDb.query(`
    UPDATE visitor_categories SET
      name = COALESCE(:name, name),
      description = COALESCE(:description, description),
      is_active = COALESCE(:is_active, is_active),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, name: name || null, description: description || null, is_active: is_active !== undefined ? (is_active ? 1 : 0) : null } });
  return res.status(200).json(new ApiResponse(200, { id }, 'Category updated successfully.'));
});

const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await req.tenantDb.query(`DELETE FROM visitor_categories WHERE id = :id`, { replacements: { id } });
  return res.status(200).json(new ApiResponse(200, { id }, 'Category deleted successfully.'));
});

// Purposes
const getPurposes = asyncHandler(async (req, res) => {
  const purposes = await req.tenantDb.query(`
    SELECT * FROM visitor_purposes ORDER BY is_active DESC, name ASC
  `, { type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, purposes, 'Visit purposes retrieved.'));
});

const createPurpose = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw new ApiError(400, 'Purpose Name is required.');
  const id = crypto.randomUUID();
  await req.tenantDb.query(`
    INSERT INTO visitor_purposes (id, name, description, is_active, created_at, updated_at)
    VALUES (:id, :name, :description, 1, NOW(), NOW())
  `, { replacements: { id, name: name.trim(), description: description || null } });
  return res.status(201).json(new ApiResponse(201, { id, name }, 'Purpose created successfully.'));
});

const updatePurpose = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description, is_active } = req.body;
  await req.tenantDb.query(`
    UPDATE visitor_purposes SET
      name = COALESCE(:name, name),
      description = COALESCE(:description, description),
      is_active = COALESCE(:is_active, is_active),
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, name: name || null, description: description || null, is_active: is_active !== undefined ? (is_active ? 1 : 0) : null } });
  return res.status(200).json(new ApiResponse(200, { id }, 'Purpose updated successfully.'));
});

const deletePurpose = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await req.tenantDb.query(`DELETE FROM visitor_purposes WHERE id = :id`, { replacements: { id } });
  return res.status(200).json(new ApiResponse(200, { id }, 'Purpose deleted successfully.'));
});

// Pass Settings
const getPassSettings = asyncHandler(async (req, res) => {
  const [settings] = await req.tenantDb.query(`
    SELECT * FROM visitor_settings WHERE id = 'default_config' LIMIT 1
  `, { type: QueryTypes.SELECT }).catch(() => [null]);

  return res.status(200).json(new ApiResponse(200, settings || {
    pass_format: 'PASS-YYYY-XXXX',
    company_name: 'NIB Insurance',
    show_qr_code: 1,
    show_photo: 1,
    auto_print_badge: 0
  }, 'Visitor pass configuration retrieved.'));
});

const updatePassSettings = asyncHandler(async (req, res) => {
  const { pass_format, company_name, company_logo, show_qr_code, show_photo, auto_print_badge } = req.body;
  await req.tenantDb.query(`
    INSERT INTO visitor_settings (id, pass_format, company_name, company_logo, show_qr_code, show_photo, auto_print_badge, updated_at)
    VALUES ('default_config', :format, :company, :logo, :qr, :photo, :autoPrint, NOW())
    ON DUPLICATE KEY UPDATE
      pass_format = VALUES(pass_format),
      company_name = VALUES(company_name),
      company_logo = VALUES(company_logo),
      show_qr_code = VALUES(show_qr_code),
      show_photo = VALUES(show_photo),
      auto_print_badge = VALUES(auto_print_badge),
      updated_at = NOW()
  `, {
    replacements: {
      format: pass_format || 'PASS-YYYY-XXXX',
      company: company_name || 'NIB Insurance',
      logo: company_logo || null,
      qr: show_qr_code ? 1 : 0,
      photo: show_photo ? 1 : 0,
      autoPrint: auto_print_badge ? 1 : 0
    }
  });
  return res.status(200).json(new ApiResponse(200, req.body, 'Pass configuration saved successfully.'));
});

// Notifications Settings
const getNotificationSettings = asyncHandler(async (req, res) => {
  const [settings] = await req.tenantDb.query(`
    SELECT notify_on_registration, notify_on_checkin, notify_on_checkout, notify_on_appointment, notify_host_arrival
    FROM visitor_settings WHERE id = 'default_config' LIMIT 1
  `, { type: QueryTypes.SELECT }).catch(() => [null]);

  return res.status(200).json(new ApiResponse(200, settings || {
    notify_on_registration: 1,
    notify_on_checkin: 1,
    notify_on_checkout: 1,
    notify_on_appointment: 1,
    notify_host_arrival: 1
  }, 'Notification configuration retrieved.'));
});

const updateNotificationSettings = asyncHandler(async (req, res) => {
  const { notify_on_registration, notify_on_checkin, notify_on_checkout, notify_on_appointment, notify_host_arrival } = req.body;
  await req.tenantDb.query(`
    UPDATE visitor_settings SET
      notify_on_registration = :reg,
      notify_on_checkin = :cin,
      notify_on_checkout = :cout,
      notify_on_appointment = :app,
      notify_host_arrival = :host,
      updated_at = NOW()
    WHERE id = 'default_config'
  `, {
    replacements: {
      reg: notify_on_registration ? 1 : 0,
      cin: notify_on_checkin ? 1 : 0,
      cout: notify_on_checkout ? 1 : 0,
      app: notify_on_appointment ? 1 : 0,
      host: notify_host_arrival ? 1 : 0
    }
  });
  return res.status(200).json(new ApiResponse(200, req.body, 'Notification settings updated successfully.'));
});

module.exports = {
  registerEnterpriseVisitor,
  getAllVisits,
  getCurrentlyInsideVisits,
  getEligibleCheckinVisits,
  checkInVisitRecord,
  checkOutVisitRecord,
  startNewVisitForVisitor,
  getVisitorByIdWithHistory,
  deleteVisitorRecord,
  confirmAppointment,
  markAppointmentNoShow,
  checkInAppointment,
  getDepartmentWiseReport,
  getEmployeeWiseReport,
  getCategoryWiseReport,
  getCheckinCheckoutReport,
  getPendingCheckoutReport,
  getAppointmentAnalyticsReport,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getPurposes,
  createPurpose,
  updatePurpose,
  deletePurpose,
  getPassSettings,
  updatePassSettings,
  getNotificationSettings,
  updateNotificationSettings
};
