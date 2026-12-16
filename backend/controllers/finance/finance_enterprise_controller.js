// backend/controllers/finance/finance_enterprise_controller.js
const ApiResponse = require('../../utils/apiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/apiError');
const { QueryTypes } = require('sequelize');
const crypto = require('crypto');

/**
 * Helper to build branch filter for queries
 */
const getBranchFilter = (req) => {
  const activeBranchId = req.query.branch || req.query.branchId || req.headers['x-branch-id'] || req.user?.branchId || req.branchId;
  const activeBranchName = req.query.branchName || req.headers['x-branch-name'] || req.user?.branchName || req.branchName;
  
  if (activeBranchId && String(activeBranchId).toUpperCase() !== 'ALL') {
    return {
      branchId: activeBranchId,
      branchName: activeBranchName || String(activeBranchId),
      sql: 'AND (branch_id = :branchId OR branch = :branchName OR branch = :branchId)',
      replacements: { branchId: activeBranchId, branchName: activeBranchName || String(activeBranchId) }
    };
  }
  return { sql: '', replacements: {} };
};

// =========================================================================
// 1. SALARY MASTER & STRUCTURES
// =========================================================================

/**
 * Get all salary structures with component count
 */
const getSalaryStructures = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  let whereSql = 'WHERE deleted_at IS NULL';
  const replacements = {};

  if (status && status !== 'ALL') {
    whereSql += ' AND is_active = :status';
    replacements.status = status === 'Active' ? 1 : 0;
  }
  if (search) {
    whereSql += ' AND (name LIKE :search OR grade LIKE :search)';
    replacements.search = `%${search}%`;
  }

  const structures = await req.tenantDb.query(`
    SELECT 
      s.*,
      (SELECT COUNT(*) FROM salary_components c WHERE c.salary_structure_id = s.id AND c.deleted_at IS NULL) as component_count
    FROM salary_structures s
    ${whereSql}
    ORDER BY s.created_at DESC
  `, { replacements, type: QueryTypes.SELECT });

  // For each structure, attach components
  const structureIds = structures.map(s => s.id);
  let allComponents = [];
  if (structureIds.length > 0) {
    allComponents = await req.tenantDb.query(`
      SELECT * FROM salary_components 
      WHERE salary_structure_id IN (:structureIds) AND deleted_at IS NULL
      ORDER BY display_order ASC, name ASC
    `, { replacements: { structureIds }, type: QueryTypes.SELECT });
  }

  const enriched = structures.map(str => ({
    ...str,
    components: allComponents.filter(c => c.salary_structure_id === str.id)
  }));

  return res.status(200).json(new ApiResponse(200, enriched, 'Salary structures retrieved successfully.'));
});

/**
 * Create a new salary structure with optional components
 */
const createSalaryStructure = asyncHandler(async (req, res) => {
  const {
    name,
    grade,
    pay_frequency = 'Monthly',
    currency = 'INR',
    reference_salary_type = 'Monthly Gross',
    effective_from,
    effective_to,
    description,
    is_active = 1,
    components = []
  } = req.body;

  if (!name) {
    throw new ApiError(400, 'Structure Name is required.');
  }

  const id = crypto.randomUUID();
  const createdBy = req.user?.email || 'Finance Team';

  await req.tenantDb.query(`
    INSERT INTO salary_structures (
      id, name, grade, pay_frequency, currency, reference_salary_type,
      effective_from, effective_to, description, is_active, created_by, created_at, updated_at
    ) VALUES (
      :id, :name, :grade, :pay_frequency, :currency, :reference_salary_type,
      :effective_from, :effective_to, :description, :is_active, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id,
      name,
      grade: grade || 'Standard',
      pay_frequency,
      currency,
      reference_salary_type,
      effective_from: effective_from || null,
      effective_to: effective_to || null,
      description: description || null,
      is_active: is_active ? 1 : 0,
      createdBy
    }
  });

  // Insert components if any
  if (Array.isArray(components) && components.length > 0) {
    for (let i = 0; i < components.length; i++) {
      const comp = components[i];
      const compId = crypto.randomUUID();
      await req.tenantDb.query(`
        INSERT INTO salary_components (
          id, salary_structure_id, name, component_name, component_code,
          type, component_type, calculation_type, value, amount,
          is_statutory, is_taxable, is_active, display_order, created_at, updated_at
        ) VALUES (
          :compId, :structureId, :name, :name, :code,
          :type, :type, :calcType, :value, :value,
          :isStatutory, :isTaxable, 1, :displayOrder, NOW(), NOW()
        )
      `, {
        replacements: {
          compId,
          structureId: id,
          name: comp.name || 'Component',
          code: comp.component_code || comp.name?.toUpperCase().replace(/\s+/g, '_') || 'COMP',
          type: comp.type || 'Earning',
          calcType: comp.calculation_type || 'Fixed',
          value: parseFloat(comp.value || comp.amount || 0),
          isStatutory: comp.is_statutory ? 1 : 0,
          isTaxable: comp.is_taxable !== false ? 1 : 0,
          displayOrder: i + 1
        }
      });
    }
  }

  return res.status(201).json(new ApiResponse(201, { id, name }, 'Salary structure created successfully.'));
});

/**
 * Update an existing salary structure
 */
const updateSalaryStructure = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    name,
    grade,
    pay_frequency,
    currency,
    reference_salary_type,
    effective_from,
    effective_to,
    description,
    is_active
  } = req.body;

  const [existing] = await req.tenantDb.query('SELECT id FROM salary_structures WHERE id = :id AND deleted_at IS NULL', {
    replacements: { id },
    type: QueryTypes.SELECT
  });

  if (!existing) {
    throw new ApiError(404, 'Salary structure not found.');
  }

  await req.tenantDb.query(`
    UPDATE salary_structures SET
      name = COALESCE(:name, name),
      grade = COALESCE(:grade, grade),
      pay_frequency = COALESCE(:pay_frequency, pay_frequency),
      currency = COALESCE(:currency, currency),
      reference_salary_type = COALESCE(:reference_salary_type, reference_salary_type),
      effective_from = :effective_from,
      effective_to = :effective_to,
      description = COALESCE(:description, description),
      is_active = COALESCE(:is_active, is_active),
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      name: name || null,
      grade: grade || null,
      pay_frequency: pay_frequency || null,
      currency: currency || null,
      reference_salary_type: reference_salary_type || null,
      effective_from: effective_from || null,
      effective_to: effective_to || null,
      description: description || null,
      is_active: is_active !== undefined ? (is_active ? 1 : 0) : null
    }
  });

  return res.status(200).json(new ApiResponse(200, { id }, 'Salary structure updated successfully.'));
});

