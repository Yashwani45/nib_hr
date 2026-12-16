// backend/controllers/operations/reception.controller.js
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');
const QRCode = require('qrcode');

/**
 * Helper to build branch filter for reception operations
 */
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
      sql: `AND (${prefix}branch_id = :branchId OR ${prefix}branch = :branchName OR ${prefix}branch = :branchId OR ${prefix}branch_id IS NULL)`,
      replacements: { branchId: activeBranchId, branchName: activeBranchName || String(activeBranchId) }
    };
  }
  return { sql: '', replacements: {} };
};

/**
 * 0. Reception Active Branches List (Real Tenant Company Branches)
 */
const getReceptionBranches = asyncHandler(async (req, res) => {
  const branches = await req.tenantDb.query(`
    SELECT b.id, b.branch_code, b.branch_name, b.city, b.state, b.status,
           COALESCE(e.emp_count, 0) as headcount,
           COALESCE(v.visitor_count, 0) as visitor_count
    FROM branches b
    LEFT JOIN (
      SELECT branch_id, COUNT(*) as emp_count
      FROM employees
      WHERE branch_id IS NOT NULL
      GROUP BY branch_id
    ) e ON b.id = e.branch_id
    LEFT JOIN (
      SELECT branch_id, COUNT(*) as visitor_count
      FROM visitors
      WHERE deleted_at IS NULL
      GROUP BY branch_id
    ) v ON b.id = v.branch_id
    WHERE b.deleted_at IS NULL AND b.status = 'Active'
    ORDER BY headcount DESC, b.branch_name ASC
  `, { type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, branches, 'Active reception branches retrieved successfully.'));
});

/**
 * Helper to build Date filter clause
 */
const getDateFilterClause = (dateFilter, startDate, endDate, dateCol = 'created_at') => {
  if (dateFilter === 'yesterday') {
    return { sql: `AND DATE(${dateCol}) = CURDATE() - INTERVAL 1 DAY`, replacements: {} };
  } else if (dateFilter === 'this_week') {
    return { sql: `AND YEARWEEK(${dateCol}, 1) = YEARWEEK(CURDATE(), 1)`, replacements: {} };
  } else if (dateFilter === 'this_month') {
    return { sql: `AND YEAR(${dateCol}) = YEAR(CURDATE()) AND MONTH(${dateCol}) = MONTH(CURDATE())`, replacements: {} };
  } else if (dateFilter === 'custom' && startDate && endDate) {
    return { sql: `AND DATE(${dateCol}) BETWEEN :filterStartDate AND :filterEndDate`, replacements: { filterStartDate: startDate, filterEndDate: endDate } };
  }
  // Default to today
  return { sql: `AND DATE(${dateCol}) = CURDATE()`, replacements: {} };
};

/**
 * Audit log helper for visitor operations
 */
const logVisitorAction = async (db, { visitorId, visitorCode, passNumber, action, performedBy, performerRole, details }) => {
  try {
    await db.query(`
      INSERT INTO visitor_logs (id, visitor_id, visitor_code, pass_number, action, performed_by, performer_role, details, created_at)
      VALUES (UUID(), :visitorId, :visitorCode, :passNumber, :action, :performedBy, :performerRole, :details, NOW())
    `, {
      replacements: {
        visitorId: visitorId || null,
        visitorCode: visitorCode || null,
        passNumber: passNumber || null,
        action,
        performedBy: performedBy || 'Front Desk',
        performerRole: performerRole || 'Receptionist',
        details: typeof details === 'object' ? JSON.stringify(details) : (details || null)
      }
    });
  } catch (err) {
    console.error('Visitor log insert error:', err.message);
  }
};

/**
 * Host notification helper
 */
const notifyHostEmployee = async (db, { visitorId, visitorName, hostId, hostName, title, message, type = 'VISIT_REQUEST' }) => {
  try {
    await db.query(`
      INSERT INTO visitor_notifications (id, visitor_id, visitor_name, recipient_employee_id, recipient_employee_name, title, message, type, is_read, created_at)
      VALUES (UUID(), :visitorId, :visitorName, :hostId, :hostName, :title, :message, :type, 0, NOW())
    `, {
      replacements: {
        visitorId: visitorId || null,
        visitorName: visitorName || 'Guest',
        hostId: hostId || null,
        hostName: hostName || null,
        title,
        message,
        type
      }
    });
  } catch (err) {
    console.error('Visitor notification insert error:', err.message);
  }
};

/**
 * 1. Reception Overview Dashboard Statistics
 * Supports month parameter (e.g. '2025-06') or defaults to current month
 */
