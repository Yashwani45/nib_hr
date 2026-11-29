// backend/controllers/operations/asset.controller.js
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');
const asyncHandler = require('../../utils/asyncHandler');
const { QueryTypes } = require('sequelize');

/**
 * List Assets with search, filters (branch, department, category, status), and pagination
 */
const getAssets = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  if (!activeTenantDb) {
    throw new ApiError(400, 'Active tenant connection not found.');
  }

  const { search, branchId, departmentId, category, status, page = 1, limit = 50 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.max(1, Math.min(200, parseInt(limit, 10)));
  const offset = (pageNum - 1) * limitNum;

  let whereClauses = ['1=1'];
  const replacements = {};

  if (search && search.trim() !== '') {
    whereClauses.push('(a.asset_code LIKE :search OR a.asset_name LIKE :search OR a.serial_number LIKE :search OR a.brand LIKE :search)');
    replacements.search = `%${search.trim()}%`;
  }

  if (branchId && String(branchId).toUpperCase() !== 'ALL') {
    whereClauses.push('(a.branch_id = :branchId)');
    replacements.branchId = branchId;
  }

  if (departmentId && String(departmentId).toUpperCase() !== 'ALL') {
    whereClauses.push('(a.department_id = :departmentId)');
    replacements.departmentId = departmentId;
  }

  if (category && String(category).toUpperCase() !== 'ALL') {
    whereClauses.push('(a.category = :category)');
    replacements.category = category;
  }

  if (status && String(status).toUpperCase() !== 'ALL') {
    whereClauses.push('(a.status = :status)');
    replacements.status = status;
  }

  const whereSql = whereClauses.join(' AND ');

  // Total count
  const [[{ total }]] = await activeTenantDb.query(
    `SELECT COUNT(*) as total FROM assets a WHERE ${whereSql}`,
    { replacements }
  );

  // Fetch asset items joined with employees and branches
  const assets = await activeTenantDb.query(`
    SELECT a.*,
           b.branch_name, b.branch_code,
           e.employee_name as assigned_employee_name,
           e.employeeCode as assigned_employee_code,
           e.email as assigned_employee_email,
           d.dept_name as department_name
    FROM assets a
    LEFT JOIN branches b ON a.branch_id = b.id
    LEFT JOIN employees e ON a.assigned_employee_id = e.id
    LEFT JOIN departments d ON a.department_id = d.id
    WHERE ${whereSql}
    ORDER BY a.created_at DESC
    LIMIT ${limitNum} OFFSET ${offset}
  `, { replacements, type: QueryTypes.SELECT });

  res.status(200).json(new ApiResponse(200, {
    totalItems: total,
    totalPages: Math.ceil(total / limitNum) || 1,
    currentPage: pageNum,
    assets: assets || []
  }, 'Assets retrieved successfully.'));
});

/**
 * Generate Next Unique Asset Code: [COMPANY]-[BRANCH]-[CATEGORY_CODE]-[SEQ]
 */
const generateAssetCode = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const companyCode = req.headers['x-company-code'] || req.user?.companyCode || 'NIB';
  const branchCode = req.query.branchCode || 'MAIN';
  const category = req.query.category || 'LAP';

  // Make category prefix: LAP, MON, DSK, SRV, PHN, ACC, etc.
  let catPrefix = 'AST';
  const cLow = String(category).toLowerCase();
  if (cLow.includes('lap')) catPrefix = 'LAP';
  else if (cLow.includes('mon')) catPrefix = 'MON';
  else if (cLow.includes('serv')) catPrefix = 'SRV';
  else if (cLow.includes('phone') || cLow.includes('mobile')) catPrefix = 'PHN';
  else if (cLow.includes('print')) catPrefix = 'PRN';
  else if (cLow.includes('furn')) catPrefix = 'FUR';
  else if (cLow.includes('net')) catPrefix = 'NET';
  else catPrefix = (category.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'AST').toUpperCase();

  const codeBase = `${companyCode.toUpperCase()}-${branchCode.toUpperCase()}-${catPrefix}`;

  // Find existing count for this prefix
  const [[{ count }]] = await activeTenantDb.query(
    `SELECT COUNT(*) as count FROM assets WHERE asset_code LIKE :prefix`,
    { replacements: { prefix: `${codeBase}-%` } }
  );

  const nextSeq = String(Number(count || 0) + 1).padStart(3, '0');
  const generatedCode = `${codeBase}-${nextSeq}`;

  res.status(200).json(new ApiResponse(200, { assetCode: generatedCode }, 'Generated asset code.'));
});

