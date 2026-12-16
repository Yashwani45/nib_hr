// backend/services/support/hierarchyResolution.service.js
const { QueryTypes } = require('sequelize');
const logger = require('../../config/logger');

class HierarchyResolutionService {
  /**
   * Resolves the Employee record associated with a user account
   */
  async findEmployeeByUser(user, tenantDb) {
    if (!user) return null;

    const userId = typeof user === 'object' ? (user.id || user.userId) : user;
    const userEmail = typeof user === 'object' ? user.email : null;

    try {
      // 1. Check by direct user_id / userId
      if (userId) {
        const [rows] = await tenantDb.query(
          `SELECT * FROM employees 
           WHERE (user_id = :userId OR userId = :userId)
           LIMIT 1`,
          { replacements: { userId }, type: QueryTypes.SELECT }
        );
        if (rows) return rows;
      }

      // 2. Check by email / officialEmail
      if (userEmail) {
        const [rows] = await tenantDb.query(
          `SELECT * FROM employees 
           WHERE (LOWER(email) = LOWER(:email) OR LOWER(officialEmail) = LOWER(:email))
           LIMIT 1`,
          { replacements: { email: userEmail }, type: QueryTypes.SELECT }
        );
        if (rows) return rows;
      }

      // 3. Check by employee name match if user has name
      if (typeof user === 'object' && user.name && user.name !== 'Admin' && user.name !== 'Employee') {
        const [rows] = await tenantDb.query(
          `SELECT * FROM employees 
           WHERE (LOWER(employee_name) = LOWER(:name) OR LOWER(employeeName) = LOWER(:name))
           LIMIT 1`,
          { replacements: { name: user.name }, type: QueryTypes.SELECT }
        );
        if (rows) return rows;
      }

      return null;
    } catch (err) {
      logger.error(`[findEmployeeByUser Error] ${err.message}`);
      return null;
    }
  }

  /**
   * Finds employee by primary ID
   */
  async findEmployeeById(empId, tenantDb) {
    if (!empId) return null;
    try {
      const [rows] = await tenantDb.query(
        `SELECT * FROM employees WHERE id = :empId  LIMIT 1`,
        { replacements: { empId }, type: QueryTypes.SELECT }
      );
      return rows || null;
    } catch (err) {
      return null;
    }
  }

  /**
   * Resolves the Fallback Authorized HR / Admin employee
   */
  async getAuthorizedHrAdminFallback(tenantDb, excludeIds = []) {
    try {
      const excludeClause = excludeIds.length > 0 ? `AND id NOT IN (:excludeIds)` : '';

      const [hrRows] = await tenantDb.query(
        `SELECT * FROM employees 
         WHERE (designation LIKE '%HR%' 
            OR department LIKE '%Human Resources%' 
            OR designation LIKE '%Admin%')
           ${excludeClause}
         ORDER BY 
           CASE 
             WHEN designation LIKE '%Director%' OR designation LIKE '%Senior HR%' THEN 1
             WHEN designation LIKE '%Manager%' THEN 2
             ELSE 3
           END ASC
         LIMIT 1`,
        { replacements: { excludeIds }, type: QueryTypes.SELECT }
      );

      if (hrRows) {
        return {
          id: hrRows.id,
          name: hrRows.employee_name || `${hrRows.firstName || ''} ${hrRows.lastName || ''}`.trim() || 'HR Operations',
          email: hrRows.email || hrRows.officialEmail || 'hr@nib.com',
          role: hrRows.designation || 'Authorized HR / Admin',
          department: hrRows.department || 'Human Resources',
          designation: hrRows.designation || 'HR Operations'
        };
      }

      // Final fallback to real HR if exists
      return {
        id: 'sys-admin-fallback',
        name: 'Pooja Hegde (Senior HR Manager)',
        email: 'hr@nib.com',
        role: 'Authorized HR / Admin',
        department: 'Human Resources',
        designation: 'Senior HR Manager'
      };
    } catch (err) {
      return {
        id: 'sys-admin-fallback',
        name: 'Pooja Hegde (Senior HR Manager)',
        email: 'hr@nib.com',
        role: 'Authorized HR / Admin',
        department: 'Human Resources',
        designation: 'Senior HR Manager'
      };
    }
  }