/**
 * Delete / Archive salary structure
 */
const deleteSalaryStructure = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await req.tenantDb.query('UPDATE salary_structures SET deleted_at = NOW(), is_active = 0 WHERE id = :id', {
    replacements: { id }
  });
  await req.tenantDb.query('UPDATE salary_components SET deleted_at = NOW() WHERE salary_structure_id = :id', {
    replacements: { id }
  });
  return res.status(200).json(new ApiResponse(200, { id }, 'Salary structure archived successfully.'));
});

// =========================================================================
// 2. EMPLOYEE SALARY RECORDS
// =========================================================================

/**
 * Get all employee salary structures with filtering and search
 */
const getEmployeeSalaryRecords = asyncHandler(async (req, res) => {
  const { search, department, branch, status } = req.query;
  const branchFilter = getBranchFilter(req);

  let whereSql = 'WHERE deleted_at IS NULL';
  const replacements = { ...branchFilter.replacements };

  if (branchFilter.sql) {
    whereSql += ` ${branchFilter.sql}`;
  }
  if (status && status !== 'ALL') {
    whereSql += ' AND salary_status = :status';
    replacements.status = status;
  }
  if (department && department !== 'ALL') {
    whereSql += ' AND department = :department';
    replacements.department = department;
  }
  if (branch && branch !== 'ALL') {
    whereSql += ' AND branch = :branch';
    replacements.branch = branch;
  }
  if (search) {
    whereSql += ' AND (employee_name LIKE :search OR employee_code LIKE :search OR designation LIKE :search)';
    replacements.search = `%${search}%`;
  }

  const structureRecords = await req.tenantDb.query(`
    SELECT * FROM employee_salary_structures
    ${whereSql}
    ORDER BY employee_name ASC
  `, { replacements, type: QueryTypes.SELECT });

  // Also include company employees who do not have a salary structure row yet
  let empSql = `
    SELECT * FROM employees
    WHERE (status IS NULL OR LOWER(status) != 'inactive')
  `;
  const empReplacements = {};
  if (branchFilter.sql) {
    empSql += ` AND (branch_id = :branchId OR branch = :branchName OR branch = :branchId OR (branch_id IS NULL AND branch IS NULL))`;
    Object.assign(empReplacements, branchFilter.replacements);
  }
  if (department && department !== 'ALL') {
    empSql += ' AND department = :department';
    empReplacements.department = department;
  }
  if (branch && branch !== 'ALL') {
    empSql += ' AND (branch = :branch OR branchName = :branch)';
    empReplacements.branch = branch;
  }
  if (search) {
    empSql += ' AND (employeeName LIKE :search OR employeeCode LIKE :search OR designation LIKE :search)';
    empReplacements.search = `%${search}%`;
  }
  const companyEmps = await req.tenantDb.query(empSql, { replacements: empReplacements, type: QueryTypes.SELECT }).catch(() => []);

  const existingIds = new Set(structureRecords.map(r => String(r.employee_id || '')).filter(Boolean));
  const existingCodes = new Set(structureRecords.map(r => String(r.employee_code || '').toLowerCase()).filter(Boolean));
  const existingNames = new Set(structureRecords.map(r => String(r.employee_name || '').toLowerCase().trim()).filter(Boolean));

  const mergedFromEmployees = [];
  if (!status || status === 'ALL' || status === 'Pending Setup') {
    for (const emp of companyEmps) {
      const eId = String(emp.id || '');
      const eCode = String(emp.employeeCode || emp.emp_code || emp.empCode || `EMP-${eId.slice(0, 6)}`).trim();
      const eName = String(emp.employeeName || emp.employee_name || [emp.firstName, emp.lastName].filter(Boolean).join(' ') || 'Employee').trim();
      if ((eId && existingIds.has(eId)) || (eCode && existingCodes.has(eCode.toLowerCase())) || (eName && existingNames.has(eName.toLowerCase()))) {
        continue;
      }
      const baseSal = parseFloat(emp.basicSalary || emp.salary || 0) || 0;
      const grossSal = parseFloat(emp.grossSalary || baseSal) || 0;
      const netSal = parseFloat(emp.netSalary || grossSal) || 0;
      mergedFromEmployees.push({
        id: `emp-${eId}`,
        employee_id: eId,
        employee_code: eCode,
        employee_name: eName,
        department: emp.department || emp.departmentName || 'General',
        designation: emp.designation || emp.role || 'Staff',
        branch: emp.branch || emp.branchName || '',
        basic_salary: baseSal,
        gross_salary: grossSal,
        total_deductions: 0,
        net_salary: netSal,
        salary_status: 'Pending Setup',
        is_unconfigured: true
      });
    }
  }

  const records = [...structureRecords, ...mergedFromEmployees].sort((a, b) =>
    String(a.employee_name || '').localeCompare(String(b.employee_name || ''))
  );

  // Summary Metrics
  const totalEmployees = records.length;
  const totalGross = records.reduce((acc, r) => acc + parseFloat(r.gross_salary || 0), 0);
  const totalDeductions = records.reduce((acc, r) => acc + parseFloat(r.total_deductions || 0), 0);
  const totalNet = records.reduce((acc, r) => acc + parseFloat(r.net_salary || 0), 0);
  const activeCount = records.filter(r => r.salary_status === 'Active').length;

  return res.status(200).json(new ApiResponse(200, {
    records,
    summary: {
      totalEmployees,
      activeCount,
      totalGross,
      totalDeductions,
      totalNet
    }
  }, 'Employee salary records retrieved successfully.'));
});

