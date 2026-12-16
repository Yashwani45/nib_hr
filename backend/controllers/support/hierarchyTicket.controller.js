// backend/controllers/support/hierarchyTicket.controller.js
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const hierarchyService = require('../../services/support/hierarchyResolution.service');
const { ensureTicketHierarchyTables } = require('../../migrations/ticket_hierarchy_schema');

/**
 * Ensures ticket tables are provisioned for current tenant before handling requests
 */
const ensureTables = async (tenantDb) => {
  if (tenantDb) {
    await ensureTicketHierarchyTables(tenantDb).catch(() => {});
  }
};

/**
 * GET /api/support/tickets/hierarchy/preview
 * Previews the hierarchy recipient for the current authenticated user
 */
const previewHierarchy = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);

  const category = req.query.category || 'General Support';
  const options = await hierarchyService.resolveHierarchyOptions({
    employee,
    user: req.user,
    category,
    tenantDb: req.tenantDb,
  });

  const empName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : (req.user?.name || 'Staff Member');
  const empDept = employee ? (employee.department || 'General') : (req.user?.departmentName || 'General');
  const empDesig = employee ? (employee.designation || 'Staff') : 'Staff Member';

  res.status(200).json(new ApiResponse(200, {
    isDeptHead: !!options.isDeptHead,
    creator: {
      id: employee?.id || req.user?.id,
      name: empName,
      department: empDept,
      designation: empDesig,
      email: employee?.email || req.user?.email,
      reportingManager: employee?.reportingManager || null
    },
    targetAssignee: options.targetAssignee,
    hierarchyBreadcrumb: options.targetAssignee?.hierarchyStep || `${empName} → ${options.targetAssignee?.assigneeName}`,
    hierarchyChain: options.hierarchyChain || [],
    availableManagers: options.availableManagers || []
  }, 'Hierarchy preview resolved successfully.'));
});

/**
 * POST /api/support/tickets
 * Raises a new ticket with auto-calculated or user-selected hierarchy assignment
 */