  /**
   * Resolves an Admin recipient from employees or falls back to Corporate Admin
   */
  async getAdminFallback(tenantDb, excludeIds = []) {
    try {
      const cleanExclude = (excludeIds || []).filter(Boolean);
      const excludeClause = cleanExclude.length > 0 ? `AND id NOT IN (:excludeIds)` : '';
      const [adminRow] = await tenantDb.query(
        `SELECT * FROM employees
         WHERE (designation LIKE '%Admin%' OR designation LIKE '%Director%' OR department LIKE '%Administration%')
           ${excludeClause}
         ORDER BY CASE WHEN designation LIKE '%Admin%' THEN 1 ELSE 2 END ASC
         LIMIT 1`,
        { replacements: { excludeIds: cleanExclude }, type: QueryTypes.SELECT }
      );
      if (adminRow) {
        return {
          id: adminRow.id,
          name: adminRow.employee_name || `${adminRow.firstName || ''} ${adminRow.lastName || ''}`.trim() || 'Corporate Admin',
          email: adminRow.email || adminRow.officialEmail || 'admin@nib.com',
          role: adminRow.designation || 'Admin',
          department: adminRow.department || 'Administration',
          designation: adminRow.designation || 'Administrator'
        };
      }
    } catch (err) {}
    return {
      id: 'sys-admin-desk',
      name: 'Corporate Admin',
      email: 'admin@nib.com',
      role: 'Admin',
      department: 'Administration',
      designation: 'Administrator'
    };
  }