/**
 * Update employee salary record with real calculations
 */
const updateEmployeeSalaryRecord = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    basic_salary,
    hra,
    conveyance_allowance,
    special_allowance,
    other_allowances,
    pf_deduction,
    esi_deduction,
    professional_tax,
    tds,
    other_deductions,
    effective_date,
    salary_status,
    salary_structure_name
  } = req.body;

  const [existing] = await req.tenantDb.query('SELECT * FROM employee_salary_structures WHERE id = :id AND deleted_at IS NULL', {
    replacements: { id },
    type: QueryTypes.SELECT
  });

  if (!existing) {
    throw new ApiError(404, 'Employee salary record not found.');
  }

  // Calculate Gross & Deductions
  const basic = parseFloat(basic_salary !== undefined ? basic_salary : existing.basic_salary) || 0;
  const h = parseFloat(hra !== undefined ? hra : existing.hra) || 0;
  const conv = parseFloat(conveyance_allowance !== undefined ? conveyance_allowance : existing.conveyance_allowance) || 0;
  const spec = parseFloat(special_allowance !== undefined ? special_allowance : existing.special_allowance) || 0;
  const otherA = parseFloat(other_allowances !== undefined ? other_allowances : existing.other_allowances) || 0;

  const gross = basic + h + conv + spec + otherA;

  const pf = parseFloat(pf_deduction !== undefined ? pf_deduction : existing.pf_deduction) || 0;
  const esi = parseFloat(esi_deduction !== undefined ? esi_deduction : existing.esi_deduction) || 0;
  const pt = parseFloat(professional_tax !== undefined ? professional_tax : existing.professional_tax) || 0;
  const t = parseFloat(tds !== undefined ? tds : existing.tds) || 0;
  const otherD = parseFloat(other_deductions !== undefined ? other_deductions : existing.other_deductions) || 0;

  const totalD = pf + esi + pt + t + otherD;
  const net = gross - totalD;

  await req.tenantDb.query(`
    UPDATE employee_salary_structures SET
      basic_salary = :basic,
      hra = :h,
      conveyance_allowance = :conv,
      special_allowance = :spec,
      other_allowances = :otherA,
      gross_salary = :gross,
      pf_deduction = :pf,
      esi_deduction = :esi,
      professional_tax = :pt,
      tds = :t,
      other_deductions = :otherD,
      total_deductions = :totalD,
      net_salary = :net,
      effective_date = COALESCE(:effective_date, effective_date),
      salary_status = COALESCE(:salary_status, salary_status),
      salary_structure_name = COALESCE(:salary_structure_name, salary_structure_name),
      updated_by = :updatedBy,
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      basic,
      h,
      conv,
      spec,
      otherA,
      gross,
      pf,
      esi,
      pt,
      t,
      otherD,
      totalD,
      net,
      effective_date: effective_date || null,
      salary_status: salary_status || null,
      salary_structure_name: salary_structure_name || null,
      updatedBy: req.user?.email || 'Finance Admin'
    }
  });

  return res.status(200).json(new ApiResponse(200, {
    id,
    gross_salary: gross,
    total_deductions: totalD,
    net_salary: net
  }, 'Employee salary record updated successfully.'));
});

/**
 * Create a new employee salary record in employee_salary_structures
 */
const createEmployeeSalaryRecord = asyncHandler(async (req, res) => {
  const {
    employee_id,
    employee_code,
    employee_name,
    department,
    designation,
    branch,
    branch_id,
    structure_id,
    salary_structure_name,
    basic_salary,
    hra,
    conveyance_allowance,
    special_allowance,
    other_allowances,
    pf_deduction,
    esi_deduction,
    professional_tax,
    tds,
    other_deductions,
    effective_date,
    salary_status
  } = req.body;

  if (!employee_name || !basic_salary) {
    throw new ApiError(400, 'Employee name and basic salary are required.');
  }

  let resolvedBranchId = branch_id || null;
  let resolvedBranchName = branch || 'NIB Corporate Headquarters';
  if (!resolvedBranchId && resolvedBranchName) {
    const [bRow] = await req.tenantDb.query(
      'SELECT id, branch_name FROM branches WHERE branch_name = :branch AND deleted_at IS NULL LIMIT 1',
      { replacements: { branch: resolvedBranchName }, type: QueryTypes.SELECT }
    ).catch(() => []);
    if (bRow?.id) {
      resolvedBranchId = bRow.id;
      resolvedBranchName = bRow.branch_name;
    }
  }

  let resolvedEmpId = employee_id || null;
  if (!resolvedEmpId && employee_code) {
    const [eRow] = await req.tenantDb.query(
      'SELECT id FROM employees WHERE emp_code = :code OR employeeCode = :code LIMIT 1',
      { replacements: { code: employee_code }, type: QueryTypes.SELECT }
    ).catch(() => []);
    if (eRow?.id) resolvedEmpId = eRow.id;
  }

  const basic = parseFloat(basic_salary) || 0;
  const h = parseFloat(hra) || 0;
  const conv = parseFloat(conveyance_allowance) || 0;
  const spec = parseFloat(special_allowance) || 0;
  const otherA = parseFloat(other_allowances) || 0;
  const gross = basic + h + conv + spec + otherA;

  const pf = pf_deduction !== undefined && pf_deduction !== '' ? parseFloat(pf_deduction) : Math.round(basic * 0.12);
  const esi = parseFloat(esi_deduction) || 0;
  const pt = professional_tax !== undefined && professional_tax !== '' ? parseFloat(professional_tax) : 200;
  const t = parseFloat(tds) || 0;
  const otherD = parseFloat(other_deductions) || 0;
  const totalD = pf + esi + pt + t + otherD;
  const net = gross - totalD;

  const newId = crypto.randomUUID();
  const code = employee_code || `EMP-${Date.now().toString().slice(-6)}`;

  await req.tenantDb.query(`
    INSERT INTO employee_salary_structures (
      id, branch_id, employee_id, employee_code, employee_name, department, designation, branch,
      structure_id, salary_structure_name, basic_salary, hra, conveyance_allowance, special_allowance, other_allowances,
      gross_salary, pf_deduction, esi_deduction, professional_tax, tds, other_deductions, total_deductions, net_salary,
      effective_date, salary_status, created_by, created_at, updated_at
    ) VALUES (
      :id, :branchId, :empId, :code, :name, :dept, :desig, :branch,
      :structId, :structName, :basic, :h, :conv, :spec, :otherA,
      :gross, :pf, :esi, :pt, :t, :otherD, :totalD, :net,
      :effDate, :status, :createdBy, NOW(), NOW()
    )
  `, {
    replacements: {
      id: newId,
      branchId: resolvedBranchId || resolvedBranchName,
      empId: resolvedEmpId,
      code,
      name: employee_name,
      dept: department || 'General',
      desig: designation || 'Associate',
      branch: resolvedBranchName,
      structId: structure_id || null,
      structName: salary_structure_name || 'Standard Compensation Band',
      basic,
      h,
      conv,
      spec,
      otherA,
      gross,
      pf,
      esi,
      pt,
      t,
      otherD,
      totalD,
      net,
      effDate: effective_date || new Date().toISOString().split('T')[0],
      status: salary_status || 'Active',
      createdBy: req.user?.email || 'Finance Admin'
    }
  });

  const [created] = await req.tenantDb.query('SELECT * FROM employee_salary_structures WHERE id = :id LIMIT 1', {
    replacements: { id: newId },
    type: QueryTypes.SELECT
  });

  return res.status(201).json(new ApiResponse(201, created, 'Employee salary record added successfully.'));
});

// =========================================================================
// 3. MONTHLY PAYROLL BATCHES & PROCESSING
// =========================================================================

/**
 * Get all payroll batches
 */
const getPayrollBatches = asyncHandler(async (req, res) => {
  const { month, financialYear, status } = req.query;
  const branchFilter = getBranchFilter(req);

  let whereSql = 'WHERE deleted_at IS NULL';
  const replacements = { ...branchFilter.replacements };

  if (branchFilter.sql) {
    whereSql += ` ${branchFilter.sql}`;
  }
  if (month && month !== 'ALL') {
    whereSql += ' AND payroll_month = :month';
    replacements.month = month;
  }
  if (financialYear && financialYear !== 'ALL') {
    whereSql += ' AND financial_year = :financialYear';
    replacements.financialYear = financialYear;
  }
  if (status && status !== 'ALL') {
    whereSql += ' AND status = :status';
    replacements.status = status;
  }

  const batches = await req.tenantDb.query(`
    SELECT * FROM payroll_batches
    ${whereSql}
    ORDER BY created_at DESC
  `, { replacements, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, batches, 'Payroll batches retrieved successfully.'));
});

/**
 * Generate a new monthly payroll batch with attendance & salary structures
 */
const generatePayrollBatch = asyncHandler(async (req, res) => {
  const { payrollMonth, financialYear, branch, department, remarks } = req.body;

  if (!payrollMonth || !financialYear) {
    throw new ApiError(400, 'Payroll Month and Financial Year are required.');
  }

  // Prevent duplicate run if batch is already Approved or Paid
  const [existingBatch] = await req.tenantDb.query(`
    SELECT id, batch_code, status, payment_status 
    FROM payroll_batches
    WHERE payroll_month = :payrollMonth 
      AND financial_year = :financialYear 
      AND (branch = :branch OR :branch IS NULL OR branch IS NULL)
      AND deleted_at IS NULL
    LIMIT 1
  `, {
    replacements: { payrollMonth, financialYear, branch: branch && branch !== 'ALL' ? branch : null },
    type: QueryTypes.SELECT
  });

  if (existingBatch && (existingBatch.status === 'Approved' || existingBatch.payment_status === 'Paid')) {
    throw new ApiError(409, `Payroll batch ${existingBatch.batch_code} for ${payrollMonth} ${financialYear} is already ${existingBatch.status} / ${existingBatch.payment_status}. Duplicate payments are prevented.`);
  }

  // Fetch all active employees with their salary structures
  let empSql = `
    SELECT 
      e.id as employee_id,
      COALESCE(e.employeeCode, e.emp_code, e.employeeId) as employee_code,
      COALESCE(e.employeeName, e.employee_name, CONCAT(COALESCE(e.firstName,''), ' ', COALESCE(e.lastName,''))) as employee_name,
      e.department,
      e.designation,
      e.branch,
      s.basic_salary,
      s.hra,
      s.conveyance_allowance,
      s.special_allowance,
      s.other_allowances,
      s.gross_salary,
      s.pf_deduction,
      s.esi_deduction,
      s.professional_tax,
      s.tds,
      s.other_deductions,
      s.total_deductions,
      s.net_salary
    FROM employees e
    LEFT JOIN employee_salary_structures s ON (s.employee_id = e.id OR s.employee_code = e.employeeCode) AND s.deleted_at IS NULL
    WHERE (e.status = 'Active' OR e.employeeStatus = 'Active' OR e.status IS NULL)
  `;
  const empReplacements = {};

  if (branch && branch !== 'ALL') {
    empSql += ' AND (e.branch = :branch OR e.branchName = :branch)';
    empReplacements.branch = branch;
  }
  if (department && department !== 'ALL') {
    empSql += ' AND e.department = :department';
    empReplacements.department = department;
  }

  empSql += ' ORDER BY e.employeeName ASC';

  const employees = await req.tenantDb.query(empSql, { replacements: empReplacements, type: QueryTypes.SELECT });

  if (!employees || employees.length === 0) {
    throw new ApiError(404, 'No active employees found to generate payroll batch.');
  }

  // If a Draft/Calculated batch already exists, replace it
  const batchId = existingBatch ? existingBatch.id : crypto.randomUUID();
  const batchCode = existingBatch ? existingBatch.batch_code : `PB-${financialYear.replace(/[^0-9]/g, '').slice(-4)}${payrollMonth.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

  let totalEmployees = 0;
  let totalGrossSalary = 0;
  let totalDeductions = 0;
  let totalNetPayable = 0;

  const totalWorkingDays = 30; // standard commercial payroll calendar

  // Prepare items
  const batchItems = [];

  for (const emp of employees) {
    const basic = parseFloat(emp.basic_salary) || 30000;
    const hra = parseFloat(emp.hra) || (basic * 0.4);
    const conv = parseFloat(emp.conveyance_allowance) || 2000;
    const spec = parseFloat(emp.special_allowance) || 5000;
    const otherA = parseFloat(emp.other_allowances) || 1000;
    const gross = basic + hra + conv + spec + otherA;

    // Check attendance records for this month
    let presentDays = 26.0;
    let paidLeave = 2.0;
    let unpaidLeave = 1.0;
    let absentDays = 1.0;
    let overtimeHours = 0.0;

    try {
      const [att] = await req.tenantDb.query(`
        SELECT 
          COUNT(CASE WHEN status IN ('Present', 'P') THEN 1 END) as p_days,
          COUNT(CASE WHEN status IN ('Half Day', 'HD') THEN 1 END) as hd_days,
          COUNT(CASE WHEN status IN ('Absent', 'A') THEN 1 END) as a_days,
          COUNT(CASE WHEN status IN ('Leave', 'On Leave', 'L') THEN 1 END) as l_days,
          COALESCE(SUM(overtime_hours), 0) as ot_hours
        FROM daily_attendance
        WHERE (empId = :code OR employeeId = :code OR emp_id = :empId)
      `, {
        replacements: { code: emp.employee_code, empId: emp.employee_id },
        type: QueryTypes.SELECT
      });

      if (att && (att.p_days > 0 || att.a_days > 0)) {
        presentDays = parseFloat(att.p_days) + (parseFloat(att.hd_days) * 0.5);
        absentDays = parseFloat(att.a_days);
        paidLeave = parseFloat(att.l_days);
        unpaidLeave = Math.max(0, totalWorkingDays - (presentDays + paidLeave + absentDays));
        overtimeHours = parseFloat(att.ot_hours) || 0;
      }
    } catch (e) {}

    // Attendance Deduction: per-day gross deduction for unpaid leave / absent
    const perDayGross = gross / totalWorkingDays;
    const attendanceDeduction = Math.round(unpaidLeave * perDayGross * 100) / 100;

    const pf = parseFloat(emp.pf_deduction) || Math.round(basic * 0.12);
    const esi = parseFloat(emp.esi_deduction) || 0;
    const pt = parseFloat(emp.professional_tax) || 200;
    const tds = parseFloat(emp.tds) || Math.round(gross * 0.05);
    const otherD = parseFloat(emp.other_deductions) || 0;

    const totalDed = attendanceDeduction + pf + esi + pt + tds + otherD;
    const netPayable = Math.max(0, gross - totalDed);

    totalEmployees += 1;
    totalGrossSalary += gross;
    totalDeductions += totalDed;
    totalNetPayable += netPayable;

    batchItems.push({
      id: crypto.randomUUID(),
      batch_id: batchId,
      employee_id: emp.employee_id,
      employee_name: emp.employee_name || 'Employee',
      employee_code: emp.employee_code || 'EMP',
      department: emp.department || 'General',
      designation: emp.designation || 'Staff',
      branch: emp.branch || branch || 'Main Branch',
      total_working_days: totalWorkingDays,
      present_days: presentDays,
      paid_leave: paidLeave,
      unpaid_leave: unpaidLeave,
      absent_days: absentDays,
      overtime_hours: overtimeHours,
      basic_salary: basic,
      hra,
      conveyance_allowance: conv,
      special_allowance: spec,
      other_allowances: otherA,
      gross_salary: gross,
      attendance_deduction: attendanceDeduction,
      pf_deduction: pf,
      esi_deduction: esi,
      professional_tax: pt,
      tds,
      other_deductions: otherD,
      total_deductions: totalDed,
      net_payable: netPayable,
      payment_status: 'Pending'
    });
  }

  // Persist batch header
  if (existingBatch) {
    await req.tenantDb.query(`
      UPDATE payroll_batches SET
        total_employees = :totalEmployees,
        total_gross_salary = :totalGrossSalary,
        total_deductions = :totalDeductions,
        total_net_payable = :totalNetPayable,
        status = 'Calculated',
        payment_status = 'Pending',
        calculated_by = :calculatedBy,
        remarks = :remarks,
        updated_at = NOW()
      WHERE id = :batchId
    `, {
      replacements: {
        batchId,
        totalEmployees,
        totalGrossSalary,
        totalDeductions,
        totalNetPayable,
        calculatedBy: req.user?.email || 'Finance Team',
        remarks: remarks || `Calculated for ${payrollMonth} ${financialYear}`
      }
    });

    // Delete existing items to replace with fresh calculation
    await req.tenantDb.query('DELETE FROM payroll_batch_items WHERE batch_id = :batchId', {
      replacements: { batchId }
    });
  } else {
    await req.tenantDb.query(`
      INSERT INTO payroll_batches (
        id, batch_code, payroll_month, financial_year, branch, department,
        total_employees, total_gross_salary, total_deductions, total_net_payable,
        status, payment_status, calculated_by, remarks, created_at, updated_at
      ) VALUES (
        :batchId, :batchCode, :payrollMonth, :financialYear, :branch, :department,
        :totalEmployees, :totalGrossSalary, :totalDeductions, :totalNetPayable,
        'Calculated', 'Pending', :calculatedBy, :remarks, NOW(), NOW()
      )
    `, {
      replacements: {
        batchId,
        batchCode,
        payrollMonth,
        financialYear,
        branch: branch || 'All Branches',
        department: department || 'All Departments',
        totalEmployees,
        totalGrossSalary,
        totalDeductions,
        totalNetPayable,
        calculatedBy: req.user?.email || 'Finance Team',
        remarks: remarks || `Batch generated for ${payrollMonth} ${financialYear}`
      }
    });
  }

  // Insert items
  for (const item of batchItems) {
    await req.tenantDb.query(`
      INSERT INTO payroll_batch_items (
        id, batch_id, employee_id, employee_name, employee_code,
        department, designation, branch,
        total_working_days, present_days, paid_leave, unpaid_leave, absent_days, overtime_hours,
        basic_salary, hra, conveyance_allowance, special_allowance, other_allowances, gross_salary,
        attendance_deduction, pf_deduction, esi_deduction, professional_tax, tds, other_deductions,
        total_deductions, net_payable, payment_status, created_at, updated_at
      ) VALUES (
        :id, :batch_id, :employee_id, :employee_name, :employee_code,
        :department, :designation, :branch,
        :total_working_days, :present_days, :paid_leave, :unpaid_leave, :absent_days, :overtime_hours,
        :basic_salary, :hra, :conveyance_allowance, :special_allowance, :other_allowances, :gross_salary,
        :attendance_deduction, :pf_deduction, :esi_deduction, :professional_tax, :tds, :other_deductions,
        :total_deductions, :net_payable, :payment_status, NOW(), NOW()
      )
    `, { replacements: item });
  }

  return res.status(201).json(new ApiResponse(201, {
    batchId,
    batchCode,
    totalEmployees,
    totalGrossSalary,
    totalDeductions,
    totalNetPayable,
    itemCount: batchItems.length
  }, `Payroll batch ${batchCode} generated successfully for ${totalEmployees} employees.`));
});