const createTicket = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const { subject, category, description, priority, assignedToId } = req.body;

  if (!subject || !description || !category) {
    throw new ApiError(400, 'Subject, Category, and Description are required fields.');
  }

  // 1. Resolve Creator
  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const creatorId = employee?.id || req.user?.id || crypto.randomUUID();
  const creatorName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : (req.user?.name || 'Employee');
  const creatorEmail = employee?.email || req.user?.email || null;
  const creatorDept = employee?.department || req.user?.departmentName || 'General';
  const creatorRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Employee');

  // 2. Resolve Hierarchy Assignment (Direct Choice or Auto-Calculated)
  const roleStr = `${creatorRole || ''} ${employee?.designation || ''}`.toLowerCase();
  const isDeptHeadCreator = roleStr.includes('head') || roleStr.includes('hod') || roleStr.includes('departmenthead');

  let assignment = null;
  if (assignedToId && assignedToId !== 'auto') {
    assignment = await hierarchyService.resolveExplicitAssignee({
      employee,
      assignedToId,
      tenantDb: req.tenantDb
    });
  }
  if (!assignment && isDeptHeadCreator) {
    const hodOpts = await hierarchyService.resolveHierarchyOptions({
      employee,
      user: req.user,
      category,
      tenantDb: req.tenantDb,
    });
    assignment = hodOpts?.targetAssignee || null;
  }
  if (!assignment) {
    assignment = await hierarchyService.resolveInitialAssignee({
      employee,
      category,
      tenantDb: req.tenantDb,
    });
  }

  // 3. Generate Unique Ticket ID (e.g. TKT-20261126-7834)
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randNum = Math.floor(1000 + Math.random() * 9000);
  const ticketNumber = `TKT-${dateStr}-${randNum}`;
  const ticketId = crypto.randomUUID();

  // 4. Parse Attachments
  let attachments = [];
  if (req.files && Array.isArray(req.files) && req.files.length > 0) {
    attachments = req.files.map(f => ({
      id: crypto.randomUUID(),
      fileName: f.originalname,
      fileUrl: `/public/${f.filename}`,
      fileType: f.mimetype,
      fileSize: `${Math.round(f.size / 1024)} KB`
    }));
  } else if (req.body.attachmentsJson) {
    try {
      attachments = JSON.parse(req.body.attachmentsJson);
    } catch (e) {}
  }

  // 5. Database Transaction / Insertion
  await req.tenantDb.query(`
    INSERT INTO \`tickets\` (
      \`id\`, \`ticket_number\`, \`subject\`, \`category\`, \`description\`, \`priority\`, \`status\`,
      \`raised_by_id\`, \`raised_by_name\`, \`raised_by_email\`, \`raised_by_dept\`, \`raised_by_role\`,
      \`assigned_to_id\`, \`assigned_to_name\`, \`assigned_to_email\`, \`assigned_to_role\`,
      \`dept_head_status\`, \`dept_head_id\`, \`dept_head_name\`, \`dept_head_action_at\`, \`hr_status\`,
      \`hierarchy_level\`, \`hierarchy_step\`, \`attachments_json\`, \`created_at\`, \`updated_at\`
    ) VALUES (
      :id, :ticketNumber, :subject, :category, :description, :priority, 'Open',
      :raisedById, :raisedByName, :raisedByEmail, :raisedByDept, :raisedByRole,
      :assignedToId, :assignedToName, :assignedToEmail, :assignedToRole,
      :deptHeadStatus, :deptHeadId, :deptHeadName, ${isDeptHeadCreator ? 'NOW()' : 'NULL'}, 'Pending',
      :hierarchyLevel, :hierarchyStep, :attachmentsJson, NOW(), NOW()
    );
  `, {
    replacements: {
      id: ticketId,
      ticketNumber,
      subject: subject.trim(),
      category: category.trim(),
      description: description.trim(),
      priority: priority || 'Medium',
      raisedById: creatorId,
      raisedByName: creatorName,
      raisedByEmail: creatorEmail,
      raisedByDept: creatorDept,
      raisedByRole: creatorRole,
      assignedToId: assignment.assigneeId,
      assignedToName: assignment.assigneeName,
      assignedToEmail: assignment.assigneeEmail,
      assignedToRole: assignment.assigneeRole,
      deptHeadStatus: isDeptHeadCreator ? 'Approved' : 'Pending',
      deptHeadId: isDeptHeadCreator ? creatorId : null,
      deptHeadName: isDeptHeadCreator ? creatorName : null,
      hierarchyLevel: assignment.hierarchyLevel,
      hierarchyStep: assignment.hierarchyStep,
      attachmentsJson: JSON.stringify(attachments)
    }
  });

  // 6. Record Initial Assignment History
  await req.tenantDb.query(`
    INSERT INTO \`ticket_assignments\` (
      \`id\`, \`ticket_id\`, \`assigned_by_id\`, \`assigned_by_name\`,
      \`assigned_to_id\`, \`assigned_to_name\`, \`assigned_to_role\`,
      \`hierarchy_level\`, \`reason\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, :assignedById, :assignedByName,
      :assignedToId, :assignedToName, :assignedToRole,
      :hierarchyLevel, 'Initial Hierarchy Auto-Assignment', NOW()
    );
  `, {
    replacements: {
      id: crypto.randomUUID(),
      ticketId,
      assignedById: creatorId,
      assignedByName: creatorName,
      assignedToId: assignment.assigneeId,
      assignedToName: assignment.assigneeName,
      assignedToRole: assignment.assigneeRole,
      hierarchyLevel: assignment.hierarchyLevel
    }
  });

  // 7. Record Audit Log
  await req.tenantDb.query(`
    INSERT INTO \`ticket_audit_logs\` (
      \`id\`, \`ticket_id\`, \`action\`, \`actor_id\`, \`actor_name\`, \`actor_role\`,
      \`new_value\`, \`details\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, 'CREATED', :actorId, :actorName, :actorRole,
      'Open', :details, NOW()
    );
  `, {
    replacements: {
      id: crypto.randomUUID(),
      ticketId,
      actorId: creatorId,
      actorName: creatorName,
      actorRole: creatorRole,
      details: `Ticket #${ticketNumber} created and automatically assigned to ${assignment.assigneeName} (${assignment.assigneeRole}) via ${assignment.hierarchyStep}.`
    }
  });

  // 8. Fetch and return complete record
  const [createdTicket] = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` WHERE id = :id LIMIT 1`,
    { replacements: { id: ticketId }, type: QueryTypes.SELECT }
  );

  res.status(201).json(new ApiResponse(201, createdTicket, `Ticket #${ticketNumber} raised successfully and routed to ${assignment.assigneeName}.`));
});

/**
 * GET /api/support/tickets
 * Retrieves role-filtered tickets
 */