const getReceptionOverviewStats = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { month, date, dateFilter: qDateFilter } = req.query;
  const now = new Date();
  let targetYear = now.getFullYear();
  let targetMonth = now.getMonth() + 1;
  let targetDate = null;

  if (date && typeof date === 'string' && date.includes('-')) {
    targetDate = date.trim();
    const parts = targetDate.split('-');
    if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      targetYear = parseInt(parts[0], 10);
      targetMonth = parseInt(parts[1], 10);
    }
  } else if (month && typeof month === 'string' && month.includes('-')) {
    const parts = month.split('-');
    if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      targetYear = parseInt(parts[0], 10);
      targetMonth = parseInt(parts[1], 10);
    }
  }

  const today = now.toISOString().split('T')[0];
  const replacements = {
    targetYear,
    targetMonth,
    targetDate,
    today,
    ...branchFilter.replacements
  };

  // 1. Total Visitors for the selected date or month
  const totalVisitorsSql = targetDate
    ? `SELECT COUNT(*) as count FROM visitors WHERE deleted_at IS NULL AND DATE(created_at) = :targetDate ${branchFilter.sql}`
    : `SELECT COUNT(*) as count FROM visitors WHERE deleted_at IS NULL AND YEAR(created_at) = :targetYear AND MONTH(created_at) = :targetMonth ${branchFilter.sql}`;
  const [totalVisitorsRes] = await req.tenantDb.query(totalVisitorsSql, { replacements, type: QueryTypes.SELECT });

  // 2. Currently Inside Visitors (Checked In / Inside and check_out_time IS NULL)
  const [currentlyInsideRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM visitors 
    WHERE visitor_status IN ('Checked In', 'Inside') 
      AND check_in_time IS NOT NULL 
      AND check_out_time IS NULL 
      AND deleted_at IS NULL 
      ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  // 3. Checked-Out Visitors for the selected date or month
  const checkedOutSql = targetDate
    ? `SELECT COUNT(*) as count FROM visitors WHERE visitor_status = 'Checked Out' AND check_out_time IS NOT NULL AND DATE(check_out_time) = :targetDate AND deleted_at IS NULL ${branchFilter.sql}`
    : `SELECT COUNT(*) as count FROM visitors WHERE visitor_status = 'Checked Out' AND check_out_time IS NOT NULL AND YEAR(check_out_time) = :targetYear AND MONTH(check_out_time) = :targetMonth AND deleted_at IS NULL ${branchFilter.sql}`;
  const [checkedOutVisitorsRes] = await req.tenantDb.query(checkedOutSql, { replacements, type: QueryTypes.SELECT });

  // 4. Expected Visitors for this date or month
  const expectedSql = targetDate
    ? `SELECT COUNT(*) as count FROM visitors WHERE visitor_status IN ('Expected', 'Approved', 'Waiting') AND DATE(COALESCE(expected_arrival, created_at)) = :targetDate AND deleted_at IS NULL ${branchFilter.sql}`
    : `SELECT COUNT(*) as count FROM visitors WHERE visitor_status IN ('Expected', 'Approved', 'Waiting') AND YEAR(COALESCE(expected_arrival, created_at)) = :targetYear AND MONTH(COALESCE(expected_arrival, created_at)) = :targetMonth AND deleted_at IS NULL ${branchFilter.sql}`;
  const [expectedVisitorsRes] = await req.tenantDb.query(expectedSql, { replacements, type: QueryTypes.SELECT });

  // 5. Pending Employee Approvals
  const [pendingApprovalsRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM visitors 
    WHERE visitor_status = 'Pending Approval' AND deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  // 6. Cancelled / Rejected Visits
  const cancelledSql = targetDate
    ? `SELECT COUNT(*) as count FROM visitors WHERE (visitor_status IN ('Cancelled', 'Rejected') OR meeting_status IN ('Cancelled', 'Rejected')) AND DATE(created_at) = :targetDate AND deleted_at IS NULL ${branchFilter.sql}`
    : `SELECT COUNT(*) as count FROM visitors WHERE (visitor_status IN ('Cancelled', 'Rejected') OR meeting_status IN ('Cancelled', 'Rejected')) AND YEAR(created_at) = :targetYear AND MONTH(created_at) = :targetMonth AND deleted_at IS NULL ${branchFilter.sql}`;
  const [cancelledVisitsRes] = await req.tenantDb.query(cancelledSql, { replacements, type: QueryTypes.SELECT });

  // 7. Average Visit Duration
  const avgDurationSql = targetDate
    ? `SELECT ROUND(AVG(
        CASE 
          WHEN visit_duration_minutes IS NOT NULL AND visit_duration_minutes > 0 THEN visit_duration_minutes
          WHEN check_in_time IS NOT NULL AND check_out_time IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, check_in_time, check_out_time)
          ELSE NULL
        END
      ), 0) as avgMinutes
      FROM visitors 
      WHERE visitor_status = 'Checked Out' AND check_out_time IS NOT NULL AND DATE(check_out_time) = :targetDate AND deleted_at IS NULL ${branchFilter.sql}`
    : `SELECT ROUND(AVG(
        CASE 
          WHEN visit_duration_minutes IS NOT NULL AND visit_duration_minutes > 0 THEN visit_duration_minutes
          WHEN check_in_time IS NOT NULL AND check_out_time IS NOT NULL THEN TIMESTAMPDIFF(MINUTE, check_in_time, check_out_time)
          ELSE NULL
        END
      ), 0) as avgMinutes
      FROM visitors 
      WHERE visitor_status = 'Checked Out' AND check_out_time IS NOT NULL AND YEAR(check_out_time) = :targetYear AND MONTH(check_out_time) = :targetMonth AND deleted_at IS NULL ${branchFilter.sql}`;
  const [avgDurationRes] = await req.tenantDb.query(avgDurationSql, { replacements, type: QueryTypes.SELECT });

  // 8. Upcoming Appointments count
  const apptSql = targetDate
    ? `SELECT COUNT(*) as count FROM visitor_appointments WHERE status IN ('Scheduled', 'Confirmed') AND DATE(appointment_date) = :targetDate AND deleted_at IS NULL ${branchFilter.sql}`
    : `SELECT COUNT(*) as count FROM visitor_appointments WHERE status IN ('Scheduled', 'Confirmed') AND YEAR(appointment_date) = :targetYear AND MONTH(appointment_date) = :targetMonth AND deleted_at IS NULL ${branchFilter.sql}`;
  const [upcomingAppRes] = await req.tenantDb.query(apptSql, { replacements, type: QueryTypes.SELECT });

  // 9. Today's / Date / Month's Meetings count
  const meetingsSql = targetDate
    ? `SELECT COUNT(*) as count FROM meetings WHERE DATE(meeting_date) = :targetDate AND meeting_status != 'Cancelled' AND deleted_at IS NULL ${branchFilter.sql}`
    : `SELECT COUNT(*) as count FROM meetings WHERE YEAR(meeting_date) = :targetYear AND MONTH(meeting_date) = :targetMonth AND meeting_status != 'Cancelled' AND deleted_at IS NULL ${branchFilter.sql}`;
  const [todayMeetingsRes] = await req.tenantDb.query(meetingsSql, { replacements, type: QueryTypes.SELECT });

  // 10. Available Meeting Rooms
  const [availableRoomsRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM meeting_rooms 
    WHERE status = 'Available' AND deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  // 11. Incoming Calls Today
  const [incomingCallsRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM call_logs 
    WHERE call_date = :today AND call_type = 'Incoming' AND deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: { today, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  // 12. Open Enquiries
  const [openEnquiriesRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM enquiries 
    WHERE status IN ('Open', 'In Progress') AND deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  // 13. Courier Received Today
  const [courierReceivedRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM courier_records 
    WHERE delivery_status IN ('Received at Desk', 'Notified Receiver') AND deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  // 14. Total Visitors This Calendar Month
  const [monthTotalRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM visitors 
    WHERE deleted_at IS NULL AND YEAR(created_at) = :targetYear AND MONTH(created_at) = :targetMonth ${branchFilter.sql}
  `, { replacements: { targetYear, targetMonth, ...branchFilter.replacements }, type: QueryTypes.SELECT }).catch(() => [[{ count: 0 }]]);

  // 15. Pending Check-Outs (Currently Inside awaiting departure)
  const [pendingCheckoutsRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM visitors
    WHERE visitor_status IN ('Checked In', 'Inside') AND check_in_time IS NOT NULL AND check_out_time IS NULL AND deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT }).catch(() => [[{ count: 0 }]]);

  // Analytics: Daily Trend (Last 30 Days)
  const dailyAnalytics = await req.tenantDb.query(`
    SELECT DATE_FORMAT(created_at, '%Y-%m-%d') as date, DATE_FORMAT(created_at, '%d %b') as display_date, COUNT(*) as visitor_count
    FROM visitors
    WHERE created_at >= CURDATE() - INTERVAL 30 DAY AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d'), DATE_FORMAT(created_at, '%d %b')
    ORDER BY date ASC
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT }).catch(() => []);

  // Analytics: Weekly Trend (Last 4 Weeks)
  const weeklyAnalytics = await req.tenantDb.query(`
    SELECT CONCAT('Wk ', WEEK(created_at, 1)) as week, COUNT(*) as visitor_count
    FROM visitors
    WHERE created_at >= CURDATE() - INTERVAL 4 WEEK AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY WEEK(created_at, 1)
    ORDER BY WEEK(created_at, 1) ASC
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT }).catch(() => []);

  // Analytics: Monthly Trend (Last 6 Months)
  const monthlyAnalytics = await req.tenantDb.query(`
    SELECT DATE_FORMAT(created_at, '%b %Y') as month, COUNT(*) as visitor_count
    FROM visitors
    WHERE created_at >= CURDATE() - INTERVAL 6 MONTH AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
    ORDER BY DATE_FORMAT(created_at, '%Y-%m') ASC
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT }).catch(() => []);

  // Analytics: Category Distribution
  const categoryDistribution = await req.tenantDb.query(`
    SELECT COALESCE(visitor_category, visit_type, 'Guest') as name, COUNT(*) as value
    FROM visitors
    WHERE deleted_at IS NULL ${branchFilter.sql}
    GROUP BY COALESCE(visitor_category, visit_type, 'Guest')
    ORDER BY value DESC
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT }).catch(() => []);

  // Analytics: Department-wise Statistics
  const departmentDistribution = await req.tenantDb.query(`
    SELECT COALESCE(department, 'General') as department, COUNT(*) as count
    FROM visitors
    WHERE deleted_at IS NULL ${branchFilter.sql}
    GROUP BY COALESCE(department, 'General')
    ORDER BY count DESC LIMIT 8
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT }).catch(() => []);

  // Recent Visitors Activity
  const recentSql = targetDate
    ? `SELECT id, visitor_code, visitor_name, mobile_number, organization, purpose_of_visit,
             person_to_meet, department, visitor_status, meeting_status, pass_number,
             check_in_time, check_out_time, visit_duration_minutes, created_at
      FROM visitors
      WHERE deleted_at IS NULL AND DATE(created_at) = :targetDate ${branchFilter.sql}
      ORDER BY created_at DESC LIMIT 6`
    : `SELECT id, visitor_code, visitor_name, mobile_number, organization, purpose_of_visit,
             person_to_meet, department, visitor_status, meeting_status, pass_number,
             check_in_time, check_out_time, visit_duration_minutes, created_at
      FROM visitors
      WHERE deleted_at IS NULL AND YEAR(created_at) = :targetYear AND MONTH(created_at) = :targetMonth ${branchFilter.sql}
      ORDER BY created_at DESC LIMIT 6`;
  let recentVisitors = await req.tenantDb.query(recentSql, { replacements, type: QueryTypes.SELECT });
  if ((!recentVisitors || recentVisitors.length === 0) && !targetDate) {
    recentVisitors = await req.tenantDb.query(`
      SELECT id, visitor_code, visitor_name, mobile_number, organization, purpose_of_visit,
             person_to_meet, department, visitor_status, meeting_status, pass_number,
             check_in_time, check_out_time, visit_duration_minutes, created_at
      FROM visitors
      WHERE deleted_at IS NULL ${branchFilter.sql}
      ORDER BY created_at DESC LIMIT 6
    `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });
  }

  // Currently Inside Visitors (with live duration)
  const currentlyInsideVisitors = await req.tenantDb.query(`
    SELECT id, visitor_code, visitor_name, mobile_number, organization, person_to_meet,
           department, branch, pass_number, check_in_time, expected_duration, photo,
           TIMESTAMPDIFF(MINUTE, check_in_time, NOW()) as live_duration_mins
    FROM visitors
    WHERE visitor_status IN ('Checked In', 'Inside') AND check_in_time IS NOT NULL AND check_out_time IS NULL AND deleted_at IS NULL ${branchFilter.sql}
    ORDER BY check_in_time ASC
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  // Today's / Date Meetings Schedule
  const meetingsListSql = targetDate
    ? `SELECT id, meeting_title, meeting_type, host_employee_name, room_name, start_time, end_time, meeting_status, participants_count
      FROM meetings
      WHERE DATE(meeting_date) = :targetDate AND deleted_at IS NULL ${branchFilter.sql}
      ORDER BY start_time ASC LIMIT 6`
    : `SELECT id, meeting_title, meeting_type, host_employee_name, room_name, start_time, end_time, meeting_status, participants_count
      FROM meetings
      WHERE YEAR(meeting_date) = :targetYear AND MONTH(meeting_date) = :targetMonth AND deleted_at IS NULL ${branchFilter.sql}
      ORDER BY start_time ASC LIMIT 6`;
  let todayMeetingsList = await req.tenantDb.query(meetingsListSql, { replacements, type: QueryTypes.SELECT });
  if ((!todayMeetingsList || todayMeetingsList.length === 0) && !targetDate) {
    todayMeetingsList = await req.tenantDb.query(`
      SELECT id, meeting_title, meeting_type, host_employee_name, room_name, start_time, end_time, meeting_status, participants_count
      FROM meetings
      WHERE meeting_date = :today AND deleted_at IS NULL ${branchFilter.sql}
      ORDER BY start_time ASC LIMIT 6
    `, { replacements: { today, ...branchFilter.replacements }, type: QueryTypes.SELECT });
  }

  // Pending Approvals List
  const pendingApprovalsList = await req.tenantDb.query(`
    SELECT id, visitor_code, visitor_name, organization, person_to_meet, department,
           purpose_of_visit, expected_arrival, created_at
    FROM visitors
    WHERE visitor_status = 'Pending Approval' AND deleted_at IS NULL ${branchFilter.sql}
    ORDER BY created_at DESC LIMIT 6
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  // Upcoming Appointments List
  const upcomingAppointmentsList = await req.tenantDb.query(`
    SELECT id, appointment_code, visitor_name, mobile_number, email,
           COALESCE(NULLIF(TRIM(organization), ''), 'Guest') as company_name,
           host_employee_name as person_to_meet, department, appointment_date, start_time, end_time,
           purpose as meeting_purpose, status
    FROM visitor_appointments
    WHERE status IN ('Scheduled', 'Confirmed') AND deleted_at IS NULL ${branchFilter.sql}
    ORDER BY appointment_date ASC, start_time ASC LIMIT 6
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT }).catch(() => []);

  return res.status(200).json(new ApiResponse(200, {
    metrics: {
      totalVisitorsToday: totalVisitorsRes?.count || 0,
      todayVisitors: totalVisitorsRes?.count || 0,
      currentlyInside: currentlyInsideRes?.count || 0,
      checkedOutVisitors: checkedOutVisitorsRes?.count || 0,
      expectedVisitors: expectedVisitorsRes?.count || 0,
      upcomingAppointments: upcomingAppRes?.count || 0,
      pendingCheckOuts: pendingCheckoutsRes?.count || currentlyInsideRes?.count || 0,
      totalVisitorsThisMonth: monthTotalRes?.count || totalVisitorsRes?.count || 0,
      pendingApprovals: pendingApprovalsRes?.count || 0,
      cancelledVisits: cancelledVisitsRes?.count || 0,
      averageVisitDuration: avgDurationRes?.avgMinutes ? Number(avgDurationRes.avgMinutes) : 45,
      todayMeetings: todayMeetingsRes?.count || 0,
      availableMeetingRooms: availableRoomsRes?.count || 0,
      incomingCalls: incomingCallsRes?.count || 0,
      openEnquiries: openEnquiriesRes?.count || 0,
      courierReceived: courierReceivedRes?.count || 0,
    },
    analytics: {
      daily: dailyAnalytics,
      weekly: weeklyAnalytics,
      monthly: monthlyAnalytics,
      categories: categoryDistribution,
      departments: departmentDistribution
    },
    recentVisitors,
    currentlyInsideVisitors,
    todayMeetings: todayMeetingsList,
    pendingApprovalsList,
    upcomingAppointments: upcomingAppointmentsList,
    dateFilter: qDateFilter || (date ? 'single_date' : 'month')
  }, 'Reception overview analytics retrieved successfully.'));
});

/**
 * 2. Visitor Management: List Visitors with Advanced Filters
 */
const getVisitors = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { status, search, date, month, dateFilter, startDate, endDate, department, personToMeet, visitType, city } = req.query;

  const cleanParam = (val) => (val && val !== 'ALL' && val !== 'undefined' && val !== 'null' && String(val).trim() !== '' ? String(val).trim() : null);
  const cleanStatus = cleanParam(status);
  const cleanDept = cleanParam(department);
  const cleanPerson = cleanParam(personToMeet);
  const cleanVisitType = cleanParam(visitType);
  const cleanCity = cleanParam(city);
  const cleanMonth = cleanParam(month);
  const cleanDate = cleanParam(date);

  let querySql = `SELECT * FROM visitors WHERE deleted_at IS NULL ${branchFilter.sql}`;
  const replacements = { ...branchFilter.replacements };

  if (cleanMonth && cleanMonth.includes('-')) {
    const [y, m] = cleanMonth.split('-');
    querySql += ` AND ((YEAR(created_at) = :monthYear AND MONTH(created_at) = :monthMonth) OR (YEAR(updated_at) = :monthYear AND MONTH(updated_at) = :monthMonth))`;
    replacements.monthYear = parseInt(y, 10);
    replacements.monthMonth = parseInt(m, 10);
  }

  if (cleanStatus) {
    if (cleanStatus === 'Inside' || cleanStatus === 'Checked In') {
      querySql += ` AND (visitor_status IN ('Inside', 'Checked In') OR meeting_status IN ('Inside', 'Checked In'))`;
    } else {
      querySql += ` AND (visitor_status = :status OR meeting_status = :status)`;
      replacements.status = cleanStatus;
    }
  }
  if (cleanDept) {
    querySql += ` AND department = :department`;
    replacements.department = cleanDept;
  }
  if (cleanPerson) {
    querySql += ` AND (person_to_meet = :personToMeet OR host_employee_id = :personToMeet)`;
    replacements.personToMeet = cleanPerson;
  }
  if (cleanVisitType) {
    querySql += ` AND (visit_type = :visitType OR purpose_of_visit = :visitType)`;
    replacements.visitType = cleanVisitType;
  }
  if (cleanCity) {
    querySql += ` AND city = :city`;
    replacements.city = cleanCity;
  }
  if (cleanDate) {
    querySql += ` AND (DATE(created_at) = :date OR DATE(updated_at) = :date OR DATE(expected_arrival) = :date OR DATE(appointment_date) = :date)`;
    replacements.date = cleanDate;
  } else if (dateFilter && dateFilter !== 'undefined') {
    const dClause = getDateFilterClause(dateFilter, startDate, endDate, 'created_at');
    querySql += ` ${dClause.sql}`;
    Object.assign(replacements, dClause.replacements);
  }
  if (search) {
    querySql += ` AND (
      LOWER(visitor_name) LIKE :search OR 
      LOWER(visitor_code) LIKE :search OR 
      LOWER(COALESCE(organization, '')) LIKE :search OR 
      LOWER(COALESCE(person_to_meet, '')) LIKE :search OR 
      LOWER(COALESCE(mobile_number, '')) LIKE :search OR 
      LOWER(COALESCE(pass_number, '')) LIKE :search OR
      LOWER(COALESCE(city, '')) LIKE :search
    )`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  querySql += ` ORDER BY created_at DESC`;

  const visitors = await req.tenantDb.query(querySql, { replacements, type: QueryTypes.SELECT });

  // Mask sensitive ID number for general views
  const processedVisitors = visitors.map(v => {
    let maskedId = v.id_number;
    if (maskedId && maskedId.length > 4) {
      maskedId = '••••-••••-' + maskedId.slice(-4);
    }
    // Calculate live duration if checked in and not checked out
    let currentDurationMins = v.visit_duration_minutes;
    if (v.visitor_status === 'Checked In' && v.check_in_time && !v.check_out_time) {
      const diffMs = Date.now() - new Date(v.check_in_time).getTime();
      currentDurationMins = Math.max(1, Math.round(diffMs / 60000));
    }
    return {
      ...v,
      id_number_masked: maskedId,
      calculated_duration_mins: currentDurationMins
    };
  });

  return res.status(200).json(new ApiResponse(200, processedVisitors, 'Visitors retrieved successfully.'));
});

/**
 * 3. Repeat Visitor Auto-Lookup via Mobile Number
 */
const lookupRepeatVisitor = asyncHandler(async (req, res) => {
  const { mobile } = req.params;
  if (!mobile || mobile.trim().length < 5) {
    throw new ApiError(400, 'Valid mobile number is required for lookup.');
  }

  const cleanMobile = mobile.trim();
  const [visitor] = await req.tenantDb.query(`
    SELECT * FROM visitors 
    WHERE mobile_number = :mobile AND deleted_at IS NULL 
    ORDER BY created_at DESC LIMIT 1
  `, { replacements: { mobile: cleanMobile }, type: QueryTypes.SELECT });

  if (!visitor) {
    return res.status(200).json(new ApiResponse(200, { found: false }, 'No previous visit history found. New visitor.'));
  }

  // Count total past visits
  const [countRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as total_visits FROM visitors WHERE mobile_number = :mobile AND deleted_at IS NULL
  `, { replacements: { mobile: cleanMobile }, type: QueryTypes.SELECT });

  // Mask sensitive ID proof number
  let maskedId = visitor.id_number;
  if (maskedId && maskedId.length > 4) {
    maskedId = '••••-••••-' + maskedId.slice(-4);
  }

  return res.status(200).json(new ApiResponse(200, {
    found: true,
    totalVisits: countRes?.total_visits || 1,
    isBlacklisted: Boolean(visitor.is_blacklisted),
    blacklistReason: visitor.blacklist_reason || null,
    profile: {
      visitor_name: visitor.visitor_name,
      mobile_number: visitor.mobile_number,
      alternate_mobile: visitor.alternate_mobile,
      email: visitor.email,
      gender: visitor.gender,
      organization: visitor.organization,
      designation: visitor.designation,
      photo: visitor.photo,
      id_type: visitor.id_type,
      id_number: visitor.id_number,
      id_number_masked: maskedId,
      country: visitor.country || 'India',
      state: visitor.state,
      city: visitor.city,
      area: visitor.area,
      address: visitor.address,
      pincode: visitor.pincode,
      default_department: visitor.department,
      last_person_met: visitor.person_to_meet,
      last_visit_date: visitor.created_at
    }
  }, 'Repeat visitor profile retrieved.'));
});

/**
 * 4. Register Visitor (Comprehensive Multi-Section Form)
 */
const registerVisitor = asyncHandler(async (req, res) => {
  const {
    // Section A: Personal Information
    visitor_name, mobile_number, alternate_mobile, email, gender, organization,
    designation, photo, id_type, id_number,
    // Section B: Address Information
    country, state, city, area, address, pincode,
    // Section C: Visit Information
    visit_type, purpose_of_visit, department, person_to_meet, host_employee_id,
    reporting_manager, appointment_type, appointment_date, expected_arrival,
    expected_duration, number_of_visitors, visit_description, special_instructions,
    remarks, check_in_now, require_approval
  } = req.body;

  if (!visitor_name || !person_to_meet) {
    throw new ApiError(400, 'Visitor Name and Person to Meet are mandatory fields.');
  }

  // Blacklist check
  if (mobile_number) {
    const [blacklistCheck] = await req.tenantDb.query(`
      SELECT is_blacklisted, blacklist_reason FROM visitors 
      WHERE mobile_number = :mobile AND is_blacklisted = 1 AND deleted_at IS NULL LIMIT 1
    `, { replacements: { mobile: mobile_number }, type: QueryTypes.SELECT });

    if (blacklistCheck && blacklistCheck.is_blacklisted) {
      throw new ApiError(403, `Visitor is BLACKLISTED. Reason: ${blacklistCheck.blacklist_reason || 'Security Policy'}. Entry restricted.`);
    }
  }

  const id = crypto.randomUUID();
  const currentYear = new Date().getFullYear();
  const visitor_code = `VIS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || null;
  const performerName = req.user?.employee?.first_name || req.user?.name || req.user?.email || 'Reception Desk';

  // Determine initial statuses
  let initialVisitorStatus = 'Expected';
  let initialMeetingStatus = 'Pending Approval';
  let checkInTime = null;
  let pass_number = null;
  let passQrToken = null;
  let passQrDataUrl = null;

  if (check_in_now) {
    initialVisitorStatus = 'Checked In';
    initialMeetingStatus = 'Waiting';
    checkInTime = new Date();
    pass_number = `PASS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  } else if (require_approval) {
    initialVisitorStatus = 'Pending Approval';
    initialMeetingStatus = 'Pending Approval';
  }

  await req.tenantDb.query(`
    INSERT INTO visitors (
      id, visitor_code, visitor_name, mobile_number, alternate_mobile, email, gender,
      organization, designation, photo, id_type, id_number,
      country, state, city, area, address, pincode,
      visit_type, purpose_of_visit, department, person_to_meet, host_employee_id,
      reporting_manager, appointment_type, appointment_date, expected_arrival,
      expected_duration, number_of_visitors, visit_description, special_instructions,
      remarks, check_in_time, visitor_status, meeting_status, pass_number,
      branch_id, branch, created_by, created_at, updated_at
    ) VALUES (
      :id, :visitor_code, :visitor_name, :mobile_number, :alternate_mobile, :email, :gender,
      :organization, :designation, :photo, :id_type, :id_number,
      :country, :state, :city, :area, :address, :pincode,
      :visit_type, :purpose_of_visit, :department, :person_to_meet, :host_employee_id,
      :reporting_manager, :appointment_type, :appointment_date, :expected_arrival,
      :expected_duration, :number_of_visitors, :visit_description, :special_instructions,
      :remarks, :checkInTime, :initialVisitorStatus, :initialMeetingStatus, :pass_number,
      :branchId, :branch, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id,
      visitor_code,
      visitor_name,
      mobile_number: mobile_number || null,
      alternate_mobile: alternate_mobile || null,
      email: email || null,
      gender: gender || 'Other',
      organization: organization || 'Guest / Independent',
      designation: designation || null,
      photo: photo || null,
      id_type: id_type || 'Aadhaar',
      id_number: id_number || null,
      country: country || 'India',
      state: state || null,
      city: city || null,
      area: area || null,
      address: address || null,
      pincode: pincode || null,
      visit_type: visit_type || 'Official',
      purpose_of_visit: purpose_of_visit || 'Business Meeting',
      department: department || null,
      person_to_meet,
      host_employee_id: host_employee_id || null,
      reporting_manager: reporting_manager || null,
      appointment_type: appointment_type || (check_in_now ? 'Walk-in' : 'Scheduled'),
      appointment_date: appointment_date || new Date().toISOString().split('T')[0],
      expected_arrival: expected_arrival || new Date(),
      expected_duration: parseInt(expected_duration, 10) || 60,
      number_of_visitors: parseInt(number_of_visitors, 10) || 1,
      visit_description: visit_description || null,
      special_instructions: special_instructions || null,
      remarks: remarks || null,
      checkInTime,
      initialVisitorStatus,
      initialMeetingStatus,
      pass_number,
      branchId,
      branch,
      createdBy: performerName
    }
  });

  // If immediate check-in: create Visitor Pass record and QR code
  if (check_in_now && pass_number) {
    const passId = crypto.randomUUID();
    const durationHours = Math.ceil((parseInt(expected_duration, 10) || 60) / 60) + 4; // Buffer
    const expiry_time = new Date(Date.now() + durationHours * 60 * 60 * 1000);

    const tokenPayload = {
      passId,
      passNumber: pass_number,
      visitorId: id,
      exp: expiry_time.getTime(),
      nonce: crypto.randomBytes(8).toString('hex')
    };
    const secretKey = process.env.ACCESS_TOKEN_SECRET || 'secure_hrms_visitor_secret_key_123';
    const rawPayload = JSON.stringify(tokenPayload);
    const signature = crypto.createHmac('sha256', secretKey).update(rawPayload).digest('hex');
    passQrToken = Buffer.from(JSON.stringify({ p: rawPayload, s: signature })).toString('base64url');

    passQrDataUrl = await QRCode.toDataURL(passQrToken, {
      width: 250,
      margin: 2,
      color: { dark: '#1e293b', light: '#ffffff' }
    });

    await req.tenantDb.query(`
      INSERT INTO visitor_passes (
        id, pass_number, visitor_id, visitor_name, visitor_organization,
        visitor_photo, person_to_meet, department, branch_id, branch,
        visit_date, entry_time, expiry_time, qr_code_token, pass_status, created_at, updated_at
      ) VALUES (
        :passId, :pass_number, :visitorId, :visitorName, :org,
        :photo, :personToMeet, :dept, :branchId, :branch,
        CURDATE(), :entry_time, :expiry_time, :qr_code_token, 'Active', NOW(), NOW()
      )
    `, {
      replacements: {
        passId, pass_number, visitorId: id, visitorName: visitor_name,
        org: organization || 'Guest', photo: photo || null,
        personToMeet: person_to_meet, dept: department || null,
        branchId, branch, entry_time: checkInTime, expiry_time, qr_code_token: passQrToken
      }
    }).catch(err => console.error('Error inserting pass on registration:', err.message));
  }

  // Audit Log
  await logVisitorAction(req.tenantDb, {
    visitorId: id,
    visitorCode: visitor_code,
    passNumber: pass_number,
    action: 'REGISTER',
    performedBy: performerName,
    details: { visitor_name, organization, person_to_meet, status: initialVisitorStatus }
  });

  // Notify Host Employee
  if (host_employee_id || person_to_meet) {
    await notifyHostEmployee(req.tenantDb, {
      visitorId: id,
      visitorName: visitor_name,
      hostId: host_employee_id,
      hostName: person_to_meet,
      title: initialVisitorStatus === 'Checked In' ? `Visitor Arrived: ${visitor_name}` : `Visit Approval Request: ${visitor_name}`,
      message: `${visitor_name} from ${organization || 'Guest'} has arrived at reception for ${purpose_of_visit || 'Meeting'}.`,
      type: initialVisitorStatus === 'Checked In' ? 'VISITOR_ARRIVED' : 'VISIT_REQUEST'
    });
  }

  const [createdRecord] = await req.tenantDb.query("SELECT * FROM visitors WHERE id = ? LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });

  return res.status(201).json(new ApiResponse(201, {
    ...createdRecord,
    qrCodeToken: passQrToken,
    qrCodeDataUrl: passQrDataUrl
  }, 'Visitor registered successfully.'));
});

/**
 * 5. Visitor Check-In
 * Generates unique Visitor Pass Number, QR Token, server timestamp
 */
const checkInVisitor = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [visitor] = await req.tenantDb.query("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  if (!visitor) {
    throw new ApiError(404, 'Visitor record not found.');
  }

  if (visitor.visitor_status === 'Checked In') {
    throw new ApiError(400, 'Visitor is already checked in.');
  }

  const checkInTime = new Date();
  const currentYear = new Date().getFullYear();
  const pass_number = visitor.pass_number || `PASS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const performerName = req.user?.employee?.first_name || req.user?.name || req.user?.email || 'Reception Desk';

  // Generate QR Token & Pass
  const passId = crypto.randomUUID();
  const durationHours = Math.ceil((parseInt(visitor.expected_duration, 10) || 60) / 60) + 4;
  const expiry_time = new Date(Date.now() + durationHours * 60 * 60 * 1000);

  const tokenPayload = {
    passId,
    passNumber: pass_number,
    visitorId: visitor.id,
    exp: expiry_time.getTime(),
    nonce: crypto.randomBytes(8).toString('hex')
  };
  const secretKey = process.env.ACCESS_TOKEN_SECRET || 'secure_hrms_visitor_secret_key_123';
  const rawPayload = JSON.stringify(tokenPayload);
  const signature = crypto.createHmac('sha256', secretKey).update(rawPayload).digest('hex');
  const qr_code_token = Buffer.from(JSON.stringify({ p: rawPayload, s: signature })).toString('base64url');

  const qr_code_data_url = await QRCode.toDataURL(qr_code_token, {
    width: 250,
    margin: 2,
    color: { dark: '#1e293b', light: '#ffffff' }
  });

  await req.tenantDb.query(`
    UPDATE visitors 
    SET visitor_status = 'Checked In', 
        meeting_status = 'Waiting',
        check_in_time = :checkInTime, 
        pass_number = :pass_number,
        updated_at = NOW()
    WHERE id = :id
  `, { replacements: { checkInTime, pass_number, id } });

  // Insert or Update Visitor Pass
  await req.tenantDb.query(`
    INSERT INTO visitor_passes (
      id, pass_number, visitor_id, visitor_name, visitor_organization,
      visitor_photo, person_to_meet, department, branch_id, branch,
      visit_date, entry_time, expiry_time, qr_code_token, pass_status, created_at, updated_at
    ) VALUES (
      :passId, :pass_number, :visitorId, :visitorName, :org,
      :photo, :personToMeet, :dept, :branchId, :branch,
      CURDATE(), :entry_time, :expiry_time, :qr_code_token, 'Active', NOW(), NOW()
    )
    ON DUPLICATE KEY UPDATE 
      pass_status = 'Active', entry_time = :entry_time, expiry_time = :expiry_time, qr_code_token = :qr_code_token, updated_at = NOW()
  `, {
    replacements: {
      passId, pass_number, visitorId: visitor.id, visitorName: visitor.visitor_name,
      org: visitor.organization || 'Guest', photo: visitor.photo || null,
      personToMeet: visitor.person_to_meet, dept: visitor.department || null,
      branchId: visitor.branch_id || null, branch: visitor.branch || null,
      entry_time: checkInTime, expiry_time, qr_code_token
    }
  });

  // Audit Log
  await logVisitorAction(req.tenantDb, {
    visitorId: visitor.id,
    visitorCode: visitor.visitor_code,
    passNumber: pass_number,
    action: 'CHECK_IN',
    performedBy: performerName,
    details: { visitor_name: visitor.visitor_name, check_in_time: checkInTime, pass_number }
  });

  // Notify Host
  await notifyHostEmployee(req.tenantDb, {
    visitorId: visitor.id,
    visitorName: visitor.visitor_name,
    hostId: visitor.host_employee_id,
    hostName: visitor.person_to_meet,
    title: `Visitor Checked In: ${visitor.visitor_name}`,
    message: `${visitor.visitor_name} from ${visitor.organization || 'Guest'} has checked in and is waiting at reception.`,
    type: 'VISITOR_CHECKED_IN'
  });

  return res.status(200).json(new ApiResponse(200, {
    id,
    status: 'Checked In',
    meeting_status: 'Waiting',
    check_in_time: checkInTime,
    pass_number,
    qrCodeToken: qr_code_token,
    qrCodeDataUrl: qr_code_data_url
  }, 'Visitor checked in successfully.'));
});

/**
 * 6. Visitor Check-Out
 * Server timestamp, duration calculation in minutes, exit remarks
 */
const checkOutVisitor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { exit_remarks } = req.body;

  const [visitor] = await req.tenantDb.query("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  if (!visitor) {
    throw new ApiError(404, 'Visitor record not found.');
  }

  if (visitor.visitor_status === 'Checked Out') {
    throw new ApiError(400, 'Visitor has already checked out.');
  }

  const checkOutTime = new Date();
  let durationMins = 0;
  if (visitor.check_in_time) {
    const diffMs = checkOutTime.getTime() - new Date(visitor.check_in_time).getTime();
    durationMins = Math.max(1, Math.round(diffMs / (1000 * 60)));
  }

  const performerName = req.user?.employee?.first_name || req.user?.name || req.user?.email || 'Reception Desk';

  await req.tenantDb.query(`
    UPDATE visitors 
    SET visitor_status = 'Checked Out', 
        meeting_status = 'Checked Out',
        check_out_time = :checkOutTime, 
        visit_duration_minutes = :durationMins,
        exit_remarks = :exitRemarks,
        updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      checkOutTime,
      durationMins,
      exitRemarks: exit_remarks || 'Normal departure via front desk',
      id
    }
  });

  // Mark active pass as Completed
  await req.tenantDb.query(`
    UPDATE visitor_passes 
    SET pass_status = 'Completed', updated_at = NOW()
    WHERE visitor_id = :id AND pass_status = 'Active'
  `, { replacements: { id } }).catch(() => {});

  // Audit Log
  await logVisitorAction(req.tenantDb, {
    visitorId: visitor.id,
    visitorCode: visitor.visitor_code,
    passNumber: visitor.pass_number,
    action: 'CHECK_OUT',
    performedBy: performerName,
    details: { durationMinutes: durationMins, exit_remarks }
  });

  return res.status(200).json(new ApiResponse(200, {
    id,
    status: 'Checked Out',
    meeting_status: 'Checked Out',
    check_out_time: checkOutTime,
    visit_duration_minutes: durationMins
  }, 'Visitor checked out successfully. Duration recorded.'));
});

/**
 * 7. Meeting Status Workflow Transition
 * Pending Approval -> Approved / Rejected -> Waiting -> Meeting In Progress -> Meeting Completed -> Checked Out
 */
const updateMeetingStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { meeting_status, remarks } = req.body;

  const validStatuses = [
    'Pending Approval', 'Approved', 'Rejected', 'Waiting',
    'Meeting In Progress', 'Meeting Completed', 'Checked Out', 'Cancelled'
  ];

  if (!meeting_status || !validStatuses.includes(meeting_status)) {
    throw new ApiError(400, `Invalid meeting status. Must be one of: ${validStatuses.join(', ')}`);
  }

  const [visitor] = await req.tenantDb.query("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  if (!visitor) {
    throw new ApiError(404, 'Visitor record not found.');
  }

  let extraSql = '';
  if (meeting_status === 'Rejected') {
    extraSql = `, visitor_status = 'Rejected'`;
  } else if (meeting_status === 'Approved' && visitor.visitor_status === 'Pending Approval') {
    extraSql = `, visitor_status = 'Approved'`;
  }

  await req.tenantDb.query(`
    UPDATE visitors 
    SET meeting_status = :meeting_status, 
        remarks = COALESCE(:remarks, remarks),
        updated_at = NOW()
        ${extraSql}
    WHERE id = :id
  `, { replacements: { id, meeting_status, remarks: remarks || null } });

  const performerName = req.user?.employee?.first_name || req.user?.name || req.user?.email || 'Front Desk';

  await logVisitorAction(req.tenantDb, {
    visitorId: visitor.id,
    visitorCode: visitor.visitor_code,
    action: `STATUS_${meeting_status.toUpperCase().replace(/\s+/g, '_')}`,
    performedBy: performerName,
    details: { oldStatus: visitor.meeting_status, newStatus: meeting_status, remarks }
  });

  return res.status(200).json(new ApiResponse(200, { id, meeting_status }, `Meeting status updated to ${meeting_status}.`));
});

/**
 * 8. Host Employee Approval / Rejection
 */
const approveVisitor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;

  await req.tenantDb.query(`
    UPDATE visitors 
    SET visitor_status = 'Approved', meeting_status = 'Approved', remarks = COALESCE(:remarks, remarks), updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, remarks: remarks || 'Approved by host' } });

  await logVisitorAction(req.tenantDb, {
    visitorId: id,
    action: 'APPROVE',
    performedBy: req.user?.name || 'Host Employee',
    details: { remarks }
  });

  return res.status(200).json(new ApiResponse(200, { id, status: 'Approved', meeting_status: 'Approved' }, 'Visitor visit approved successfully.'));
});