/**
 * Create New Asset
 */
const createAsset = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const {
    asset_code,
    asset_name,
    category,
    brand,
    model,
    serial_number,
    purchase_date,
    purchase_cost,
    warranty_expiry,
    branch_id,
    department_id,
    assigned_employee_id,
    allocation_date,
    condition_status = 'Good',
    status = 'Available'
  } = req.body;

  if (!asset_code || !asset_name || !category) {
    throw new ApiError(400, 'Asset Code, Asset Name, and Category are required.');
  }

  // Check unique asset_code
  const [existing] = await activeTenantDb.query(
    `SELECT id FROM assets WHERE asset_code = :code LIMIT 1`,
    { replacements: { code: asset_code }, type: QueryTypes.SELECT }
  );
  if (existing) {
    throw new ApiError(400, `Asset Code '${asset_code}' already exists.`);
  }

  const effectiveStatus = assigned_employee_id ? 'Allocated' : status;
  const effectiveAllocationDate = assigned_employee_id ? (allocation_date || new Date().toISOString().split('T')[0]) : null;
  const createdBy = req.user?.email || req.user?.username || 'Admin';

  const [result] = await activeTenantDb.query(`
    INSERT INTO assets (
      asset_code, asset_name, category, brand, model, serial_number,
      purchase_date, purchase_cost, warranty_expiry, branch_id, department_id,
      assigned_employee_id, allocation_date, condition_status, status, created_by
    ) VALUES (
      :asset_code, :asset_name, :category, :brand, :model, :serial_number,
      :purchase_date, :purchase_cost, :warranty_expiry, :branch_id, :department_id,
      :assigned_employee_id, :allocation_date, :condition_status, :status, :created_by
    )
  `, {
    replacements: {
      asset_code,
      asset_name,
      category,
      brand: brand || null,
      model: model || null,
      serial_number: serial_number || null,
      purchase_date: purchase_date || null,
      purchase_cost: parseFloat(purchase_cost) || 0.00,
      warranty_expiry: warranty_expiry || null,
      branch_id: branch_id || null,
      department_id: department_id || null,
      assigned_employee_id: assigned_employee_id || null,
      allocation_date: effectiveAllocationDate,
      condition_status,
      status: effectiveStatus,
      created_by: createdBy
    }
  });

  const assetId = result;

  // Log in allocation history if allocated upon creation
  if (assigned_employee_id) {
    await activeTenantDb.query(`
      INSERT INTO asset_allocations_history (
        asset_id, asset_code, employee_id, branch_id, action_type, condition_status, notes, performed_by
      ) VALUES (
        :asset_id, :asset_code, :emp_id, :branch_id, 'ALLOCATE', :cond, 'Assigned during initial asset registration', :performed_by
      )
    `, {
      replacements: {
        asset_id: assetId,
        asset_code,
        emp_id: assigned_employee_id,
        branch_id: branch_id || null,
        cond: condition_status,
        performed_by: createdBy
      }
    });
  }

  res.status(201).json(new ApiResponse(201, { id: assetId, asset_code }, 'Asset registered successfully.'));
});

/**
 * Update Asset
 */