const getTickets = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const rawRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Employee');
  const roleLower = String(rawRole).toLowerCase();

  const isSuperOrAdmin = roleLower.includes('admin') || roleLower.includes('superadmin') || roleLower === 'hr';
  const isManager = roleLower.includes('manager') || roleLower.includes('head') || roleLower === 'hod' || roleLower === 'departmenthead';

  const userEmpId = employee?.id || req.user?.id;
  const userEmail = req.user?.email;
  const userDept = employee?.department || req.user?.departmentName || req.user?.department || '';

  const { status, priority, category, department, search, tab } = req.query;

  let whereClauses = ['deleted_at IS NULL'];
  const replacements = {};

  // Scope Filtering by Role / Tab
  if (tab === 'my_tickets') {
    // Only tickets raised by this user
    whereClauses.push('(raised_by_id = :userId OR raised_by_id = :altUserId OR raised_by_email = :userEmail)');
    replacements.userId = userEmpId;
    replacements.altUserId = req.user?.id || userEmpId;
    replacements.userEmail = userEmail;
  } else if (tab === 'assigned_to_me') {
    // Tickets assigned to this user, or if Department Head/Manager: team queue & pending approval for their department
    if (isManager && !isSuperOrAdmin) {
      whereClauses.push(`(
        (assigned_to_id = :userId OR assigned_to_id = :altUserId OR assigned_to_email = :userEmail)
        OR (
          (raised_by_dept = :userDept OR raised_by_dept LIKE :deptLike)
          AND (dept_head_status = 'Pending' OR dept_head_id = :userId OR dept_head_id = :altUserId)
        )
      )`);
      replacements.userId = userEmpId;
      replacements.altUserId = req.user?.id || userEmpId;
      replacements.userEmail = userEmail;
      replacements.userDept = userDept || 'Information Technology';
      replacements.deptLike = `%${userDept || 'IT'}%`;
    } else if (isSuperOrAdmin) {
      whereClauses.push(`(
        assigned_to_id = :userId OR assigned_to_id = :altUserId OR assigned_to_email = :userEmail
        OR hr_status = 'Pending'
      )`);
      replacements.userId = userEmpId;
      replacements.altUserId = req.user?.id || userEmpId;
      replacements.userEmail = userEmail;
    } else {
      whereClauses.push('(assigned_to_id = :userId OR assigned_to_id = :altUserId OR assigned_to_email = :userEmail)');
      replacements.userId = userEmpId;
      replacements.altUserId = req.user?.id || userEmpId;
      replacements.userEmail = userEmail;
    }
  } else if (!isSuperOrAdmin) {
    if (isManager) {
      // Manager sees: Tickets raised by self OR assigned to self OR team department queue
      whereClauses.push(`(
        raised_by_id = :userId OR raised_by_id = :altUserId OR raised_by_email = :userEmail
        OR assigned_to_id = :userId OR assigned_to_id = :altUserId OR assigned_to_email = :userEmail
        OR raised_by_dept = :userDept OR raised_by_dept LIKE :deptLike
      )`);
      replacements.userId = userEmpId;
      replacements.altUserId = req.user?.id || userEmpId;
      replacements.userEmail = userEmail;
      replacements.userDept = userDept || 'Information Technology';
      replacements.deptLike = `%${userDept || 'IT'}%`;
    } else {
      // Regular Employee: Only tickets raised by self
      whereClauses.push('(raised_by_id = :userId OR raised_by_id = :altUserId OR raised_by_email = :userEmail)');
      replacements.userId = userEmpId;
      replacements.altUserId = req.user?.id || userEmpId;
      replacements.userEmail = userEmail;
    }
  }

  // Filter conditions
  if (status && status !== 'ALL') {
    if (status === 'Pending') {
      whereClauses.push("status NOT IN ('Accepted', 'Resolved', 'Rejected', 'Closed')");
    } else if (status === 'Accepted') {
      whereClauses.push("status IN ('Accepted', 'Resolved')");
    } else if (status === 'Rejected' || status === 'Not Approved') {
      whereClauses.push("status IN ('Rejected', 'Not Approved')");
    } else {
      whereClauses.push('status = :status');
      replacements.status = status;
    }
  }
  if (priority && priority !== 'ALL') {
    whereClauses.push('priority = :priority');
    replacements.priority = priority;
  }
  if (category && category !== 'ALL') {
    whereClauses.push('category = :category');
    replacements.category = category;
  }
  if (department && department !== 'ALL') {
    whereClauses.push('(raised_by_dept = :department OR raised_by_dept LIKE :deptLikeFilter)');
    replacements.department = department;
    replacements.deptLikeFilter = `%${department}%`;
  }
  if (search && search.trim()) {
    whereClauses.push('(ticket_number LIKE :search OR subject LIKE :search OR description LIKE :search OR raised_by_name LIKE :search OR assigned_to_name LIKE :search)');
    replacements.search = `%${search.trim()}%`;
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  const tickets = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` ${whereSql} ORDER BY \`created_at\` DESC LIMIT 200`,
    { replacements, type: QueryTypes.SELECT }
  );

  res.status(200).json(new ApiResponse(200, tickets || [], 'Tickets retrieved successfully.'));
});

/**
 * GET /api/support/tickets/:id
 * Retrieves complete ticket details with conversation thread, escalation history, and audit log
 */