const rejectVisitor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;

  await req.tenantDb.query(`
    UPDATE visitors 
    SET visitor_status = 'Rejected', meeting_status = 'Rejected', remarks = COALESCE(:remarks, remarks), updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, remarks: remarks || 'Visit request rejected' } });

  await logVisitorAction(req.tenantDb, {
    visitorId: id,
    action: 'REJECT',
    performedBy: req.user?.name || 'Host Employee',
    details: { remarks }
  });

  return res.status(200).json(new ApiResponse(200, { id, status: 'Rejected', meeting_status: 'Rejected' }, 'Visitor visit rejected.'));
});

/**
 * 9. Update Visitor Details & Cancel Appointment
 */
const updateVisitor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    visitor_name, mobile_number, email, organization, designation,
    department, person_to_meet, purpose_of_visit, remarks, expected_duration,
    branch, branch_id, visitor_category, visitor_status
  } = req.body;

  let resolvedBranchId = branch_id || null;
  if (!resolvedBranchId && branch) {
    const [bRow] = await req.tenantDb.query(
      "SELECT id FROM branches WHERE branch_name = :branch AND deleted_at IS NULL LIMIT 1",
      { replacements: { branch }, type: QueryTypes.SELECT }
    ).catch(() => []);
    if (bRow?.id) resolvedBranchId = bRow.id;
  }

  let extraTimeSql = '';
  if (visitor_status && ['Checked In', 'Inside'].includes(visitor_status)) {
    extraTimeSql = `, check_in_time = COALESCE(check_in_time, NOW()), check_out_time = NULL`;
  } else if (visitor_status === 'Checked Out') {
    extraTimeSql = `, check_in_time = COALESCE(check_in_time, NOW()), check_out_time = COALESCE(check_out_time, NOW())`;
  }

  await req.tenantDb.query(`
    UPDATE visitors 
    SET visitor_name = COALESCE(:visitor_name, visitor_name),
        mobile_number = COALESCE(:mobile_number, mobile_number),
        email = COALESCE(:email, email),
        organization = COALESCE(:organization, organization),
        designation = COALESCE(:designation, designation),
        department = COALESCE(:department, department),
        person_to_meet = COALESCE(:person_to_meet, person_to_meet),
        purpose_of_visit = COALESCE(:purpose_of_visit, purpose_of_visit),
        remarks = COALESCE(:remarks, remarks),
        expected_duration = COALESCE(:expected_duration, expected_duration),
        branch = COALESCE(:branch, branch),
        branch_id = COALESCE(:branch_id, branch_id),
        visitor_category = COALESCE(:visitor_category, visitor_category),
        visitor_status = COALESCE(:visitor_status, visitor_status)
        ${extraTimeSql},
        updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      visitor_name: visitor_name || null,
      mobile_number: mobile_number || null,
      email: email || null,
      organization: organization || null,
      designation: designation || null,
      department: department || null,
      person_to_meet: person_to_meet || null,
      purpose_of_visit: purpose_of_visit || null,
      remarks: remarks || null,
      expected_duration: expected_duration ? parseInt(expected_duration, 10) : null,
      branch: branch || null,
      branch_id: resolvedBranchId || null,
      visitor_category: visitor_category || null,
      visitor_status: visitor_status || null
    }
  });

  const [updated] = await req.tenantDb.query("SELECT * FROM visitors WHERE id = ? LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  if (updated) {
    await logVisitorAction(req.tenantDb, {
      visitorId: updated.id,
      visitorCode: updated.visitor_code,
      passNumber: updated.pass_number,
      action: 'Record Updated / Corrected',
      performedBy: req.user?.email || 'Receptionist',
      performerRole: req.user?.role || 'Receptionist',
      details: { visitor_status, branch, department, person_to_meet }
    });
  }
  return res.status(200).json(new ApiResponse(200, updated, 'Visitor details updated successfully.'));
});