const updateAsset = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;
  const {
    asset_name,
    category,
    brand,
    model,
    serial_number,
    purchase_date,
    purchase_cost,
    warranty_expiry,
    branch_id,
    department_id,
    condition_status
  } = req.body;

  await activeTenantDb.query(`
    UPDATE assets SET
      asset_name = :asset_name,
      category = :category,
      brand = :brand,
      model = :model,
      serial_number = :serial_number,
      purchase_date = :purchase_date,
      purchase_cost = :purchase_cost,
      warranty_expiry = :warranty_expiry,
      branch_id = :branch_id,
      department_id = :department_id,
      condition_status = :condition_status,
      updated_at = NOW()
    WHERE id = :id
  `, {
    replacements: {
      id,
      asset_name,
      category,
      brand: brand || null,
      model: model || null,
      serial_number: serial_number || null,
      purchase_date: purchase_date || null,
      purchase_cost: parseFloat(purchase_cost) || 0.00,
      warranty_expiry: warranty_expiry || null,
      branch_id: branch_id || null,
      department_id: department_id || null,
      condition_status: condition_status || 'Good'
    }
  });

  res.status(200).json(new ApiResponse(200, { success: true }, 'Asset updated successfully.'));
});

/**
 * Allocate Asset to an Employee
 */
const allocateAsset = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;
  const { employee_id, allocation_date, notes, condition_status = 'Good' } = req.body;

  if (!employee_id) {
    throw new ApiError(400, 'Employee selection is required for asset allocation.');
  }

  const [asset] = await activeTenantDb.query(
    "SELECT * FROM assets WHERE id = :id LIMIT 1",
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  if (!asset) {
    throw new ApiError(404, 'Asset not found.');
  }

  if (asset.status === 'Allocated') {
    throw new ApiError(400, 'This asset is already allocated. Please return it before reallocating.');
  }

  const allocDate = allocation_date || new Date().toISOString().split('T')[0];
  const performer = req.user?.email || req.user?.username || 'Admin';

  // Get employee name
  const [emp] = await activeTenantDb.query(
    "SELECT employee_name, department FROM employees WHERE id = :empId LIMIT 1",
    { replacements: { empId: employee_id }, type: QueryTypes.SELECT }
  );

  // Update asset table
  await activeTenantDb.query(`
    UPDATE assets SET
      assigned_employee_id = :empId,
      allocation_date = :allocDate,
      condition_status = :cond,
      status = 'Allocated',
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, empId: employee_id, allocDate, cond: condition_status } });

  // Record history
  await activeTenantDb.query(`
    INSERT INTO asset_allocations_history (
      asset_id, asset_code, employee_id, employee_name, department, branch_id, action_type, condition_status, notes, performed_by
    ) VALUES (
      :asset_id, :asset_code, :emp_id, :emp_name, :dept, :branch_id, 'ALLOCATE', :cond, :notes, :performed_by
    )
  `, {
    replacements: {
      asset_id: asset.id,
      asset_code: asset.asset_code,
      emp_id: employee_id,
      emp_name: emp?.employee_name || 'Staff',
      dept: emp?.department || '',
      branch_id: asset.branch_id,
      cond: condition_status,
      notes: notes || 'Assigned to staff',
      performed_by: performer
    }
  });

  res.status(200).json(new ApiResponse(200, { success: true }, `Asset allocated successfully to ${emp?.employee_name || 'staff'}.`));
});

/**
 * Return / Unallocate Asset
 */
const returnAsset = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;
  const { condition_status = 'Good', notes } = req.body;

  const [asset] = await activeTenantDb.query(
    "SELECT * FROM assets WHERE id = :id LIMIT 1",
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  if (!asset) {
    throw new ApiError(404, 'Asset not found.');
  }

  const performer = req.user?.email || req.user?.username || 'Admin';
  const prevEmpId = asset.assigned_employee_id;

  // Unallocate asset
  await activeTenantDb.query(`
    UPDATE assets SET
      assigned_employee_id = NULL,
      allocation_date = NULL,
      condition_status = :cond,
      status = 'Available',
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, cond: condition_status } });

  // Record history
  await activeTenantDb.query(`
    INSERT INTO asset_allocations_history (
      asset_id, asset_code, employee_id, branch_id, action_type, condition_status, notes, performed_by
    ) VALUES (
      :asset_id, :asset_code, :emp_id, :branch_id, 'RETURN', :cond, :notes, :performed_by
    )
  `, {
    replacements: {
      asset_id: asset.id,
      asset_code: asset.asset_code,
      emp_id: prevEmpId,
      branch_id: asset.branch_id,
      cond: condition_status,
      notes: notes || 'Returned to organization inventory',
      performed_by: performer
    }
  });

  res.status(200).json(new ApiResponse(200, { success: true }, 'Asset returned and marked Available.'));
});