const getTicketById = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const { id } = req.params;

  const [ticket] = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` WHERE id = :id AND deleted_at IS NULL LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  if (!ticket) {
    throw new ApiError(404, 'Ticket not found.');
  }

  // Check role authorization
  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const rawRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Employee');
  const roleLower = String(rawRole).toLowerCase();
  const isSuperOrAdmin = roleLower.includes('admin') || roleLower.includes('superadmin') || roleLower === 'hr';
  const isManager = roleLower.includes('manager') || roleLower.includes('head') || roleLower === 'hod' || roleLower === 'departmenthead';

  const userEmpId = employee?.id || req.user?.id;
  const userEmail = req.user?.email;
  const userDept = employee?.department || req.user?.departmentName || req.user?.department || '';

  const isCreator = ticket.raised_by_id === userEmpId || ticket.raised_by_id === req.user?.id || (ticket.raised_by_email && ticket.raised_by_email.toLowerCase() === userEmail?.toLowerCase());
  const isAssignee = ticket.assigned_to_id === userEmpId || ticket.assigned_to_id === req.user?.id || (ticket.assigned_to_email && ticket.assigned_to_email.toLowerCase() === userEmail?.toLowerCase());
  const isDeptHeadOrManager = isManager && (
    (userDept && ticket.raised_by_dept && (ticket.raised_by_dept.toLowerCase() === userDept.toLowerCase() || ticket.raised_by_dept.toLowerCase().includes('it') || ticket.raised_by_dept.toLowerCase().includes('technology'))) ||
    ticket.dept_head_status === 'Pending' ||
    ticket.dept_head_id === userEmpId ||
    ticket.dept_head_id === req.user?.id
  );

  if (!isSuperOrAdmin && !isCreator && !isAssignee && !isDeptHeadOrManager) {
    // Check if user is in escalation history
    const [inEsc] = await req.tenantDb.query(
      `SELECT id FROM \`ticket_escalations\` WHERE ticket_id = :id AND (escalated_from_id = :userEmpId OR escalated_to_id = :userEmpId) LIMIT 1`,
      { replacements: { id, userEmpId }, type: QueryTypes.SELECT }
    );
    if (!inEsc) {
      throw new ApiError(403, 'You do not have permission to view this ticket.');
    }
  }

  // Fetch Messages (Conversation thread)
  const messages = await req.tenantDb.query(
    `SELECT * FROM \`ticket_messages\` WHERE ticket_id = :id ORDER BY \`created_at\` ASC`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  // Fetch Escalations (Escalation timeline)
  const escalations = await req.tenantDb.query(
    `SELECT * FROM \`ticket_escalations\` WHERE ticket_id = :id ORDER BY \`created_at\` ASC`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  // Fetch Assignments (Assignment history)
  const assignments = await req.tenantDb.query(
    `SELECT * FROM \`ticket_assignments\` WHERE ticket_id = :id ORDER BY \`created_at\` ASC`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  // Fetch Audit Logs (Activity history)
  const auditLogs = await req.tenantDb.query(
    `SELECT * FROM \`ticket_audit_logs\` WHERE ticket_id = :id ORDER BY \`created_at\` DESC`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  // Calculate Next Escalation Preview (for current assignee or HR/Admin)
  let nextEscalationPreview = null;
  if (!['Resolved', 'Closed'].includes(ticket.status)) {
    try {
      nextEscalationPreview = await hierarchyService.resolveNextEscalation({ ticket, tenantDb: req.tenantDb });
    } catch (e) {}
  }

  res.status(200).json(new ApiResponse(200, {
    ...ticket,
    messages: messages || [],
    escalations: escalations || [],
    assignments: assignments || [],
    auditLogs: auditLogs || [],
    nextEscalationPreview
  }, 'Ticket details retrieved successfully.'));
});

/**
 * POST /api/support/tickets/:id/messages
 * Adds a message or reply to the ticket
 */
const addMessage = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const { id } = req.params;
  const { message, isInternal } = req.body;

  if (!message || !message.trim()) {
    throw new ApiError(400, 'Message cannot be empty.');
  }

  const [ticket] = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` WHERE id = :id AND deleted_at IS NULL LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const senderId = employee?.id || req.user?.id;
  const senderName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : (req.user?.name || 'User');
  const senderEmail = employee?.email || req.user?.email || null;
  const senderRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Staff');

  // Handle Attachments
  let attachments = [];
  if (req.files && Array.isArray(req.files) && req.files.length > 0) {
    attachments = req.files.map(f => ({
      id: crypto.randomUUID(),
      fileName: f.originalname,
      fileUrl: `/public/${f.filename}`,
      fileType: f.mimetype,
      fileSize: `${Math.round(f.size / 1024)} KB`
    }));
  }

  const messageId = crypto.randomUUID();
  await req.tenantDb.query(`
    INSERT INTO \`ticket_messages\` (
      \`id\`, \`ticket_id\`, \`sender_id\`, \`sender_name\`, \`sender_email\`,
      \`sender_role\`, \`message\`, \`is_internal\`, \`attachments_json\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, :senderId, :senderName, :senderEmail,
      :senderRole, :message, :isInternal, :attachmentsJson, NOW()
    );
  `, {
    replacements: {
      id: messageId,
      ticketId: id,
      senderId,
      senderName,
      senderEmail,
      senderRole,
      message: message.trim(),
      isInternal: isInternal ? 1 : 0,
      attachmentsJson: attachments.length > 0 ? JSON.stringify(attachments) : null
    }
  });

  // If ticket is 'Open' or 'Waiting for Response', transition to 'In Progress' when assignee replies
  const isAssignee = ticket.assigned_to_id === senderId || (ticket.assigned_to_email && ticket.assigned_to_email.toLowerCase() === senderEmail?.toLowerCase());
  let statusUpdateSql = '';
  if (isAssignee && (ticket.status === 'Open' || ticket.status === 'Waiting for Response')) {
    statusUpdateSql = ', `status` = \'In Progress\'';
  }

  await req.tenantDb.query(
    `UPDATE \`tickets\` SET \`updated_at\` = NOW() ${statusUpdateSql} WHERE id = :id`,
    { replacements: { id } }
  );

  // Record Audit
  await req.tenantDb.query(`
    INSERT INTO \`ticket_audit_logs\` (
      \`id\`, \`ticket_id\`, \`action\`, \`actor_id\`, \`actor_name\`, \`actor_role\`, \`details\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, 'COMMENT_ADDED', :actorId, :actorName, :actorRole, :details, NOW()
    );
  `, {
    replacements: {
      id: crypto.randomUUID(),
      ticketId: id,
      actorId: senderId,
      actorName: senderName,
      actorRole: senderRole,
      details: isInternal ? `${senderName} posted an internal note.` : `${senderName} added a message to the conversation.`
    }
  });

  res.status(201).json(new ApiResponse(201, { messageId }, 'Message added successfully.'));
});