const cancelVisitor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  await req.tenantDb.query(`
    UPDATE visitors 
    SET visitor_status = 'Cancelled', meeting_status = 'Cancelled', remarks = COALESCE(:reason, remarks), updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, reason: reason || 'Cancelled by front desk' } });

  await logVisitorAction(req.tenantDb, {
    visitorId: id,
    action: 'CANCEL_VISIT',
    performedBy: req.user?.name || 'Receptionist',
    details: { reason }
  });

  return res.status(200).json(new ApiResponse(200, { id, status: 'Cancelled' }, 'Visit cancelled successfully.'));
});

/**
 * 10. Visitor Pass Generation with Secure QR Code
 */
const generateVisitorPass = asyncHandler(async (req, res) => {
  const { visitor_id, duration_hours = 8 } = req.body;

  if (!visitor_id) {
    throw new ApiError(400, 'visitor_id is required.');
  }

  const [visitor] = await req.tenantDb.query("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL LIMIT 1", { replacements: [visitor_id], type: QueryTypes.SELECT });
  if (!visitor) {
    throw new ApiError(404, 'Visitor record not found.');
  }

  const passId = crypto.randomUUID();
  const currentYear = new Date().getFullYear();
  const pass_number = visitor.pass_number || `PASS-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const visit_date = new Date().toISOString().split('T')[0];
  const entry_time = visitor.check_in_time || new Date();
  
  const expiry_time = new Date(Date.now() + (duration_hours * 60 * 60 * 1000));

  // Secure Opaque QR Token
  const tokenPayload = {
    passId,
    passNumber: pass_number,
    visitorId: visitor.id,
    exp: expiry_time.getTime(),
    nonce: crypto.randomBytes(8).toString('hex')
  };
  const secretKey = process.env.ACCESS_TOKEN_SECRET || 'secure_hrms_visitor_secret_key_123';
  const rawPayload = JSON.stringify(tokenPayload);
  const signature = crypto.createHmac('sha256', secretKey).update(rawPayload).digest('hex');
  const qr_code_token = Buffer.from(JSON.stringify({ p: rawPayload, s: signature })).toString('base64url');

  // Generate QR Code Data URL
  const qr_code_data_url = await QRCode.toDataURL(qr_code_token, {
    width: 250,
    margin: 2,
    color: { dark: '#1e293b', light: '#ffffff' }
  });

  await req.tenantDb.query(`
    INSERT INTO visitor_passes (
      id, pass_number, visitor_id, visitor_name, visitor_organization,
      visitor_photo, person_to_meet, department, branch_id, branch,
      visit_date, entry_time, expiry_time, qr_code_token, pass_status, created_at, updated_at
    ) VALUES (
      :passId, :pass_number, :visitorId, :visitorName, :org,
      :photo, :personToMeet, :dept, :branchId, :branch,
      :visit_date, :entry_time, :expiry_time, :qr_code_token, 'Active', NOW(), NOW()
    )
    ON DUPLICATE KEY UPDATE 
      pass_status = 'Active', entry_time = :entry_time, expiry_time = :expiry_time, qr_code_token = :qr_code_token, updated_at = NOW()
  `, {
    replacements: {
      passId, pass_number, visitorId: visitor.id, visitorName: visitor.visitor_name,
      org: visitor.organization || 'Guest', photo: visitor.photo || null,
      personToMeet: visitor.person_to_meet, dept: visitor.department || null,
      branchId: visitor.branch_id || null, branch: visitor.branch || null,
      visit_date, entry_time, expiry_time, qr_code_token
    }
  });

  // Ensure visitor table has the pass_number saved
  await req.tenantDb.query("UPDATE visitors SET pass_number = ? WHERE id = ?", { replacements: [pass_number, visitor.id] });

  return res.status(201).json(new ApiResponse(201, {
    passId,
    passNumber: pass_number,
    visitorId: visitor.id,
    visitorName: visitor.visitor_name,
    organization: visitor.organization,
    personToMeet: visitor.person_to_meet,
    department: visitor.department,
    branch: visitor.branch,
    visitDate: visit_date,
    entryTime: entry_time,
    expiryTime: expiry_time,
    qrCodeToken: qr_code_token,
    qrCodeDataUrl: qr_code_data_url,
    passStatus: 'Active'
  }, 'Visitor Pass generated successfully.'));
});