/**
 * Transfer Asset to Another Branch
 */
const transferAsset = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;
  const { target_branch_id, target_department_id, notes } = req.body;

  if (!target_branch_id) {
    throw new ApiError(400, 'Destination branch is required for transfer.');
  }

  const [asset] = await activeTenantDb.query(
    "SELECT * FROM assets WHERE id = :id LIMIT 1",
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  if (!asset) {
    throw new ApiError(404, 'Asset not found.');
  }

  const performer = req.user?.email || req.user?.username || 'Admin';

  await activeTenantDb.query(`
    UPDATE assets SET
      branch_id = :bId,
      department_id = :dId,
      updated_at = NOW()
    WHERE id = :id
  `, { replacements: { id, bId: target_branch_id, dId: target_department_id || null } });

  // Record history
  await activeTenantDb.query(`
    INSERT INTO asset_allocations_history (
      asset_id, asset_code, branch_id, action_type, condition_status, notes, performed_by
    ) VALUES (
      :asset_id, :asset_code, :branch_id, 'TRANSFER', :cond, :notes, :performed_by
    )
  `, {
    replacements: {
      asset_id: asset.id,
      asset_code: asset.asset_code,
      branch_id: target_branch_id,
      cond: asset.condition_status,
      notes: notes || 'Transferred facility branch location',
      performed_by: performer
    }
  });

  res.status(200).json(new ApiResponse(200, { success: true }, 'Asset branch transfer recorded successfully.'));
});

/**
 * Delete Asset (only if Available or Retired)
 */
const deleteAsset = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;

  const [asset] = await activeTenantDb.query(
    "SELECT * FROM assets WHERE id = :id LIMIT 1",
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  if (!asset) {
    throw new ApiError(404, 'Asset not found.');
  }

  if (asset.status === 'Allocated') {
    throw new ApiError(400, 'Cannot delete an active allocated asset. Return it first.');
  }

  await activeTenantDb.query("DELETE FROM asset_allocations_history WHERE asset_id = :id", { replacements: { id } });
  await activeTenantDb.query("DELETE FROM assets WHERE id = :id", { replacements: { id } });

  res.status(200).json(new ApiResponse(200, { success: true }, 'Asset removed successfully.'));
});

/**
 * Get Single Asset with Full Allocation History
 */
const getAssetDetails = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { id } = req.params;

  const [asset] = await activeTenantDb.query(`
    SELECT a.*,
           b.branch_name, b.branch_code,
           e.employee_name as assigned_employee_name,
           e.employeeCode as assigned_employee_code
    FROM assets a
    LEFT JOIN branches b ON a.branch_id = b.id
    LEFT JOIN employees e ON a.assigned_employee_id = e.id
    WHERE a.id = :id
    LIMIT 1
  `, { replacements: { id }, type: QueryTypes.SELECT });

  if (!asset) {
    throw new ApiError(404, 'Asset record not found.');
  }

  const history = await activeTenantDb.query(`
    SELECT h.*, b.branch_name
    FROM asset_allocations_history h
    LEFT JOIN branches b ON h.branch_id = b.id
    WHERE h.asset_id = :id
    ORDER BY h.action_date DESC
  `, { replacements: { id }, type: QueryTypes.SELECT });

  res.status(200).json(new ApiResponse(200, {
    asset,
    history: history || []
  }, 'Asset details and history retrieved.'));
});

module.exports = {
  getAssets,
  getAssetDetails,
  generateAssetCode,
  createAsset,
  updateAsset,
  allocateAsset,
  returnAsset,
  transferAsset,
  deleteAsset
};
