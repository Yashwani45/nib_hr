// backend/migrations/upgrade_admin_org_mgmt.js
const { masterSequelize } = require('../config/database');
const { getTenantConnection } = require('../config/connectionManager');
const logger = require('../config/logger');

async function runMigration() {
  console.log('--- Starting Admin & Organization Management DB Upgrade ---');
  try {
    await masterSequelize.authenticate();
    console.log('✓ Master DB connected.');

    // 1. Upgrade masterSequelize tables
    await masterSequelize.query(`
      CREATE TABLE IF NOT EXISTS company_modification_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        tenant_id VARCHAR(100),
        company_id INT,
        company_code VARCHAR(50),
        field_name VARCHAR(100) NOT NULL,
        current_value TEXT,
        requested_value TEXT NOT NULL,
        reason TEXT,
        status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
        requested_by VARCHAR(150),
        reviewed_by VARCHAR(150),
        review_remarks TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log('✓ Master DB company_modification_requests table verified.');

    // 2. Fetch all registered tenant databases
    const [tenants] = await masterSequelize.query("SELECT id, company_name, db_name FROM tenants WHERE status = 'Active'");
    console.log(`Found ${tenants.length} active tenant(s):`, tenants.map(t => t.db_name));

    for (const tenant of tenants) {
      const dbName = tenant.db_name;
      console.log(`\nMigrating tenant database: ${dbName}...`);
      const tenantConn = await getTenantConnection(dbName);

      // A. Upgrade company table in tenant
      const [compCols] = await tenantConn.query("DESCRIBE company").catch(() => [[]]);
      const compColNames = compCols.map(c => c.Field.toLowerCase());

      const addColIfNotExists = async (table, colDef, colName) => {
        const [existing] = await tenantConn.query(`DESCRIBE ${table}`).catch(() => [[]]);
        const exists = existing.some(c => c.Field.toLowerCase() === colName.toLowerCase());
        if (!exists) {
          await tenantConn.query(`ALTER TABLE ${table} ADD COLUMN ${colDef}`);
          console.log(`  + Added column ${colName} to ${table}`);
        }
      };

      if (compColNames.length > 0) {
        await addColIfNotExists('company', 'logo VARCHAR(255) NULL', 'logo');
        await addColIfNotExists('company', 'description TEXT NULL', 'description');
        await addColIfNotExists('company', 'contact_person VARCHAR(150) NULL', 'contact_person');
        await addColIfNotExists('company', 'updated_by VARCHAR(150) NULL', 'updated_by');
      }

      // Ensure company modification requests in tenant db as well
      await tenantConn.query(`
        CREATE TABLE IF NOT EXISTS company_modification_requests (
          id INT AUTO_INCREMENT PRIMARY KEY,
          tenant_id VARCHAR(100),
          company_id INT,
          company_code VARCHAR(50),
          field_name VARCHAR(100) NOT NULL,
          current_value TEXT,
          requested_value TEXT NOT NULL,
          reason TEXT,
          status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
          requested_by VARCHAR(150),
          reviewed_by VARCHAR(150),
          review_remarks TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);
      console.log(`  ✓ Tenant company_modification_requests table ready`);

      // B. Upgrade departments table
      await addColIfNotExists('departments', 'created_by VARCHAR(150) NULL', 'created_by');

      // C. Upgrade designations table
      await addColIfNotExists('designations', 'created_by VARCHAR(150) NULL', 'created_by');

      // D. Create assets table
      await tenantConn.query(`
        CREATE TABLE IF NOT EXISTS assets (
          id INT AUTO_INCREMENT PRIMARY KEY,
          asset_code VARCHAR(100) UNIQUE NOT NULL,
          asset_name VARCHAR(150) NOT NULL,
          category VARCHAR(100) NOT NULL,
          brand VARCHAR(100),
          model VARCHAR(100),
          serial_number VARCHAR(100),
          purchase_date DATE,
          purchase_cost DECIMAL(12,2) DEFAULT 0.00,
          warranty_expiry DATE,
          branch_id VARCHAR(100),
          department_id VARCHAR(100),
          assigned_employee_id VARCHAR(100),
          allocation_date DATE,
          condition_status VARCHAR(50) DEFAULT 'Good',
          status ENUM('Available', 'Allocated', 'Under Maintenance', 'Retired') DEFAULT 'Available',
          created_by VARCHAR(100),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_assets_branch (branch_id),
          INDEX idx_assets_dept (department_id),
          INDEX idx_assets_emp (assigned_employee_id),
          INDEX idx_assets_status (status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);
      console.log(`  ✓ Tenant assets table ready`);

      // E. Create asset_allocations_history table
      await tenantConn.query(`
        CREATE TABLE IF NOT EXISTS asset_allocations_history (
          id INT AUTO_INCREMENT PRIMARY KEY,
          asset_id INT NOT NULL,
          asset_code VARCHAR(100) NOT NULL,
          employee_id VARCHAR(100),
          employee_name VARCHAR(150),
          department VARCHAR(100),
          branch_id VARCHAR(100),
          action_type ENUM('ALLOCATE', 'RETURN', 'TRANSFER', 'MAINTENANCE', 'RETIRE') NOT NULL,
          action_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          condition_status VARCHAR(50),
          notes TEXT,
          performed_by VARCHAR(150),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_hist_asset (asset_id),
          INDEX idx_hist_code (asset_code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);
      console.log(`  ✓ Tenant asset_allocations_history table ready`);

      // F. Create calendar_events table
      await tenantConn.query(`
        CREATE TABLE IF NOT EXISTS calendar_events (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title VARCHAR(200) NOT NULL,
          event_type ENUM('Holiday', 'Event', 'Meeting', 'Birthday', 'Leave') NOT NULL,
          branch_id VARCHAR(100) NULL,
          department_id VARCHAR(100) NULL,
          start_date DATETIME NOT NULL,
          end_date DATETIME NULL,
          description TEXT,
          status VARCHAR(50) DEFAULT 'Active',
          created_by VARCHAR(100),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_cal_branch (branch_id),
          INDEX idx_cal_type (event_type),
          INDEX idx_cal_dates (start_date)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);
      console.log(`  ✓ Tenant calendar_events table ready`);

      // Seed initial assets if table is empty
      const [[{ assetCount }]] = await tenantConn.query("SELECT COUNT(*) as assetCount FROM assets");
      if (assetCount === 0) {
        // Fetch branch and employee to link realistic seeds
        const [branches] = await tenantConn.query("SELECT id, branch_code FROM branches LIMIT 3");
        const [employees] = await tenantConn.query("SELECT id, employee_name, employeeCode FROM employees LIMIT 5").catch(async () => {
          return await tenantConn.query("SELECT id FROM employees LIMIT 5");
        });

        const b1 = branches[0] ? branches[0].id : null;
        const b2 = branches[1] ? branches[1].id : b1;
        const e1 = employees[0] ? employees[0].id : null;
        const e2 = employees[1] ? employees[1].id : null;

        await tenantConn.query(`
          INSERT INTO assets (asset_code, asset_name, category, brand, model, serial_number, purchase_date, purchase_cost, warranty_expiry, branch_id, assigned_employee_id, allocation_date, condition_status, status, created_by)
          VALUES 
          ('NIB-MAIN-LAP-001', 'MacBook Pro 16" M3', 'Laptops', 'Apple', 'MacBook Pro 16 M3 Max', 'C02G8792MD6R', '2025-01-15', 249900.00, '2028-01-15', :b1, :e1, '2025-02-01', 'Excellent', 'Allocated', 'Admin'),
          ('NIB-MAIN-LAP-002', 'Dell XPS 15 9530', 'Laptops', 'Dell', 'XPS 15 i9 32GB', 'DLXPS-89212', '2025-02-10', 185000.00, '2027-02-10', :b1, :e2, '2025-02-15', 'Good', 'Allocated', 'Admin'),
          ('NIB-HQ-MON-001', 'Dell UltraSharp 27" 4K', 'Monitors', 'Dell', 'U2723QE', 'DLMON-4401', '2025-01-20', 48500.00, '2028-01-20', :b2, NULL, NULL, 'Excellent', 'Available', 'Admin'),
          ('NIB-HQ-SRV-001', 'HPE ProLiant Rack Server', 'Servers', 'HPE', 'DL380 Gen10', 'HPE-SRV-901', '2024-06-10', 450000.00, '2027-06-10', :b2, NULL, NULL, 'Good', 'Available', 'Admin'),
          ('NIB-MAIN-PHN-001', 'iPhone 15 Pro 256GB', 'Phones', 'Apple', 'iPhone 15 Pro', 'APL-IP15-771', '2025-03-01', 129900.00, '2026-03-01', :b1, NULL, NULL, 'Fair', 'Under Maintenance', 'Admin')
        `, { replacements: { b1, b2, e1, e2 } });

        console.log(`  ✓ Seeded 5 standard enterprise assets`);

        // Record history for the 2 allocated assets
        const [insertedAssets] = await tenantConn.query("SELECT id, asset_code, assigned_employee_id, branch_id FROM assets WHERE status = 'Allocated'");
        for (const ast of insertedAssets) {
          const emp = employees.find(e => e.id === ast.assigned_employee_id);
          const empName = emp ? (emp.employee_name || 'Assigned Staff') : 'Assigned Staff';
          await tenantConn.query(`
            INSERT INTO asset_allocations_history (asset_id, asset_code, employee_id, employee_name, branch_id, action_type, condition_status, notes, performed_by)
            VALUES (:asset_id, :asset_code, :emp_id, :emp_name, :branch_id, 'ALLOCATE', 'Excellent', 'Initial device issuance for work purposes', 'Admin')
          `, {
            replacements: {
              asset_id: ast.id,
              asset_code: ast.asset_code,
              emp_id: ast.assigned_employee_id,
              emp_name: empName,
              branch_id: ast.branch_id
            }
          });
        }
        console.log(`  ✓ Seeded asset allocation histories`);
      }

      // Seed initial calendar events if empty
      const [[{ calCount }]] = await tenantConn.query("SELECT COUNT(*) as calCount FROM calendar_events");
      if (calCount === 0) {
        await tenantConn.query(`
          INSERT INTO calendar_events (title, event_type, start_date, end_date, description, created_by)
          VALUES 
          ('Republic Day / Annual Celebration', 'Holiday', '2026-01-26 00:00:00', '2026-01-26 23:59:59', 'National Holiday - All branches closed', 'HRAdmin'),
          ('Holi Festival of Colors', 'Holiday', '2026-03-25 00:00:00', '2026-03-25 23:59:59', 'Public Festival Holiday', 'HRAdmin'),
          ('Q1 Strategic Organization All-Hands', 'Meeting', '2026-11-28 10:00:00', '2026-11-28 12:30:00', 'Quarterly company-wide executive update and roadmap presentation', 'Admin'),
          ('Annual Cybersecurity & Data Privacy Workshop', 'Event', '2026-12-05 14:00:00', '2026-12-05 17:00:00', 'Mandatory compliance training for all operations staff', 'Admin')
        `);
        console.log(`  ✓ Seeded default calendar events`);
      }
    }

    console.log('\n--- Migration Completed Successfully ---');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  }
}

runMigration();