/**
 * List Visitor Passes
 */
const getVisitorPasses = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { status, search } = req.query;

  let sql = `SELECT * FROM visitor_passes WHERE deleted_at IS NULL ${branchFilter.sql}`;
  const replacements = { ...branchFilter.replacements };

  if (status && status !== 'ALL') {
    sql += ` AND pass_status = :status`;
    replacements.status = status;
  }
  if (search) {
    sql += ` AND (LOWER(visitor_name) LIKE :search OR LOWER(pass_number) LIKE :search OR LOWER(person_to_meet) LIKE :search)`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY created_at DESC`;

  const passes = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, passes, 'Visitor passes retrieved.'));
});

/**
 * Verify Visitor Pass
 */
const verifyVisitorPass = asyncHandler(async (req, res) => {
  const { token } = req.params;
  if (!token) {
    throw new ApiError(400, 'Pass token missing.');
  }

  let parsed = null;
  try {
    const rawJson = Buffer.from(token, 'base64url').toString('utf8');
    parsed = JSON.parse(rawJson);
  } catch (e) {
    throw new ApiError(400, 'Invalid QR code token format.');
  }

  const secretKey = process.env.ACCESS_TOKEN_SECRET || 'secure_hrms_visitor_secret_key_123';
  const expectedSig = crypto.createHmac('sha256', secretKey).update(parsed.p).digest('hex');
  if (expectedSig !== parsed.s) {
    throw new ApiError(401, 'Tampered or invalid visitor badge signature.');
  }

  const payload = JSON.parse(parsed.p);

  const [pass] = await req.tenantDb.query("SELECT * FROM visitor_passes WHERE id = ? LIMIT 1", { replacements: [payload.passId], type: QueryTypes.SELECT });
  if (!pass) {
    throw new ApiError(404, 'Visitor pass record not found.');
  }

  if (pass.pass_status === 'Revoked') {
    return res.status(403).json(new ApiResponse(403, { valid: false, reason: 'REVOKED', revocationReason: pass.revocation_reason }, 'Visitor pass has been revoked.'));
  }

  const now = new Date();
  if (new Date(pass.expiry_time) < now || pass.pass_status === 'Expired') {
    await req.tenantDb.query("UPDATE visitor_passes SET pass_status = 'Expired' WHERE id = ?", { replacements: [pass.id] }).catch(() => {});
    return res.status(403).json(new ApiResponse(403, { valid: false, reason: 'EXPIRED', expiryTime: pass.expiry_time }, 'Visitor pass has expired.'));
  }

  return res.status(200).json(new ApiResponse(200, {
    valid: true,
    passNumber: pass.pass_number,
    visitorName: pass.visitor_name,
    organization: pass.visitor_organization,
    personToMeet: pass.person_to_meet,
    department: pass.department,
    branch: pass.branch,
    visitDate: pass.visit_date,
    expiryTime: pass.expiry_time,
    passStatus: pass.pass_status
  }, 'Visitor pass verified as valid.'));
});

/**
 * Revoke Visitor Pass
 */
const revokeVisitorPass = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  await req.tenantDb.query(`
    UPDATE visitor_passes 
    SET pass_status = 'Revoked', revocation_reason = :reason, updated_at = NOW() 
    WHERE id = :id OR pass_number = :id
  `, { replacements: { id, reason: reason || 'Revoked by front desk security' } });

  return res.status(200).json(new ApiResponse(200, { id, status: 'Revoked' }, 'Visitor pass revoked successfully.'));
});

/**
 * 11. Dedicated Visitor Appointments Management
 */
const getAppointments = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { status, search, date, department } = req.query;

  let sql = `SELECT * FROM visitor_appointments WHERE deleted_at IS NULL ${branchFilter.sql}`;
  const replacements = { ...branchFilter.replacements };

  if (status && status !== 'ALL') {
    sql += ` AND status = :status`;
    replacements.status = status;
  }
  if (date) {
    sql += ` AND appointment_date = :date`;
    replacements.date = date;
  }
  if (department && department !== 'ALL') {
    sql += ` AND department = :department`;
    replacements.department = department;
  }
  if (search) {
    sql += ` AND (LOWER(visitor_name) LIKE :search OR LOWER(appointment_code) LIKE :search OR LOWER(organization) LIKE :search OR LOWER(host_employee_name) LIKE :search)`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY appointment_date ASC, appointment_time ASC`;

  const appointments = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, appointments, 'Appointments retrieved successfully.'));
});

