// backend/migrations/ticket_hierarchy_schema.js
const { QueryTypes } = require('sequelize');
const logger = require('../config/logger');

/**
 * Self-healing DDL to provision all hierarchy-based ticket management tables
 * and seed required categories on the target tenant database.
 */
const ensureTicketHierarchyTables = async (tenantDb) => {
  if (!tenantDb) return;

  try {
    // 1. ticket_categories
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`ticket_categories\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`name\` VARCHAR(100) NOT NULL,
        \`code\` VARCHAR(50) NOT NULL UNIQUE,
        \`description\` TEXT NULL,
        \`default_priority\` VARCHAR(20) DEFAULT 'Medium',
        \`sla_hours\` INT DEFAULT 24,
        \`is_active\` TINYINT(1) DEFAULT 1,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 2. tickets (Core Ticket Entity)
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`tickets\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`ticket_number\` VARCHAR(50) NOT NULL UNIQUE,
        \`subject\` VARCHAR(255) NOT NULL,
        \`category\` VARCHAR(100) NOT NULL,
        \`category_id\` CHAR(36) NULL,
        \`description\` LONGTEXT NOT NULL,
        \`priority\` ENUM('Low', 'Medium', 'High', 'Critical') NOT NULL DEFAULT 'Medium',
        \`status\` ENUM('Open', 'Assigned', 'In Progress', 'Waiting for Response', 'Escalated', 'Resolved', 'Closed', 'Reopened') NOT NULL DEFAULT 'Open',
        \`raised_by_id\` CHAR(36) NOT NULL,
        \`raised_by_name\` VARCHAR(150) NOT NULL,
        \`raised_by_email\` VARCHAR(150) NULL,
        \`raised_by_dept\` VARCHAR(150) NULL,
        \`raised_by_role\` VARCHAR(100) NULL,
        \`assigned_to_id\` CHAR(36) NULL,
        \`assigned_to_name\` VARCHAR(150) NULL,
        \`assigned_to_email\` VARCHAR(150) NULL,
        \`assigned_to_role\` VARCHAR(100) NULL,
        \`hierarchy_level\` INT NOT NULL DEFAULT 1,
        \`hierarchy_step\` VARCHAR(150) NULL,
        \`resolution_notes\` LONGTEXT NULL,
        \`resolved_at\` DATETIME NULL,
        \`resolved_by_id\` CHAR(36) NULL,
        \`resolved_by_name\` VARCHAR(150) NULL,
        \`closed_at\` DATETIME NULL,
        \`closed_by_id\` CHAR(36) NULL,
        \`closed_by_name\` VARCHAR(150) NULL,
        \`reopened_at\` DATETIME NULL,
        \`reopened_by_id\` CHAR(36) NULL,
        \`reopened_reason\` TEXT NULL,
        \`attachments_json\` LONGTEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        \`deleted_at\` TIMESTAMP NULL,
        INDEX idx_raised_by (\`raised_by_id\`),
        INDEX idx_assigned_to (\`assigned_to_id\`),
        INDEX idx_status (\`status\`),
        INDEX idx_category (\`category\`),
        INDEX idx_priority (\`priority\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 3. ticket_messages (Comments & Conversations)
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`ticket_messages\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`ticket_id\` CHAR(36) NOT NULL,
        \`sender_id\` CHAR(36) NOT NULL,
        \`sender_name\` VARCHAR(150) NOT NULL,
        \`sender_email\` VARCHAR(150) NULL,
        \`sender_role\` VARCHAR(100) NOT NULL DEFAULT 'Employee',
        \`message\` LONGTEXT NOT NULL,
        \`is_internal\` TINYINT(1) NOT NULL DEFAULT 0,
        \`attachments_json\` LONGTEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tkt_msg (\`ticket_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 4. ticket_escalations (Escalation Chain & History)
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`ticket_escalations\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`ticket_id\` CHAR(36) NOT NULL,
        \`escalated_by_id\` CHAR(36) NOT NULL,
        \`escalated_by_name\` VARCHAR(150) NOT NULL,
        \`escalated_from_id\` CHAR(36) NULL,
        \`escalated_from_name\` VARCHAR(150) NULL,
        \`escalated_to_id\` CHAR(36) NOT NULL,
        \`escalated_to_name\` VARCHAR(150) NOT NULL,
        \`escalated_to_role\` VARCHAR(100) NOT NULL,
        \`hierarchy_step\` VARCHAR(150) NOT NULL,
        \`reason\` LONGTEXT NOT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tkt_esc (\`ticket_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 5. ticket_assignments (Assignment History)
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`ticket_assignments\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`ticket_id\` CHAR(36) NOT NULL,
        \`assigned_by_id\` CHAR(36) NULL,
        \`assigned_by_name\` VARCHAR(150) NULL,
        \`assigned_to_id\` CHAR(36) NOT NULL,
        \`assigned_to_name\` VARCHAR(150) NOT NULL,
        \`assigned_to_role\` VARCHAR(100) NULL,
        \`hierarchy_level\` INT NOT NULL DEFAULT 1,
        \`reason\` VARCHAR(255) NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tkt_assign (\`ticket_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 6. ticket_attachments
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`ticket_attachments\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`ticket_id\` CHAR(36) NOT NULL,
        \`message_id\` CHAR(36) NULL,
        \`file_name\` VARCHAR(255) NOT NULL,
        \`file_url\` TEXT NOT NULL,
        \`file_type\` VARCHAR(100) NULL,
        \`file_size\` VARCHAR(50) NULL,
        \`uploaded_by_id\` CHAR(36) NOT NULL,
        \`uploaded_by_name\` VARCHAR(150) NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tkt_att (\`ticket_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 7. ticket_audit_logs (Activity History)
    await tenantDb.query(`
      CREATE TABLE IF NOT EXISTS \`ticket_audit_logs\` (
        \`id\` CHAR(36) NOT NULL PRIMARY KEY,
        \`ticket_id\` CHAR(36) NOT NULL,
        \`action\` VARCHAR(100) NOT NULL,
        \`actor_id\` CHAR(36) NOT NULL,
        \`actor_name\` VARCHAR(150) NOT NULL,
        \`actor_role\` VARCHAR(100) NULL,
        \`old_value\` TEXT NULL,
        \`new_value\` TEXT NULL,
        \`details\` TEXT NULL,
        \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_tkt_audit (\`ticket_id\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Seed 7 Mandated Ticket Categories
    const defaultCategories = [
      { id: 'cat-hr-support-001', code: 'HR_SUPPORT', name: 'HR Support', desc: 'HR policies, employee records, onboarding, letters, and general HR queries.', prio: 'Medium', sla: 24 },
      { id: 'cat-it-support-002', code: 'IT_SUPPORT', name: 'IT Support', desc: 'Hardware, software, VPN, email, systems access, and technical assistance.', prio: 'High', sla: 8 },
      { id: 'cat-payroll-003', code: 'PAYROLL', name: 'Payroll', desc: 'Salary disbursement, payslips, deductions, PF, ESI, and bonus inquiries.', prio: 'High', sla: 24 },
      { id: 'cat-attendance-004', code: 'ATTENDANCE', name: 'Attendance', desc: 'Punch discrepancies, regularization, biometric logs, and shift changes.', prio: 'Medium', sla: 24 },
      { id: 'cat-leave-005', code: 'LEAVE_MGMT', name: 'Leave Management', desc: 'Leave balance, leave approvals, maternity/paternity, and holiday requests.', prio: 'Medium', sla: 24 },
      { id: 'cat-admin-006', code: 'ADMINISTRATION', name: 'Administration', desc: 'Facilities, ID cards, access badges, transport, and office supplies.', prio: 'Low', sla: 48 },
      { id: 'cat-general-007', code: 'GENERAL_SUPPORT', name: 'General Support', desc: 'General workplace assistance, queries, and team coordination.', prio: 'Low', sla: 48 }
    ];

    for (const cat of defaultCategories) {
      await tenantDb.query(`
        INSERT INTO \`ticket_categories\` (\`id\`, \`name\`, \`code\`, \`description\`, \`default_priority\`, \`sla_hours\`, \`is_active\`)
        VALUES (:id, :name, :code, :desc, :prio, :sla, 1)
        ON DUPLICATE KEY UPDATE 
          \`name\` = VALUES(\`name\`),
          \`description\` = VALUES(\`description\`),
          \`default_priority\` = VALUES(\`default_priority\`),
          \`sla_hours\` = VALUES(\`sla_hours\`);
      `, {
        replacements: {
          id: cat.id,
          name: cat.name,
          code: cat.code,
          desc: cat.desc,
          prio: cat.prio,
          sla: cat.sla
        }
      });
    }

    // Provision Dual-Hierarchy Approval Columns
    try {
      await tenantDb.query("ALTER TABLE `tickets` MODIFY COLUMN `status` VARCHAR(50) NOT NULL DEFAULT 'Open'").catch(() => {});
      const approvalCols = [
        "ALTER TABLE `tickets` ADD COLUMN `dept_head_status` VARCHAR(50) NOT NULL DEFAULT 'Pending'",
        "ALTER TABLE `tickets` ADD COLUMN `dept_head_id` CHAR(36) NULL",
        "ALTER TABLE `tickets` ADD COLUMN `dept_head_name` VARCHAR(150) NULL",
        "ALTER TABLE `tickets` ADD COLUMN `dept_head_action_at` DATETIME NULL",
        "ALTER TABLE `tickets` ADD COLUMN `dept_head_remarks` TEXT NULL",
        "ALTER TABLE `tickets` ADD COLUMN `hr_status` VARCHAR(50) NOT NULL DEFAULT 'Pending'",
        "ALTER TABLE `tickets` ADD COLUMN `hr_id` CHAR(36) NULL",
        "ALTER TABLE `tickets` ADD COLUMN `hr_name` VARCHAR(150) NULL",
        "ALTER TABLE `tickets` ADD COLUMN `hr_action_at` DATETIME NULL",
        "ALTER TABLE `tickets` ADD COLUMN `hr_remarks` TEXT NULL"
      ];
      for (const sql of approvalCols) {
        await tenantDb.query(sql).catch(() => {});
      }
    } catch (e) {}

  } catch (err) {
    logger.error(`[Ticket Hierarchy Schema Error] ${err.message}`);
    throw err;
  }
};

/**
 * Runs ticket hierarchy migrations across all registered active tenant databases
 */
const runTicketHierarchyMigrations = async () => {
  const { masterSequelize } = require('../config/database');
  const { getTenantConnection } = require('../config/connectionManager');

  try {
    const [tenants] = await masterSequelize.query(
      "SELECT id, db_name, company_name FROM tenants WHERE status = 'Active'"
    );

    for (const tenant of tenants) {
      try {
        const tenantDb = await getTenantConnection(tenant.id);
        await ensureTicketHierarchyTables(tenantDb);
        logger.info(`[Ticket Hierarchy Migration] Tables & categories provisioned for tenant '${tenant.company_name}' (${tenant.db_name}).`);
      } catch (tErr) {
        logger.warn(`[Ticket Hierarchy Migration Warning] Tenant '${tenant.db_name}': ${tErr.message}`);
      }
    }
  } catch (mErr) {
    logger.warn(`[Ticket Hierarchy Master Warning] ${mErr.message}`);
  }
};

module.exports = {
  ensureTicketHierarchyTables,
  runTicketHierarchyMigrations
};