  /**
   * Resolves initial hierarchy assignment when ticket is first created
   * Follows: Employee → Reporting Manager → Department Head → Authorized HR/Admin
   */
  async resolveInitialAssignee({ employee, category, tenantDb }) {
    if (!employee) {
      const fallback = await this.getAuthorizedHrAdminFallback(tenantDb);
      return {
        assigneeId: fallback.id,
        assigneeName: fallback.name,
        assigneeEmail: fallback.email,
        assigneeRole: fallback.role,
        hierarchyLevel: 1,
        hierarchyStep: 'System → Authorized HR/Admin'
      };
    }

    const empId = employee.id;
    const empName = employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim();

    // 1. Look for explicit manager_id
    if (employee.manager_id && employee.manager_id !== empId) {
      const mgr = await this.findEmployeeById(employee.manager_id, tenantDb);
      if (mgr && mgr.id !== empId) {
        const mgrName = mgr.employee_name || `${mgr.firstName || ''} ${mgr.lastName || ''}`.trim();
        return {
          assigneeId: mgr.id,
          assigneeName: mgrName,
          assigneeEmail: mgr.email || mgr.officialEmail,
          assigneeRole: 'Reporting Manager',
          hierarchyLevel: 1,
          hierarchyStep: `${empName} → ${mgrName} (Reporting Manager)`
        };
      }
    }

    // 2. Look for reportingManager name
    if (employee.reportingManager && typeof employee.reportingManager === 'string' && employee.reportingManager.trim()) {
      const cleanMgrName = employee.reportingManager.trim().toLowerCase();
      const [mgrByName] = await tenantDb.query(
        `SELECT * FROM employees 
         WHERE (LOWER(employee_name) = :mgrName 
            OR LOWER(employee_name) LIKE :likeName 
            OR LOWER(CONCAT(firstName, ' ', lastName)) LIKE :likeName
            OR LOWER(email) = :mgrName)
           AND id != :empId 
            
         LIMIT 1`,
        { 
          replacements: { 
            mgrName: cleanMgrName, 
            likeName: `%${cleanMgrName}%`, 
            empId 
          }, 
          type: QueryTypes.SELECT 
        }
      );

      if (mgrByName && mgrByName.id !== empId) {
        const mgrName = mgrByName.employee_name || `${mgrByName.firstName || ''} ${mgrByName.lastName || ''}`.trim();
        return {
          assigneeId: mgrByName.id,
          assigneeName: mgrName,
          assigneeEmail: mgrByName.email || mgrByName.officialEmail,
          assigneeRole: 'Reporting Manager',
          hierarchyLevel: 1,
          hierarchyStep: `${empName} → ${mgrName} (Reporting Manager)`
        };
      }
    }

    // 3. Check employee_reporting_relations table
    try {
      const [relRow] = await tenantDb.query(
        `SELECT e.* FROM employee_reporting_relations r
         JOIN employees e ON r.manager_id = e.id
         WHERE r.employee_id = :empId 
           AND (r.status = 'Active' OR r.status IS NULL)
           AND e.id != :empId
           
         LIMIT 1`,
        { replacements: { empId }, type: QueryTypes.SELECT }
      );

      if (relRow && relRow.id !== empId) {
        const mgrName = relRow.employee_name || `${relRow.firstName || ''} ${relRow.lastName || ''}`.trim();
        return {
          assigneeId: relRow.id,
          assigneeName: mgrName,
          assigneeEmail: relRow.email || relRow.officialEmail,
          assigneeRole: 'Reporting Manager',
          hierarchyLevel: 1,
          hierarchyStep: `${empName} → ${mgrName} (Reporting Manager)`
        };
      }
    } catch (e) {}

    // 4. If employee has no direct reporting manager (e.g. Employee is already a Team Lead or Manager):
    // Check Department Head
    const deptId = employee.department_id || employee.departmentId;
    const deptName = employee.department;

    if (deptId || deptName) {
      const [deptHead] = await tenantDb.query(
        `SELECT e.* FROM departments d
         JOIN employees e ON d.head_employee_id = e.id
         WHERE (d.id = :deptId OR LOWER(d.dept_name) = LOWER(:deptName))
           AND e.id != :empId
           
         LIMIT 1`,
        { replacements: { deptId: deptId || '', deptName: deptName || '', empId }, type: QueryTypes.SELECT }
      );

      if (deptHead && deptHead.id !== empId) {
        const headName = deptHead.employee_name || `${deptHead.firstName || ''} ${deptHead.lastName || ''}`.trim();
        return {
          assigneeId: deptHead.id,
          assigneeName: headName,
          assigneeEmail: deptHead.email || deptHead.officialEmail,
          assigneeRole: 'Department Head',
          hierarchyLevel: 2,
          hierarchyStep: `${empName} → ${headName} (Department Head)`
        };
      }
    }

    // 5. Fallback: Authorized HR / Admin
    const fallback = await this.getAuthorizedHrAdminFallback(tenantDb, [empId]);
    return {
      assigneeId: fallback.id,
      assigneeName: fallback.name,
      assigneeEmail: fallback.email,
      assigneeRole: fallback.role,
      hierarchyLevel: 3,
      hierarchyStep: `${empName} → ${fallback.name} (Authorized HR/Admin)`
    };
  }