const createAppointment = asyncHandler(async (req, res) => {
  const {
    visitor_name, mobile_number, email, organization, host_employee_id,
    host_employee_name, person_to_meet, department, appointment_date, appointment_time, start_time,
    expected_duration = 60, purpose, meeting_purpose, notes
  } = req.body;

  const resolvedHostName = host_employee_name || person_to_meet;
  const resolvedApptTime = appointment_time || start_time;
  const resolvedPurpose = purpose || meeting_purpose || 'Business Meeting';

  if (!visitor_name || !resolvedHostName || !appointment_date || !resolvedApptTime) {
    throw new ApiError(400, 'Visitor name, host employee, appointment date and time are required.');
  }

  const id = crypto.randomUUID();
  const currentYear = new Date().getFullYear();
  const appointment_code = `APT-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;
  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || null;
  const createdBy = req.user?.name || req.user?.email || 'Receptionist';

  await req.tenantDb.query(`
    INSERT INTO visitor_appointments (
      id, appointment_code, visitor_name, mobile_number, email, organization,
      host_employee_id, host_employee_name, department, branch_id, branch,
      appointment_date, appointment_time, expected_duration, purpose, status,
      notes, created_by, created_at, updated_at
    ) VALUES (
      :id, :appointment_code, :visitor_name, :mobile_number, :email, :organization,
      :host_employee_id, :host_employee_name, :department, :branchId, :branch,
      :appointment_date, :appointment_time, :expected_duration, :purpose, 'Scheduled',
      :notes, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id, appointment_code, visitor_name, mobile_number: mobile_number || null,
      email: email || null, organization: organization || 'Guest',
      host_employee_id: host_employee_id || null, host_employee_name: resolvedHostName,
      department: department || null, branchId, branch,
      appointment_date, appointment_time: resolvedApptTime, expected_duration: parseInt(expected_duration, 10) || 60,
      purpose: resolvedPurpose, notes: notes || null, createdBy
    }
  });

  // Notify host
  await notifyHostEmployee(req.tenantDb, {
    visitorId: null,
    visitorName: visitor_name,
    hostId: host_employee_id,
    hostName: resolvedHostName,
    title: `New Appointment Scheduled: ${visitor_name}`,
    message: `Appointment scheduled for ${appointment_date} at ${appointment_time} regarding ${purpose || 'Meeting'}.`,
    type: 'APPOINTMENT_SCHEDULED'
  });

  const [created] = await req.tenantDb.query("SELECT * FROM visitor_appointments WHERE id = ? LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  return res.status(201).json(new ApiResponse(201, created, 'Appointment scheduled successfully.'));
});

const rescheduleAppointment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { appointment_date, appointment_time, notes } = req.body;

  if (!appointment_date || !appointment_time) {
    throw new ApiError(400, 'New appointment date and time are required.');
  }

  await req.tenantDb.query(`
    UPDATE visitor_appointments 
    SET appointment_date = :appointment_date, 
        appointment_time = :appointment_time, 
        notes = CONCAT(COALESCE(notes, ''), ' [Rescheduled to ', :appointment_date, ' ', :appointment_time, ']'),
        status = 'Scheduled',
        updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, appointment_date, appointment_time } });

  return res.status(200).json(new ApiResponse(200, { id, status: 'Scheduled', appointment_date, appointment_time }, 'Appointment rescheduled successfully.'));
});

const cancelAppointment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  await req.tenantDb.query(`
    UPDATE visitor_appointments 
    SET status = 'Cancelled', notes = CONCAT(COALESCE(notes, ''), ' [Cancellation reason: ', :reason, ']'), updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, reason: reason || 'Cancelled by front desk' } });

  return res.status(200).json(new ApiResponse(200, { id, status: 'Cancelled' }, 'Appointment cancelled successfully.'));
});

/**
 * 12. Emergency Evacuation Headcount Roster
 * One-click real-time list of all visitors currently inside premises
 */