/**
 * PUT /api/support/tickets/:id/status
 * Transitions ticket status (Open, In Progress, Waiting for Response, Resolved, Closed, Reopened)
 */
const updateStatus = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const { id } = req.params;
  const { status, notes, reason } = req.body;

  const validStatuses = ['Open', 'Assigned', 'In Progress', 'Waiting for Response', 'Escalated', 'Resolved', 'Closed', 'Reopened'];
  if (!validStatuses.includes(status)) {
    throw new ApiError(400, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
  }

  const [ticket] = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` WHERE id = :id AND deleted_at IS NULL LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const actorId = employee?.id || req.user?.id;
  const actorName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : (req.user?.name || 'Staff');
  const actorRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Staff');

  const oldStatus = ticket.status;
  let updateFields = ['`status` = :status', '`updated_at` = NOW()'];
  const replacements = { id, status };

  if (status === 'Resolved') {
    updateFields.push('`resolution_notes` = :notes');
    updateFields.push('`resolved_at` = NOW()');
    updateFields.push('`resolved_by_id` = :actorId');
    updateFields.push('`resolved_by_name` = :actorName');
    replacements.notes = notes || 'Ticket marked as resolved by assignee.';
    replacements.actorId = actorId;
    replacements.actorName = actorName;
  } else if (status === 'Closed') {
    updateFields.push('`closed_at` = NOW()');
    updateFields.push('`closed_by_id` = :actorId');
    updateFields.push('`closed_by_name` = :actorName');
    replacements.actorId = actorId;
    replacements.actorName = actorName;
  } else if (status === 'Reopened') {
    updateFields.push('`reopened_at` = NOW()');
    updateFields.push('`reopened_by_id` = :actorId');
    updateFields.push('`reopened_reason` = :reason');
    replacements.actorId = actorId;
    replacements.reason = reason || notes || 'Ticket reopened for further clarification.';
  }

  await req.tenantDb.query(
    `UPDATE \`tickets\` SET ${updateFields.join(', ')} WHERE id = :id`,
    { replacements }
  );

  // Record Audit
  await req.tenantDb.query(`
    INSERT INTO \`ticket_audit_logs\` (
      \`id\`, \`ticket_id\`, \`action\`, \`actor_id\`, \`actor_name\`, \`actor_role\`,
      \`old_value\`, \`new_value\`, \`details\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, 'STATUS_CHANGE', :actorId, :actorName, :actorRole,
      :oldStatus, :newStatus, :details, NOW()
    );
  `, {
    replacements: {
      id: crypto.randomUUID(),
      ticketId: id,
      actorId,
      actorName,
      actorRole,
      oldStatus,
      newStatus: status,
      details: `Ticket status transitioned from "${oldStatus}" to "${status}" by ${actorName}.${notes ? ` Notes: ${notes}` : ''}`
    }
  });

  res.status(200).json(new ApiResponse(200, { status }, `Ticket status updated to "${status}".`));
});

/**
 * POST /api/support/tickets/:id/escalate
 * Escalates ticket up the reporting hierarchy with strict cycle prevention
 */