  /**
   * Resolves next escalation recipient following hierarchy:
   * Reporting Manager → Department Head → Higher Management → Authorized HR/Admin
   * Strictly prevents circular escalation.
   */
  async resolveNextEscalation({ ticket, tenantDb }) {
    if (!ticket) throw new Error('Ticket is required for escalation.');

    // 1. Build list of visited IDs to prevent circular loops
    const visitedIds = new Set();
    if (ticket.raised_by_id) visitedIds.add(ticket.raised_by_id);
    if (ticket.assigned_to_id) visitedIds.add(ticket.assigned_to_id);

    // Fetch past escalations for this ticket
    const [pastEscalations] = await tenantDb.query(
      `SELECT escalated_from_id, escalated_to_id FROM ticket_escalations WHERE ticket_id = :ticketId`,
      { replacements: { ticketId: ticket.id } }
    );

    if (pastEscalations && pastEscalations.length > 0) {
      pastEscalations.forEach(e => {
        if (e.escalated_from_id) visitedIds.add(e.escalated_from_id);
        if (e.escalated_to_id) visitedIds.add(e.escalated_to_id);
      });
    }

    const currentAssignee = await this.findEmployeeById(ticket.assigned_to_id, tenantDb);
    const currentName = ticket.assigned_to_name || 'Current Assignee';
    const currentRole = ticket.assigned_to_role || 'Reporting Manager';
    const nextLevel = (ticket.hierarchy_level || 1) + 1;

    // Step A: Check current assignee's reporting manager
    if (currentAssignee) {
      let nextMgr = null;
      if (currentAssignee.manager_id && !visitedIds.has(currentAssignee.manager_id)) {
        nextMgr = await this.findEmployeeById(currentAssignee.manager_id, tenantDb);
      }
      if (!nextMgr && currentAssignee.reportingManager) {
        const cleanName = currentAssignee.reportingManager.trim().toLowerCase();
        const [foundMgr] = await tenantDb.query(
          `SELECT * FROM employees 
           WHERE (LOWER(employee_name) = :mgrName 
              OR LOWER(employee_name) LIKE :likeName 
              OR LOWER(CONCAT(firstName, ' ', lastName)) LIKE :likeName)
             AND id NOT IN (:visitedList)
              
           LIMIT 1`,
          { 
            replacements: { 
              mgrName: cleanName, 
              likeName: `%${cleanName}%`, 
              visitedList: Array.from(visitedIds) 
            }, 
            type: QueryTypes.SELECT 
          }
        );
        if (foundMgr) nextMgr = foundMgr;
      }

      if (nextMgr && !visitedIds.has(nextMgr.id)) {
        const mgrName = nextMgr.employee_name || `${nextMgr.firstName || ''} ${nextMgr.lastName || ''}`.trim();
        return {
          nextAssigneeId: nextMgr.id,
          nextAssigneeName: mgrName,
          nextAssigneeEmail: nextMgr.email || nextMgr.officialEmail,
          nextAssigneeRole: 'Higher Management',
          nextHierarchyLevel: nextLevel,
          hierarchyStep: `${currentName} (${currentRole}) → ${mgrName} (Higher Management)`
        };
      }

      // Step B: If no higher manager, check Department Head
      const deptId = currentAssignee.department_id || currentAssignee.departmentId;
      const deptName = currentAssignee.department;
      if (deptId || deptName) {
        const [deptHead] = await tenantDb.query(
          `SELECT e.* FROM departments d
           JOIN employees e ON d.head_employee_id = e.id
           WHERE (d.id = :deptId OR LOWER(d.dept_name) = LOWER(:deptName))
             AND e.id NOT IN (:visitedList)
             
           LIMIT 1`,
          { 
            replacements: { 
              deptId: deptId || '', 
              deptName: deptName || '', 
              visitedList: Array.from(visitedIds) 
            }, 
            type: QueryTypes.SELECT 
          }
        );

        if (deptHead && !visitedIds.has(deptHead.id)) {
          const headName = deptHead.employee_name || `${deptHead.firstName || ''} ${deptHead.lastName || ''}`.trim();
          return {
            nextAssigneeId: deptHead.id,
            nextAssigneeName: headName,
            nextAssigneeEmail: deptHead.email || deptHead.officialEmail,
            nextAssigneeRole: 'Department Head',
            nextHierarchyLevel: nextLevel,
            hierarchyStep: `${currentName} (${currentRole}) → ${headName} (Department Head)`
          };
        }
      }
    }

    // Step C: Fallback to Authorized HR / Admin
    const fallback = await this.getAuthorizedHrAdminFallback(tenantDb, Array.from(visitedIds));
    return {
      nextAssigneeId: fallback.id,
      nextAssigneeName: fallback.name,
      nextAssigneeEmail: fallback.email,
      nextAssigneeRole: fallback.role,
      nextHierarchyLevel: nextLevel,
      hierarchyStep: `${currentName} (${currentRole}) → ${fallback.name} (Authorized HR/Admin)`
    };
  }