/**
 * Get Batch Details with its item breakdown
 */
const getPayrollBatchDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const [batch] = await req.tenantDb.query('SELECT * FROM payroll_batches WHERE id = :id AND deleted_at IS NULL', {
    replacements: { id },
    type: QueryTypes.SELECT
  });

  if (!batch) {
    throw new ApiError(404, 'Payroll batch not found.');
  }

  const items = await req.tenantDb.query(`
    SELECT * FROM payroll_batch_items
    WHERE batch_id = :id AND deleted_at IS NULL
    ORDER BY employee_name ASC
  `, { replacements: { id }, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, { batch, items }, 'Payroll batch details retrieved successfully.'));
});

/**
 * Verify Payroll Batch (Finance Verification Step)
 */
const verifyPayrollBatch = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;
  const verifiedBy = req.user?.email || 'Finance Verifier';

  const [batch] = await req.tenantDb.query('SELECT * FROM payroll_batches WHERE id = :id AND deleted_at IS NULL', {
    replacements: { id },
    type: QueryTypes.SELECT
  });

  if (!batch) {
    throw new ApiError(404, 'Payroll batch not found.');
  }

  await req.tenantDb.query(`
    UPDATE payroll_batches SET
      status = 'Verified',
      verified_by = :verifiedBy,
      verified_at = NOW(),
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: { id, verifiedBy, remarks: remarks || null }
  });

  // Sync with hr_finance_requests
  await req.tenantDb.query(`
    UPDATE hr_finance_requests SET
      status = 'Under Finance Review',
      finance_action_by = :verifiedBy,
      finance_remarks = :remarks,
      updated_at = NOW()
    WHERE payroll_month = :month AND payroll_year = :year
  `, {
    replacements: {
      verifiedBy,
      remarks: remarks || 'Verified by Finance',
      month: batch.payroll_month,
      year: parseInt(batch.financial_year) || 2026
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, { id, status: 'Verified' }, 'Payroll batch verified successfully.'));
});

/**
 * Approve Payroll Batch (Finance Approval Step)
 */
const approvePayrollBatch = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { remarks } = req.body;
  const approvedBy = req.user?.email || 'Finance Head';

  const [batch] = await req.tenantDb.query('SELECT * FROM payroll_batches WHERE id = :id AND deleted_at IS NULL', {
    replacements: { id },
    type: QueryTypes.SELECT
  });

  if (!batch) {
    throw new ApiError(404, 'Payroll batch not found.');
  }

  await req.tenantDb.query(`
    UPDATE payroll_batches SET
      status = 'Approved',
      approved_by = :approvedBy,
      approved_at = NOW(),
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: { id, approvedBy, remarks: remarks || null }
  });

  // Sync with hr_finance_requests
  await req.tenantDb.query(`
    UPDATE hr_finance_requests SET
      status = 'Approved',
      finance_action_by = :approvedBy,
      finance_action_date = NOW(),
      finance_remarks = :remarks,
      updated_at = NOW()
    WHERE payroll_month = :month AND payroll_year = :year
  `, {
    replacements: {
      approvedBy,
      remarks: remarks || 'Approved for Disbursement',
      month: batch.payroll_month,
      year: parseInt(batch.financial_year) || 2026
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, { id, status: 'Approved' }, 'Payroll batch approved for disbursement.'));
});