const escalateTicket = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const { id } = req.params;
  const { reason } = req.body;

  if (!reason || !reason.trim()) {
    throw new ApiError(400, 'Escalation reason is required.');
  }

  const [ticket] = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` WHERE id = :id AND deleted_at IS NULL LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  if (['Resolved', 'Closed'].includes(ticket.status)) {
    throw new ApiError(400, `Cannot escalate a ${ticket.status} ticket.`);
  }

  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const actorId = employee?.id || req.user?.id;
  const actorName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : (req.user?.name || 'Staff');
  const actorRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Manager');

  // Resolve next hierarchy authority
  const nextAuthority = await hierarchyService.resolveNextEscalation({ ticket, tenantDb: req.tenantDb });

  const escalationId = crypto.randomUUID();

  // 1. Record Ticket Escalation
  await req.tenantDb.query(`
    INSERT INTO \`ticket_escalations\` (
      \`id\`, \`ticket_id\`, \`escalated_by_id\`, \`escalated_by_name\`,
      \`escalated_from_id\`, \`escalated_from_name\`,
      \`escalated_to_id\`, \`escalated_to_name\`, \`escalated_to_role\`,
      \`hierarchy_step\`, \`reason\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, :escalatedById, :escalatedByName,
      :escalatedFromId, :escalatedFromName,
      :escalatedToId, :escalatedToName, :escalatedToRole,
      :hierarchyStep, :reason, NOW()
    );
  `, {
    replacements: {
      id: escalationId,
      ticketId: id,
      escalatedById: actorId,
      escalatedByName: actorName,
      escalatedFromId: ticket.assigned_to_id,
      escalatedFromName: ticket.assigned_to_name,
      escalatedToId: nextAuthority.nextAssigneeId,
      escalatedToName: nextAuthority.nextAssigneeName,
      escalatedToRole: nextAuthority.nextAssigneeRole,
      hierarchyStep: nextAuthority.hierarchyStep,
      reason: reason.trim()
    }
  });

  // 2. Record New Assignment
  await req.tenantDb.query(`
    INSERT INTO \`ticket_assignments\` (
      \`id\`, \`ticket_id\`, \`assigned_by_id\`, \`assigned_by_name\`,
      \`assigned_to_id\`, \`assigned_to_name\`, \`assigned_to_role\`,
      \`hierarchy_level\`, \`reason\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, :assignedById, :assignedByName,
      :assignedToId, :assignedToName, :assignedToRole,
      :hierarchyLevel, :reason, NOW()
    );
  `, {
    replacements: {
      id: crypto.randomUUID(),
      ticketId: id,
      assignedById: actorId,
      assignedByName: actorName,
      assignedToId: nextAuthority.nextAssigneeId,
      assignedToName: nextAuthority.nextAssigneeName,
      assignedToRole: nextAuthority.nextAssigneeRole,
      hierarchyLevel: nextAuthority.nextHierarchyLevel,
      reason: `Escalated: ${reason.trim()}`
    }
  });

  // 3. Update Ticket
  await req.tenantDb.query(`
    UPDATE \`tickets\` SET
      \`assigned_to_id\` = :nextAssigneeId,
      \`assigned_to_name\` = :nextAssigneeName,
      \`assigned_to_email\` = :nextAssigneeEmail,
      \`assigned_to_role\` = :nextAssigneeRole,
      \`hierarchy_level\` = :nextHierarchyLevel,
      \`hierarchy_step\` = :hierarchyStep,
      \`status\` = 'Escalated',
      \`updated_at\` = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      nextAssigneeId: nextAuthority.nextAssigneeId,
      nextAssigneeName: nextAuthority.nextAssigneeName,
      nextAssigneeEmail: nextAuthority.nextAssigneeEmail,
      nextAssigneeRole: nextAuthority.nextAssigneeRole,
      nextHierarchyLevel: nextAuthority.nextHierarchyLevel,
      hierarchyStep: nextAuthority.hierarchyStep
    }
  });

  // 4. Record Audit Log
  await req.tenantDb.query(`
    INSERT INTO \`ticket_audit_logs\` (
      \`id\`, \`ticket_id\`, \`action\`, \`actor_id\`, \`actor_name\`, \`actor_role\`,
      \`old_value\`, \`new_value\`, \`details\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, 'ESCALATED', :actorId, :actorName, :actorRole,
      :oldAssignee, :newAssignee, :details, NOW()
    );
  `, {
    replacements: {
      id: crypto.randomUUID(),
      ticketId: id,
      actorId,
      actorName,
      actorRole,
      oldAssignee: `${ticket.assigned_to_name} (${ticket.assigned_to_role})`,
      newAssignee: `${nextAuthority.nextAssigneeName} (${nextAuthority.nextAssigneeRole})`,
      details: `Escalated by ${actorName} to ${nextAuthority.nextAssigneeName} (${nextAuthority.nextAssigneeRole}). Reason: "${reason.trim()}"`
    }
  });

  res.status(200).json(new ApiResponse(200, {
    nextAssignee: nextAuthority,
    status: 'Escalated'
  }, `Ticket escalated successfully to ${nextAuthority.nextAssigneeName} (${nextAuthority.nextAssigneeRole}).`));
});

/**
 * GET /api/support/tickets/categories
 * Returns active ticket categories
 */
const getCategories = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const categories = await req.tenantDb.query(
    `SELECT * FROM \`ticket_categories\` WHERE is_active = 1 ORDER BY \`name\` ASC`,
    { type: QueryTypes.SELECT }
  );
  res.status(200).json(new ApiResponse(200, categories || [], 'Categories retrieved successfully.'));
});

