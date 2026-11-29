// backend/controllers/operations/calendar.controller.js
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');
const asyncHandler = require('../../utils/asyncHandler');
const { QueryTypes } = require('sequelize');

/**
 * Get Unified Calendar Events
 * Combines Holidays, Corporate Events, Approved Leaves, and Employee Birthdays
 */
const getCalendarEvents = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  if (!activeTenantDb) {
    throw new ApiError(400, 'Active tenant connection not found.');
  }

  const { branchId, departmentId, year, month } = req.query;

  const events = [];

  // 1. Fetch Calendar Events (Holidays, Meetings, Events)
  let calWhere = ['1=1'];
  const calReplacements = {};

  if (branchId && String(branchId).toUpperCase() !== 'ALL') {
    calWhere.push('(branch_id = :branchId OR branch_id IS NULL)');
    calReplacements.branchId = branchId;
  }

  if (departmentId && String(departmentId).toUpperCase() !== 'ALL') {
    calWhere.push('(department_id = :departmentId OR department_id IS NULL)');
    calReplacements.departmentId = departmentId;
  }

  try {
    const rawEvents = await activeTenantDb.query(`
      SELECT ce.*, b.branch_name, d.dept_name
      FROM calendar_events ce
      LEFT JOIN branches b ON ce.branch_id = b.id
      LEFT JOIN departments d ON ce.department_id = d.id
      WHERE ${calWhere.join(' AND ')}
      ORDER BY ce.start_date ASC
    `, { replacements: calReplacements, type: QueryTypes.SELECT });

    (rawEvents || []).forEach(e => {
      events.push({
        id: `cal-${e.id}`,
        dbId: e.id,
        title: e.title,
        type: e.event_type || 'Event',
        startDate: e.start_date,
        endDate: e.end_date || e.start_date,
        description: e.description,
        branchId: e.branch_id,
        branchName: e.branch_name,
        departmentName: e.dept_name,
        createdBy: e.created_by,
        isCustom: true
      });
    });
  } catch (err) {
    console.warn('Could not query calendar_events:', err.message);
  }

  // 2. Fetch Organization Holidays from `holidays` table
  try {
    const holRows = await activeTenantDb.query(
      "SELECT * FROM holidays WHERE status = 'Active'",
      { type: QueryTypes.SELECT }
    );
    (holRows || []).forEach(h => {
      const hDate = h.date || h.holiday_date;
      if (hDate) {
        events.push({
          id: `hol-${h.id}`,
          title: h.name || h.holiday_name || 'Organization Holiday',
          type: 'Holiday',
          startDate: `${hDate} 00:00:00`,
          endDate: `${hDate} 23:59:59`,
          description: h.description || 'Public Company Holiday',
          isCustom: false
        });
      }
    });
  } catch (err) {}

  // 3. Fetch Approved Leaves from `leave_requests` (displayed on leave calendar)
  try {
    const leaveWhere = ["lr.status IN ('Approved', 'APPROVED')"];
    const leaveReplacements = {};
    if (branchId && String(branchId).toUpperCase() !== 'ALL') {
      leaveWhere.push("emp.branch_id = :branchId");
      leaveReplacements.branchId = branchId;
    }
    if (departmentId && String(departmentId).toUpperCase() !== 'ALL') {
      leaveWhere.push("emp.department_id = :deptId");
      leaveReplacements.deptId = departmentId;
    }

    const leaves = await activeTenantDb.query(`
      SELECT lr.*, emp.employee_name, emp.employeeCode
      FROM leave_requests lr
      JOIN employees emp ON lr.employee_id = emp.id
      WHERE ${leaveWhere.join(' AND ')}
      LIMIT 100
    `, { replacements: leaveReplacements, type: QueryTypes.SELECT });

    (leaves || []).forEach(l => {
      const sDate = l.start_date || l.fromDate;
      const eDate = l.end_date || l.toDate || sDate;
      if (sDate) {
        events.push({
          id: `leave-${l.id}`,
          title: `${l.employee_name || 'Staff'} - ${l.leave_type || 'Leave'}`,
          type: 'Leave',
          startDate: `${sDate} 00:00:00`,
          endDate: `${eDate} 23:59:59`,
          description: `Approved Leave (${l.leave_type || 'General'}): ${l.reason || ''}`,
          employeeName: l.employee_name,
          isCustom: false
        });
      }
    });
  } catch (err) {}

  // 4. Fetch Employee Birthdays (translated to current year's date)
  try {
    const bdayEmp = await activeTenantDb.query(`
      SELECT id, employee_name, date_of_birth, dob, branch_id, department
      FROM employees
      WHERE date_of_birth IS NOT NULL OR dob IS NOT NULL
      LIMIT 100
    `, { type: QueryTypes.SELECT });

    const currentYear = new Date().getFullYear();
    (bdayEmp || []).forEach(emp => {
      const bDate = emp.date_of_birth || emp.dob;
      if (bDate) {
        const dObj = new Date(bDate);
        if (!isNaN(dObj.getTime())) {
          const monthStr = String(dObj.getMonth() + 1).padStart(2, '0');
          const dayStr = String(dObj.getDate()).padStart(2, '0');
          events.push({
            id: `bday-${emp.id}`,
            title: `🎂 Birthday: ${emp.employee_name}`,
            type: 'Birthday',
            startDate: `${currentYear}-${monthStr}-${dayStr} 00:00:00`,
            endDate: `${currentYear}-${monthStr}-${dayStr} 23:59:59`,
            description: `Happy Birthday to ${emp.employee_name}!`,
            isCustom: false
          });
        }
      }
    });
  } catch (err) {}

  res.status(200).json(new ApiResponse(200, events, 'Calendar events retrieved successfully.'));
});