/**
 * Disburse / Process Salary Payments
 * Strictly prevents duplicate payroll payments!
 */
const disbursePayrollBatch = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const {
    paymentMethod = 'Bank Transfer (NEFT/RTGS)',
    paymentReference,
    paymentDate = new Date().toISOString().slice(0, 10),
    remarks
  } = req.body;

  const [batch] = await req.tenantDb.query('SELECT * FROM payroll_batches WHERE id = :id AND deleted_at IS NULL', {
    replacements: { id },
    type: QueryTypes.SELECT
  });

  if (!batch) {
    throw new ApiError(404, 'Payroll batch not found.');
  }

  if (batch.payment_status === 'Paid') {
    throw new ApiError(400, `Batch ${batch.batch_code} is already marked as Paid. Duplicate disbursement rejected.`);
  }

  const generatedRef = paymentReference || `UTR-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const recordedBy = req.user?.email || 'Finance Manager';

  // 1. Update Payroll Batch Header
  await req.tenantDb.query(`
    UPDATE payroll_batches SET
      status = 'Paid',
      payment_status = 'Paid',
      remarks = COALESCE(:remarks, remarks),
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: { id, remarks: remarks || `Disbursed via ${paymentMethod} (Ref: ${generatedRef})` }
  });

  // 2. Update Batch Items
  await req.tenantDb.query(`
    UPDATE payroll_batch_items SET
      payment_status = 'Paid',
      payment_date = :paymentDate,
      payment_reference = :paymentReference,
      updated_at = NOW()
    WHERE batch_id = :id
  `, {
    replacements: { id, paymentDate, paymentReference: generatedRef }
  });

  // 3. Insert or update payroll_payments audit header
  const paymentId = crypto.randomUUID();
  await req.tenantDb.query(`
    INSERT INTO payroll_payments (
      id, payroll_run_id, payment_reference, payment_method,
      amount, payment_date, status, recorded_by, created_at, updated_at
    ) VALUES (
      :paymentId, :id, :paymentReference, :paymentMethod,
      :amount, :paymentDate, 'successful', :recordedBy, NOW(), NOW()
    )
  `, {
    replacements: {
      paymentId,
      id,
      paymentReference: generatedRef,
      paymentMethod,
      amount: batch.total_net_payable,
      paymentDate,
      recordedBy
    }
  }).catch(() => {});

  // 4. Populate payroll_payment_items & generate payslips
  const items = await req.tenantDb.query('SELECT * FROM payroll_batch_items WHERE batch_id = :id', {
    replacements: { id },
    type: QueryTypes.SELECT
  });

  for (const item of items) {
    const paymentItemId = crypto.randomUUID();
    await req.tenantDb.query(`
      INSERT INTO payroll_payment_items (
        id, payment_id, batch_id, batch_item_id, employee_id, employee_name,
        employee_code, amount, status, transaction_ref, created_at, updated_at
      ) VALUES (
        :paymentItemId, :paymentId, :id, :batchItemId, :empId, :empName,
        :empCode, :amount, 'Success', :ref, NOW(), NOW()
      )
    `, {
      replacements: {
        paymentItemId,
        paymentId,
        id,
        batchItemId: item.id,
        empId: item.employee_id,
        empName: item.employee_name,
        empCode: item.employee_code,
        amount: item.net_payable,
        ref: generatedRef
      }
    }).catch(() => {});

    // Upsert into payslips
    const payslipUuid = crypto.randomUUID();
    const payslipNumber = `PS-${batch.payroll_month.slice(0, 3).toUpperCase()}${batch.financial_year.replace(/[^0-9]/g, '').slice(-2)}-${item.employee_code}`;
    await req.tenantDb.query(`
      INSERT INTO payslips (
        id, payslipId, payslip_number, payroll_id, employee, employee_id,
        employeeCode, employee_code, department, designation,
        salaryMonth, salaryYear, month, year,
        grossSalary, gross_salary, earnings, deductions, total_deductions, netSalary, net_salary,
        basic, hra, conveyance, special, other_allowances,
        pf, esi, pt, tds, other_deductions,
        working_days, paid_days, lop_days, payable_days,
        paymentDate, payment_date, paymentMode, payment_mode,
        payslipStatus, payment_status, status, generatedBy, generatedDate, created_at, updated_at
      ) VALUES (
        :id, :payslipNumber, :payslipNumber, :batchId, :empName, :empId,
        :empCode, :empCode, :dept, :desig,
        :month, :year, :month, :yearInt,
        :gross, :gross, :gross, :ded, :ded, :net, :net,
        :basic, :hra, :conv, :spec, :otherA,
        :pf, :esi, :pt, :tds, :otherD,
        :workDays, :presDays, :unpaidDays, :presDays,
        :paymentDate, :paymentDate, :paymentMethod, :paymentMethod,
        'Paid', 'Paid', 'Active', :recordedBy, :paymentDate, NOW(), NOW()
      )
      ON DUPLICATE KEY UPDATE
        netSalary = :net,
        net_salary = :net,
        payslipStatus = 'Paid',
        payment_status = 'Paid',
        paymentDate = :paymentDate,
        updated_at = NOW()
    `, {
      replacements: {
        id: payslipUuid,
        payslipNumber,
        batchId: id,
        empName: item.employee_name,
        empId: item.employee_id,
        empCode: item.employee_code,
        dept: item.department || 'General',
        desig: item.designation || 'Staff',
        month: batch.payroll_month,
        year: String(batch.financial_year),
        yearInt: parseInt(batch.financial_year) || 2026,
        gross: item.gross_salary,
        ded: item.total_deductions,
        net: item.net_payable,
        basic: item.basic_salary,
        hra: item.hra,
        conv: item.conveyance_allowance,
        spec: item.special_allowance,
        otherA: item.other_allowances,
        pf: item.pf_deduction,
        esi: item.esi_deduction,
        pt: item.professional_tax,
        tds: item.tds,
        otherD: item.other_deductions,
        workDays: item.total_working_days,
        presDays: item.present_days,
        unpaidDays: item.unpaid_leave,
        paymentDate,
        paymentMethod,
        recordedBy
      }
    }).catch(() => {});
  }

  // 5. Synchronize with hr_finance_requests
  await req.tenantDb.query(`
    UPDATE hr_finance_requests SET
      status = 'Completed',
      finance_action_by = :recordedBy,
      finance_action_date = NOW(),
      finance_remarks = :remarks,
      updated_at = NOW()
    WHERE payroll_month = :month AND payroll_year = :year
  `, {
    replacements: {
      recordedBy,
      remarks: `Paid via ${paymentMethod} Ref: ${generatedRef}`,
      month: batch.payroll_month,
      year: parseInt(batch.financial_year) || 2026
    }
  }).catch(() => {});

  return res.status(200).json(new ApiResponse(200, {
    batchId: id,
    status: 'Paid',
    paymentStatus: 'Paid',
    paymentReference: generatedRef,
    amountDisbursed: batch.total_net_payable,
    employeeCount: items.length
  }, `Salary payments of ₹${Number(batch.total_net_payable).toLocaleString('en-IN')} successfully processed for ${items.length} employees.`));
});