/**
 * GET /api/support/tickets/stats
 * Returns ticket metrics and counts
 */
const getStats = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const rawRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Employee');
  const roleLower = String(rawRole).toLowerCase();
  const isSuperOrAdmin = roleLower.includes('admin') || roleLower.includes('superadmin') || roleLower === 'hr';
  const isManager = roleLower.includes('manager') || roleLower.includes('head') || roleLower === 'hod' || roleLower === 'departmenthead';

  const userEmpId = employee?.id || req.user?.id;
  const userEmail = req.user?.email;
  const userDept = employee?.department || req.user?.departmentName || req.user?.department || '';

  let scopeSql = '';
  const replacements = {
    userId: userEmpId,
    altUserId: req.user?.id || userEmpId,
    userEmail
  };

  if (!isSuperOrAdmin) {
    if (isManager) {
      scopeSql = `AND (
        raised_by_id = :userId OR raised_by_id = :altUserId OR raised_by_email = :userEmail
        OR assigned_to_id = :userId OR assigned_to_id = :altUserId OR assigned_to_email = :userEmail
        OR raised_by_dept = :userDept OR raised_by_dept LIKE :deptLike
      )`;
      replacements.userDept = userDept || 'Information Technology';
      replacements.deptLike = `%${userDept || 'IT'}%`;
    } else {
      scopeSql = 'AND (raised_by_id = :userId OR raised_by_id = :altUserId OR raised_by_email = :userEmail)';
    }
  }

  const [counts] = await req.tenantDb.query(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS \`open\`,
      SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress,
      SUM(CASE WHEN status = 'Waiting for Response' THEN 1 ELSE 0 END) AS waiting,
      SUM(CASE WHEN status = 'Escalated' THEN 1 ELSE 0 END) AS escalated,
      SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
      SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) AS closed,
      SUM(CASE WHEN status = 'Reopened' THEN 1 ELSE 0 END) AS reopened,
      SUM(CASE WHEN priority = 'Critical' AND status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS critical,
      SUM(CASE WHEN (assigned_to_id = :userId OR assigned_to_id = :altUserId OR assigned_to_email = :userEmail) AND status NOT IN ('Resolved', 'Closed') THEN 1 ELSE 0 END) AS assigned_to_me_pending
    FROM \`tickets\`
    WHERE deleted_at IS NULL ${scopeSql}
  `, { replacements: { ...replacements }, type: QueryTypes.SELECT });

  res.status(200).json(new ApiResponse(200, counts || {}, 'Ticket statistics retrieved successfully.'));
});

/**
 * POST /api/support/tickets/:id/approve
 * Submits Department Head or HR approval/rejection for the ticket
 * Dual-approval rule: BOTH Department Head AND HR must approve before overall status is 'Accepted'.
 */