const getEmergencyEvacuationList = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);

  const visitors = await req.tenantDb.query(`
    SELECT id, visitor_code, pass_number, visitor_name, mobile_number, organization,
           photo, person_to_meet, department, branch, check_in_time, expected_duration,
           TIMESTAMPDIFF(MINUTE, check_in_time, NOW()) as inside_duration_mins,
           CASE 
             WHEN expected_duration > 0 AND TIMESTAMPDIFF(MINUTE, check_in_time, NOW()) > expected_duration THEN 1
             ELSE 0
           END as is_overstay
    FROM visitors
    WHERE visitor_status = 'Checked In' AND check_in_time IS NOT NULL AND check_out_time IS NULL AND deleted_at IS NULL ${branchFilter.sql}
    ORDER BY check_in_time ASC
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, {
    totalHeadcount: visitors.length,
    timestamp: new Date(),
    branch: branchFilter.branchName || 'All Branches',
    visitors
  }, 'Emergency evacuation headcount retrieved successfully.'));
});

/**
 * 13. Front Desk Daily & Monthly Reports Analytics
 */
const getDailyReportAnalytics = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { dateFilter, startDate, endDate, date, customMonth, month } = req.query;
  const targetMonth = customMonth || (dateFilter === 'custom_month' ? month : null);
  const targetDate = date || startDate || new Date().toISOString().split('T')[0];
  const replacements = { targetDate, ...branchFilter.replacements };

  let dateCondition = "DATE(COALESCE(vv.check_in_at, vv.created_at)) = :targetDate";
  if (targetMonth && targetMonth.includes('-')) {
    const [y, m] = targetMonth.split('-');
    replacements.yearNum = parseInt(y, 10);
    replacements.monthNum = parseInt(m, 10);
    dateCondition = "YEAR(COALESCE(vv.check_in_at, vv.created_at)) = :yearNum AND MONTH(COALESCE(vv.check_in_at, vv.created_at)) = :monthNum";
  } else if (dateFilter === 'yesterday') {
    dateCondition = "DATE(COALESCE(vv.check_in_at, vv.created_at)) = SUBDATE(CURDATE(), 1)";
  } else if (dateFilter === 'this_week') {
    dateCondition = "YEARWEEK(COALESCE(vv.check_in_at, vv.created_at), 1) = YEARWEEK(CURDATE(), 1)";
  } else if (dateFilter === 'this_month') {
    dateCondition = "YEAR(COALESCE(vv.check_in_at, vv.created_at)) = YEAR(CURDATE()) AND MONTH(COALESCE(vv.check_in_at, vv.created_at)) = MONTH(CURDATE())";
  } else if (dateFilter === 'previous_month') {
    dateCondition = "COALESCE(vv.check_in_at, vv.created_at) >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH) AND COALESCE(vv.check_in_at, vv.created_at) < DATE_FORMAT(CURDATE(), '%Y-%m-01')";
  } else if (startDate && endDate) {
    dateCondition = "DATE(COALESCE(vv.check_in_at, vv.created_at)) BETWEEN :startDate AND :endDate";
    replacements.startDate = startDate;
    replacements.endDate = endDate;
  } else if (startDate) {
    dateCondition = "DATE(COALESCE(vv.check_in_at, vv.created_at)) = :startDate";
    replacements.startDate = startDate;
  }

  // 0. Tabular records for report table display
  const records = await req.tenantDb.query(`
    SELECT 
      vv.visit_code,
      vv.visitor_name,
      vv.mobile_number,
      vv.company_name,
      vv.person_to_meet,
      vv.department,
      vv.visit_purpose,
      COALESCE(DATE_FORMAT(vv.check_in_at, '%H:%i'), '—') as check_in_time,
      COALESCE(DATE_FORMAT(vv.check_out_at, '%H:%i'), '—') as check_out_time,
      CASE WHEN vv.total_duration_minutes > 0 THEN CONCAT(vv.total_duration_minutes, ' mins') ELSE '—' END as duration,
      vv.visit_status as status,
      vv.pass_number
    FROM visitor_visits vv
    WHERE vv.deleted_at IS NULL AND ${dateCondition}
    ORDER BY vv.created_at DESC, vv.check_in_at DESC
  `, { replacements, type: QueryTypes.SELECT });

  // 1. Hourly traffic distribution
  const hourlyTraffic = await req.tenantDb.query(`
    SELECT HOUR(check_in_time) as hour_of_day, COUNT(*) as visitor_count
    FROM visitors
    WHERE DATE(check_in_time) = :targetDate AND check_in_time IS NOT NULL AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY HOUR(check_in_time)
    ORDER BY hour_of_day ASC
  `, { replacements: { targetDate, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  // 2. Department-wise breakdown
  const departmentBreakdown = await req.tenantDb.query(`
    SELECT COALESCE(department, 'General') as department, COUNT(*) as count
    FROM visitors
    WHERE (DATE(created_at) = :targetDate OR DATE(check_in_time) = :targetDate) AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY department
    ORDER BY count DESC
  `, { replacements: { targetDate, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  // 3. Purpose breakdown
  const purposeBreakdown = await req.tenantDb.query(`
    SELECT COALESCE(visit_type, purpose_of_visit, 'Other') as purpose, COUNT(*) as count
    FROM visitors
    WHERE (DATE(created_at) = :targetDate OR DATE(check_in_time) = :targetDate) AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY purpose
    ORDER BY count DESC
  `, { replacements: { targetDate, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  // 4. Overstay visitors count
  const [overstayRes] = await req.tenantDb.query(`
    SELECT COUNT(*) as count FROM visitors
    WHERE visitor_status = 'Checked In' AND check_in_time IS NOT NULL AND check_out_time IS NULL 
      AND TIMESTAMPDIFF(MINUTE, check_in_time, NOW()) > COALESCE(expected_duration, 60)
      AND deleted_at IS NULL ${branchFilter.sql}
  `, { replacements: branchFilter.replacements, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, {
    targetDate,
    records,
    hourlyTraffic,
    departmentBreakdown,
    purposeBreakdown,
    overstayCount: overstayRes?.count || 0
  }, 'Daily report analytics retrieved.'));
});

const getMonthlyReportAnalytics = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const now = new Date();
  const { dateFilter, customMonth, month: qMonth, year: qYear } = req.query;
  const targetMonth = customMonth || (dateFilter === 'custom_month' ? qMonth : null);
  let year = qYear || now.getFullYear();
  let month = qMonth || (now.getMonth() + 1);

  if (targetMonth && targetMonth.includes('-')) {
    const [y, m] = targetMonth.split('-');
    year = parseInt(y, 10);
    month = parseInt(m, 10);
  } else if (dateFilter === 'previous_month') {
    month = month - 1;
    if (month < 1) {
      month = 12;
      year = year - 1;
    }
  }

  // 0. Tabular records for monthly view
  const records = await req.tenantDb.query(`
    SELECT 
      vv.visit_code,
      vv.visitor_name,
      vv.mobile_number,
      vv.company_name,
      vv.person_to_meet,
      vv.department,
      vv.visit_purpose,
      DATE_FORMAT(vv.created_at, '%Y-%m-%d') as visit_date,
      COALESCE(DATE_FORMAT(vv.check_in_at, '%H:%i'), '—') as check_in_time,
      COALESCE(DATE_FORMAT(vv.check_out_at, '%H:%i'), '—') as check_out_time,
      CASE WHEN vv.total_duration_minutes > 0 THEN CONCAT(vv.total_duration_minutes, ' mins') ELSE '—' END as duration,
      vv.visit_status as status
    FROM visitor_visits vv
    WHERE YEAR(COALESCE(vv.check_in_at, vv.created_at)) = :year AND MONTH(COALESCE(vv.check_in_at, vv.created_at)) = :month AND vv.deleted_at IS NULL
    ORDER BY vv.created_at DESC
  `, { replacements: { year, month }, type: QueryTypes.SELECT });

  // 1. Day-by-day visitor trends
  const dailyTrends = await req.tenantDb.query(`
    SELECT DAY(created_at) as day_of_month, DATE(created_at) as visit_date, COUNT(*) as visitor_count
    FROM visitors
    WHERE YEAR(created_at) = :year AND MONTH(created_at) = :month AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY DAY(created_at), DATE(created_at)
    ORDER BY day_of_month ASC
  `, { replacements: { year, month, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  // 2. Visit type distribution
  const visitTypes = await req.tenantDb.query(`
    SELECT COALESCE(visit_type, 'Official') as visit_type, COUNT(*) as count
    FROM visitors
    WHERE YEAR(created_at) = :year AND MONTH(created_at) = :month AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY visit_type
    ORDER BY count DESC
  `, { replacements: { year, month, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  // 3. Repeat vs New Visitors
  const [repeatStats] = await req.tenantDb.query(`
    SELECT 
      SUM(CASE WHEN visit_count > 1 THEN 1 ELSE 0 END) as repeat_visitors,
      SUM(CASE WHEN visit_count = 1 THEN 1 ELSE 0 END) as first_time_visitors
    FROM (
      SELECT mobile_number, COUNT(*) as visit_count 
      FROM visitors 
      WHERE YEAR(created_at) = :year AND MONTH(created_at) = :month AND mobile_number IS NOT NULL AND deleted_at IS NULL ${branchFilter.sql}
      GROUP BY mobile_number
    ) as sub
  `, { replacements: { year, month, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  // 4. Most Visited Hosts
  const topHosts = await req.tenantDb.query(`
    SELECT person_to_meet, COALESCE(department, 'General') as department, COUNT(*) as visits
    FROM visitors
    WHERE YEAR(created_at) = :year AND MONTH(created_at) = :month AND deleted_at IS NULL ${branchFilter.sql}
    GROUP BY person_to_meet, department
    ORDER BY visits DESC LIMIT 5
  `, { replacements: { year, month, ...branchFilter.replacements }, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, {
    year,
    month,
    records,
    dailyTrends,
    visitTypes,
    repeatStats: {
      repeat: repeatStats?.repeat_visitors || 0,
      firstTime: repeatStats?.first_time_visitors || 0
    },
    topHosts
  }, 'Monthly report analytics retrieved.'));
});

/**
 * 14. Visitor Audit Logs
 */
const getVisitorAuditLogs = asyncHandler(async (req, res) => {
  const { visitorId, action, search } = req.query;

  let sql = `SELECT * FROM visitor_logs WHERE 1=1`;
  const replacements = {};

  if (visitorId) {
    sql += ` AND visitor_id = :visitorId`;
    replacements.visitorId = visitorId;
  }
  if (action && action !== 'ALL') {
    sql += ` AND action = :action`;
    replacements.action = action;
  }
  if (search) {
    sql += ` AND (LOWER(visitor_code) LIKE :search OR LOWER(pass_number) LIKE :search OR LOWER(performed_by) LIKE :search)`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY created_at DESC LIMIT 100`;

  const logs = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, logs, 'Visitor logs retrieved.'));
});

/**
 * 15. Meeting Rooms Management
 */
const getMeetingRooms = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const rooms = await req.tenantDb.query(`
    SELECT * FROM meeting_rooms 
    WHERE deleted_at IS NULL ${branchFilter.sql}
    ORDER BY room_name ASC
  `, { replacements: { ...branchFilter.replacements }, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, rooms, 'Meeting rooms retrieved successfully.'));
});

const createMeetingRoom = asyncHandler(async (req, res) => {
  const { room_name, room_code, floor, capacity, facilities } = req.body;
  if (!room_name || !room_code) {
    throw new ApiError(400, 'Room name and room code are required.');
  }

  const id = crypto.randomUUID();
  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || null;

  await req.tenantDb.query(`
    INSERT INTO meeting_rooms (id, room_name, room_code, floor, capacity, branch_id, branch, facilities, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Available', NOW(), NOW())
  `, {
    replacements: [
      id, room_name, room_code, floor || 'Ground Floor',
      parseInt(capacity, 10) || 10, branchId, branch,
      facilities ? JSON.stringify(facilities) : JSON.stringify(['Projector', 'Whiteboard'])
    ]
  });

  const [created] = await req.tenantDb.query("SELECT * FROM meeting_rooms WHERE id = ? LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  return res.status(201).json(new ApiResponse(201, created, 'Meeting room created successfully.'));
});

/**
 * 16. Meetings Management
 */
const getMeetings = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { date, room_id, status } = req.query;

  let querySql = `SELECT * FROM meetings WHERE deleted_at IS NULL ${branchFilter.sql}`;
  const replacements = { ...branchFilter.replacements };

  if (date) {
    querySql += ` AND meeting_date = :date`;
    replacements.date = date;
  }
  if (room_id) {
    querySql += ` AND room_id = :room_id`;
    replacements.room_id = room_id;
  }
  if (status && status !== 'ALL') {
    querySql += ` AND meeting_status = :status`;
    replacements.status = status;
  }

  querySql += ` ORDER BY meeting_date ASC, start_time ASC`;

  const meetings = await req.tenantDb.query(querySql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, meetings, 'Meetings retrieved successfully.'));
});