  /**
   * Resolves explicit assignee selected by user from the hierarchy options
   */
  async resolveExplicitAssignee({ employee, assignedToId, tenantDb }) {
    if (!assignedToId || assignedToId === 'auto') return null;

    const empName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : 'Employee';
    const target = await this.findEmployeeById(assignedToId, tenantDb);
    if (target) {
      const targetName = target.employee_name || `${target.firstName || ''} ${target.lastName || ''}`.trim();
      const targetRole = target.designation || (target.department ? `${target.department} Lead` : 'Manager');
      return {
        assigneeId: target.id,
        assigneeName: targetName,
        assigneeEmail: target.email || target.officialEmail,
        assigneeRole: targetRole,
        hierarchyLevel: 1,
        hierarchyStep: `${empName} → ${targetName} (${targetRole})`
      };
    }

    if (assignedToId === 'sys-admin-fallback') {
      const fallback = await this.getAuthorizedHrAdminFallback(tenantDb);
      return {
        assigneeId: fallback.id,
        assigneeName: fallback.name,
        assigneeEmail: fallback.email,
        assigneeRole: fallback.role,
        hierarchyLevel: 1,
        hierarchyStep: `${empName} → ${fallback.name}`
      };
    }

    if (assignedToId === 'sys-admin-desk') {
      const adminFallback = await this.getAdminFallback(tenantDb);
      return {
        assigneeId: adminFallback.id,
        assigneeName: adminFallback.name,
        assigneeEmail: adminFallback.email,
        assigneeRole: adminFallback.role,
        hierarchyLevel: 1,
        hierarchyStep: `${empName} → ${adminFallback.name} (Admin)`
      };
    }

    return null;
  }