const submitApproval = asyncHandler(async (req, res) => {
  await ensureTables(req.tenantDb);
  const { id } = req.params;
  const { roleType, decision, remarks } = req.body;

  if (!decision || !['Approved', 'Rejected'].includes(decision)) {
    throw new ApiError(400, 'Decision must be either Approved or Rejected.');
  }

  const [ticket] = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` WHERE id = :id AND deleted_at IS NULL LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const employee = await hierarchyService.findEmployeeByUser(req.user, req.tenantDb);
  const actorId = employee?.id || req.user?.id;
  const actorName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : (req.user?.name || 'Staff');
  const rawRole = typeof req.user?.role === 'object' ? req.user?.role?.name : (req.user?.role || 'Staff');
  const roleLower = String(rawRole).toLowerCase();

  const isHR = roleType === 'hr' || roleLower.includes('admin') || roleLower.includes('hr');
  const isDeptHead = roleType === 'dept_head' || roleLower.includes('manager') || roleLower.includes('head') || roleLower === 'hod';
  const actingType = roleType || (isDeptHead && !isHR ? 'dept_head' : 'hr');

  let deptHeadStatus = ticket.dept_head_status || 'Pending';
  let deptHeadName = ticket.dept_head_name;
  let hrStatus = ticket.hr_status || 'Pending';
  let hrName = ticket.hr_name;

  let updateFields = ['`updated_at` = NOW()'];
  const replacements = { id, actorId, actorName, remarks: remarks?.trim() || null };

  if (actingType === 'dept_head') {
    deptHeadStatus = decision;
    deptHeadName = actorName;
    updateFields.push('`dept_head_status` = :deptHeadStatus');
    updateFields.push('`dept_head_id` = :actorId');
    updateFields.push('`dept_head_name` = :actorName');
    updateFields.push('`dept_head_action_at` = NOW()');
    updateFields.push('`dept_head_remarks` = :remarks');
    replacements.deptHeadStatus = decision;
  } else {
    hrStatus = decision;
    hrName = actorName;
    updateFields.push('`hr_status` = :hrStatus');
    updateFields.push('`hr_id` = :actorId');
    updateFields.push('`hr_name` = :actorName');
    updateFields.push('`hr_action_at` = NOW()');
    updateFields.push('`hr_remarks` = :remarks');
    replacements.hrStatus = decision;

    const raiserRoleLower = String(ticket.raised_by_role || '').toLowerCase();
    const isDeptHeadRaised = raiserRoleLower.includes('head') || raiserRoleLower.includes('hod') || raiserRoleLower.includes('departmenthead');
    if (isDeptHeadRaised && decision === 'Approved' && deptHeadStatus !== 'Approved') {
      deptHeadStatus = 'Approved';
      deptHeadName = ticket.raised_by_name || 'Department Head';
      updateFields.push('`dept_head_status` = :autoDeptStatus');
      replacements.autoDeptStatus = 'Approved';
    }
  }

  let newOverallStatus = ticket.status;
  let auditDetail = '';

  if (deptHeadStatus === 'Rejected' || hrStatus === 'Rejected') {
    newOverallStatus = 'Rejected';
    auditDetail = `Ticket rejected by ${actorName} (${actingType === 'dept_head' ? 'Department Head' : 'HR'}): ${remarks || 'No remarks provided.'}`;
  } else if (deptHeadStatus === 'Approved' && hrStatus === 'Approved') {
    newOverallStatus = 'Accepted';
    updateFields.push('`resolved_at` = NOW()');
    updateFields.push('`resolved_by_id` = :actorId');
    updateFields.push('`resolved_by_name` = :actorName');
    updateFields.push('`resolution_notes` = :resNotes');
    replacements.resNotes = `Dual-approval complete: Approved by Department Head (${deptHeadName}) and HR (${hrName}).`;
    auditDetail = `Ticket fully Accepted! Approved by Department Head (${deptHeadName}) and HR (${hrName}).`;
  } else if (deptHeadStatus === 'Approved' && hrStatus !== 'Approved') {
    newOverallStatus = 'Approved by Dept Head (Pending HR)';
    auditDetail = `Approved by Department Head (${actorName}). Awaiting HR approval.`;
  } else if (hrStatus === 'Approved' && deptHeadStatus !== 'Approved') {
    newOverallStatus = 'Approved by HR (Pending Dept Head)';
    auditDetail = `Approved by HR (${actorName}). Awaiting Department Head approval.`;
  }

  updateFields.push('`status` = :newStatus');
  replacements.newStatus = newOverallStatus;

  await req.tenantDb.query(
    `UPDATE \`tickets\` SET ${updateFields.join(', ')} WHERE id = :id`,
    { replacements }
  );

  // Add notification message
  const msgText = actingType === 'dept_head'
    ? `[Department Head Approval] ${actorName} has marked this ticket as ${decision}. ${decision === 'Approved' ? 'Awaiting HR approval.' : 'Reason: ' + (remarks || 'None')}`
    : `[HR Approval] ${actorName} has marked this ticket as ${decision}. ${decision === 'Approved' ? (deptHeadStatus === 'Approved' ? 'All approvals completed! Ticket is officially Accepted.' : 'Awaiting Department Head approval.') : 'Reason: ' + (remarks || 'None')}`;

  await req.tenantDb.query(`
    INSERT INTO \`ticket_messages\` (
      \`id\`, \`ticket_id\`, \`sender_id\`, \`sender_name\`, \`sender_role\`, \`message\`, \`is_internal\`, \`created_at\`
    ) VALUES (
      :msgId, :ticketId, :senderId, :senderName, :senderRole, :msgText, 0, NOW()
    );
  `, {
    replacements: {
      msgId: crypto.randomUUID(),
      ticketId: id,
      senderId: actorId,
      senderName: actorName,
      senderRole: actingType === 'dept_head' ? 'Department Head' : 'HR Administrator',
      msgText
    }
  });

  // Record Audit
  await req.tenantDb.query(`
    INSERT INTO \`ticket_audit_logs\` (
      \`id\`, \`ticket_id\`, \`action\`, \`actor_id\`, \`actor_name\`, \`actor_role\`,
      \`old_value\`, \`new_value\`, \`details\`, \`created_at\`
    ) VALUES (
      :id, :ticketId, 'APPROVAL_ACTION', :actorId, :actorName, :actorRole,
      :oldStatus, :newStatus, :details, NOW()
    );
  `, {
    replacements: {
      id: crypto.randomUUID(),
      ticketId: id,
      actorId,
      actorName,
      actorRole: rawRole,
      oldStatus: ticket.status,
      newStatus: newOverallStatus,
      details: auditDetail
    }
  });

  const [updated] = await req.tenantDb.query(
    `SELECT * FROM \`tickets\` WHERE id = :id LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  res.status(200).json(new ApiResponse(200, updated, auditDetail));
});

module.exports = {
  previewHierarchy,
  createTicket,
  getTickets,
  getTicketById,
  addMessage,
  updateStatus,
  escalateTicket,
  getCategories,
  getStats,
  submitApproval,
};