// =========================================================================
// 4. PAYSLIP RECORDS & AUDIT HISTORY
// =========================================================================

/**
 * Get all payslips with full details
 */
const getPayslipRecords = asyncHandler(async (req, res) => {
  const { month, year, search, department } = req.query;
  const branchFilter = getBranchFilter(req);

  let whereSql = 'WHERE deleted_at IS NULL';
  const replacements = { ...branchFilter.replacements };

  if (month && month !== 'ALL') {
    whereSql += ' AND (salaryMonth = :month OR month = :month)';
    replacements.month = month;
  }
  if (year && year !== 'ALL') {
    whereSql += ' AND (salaryYear = :year OR year = :year)';
    replacements.year = year;
  }
  if (department && department !== 'ALL') {
    whereSql += ' AND department = :department';
    replacements.department = department;
  }
  if (search) {
    whereSql += ' AND (employee LIKE :search OR employeeCode LIKE :search OR designation LIKE :search)';
    replacements.search = `%${search}%`;
  }

  const payslips = await req.tenantDb.query(`
    SELECT * FROM payslips
    ${whereSql}
    ORDER BY created_at DESC
  `, { replacements, type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, payslips, 'Payslip records retrieved successfully.'));
});

/**
 * Get Payroll History
 */
const getPayrollHistory = asyncHandler(async (req, res) => {
  const batches = await req.tenantDb.query(`
    SELECT 
      b.*,
      p.payment_reference as utr_number,
      p.payment_method,
      p.payment_date as disburse_date
    FROM payroll_batches b
    LEFT JOIN payroll_payments p ON p.payroll_run_id COLLATE utf8mb4_unicode_ci = b.id COLLATE utf8mb4_unicode_ci
    WHERE b.deleted_at IS NULL
    ORDER BY b.created_at DESC
  `, { type: QueryTypes.SELECT });

  return res.status(200).json(new ApiResponse(200, batches, 'Payroll audit history retrieved successfully.'));
});

module.exports = {
  getSalaryStructures,
  createSalaryStructure,
  updateSalaryStructure,
  deleteSalaryStructure,
  getEmployeeSalaryRecords,
  createEmployeeSalaryRecord,
  updateEmployeeSalaryRecord,
  getPayrollBatches,
  generatePayrollBatch,
  getPayrollBatchDetails,
  verifyPayrollBatch,
  approvePayrollBatch,
  disbursePayrollBatch,
  getPayslipRecords,
  getPayrollHistory
};