/**
 * Add New Event to Calendar
 */
const createCalendarEvent = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { title, event_type = 'Event', branch_id, department_id, start_date, end_date, description } = req.body;

  if (!title || !start_date) {
    throw new ApiError(400, 'Title and start date are required for a calendar event.');
  }

  const createdBy = req.user?.email || req.user?.username || 'Admin';

  const [result] = await activeTenantDb.query(`
    INSERT INTO calendar_events (title, event_type, branch_id, department_id, start_date, end_date, description, created_by)
    VALUES (:title, :event_type, :branch_id, :department_id, :start_date, :end_date, :description, :created_by)
  `, {
    replacements: {
      title,
      event_type,
      branch_id: branch_id || null,
      department_id: department_id || null,
      start_date,
      end_date: end_date || start_date,
      description: description || '',
      created_by: createdBy
    }
  });

  res.status(201).json(new ApiResponse(201, { id: result }, 'Calendar event created successfully.'));
});

/**
 * Update Calendar Event
 */
const updateCalendarEvent = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;
  const { title, event_type, branch_id, department_id, start_date, end_date, description } = req.body;

  await activeTenantDb.query(`
    UPDATE calendar_events SET
      title = :title,
      event_type = :event_type,
      branch_id = :branch_id,
      department_id = :department_id,
      start_date = :start_date,
      end_date = :end_date,
      description = :description,
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      title,
      event_type,
      branch_id: branch_id || null,
      department_id: department_id || null,
      start_date,
      end_date: end_date || start_date,
      description: description || ''
    }
  });

  res.status(200).json(new ApiResponse(200, { success: true }, 'Calendar event updated successfully.'));
});

/**
 * Delete Calendar Event
 */
const deleteCalendarEvent = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;

  await activeTenantDb.query("DELETE FROM calendar_events WHERE id = :id", { replacements: { id } });

  res.status(200).json(new ApiResponse(200, { success: true }, 'Calendar event deleted successfully.'));
});

module.exports = {
  getCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent
};