const scheduleMeeting = asyncHandler(async (req, res) => {
  const {
    meeting_title, meeting_type, host_employee_id, host_employee_name,
    department, guest_name, guest_organization, meeting_date,
    start_time, end_time, room_id, room_name, participants_count, agenda
  } = req.body;

  if (!meeting_title || !meeting_date || !start_time || !end_time) {
    throw new ApiError(400, 'Title, date, start time, and end time are required.');
  }

  if (start_time >= end_time) {
    throw new ApiError(400, 'End time must be strictly after start time.');
  }

  // Double-booking check
  if (room_id) {
    const [overlapping] = await req.tenantDb.query(`
      SELECT id, meeting_title, start_time, end_time FROM meetings
      WHERE room_id = :room_id 
        AND meeting_date = :meeting_date 
        AND meeting_status != 'Cancelled' 
        AND deleted_at IS NULL
        AND (
          (start_time <= :start_time AND end_time > :start_time)
          OR (start_time < :end_time AND end_time >= :end_time)
          OR (start_time >= :start_time AND end_time <= :end_time)
        )
      LIMIT 1
    `, {
      replacements: { room_id, meeting_date, start_time, end_time },
      type: QueryTypes.SELECT
    });

    if (overlapping) {
      throw new ApiError(409, `Conflict: Room is already booked for '${overlapping.meeting_title}' (${overlapping.start_time} - ${overlapping.end_time}).`);
    }
  }

  const id = crypto.randomUUID();
  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || null;

  await req.tenantDb.query(`
    INSERT INTO meetings (
      id, meeting_title, meeting_type, host_employee_id, host_employee_name,
      department, guest_name, guest_organization, meeting_date,
      start_time, end_time, room_id, room_name, branch_id, branch,
      participants_count, agenda, meeting_status, created_by, created_at, updated_at
    ) VALUES (
      :id, :meeting_title, :meeting_type, :host_employee_id, :host_employee_name,
      :department, :guest_name, :guest_organization, :meeting_date,
      :start_time, :end_time, :room_id, :room_name, :branchId, :branch,
      :participants_count, :agenda, 'Scheduled', :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id, meeting_title, meeting_type: meeting_type || 'Internal',
      host_employee_id: host_employee_id || null,
      host_employee_name: host_employee_name || req.user?.name || 'Staff Member',
      department: department || null, guest_name: guest_name || null,
      guest_organization: guest_organization || null, meeting_date,
      start_time, end_time, room_id: room_id || null, room_name: room_name || null,
      branchId, branch, participants_count: parseInt(participants_count, 10) || 2,
      agenda: agenda || null,
      createdBy: req.user?.name || req.user?.email || 'Receptionist'
    }
  });

  const [created] = await req.tenantDb.query("SELECT * FROM meetings WHERE id = ? LIMIT 1", { replacements: [id], type: QueryTypes.SELECT });
  return res.status(201).json(new ApiResponse(201, created, 'Meeting scheduled successfully without booking conflicts.'));
});

const cancelMeeting = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await req.tenantDb.query("UPDATE meetings SET meeting_status = 'Cancelled', updated_at = NOW() WHERE id = ?", { replacements: [id] });
  return res.status(200).json(new ApiResponse(200, { id, status: 'Cancelled' }, 'Meeting cancelled successfully.'));
});

/**
 * 17. Incoming Calls & Enquiries
 */
const getCalls = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const calls = await req.tenantDb.query(`
    SELECT * FROM call_logs WHERE deleted_at IS NULL ${branchFilter.sql} ORDER BY call_date DESC, call_time DESC
  `, { replacements: { ...branchFilter.replacements }, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, calls, 'Call logs retrieved.'));
});

const logCall = asyncHandler(async (req, res) => {
  const { caller_name, mobile_number, organization, call_type = 'Incoming', purpose, target_employee_id, target_employee_name, department, call_status = 'Connected', follow_up_date, remarks } = req.body;
  if (!caller_name) throw new ApiError(400, 'Caller name is required.');

  const id = crypto.randomUUID();
  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || null;

  await req.tenantDb.query(`
    INSERT INTO call_logs (
      id, caller_name, mobile_number, organization, call_type, purpose,
      target_employee_id, target_employee_name, department, branch_id, branch,
      call_date, call_time, call_status, follow_up_date, remarks, created_by, created_at, updated_at
    ) VALUES (
      :id, :caller_name, :mobile_number, :organization, :call_type, :purpose,
      :target_employee_id, :target_employee_name, :department, :branchId, :branch,
      CURDATE(), CURTIME(), :call_status, :follow_up_date, :remarks, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id, caller_name, mobile_number: mobile_number || null, organization: organization || null,
      call_type, purpose: purpose || null, target_employee_id: target_employee_id || null,
      target_employee_name: target_employee_name || null, department: department || null,
      branchId, branch, call_status, follow_up_date: follow_up_date || null,
      remarks: remarks || null, createdBy: req.user?.name || req.user?.email || 'Receptionist'
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, caller_name }, 'Call logged successfully.'));
});

const getEnquiries = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const enquiries = await req.tenantDb.query(`
    SELECT * FROM enquiries WHERE deleted_at IS NULL ${branchFilter.sql} ORDER BY created_at DESC
  `, { replacements: { ...branchFilter.replacements }, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, enquiries, 'Enquiries retrieved.'));
});

const createEnquiry = asyncHandler(async (req, res) => {
  const { contact_person, contact_number, email, subject, description, assigned_department, assigned_employee_name, priority = 'Medium', follow_up_date } = req.body;
  if (!contact_person || !subject) throw new ApiError(400, 'Contact person and subject are required.');

  const id = crypto.randomUUID();
  const enquiry_code = `ENQ-${Date.now().toString().slice(-5)}`;
  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || null;

  await req.tenantDb.query(`
    INSERT INTO enquiries (
      id, enquiry_code, contact_person, contact_number, email, subject,
      description, assigned_department, assigned_employee_name, priority, status,
      follow_up_date, branch_id, branch, created_by, created_at, updated_at
    ) VALUES (
      :id, :enquiry_code, :contact_person, :contact_number, :email, :subject,
      :description, :assigned_department, :assigned_employee_name, :priority, 'Open',
      :follow_up_date, :branchId, :branch, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id, enquiry_code, contact_person, contact_number: contact_number || null, email: email || null,
      subject, description: description || null, assigned_department: assigned_department || null,
      assigned_employee_name: assigned_employee_name || null, priority, follow_up_date: follow_up_date || null,
      branchId, branch, createdBy: req.user?.name || req.user?.email || 'Receptionist'
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, enquiry_code }, 'Enquiry recorded successfully.'));
});

const resolveEnquiry = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { resolution_notes } = req.body;
  await req.tenantDb.query(`
    UPDATE enquiries SET status = 'Resolved', resolution_notes = :resolution_notes, updated_at = NOW() WHERE id = :id
  `, { replacements: { id, resolution_notes: resolution_notes || 'Resolved by front desk' } });
  return res.status(200).json(new ApiResponse(200, { id, status: 'Resolved' }, 'Enquiry marked as resolved.'));
});

/**
 * 18. Courier Management
 */
const getCouriers = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const couriers = await req.tenantDb.query(`
    SELECT * FROM courier_records WHERE deleted_at IS NULL ${branchFilter.sql} ORDER BY received_date DESC
  `, { replacements: { ...branchFilter.replacements }, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, couriers, 'Couriers retrieved.'));
});

const receiveCourier = asyncHandler(async (req, res) => {
  const { sender_name, courier_company, tracking_number, receiver_employee_name, department } = req.body;
  if (!sender_name || !courier_company || !receiver_employee_name) {
    throw new ApiError(400, 'Sender, courier company, and receiver are required.');
  }

  const id = crypto.randomUUID();
  const courier_code = `CUR-${Date.now().toString().slice(-5)}`;
  const branchId = req.user?.branchId || req.branchId || null;
  const branch = req.user?.branchName || req.branchName || null;

  await req.tenantDb.query(`
    INSERT INTO courier_records (
      id, courier_code, sender_name, courier_company, tracking_number,
      receiver_employee_name, department, branch_id, branch, received_date,
      received_by, delivery_status, created_at, updated_at
    ) VALUES (
      :id, :courier_code, :sender_name, :courier_company, :tracking_number,
      :receiver_employee_name, :department, :branchId, :branch, CURDATE(),
      :received_by, 'Received at Desk', NOW(), NOW()
    )
  `, {
    replacements: {
      id, courier_code, sender_name, courier_company, tracking_number: tracking_number || null,
      receiver_employee_name, department: department || null, branchId, branch,
      received_by: req.user?.name || req.user?.email || 'Front Desk'
    }
  });

  return res.status(201).json(new ApiResponse(201, { id, courier_code }, 'Courier recorded at front desk.'));
});

const handoverCourier = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { handover_confirmation } = req.body;
  await req.tenantDb.query(`
    UPDATE courier_records 
    SET delivery_status = 'Handed Over', handover_date = NOW(), handover_confirmation = :handover_confirmation, updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, handover_confirmation: handover_confirmation || 'Handed over directly to employee' } });
  return res.status(200).json(new ApiResponse(200, { id, status: 'Handed Over' }, 'Courier handed over successfully.'));
});

/**
 * 19. Safe Employee Directory for Receptionist
 */
const getReceptionEmployeeDirectory = asyncHandler(async (req, res) => {
  const branchFilter = getBranchFilter(req);
  const { search, department } = req.query;

  let sql = `
    SELECT id, employeeCode, employee_name, firstName, lastName, officialEmail, email,
           department, designation, branch_id, branchName, branch, employeeStatus,
           mobileNumber, alternateMobile
    FROM employees
    WHERE (status = 'Active' OR employeeStatus = 'Active' OR status IS NULL)
  `;
  const replacements = {};

  if (branchFilter.branchId) {
    sql += ` AND (branch_id = :branchId OR branch = :branchName OR :branchName IS NULL)`;
    replacements.branchId = branchFilter.branchId;
    replacements.branchName = branchFilter.branchName || null;
  }
  if (department && department !== 'ALL') {
    sql += ` AND department = :department`;
    replacements.department = department;
  }
  if (search) {
    sql += ` AND (
      LOWER(COALESCE(employee_name, '')) LIKE :search OR 
      LOWER(COALESCE(firstName, '')) LIKE :search OR 
      LOWER(COALESCE(lastName, '')) LIKE :search OR 
      LOWER(COALESCE(employeeCode, '')) LIKE :search OR 
      LOWER(COALESCE(department, '')) LIKE :search OR
      LOWER(COALESCE(designation, '')) LIKE :search
    )`;
    replacements.search = `%${search.toLowerCase().trim()}%`;
  }

  sql += ` ORDER BY COALESCE(employee_name, firstName) ASC`;

  const employees = await req.tenantDb.query(sql, { replacements, type: QueryTypes.SELECT });
  return res.status(200).json(new ApiResponse(200, employees, 'Employee directory for front desk retrieved successfully.'));
});

module.exports = {
  getReceptionBranches,
  getReceptionOverviewStats,
  getVisitors,
  lookupRepeatVisitor,
  registerVisitor,
  checkInVisitor,
  checkOutVisitor,
  updateMeetingStatus,
  approveVisitor,
  rejectVisitor,
  updateVisitor,
  cancelVisitor,
  generateVisitorPass,
  getVisitorPasses,
  verifyVisitorPass,
  revokeVisitorPass,
  getAppointments,
  createAppointment,
  rescheduleAppointment,
  cancelAppointment,
  getEmergencyEvacuationList,
  getDailyReportAnalytics,
  getMonthlyReportAnalytics,
  getVisitorAuditLogs,
  getMeetingRooms,
  createMeetingRoom,
  getMeetings,
  scheduleMeeting,
  cancelMeeting,
  getCalls,
  logCall,
  getEnquiries,
  createEnquiry,
  resolveEnquiry,
  getCouriers,
  receiveCourier,
  handoverCourier,
  getReceptionEmployeeDirectory
};