  /**
   * Returns the entire available hierarchy options for an employee so they can see / select exactly who to send to
   */
  async resolveHierarchyOptions({ employee, user, category, tenantDb }) {
    const chain = [];
    const empId = employee?.id;
    const rawRole = typeof user?.role === 'object' ? user?.role?.name : (user?.role || '');
    const roleStr = `${rawRole} ${employee?.designation || ''}`.toLowerCase();
    const isDeptHead = roleStr.includes('head') || roleStr.includes('hod') || roleStr.includes('departmenthead');

    if (isDeptHead) {
      const hrTarget = await this.getAuthorizedHrAdminFallback(tenantDb, [empId]);
      const adminTarget = await this.getAdminFallback(tenantDb, [empId, hrTarget?.id]);
      const empName = employee ? (employee.employee_name || `${employee.firstName || ''} ${employee.lastName || ''}`.trim()) : (user?.name || 'Department Head');

      if (hrTarget) {
        chain.push({
          id: hrTarget.id,
          name: hrTarget.name,
          role: hrTarget.role || 'HR Manager',
          email: hrTarget.email,
          level: 1,
          label: `HR: ${hrTarget.name} (${hrTarget.designation || 'HR'})`,
          isDefault: true
        });
      }
      if (adminTarget && adminTarget.id !== hrTarget?.id) {
        chain.push({
          id: adminTarget.id,
          name: adminTarget.name,
          role: adminTarget.role || 'Admin',
          email: adminTarget.email,
          level: 2,
          label: `Admin: ${adminTarget.name} (${adminTarget.designation || 'Admin'})`,
          isDefault: false
        });
      }

      let availableManagers = [];
      try {
        const mgrRows = await tenantDb.query(
          `SELECT id, employee_name, firstName, lastName, designation, department, email 
           FROM employees 
           WHERE (designation LIKE '%HR%' 
              OR designation LIKE '%Admin%' 
              OR department LIKE '%Human Resources%'
              OR designation LIKE '%Director%')
             AND id != :empId
           ORDER BY employee_name ASC
           LIMIT 20`,
          { replacements: { empId: empId || '' }, type: QueryTypes.SELECT }
        );
        availableManagers = (mgrRows || []).map(m => ({
          id: m.id,
          name: m.employee_name || `${m.firstName || ''} ${m.lastName || ''}`.trim(),
          role: m.designation || m.department || 'HR/Admin',
          email: m.email,
          department: m.department
        }));
      } catch (e) {}

      const initialTarget = hrTarget ? {
        assigneeId: hrTarget.id,
        assigneeName: hrTarget.name,
        assigneeEmail: hrTarget.email,
        assigneeRole: hrTarget.role || 'HR',
        hierarchyLevel: 1,
        hierarchyStep: `${empName} (Department Head) → ${hrTarget.name} (HR / Admin)`
      } : null;

      return {
        isDeptHead: true,
        hierarchyChain: chain,
        targetAssignee: initialTarget,
        availableManagers
      };
    }

    // 1. Direct Reporting Manager
    const initial = await this.resolveInitialAssignee({ employee, category, tenantDb });
    if (initial && initial.assigneeId) {
      chain.push({
        id: initial.assigneeId,
        name: initial.assigneeName,
        role: initial.assigneeRole,
        email: initial.assigneeEmail,
        level: 1,
        label: `Reporting Authority: ${initial.assigneeName} (${initial.assigneeRole})`,
        isDefault: true
      });
    }

    // 2. Department Head (if different from Reporting Manager)
    if (employee && (employee.department_id || employee.department)) {
      try {
        const [deptHead] = await tenantDb.query(
          `SELECT e.* FROM departments d
           JOIN employees e ON d.head_employee_id = e.id
           WHERE (d.id = :deptId OR LOWER(d.dept_name) = LOWER(:deptName))
             AND e.id != :empId
           LIMIT 1`,
          { replacements: { deptId: employee.department_id || '', deptName: employee.department || '', empId }, type: QueryTypes.SELECT }
        );
        if (deptHead && deptHead.id !== initial?.assigneeId && deptHead.id !== empId) {
          const headName = deptHead.employee_name || `${deptHead.firstName || ''} ${deptHead.lastName || ''}`.trim();
          chain.push({
            id: deptHead.id,
            name: headName,
            role: 'Department Head',
            email: deptHead.email || deptHead.officialEmail,
            level: 2,
            label: `Department Head: ${headName} (${deptHead.department || 'HOD'})`,
            isDefault: false
          });
        }
      } catch (e) {}
    }

    // 3. Senior HR Manager / HR Desk
    try {
      const hrFallback = await this.getAuthorizedHrAdminFallback(tenantDb, [empId, initial?.assigneeId]);
      if (hrFallback && hrFallback.id !== initial?.assigneeId) {
        chain.push({
          id: hrFallback.id,
          name: hrFallback.name,
          role: hrFallback.role || 'HR Head',
          email: hrFallback.email,
          level: 3,
          label: `HR Desk: ${hrFallback.name} (${hrFallback.designation || 'HR Desk'})`,
          isDefault: chain.length === 0
        });
      }
    } catch (e) {}

    // 4. Also fetch active managers / team leads for easy direct selection
    let availableManagers = [];
    try {
      const mgrRows = await tenantDb.query(
        `SELECT id, employee_name, firstName, lastName, designation, department, email 
         FROM employees 
         WHERE (designation LIKE '%Manager%' 
            OR designation LIKE '%Head%' 
            OR designation LIKE '%Lead%'
            OR designation LIKE '%Director%'
            OR designation LIKE '%Admin%'
            OR designation LIKE '%HR%')
           AND id != :empId
         ORDER BY employee_name ASC
         LIMIT 20`,
        { replacements: { empId: empId || '' }, type: QueryTypes.SELECT }
      );
      availableManagers = (mgrRows || []).map(m => ({
        id: m.id,
        name: m.employee_name || `${m.firstName || ''} ${m.lastName || ''}`.trim(),
        role: m.designation || m.department || 'Manager',
        email: m.email,
        department: m.department
      }));
    } catch (e) {}

    return {
      hierarchyChain: chain,
      targetAssignee: initial,
      availableManagers
    };
  }
}

module.exports = new HierarchyResolutionService();
