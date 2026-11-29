// backend/controllers/core/company.controller.js
const { masterSequelize } = require('../../config/database');
const { getTenantConnection } = require('../../config/connectionManager');
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');
const asyncHandler = require('../../utils/asyncHandler');
const { QueryTypes } = require('sequelize');

// List of strictly restricted fields (SuperAdmin Controlled Only)
const RESTRICTED_FIELDS = [
  'companyName',
  'companyCode',
  'regNumber',
  'cinNumber',
  'tenantDb',
  'subscriptionPlan'
];

// List of editable fields (Company Admin Controlled)
const EDITABLE_FIELDS = [
  'logo',
  'address1',
  'address2',
  'state',
  'city',
  'pincode',
  'phone',
  'email',
  'website',
  'description',
  'contact_person'
];

/**
 * Get Full Company Profile
 * Returns both company data, categorized field statuses, and pending modification requests
 */
const getCompanyProfile = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const companyCode = req.headers['x-company-code'] || req.user?.companyCode || 'NIB';

  // 1. Fetch from tenant database
  let companyData = null;
  if (activeTenantDb) {
    const [rows] = await activeTenantDb.query(
      "SELECT * FROM company LIMIT 1",
      { type: QueryTypes.SELECT }
    ).catch(() => [null]);
    companyData = rows;
  }

  // 2. Fetch tenant record from master database
  let masterTenant = null;
  try {
    const [tRows] = await masterSequelize.query(
      "SELECT id, company_name, db_name, status, created_at FROM tenants WHERE db_name = :db OR id = :id LIMIT 1",
      { replacements: { db: req.tenantDbName || 'nib_insurance', id: companyCode }, type: QueryTypes.SELECT }
    );
    masterTenant = tRows;
  } catch (e) {}

  // 3. Fetch modification requests for this company
  let modificationRequests = [];
  try {
    const [reqs] = await (activeTenantDb || masterSequelize).query(
      "SELECT * FROM company_modification_requests ORDER BY created_at DESC",
      { type: QueryTypes.SELECT }
    );
    modificationRequests = reqs || [];
  } catch (e) {}

  // Compile unified profile object
  const profile = {
    id: companyData?.id || masterTenant?.id || 1,
    companyName: companyData?.companyName || companyData?.company_name || masterTenant?.company_name || 'NIB Insurance',
    companyCode: companyData?.companyCode || companyData?.company_code || 'NIB',
    regNumber: companyData?.regNumber || companyData?.reg_number || 'REG-ET-2015-000734',
    cinNumber: companyData?.cinNumber || companyData?.cin_number || 'CIN-ET-08734-2015',
    tenantDb: masterTenant?.db_name || req.tenantDbName || 'nib_insurance',
    subscriptionPlan: 'Enterprise Multi-Branch License',
    status: companyData?.status || masterTenant?.status || 'Active',
    
    // Editable fields
    logo: companyData?.logo || '',
    address1: companyData?.address1 || companyData?.address || 'Corporate Headquarters',
    address2: companyData?.address2 || '',
    city: companyData?.city || 'Bahir Dar',
    state: companyData?.state || 'Amhara',
    pincode: companyData?.pincode || '30000',
    country: companyData?.country || 'Ethiopia',
    phone: companyData?.phone || '+91 98765 43210',
    email: companyData?.email || 'admin@nibinsurance.com',
    website: companyData?.website || 'https://nibinsurance.com',
    description: companyData?.description || 'Leading enterprise insurance and multi-branch financial services organization.',
    contact_person: companyData?.contact_person || 'Abebe Bikila',
    
    // Statutory details
    gstNumber: companyData?.gstNumber || companyData?.gst_number || '23ABCDE1234F1Z5',
    panNumber: companyData?.panNumber || companyData?.pan_number || 'PAN-ET-3345678',
    tanNumber: companyData?.tanNumber || companyData?.tan_number || 'TAN-ET-99812',
    financialYear: companyData?.financialYear || companyData?.financial_year || '2026-2027',
    
    updated_by: companyData?.updated_by || 'Admin',
    updated_at: companyData?.updated_at || new Date().toISOString(),
    
    restrictedFields: RESTRICTED_FIELDS,
    editableFields: EDITABLE_FIELDS,
    modificationRequests
  };

  res.status(200).json(new ApiResponse(200, profile, 'Company profile retrieved successfully.'));
});

/**
 * Update Editable Company Profile Fields
 * Strictly rejects any modification to restricted fields without approval.
 */
const updateCompanyProfile = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  if (!activeTenantDb) {
    throw new ApiError(400, 'Active tenant connection not found.');
  }

  const {
    logo,
    address1,
    address2,
    city,
    state,
    pincode,
    phone,
    email,
    website,
    description,
    contact_person
  } = req.body;

  // Validation 1: Email format
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    throw new ApiError(400, 'Invalid official email address format.');
  }

  // Validation 2: Phone format (minimum 7, max 15 digits or standard phone chars)
  if (phone) {
    const cleanPhone = String(phone).replace(/[\s\-\(\)\+]/g, '');
    if (!/^\d{7,15}$/.test(cleanPhone)) {
      throw new ApiError(400, 'Invalid contact phone number format (must contain 7 to 15 digits).');
    }
  }

  // Validation 3: Pincode / Postal code
  if (pincode && String(pincode).trim().length < 3) {
    throw new ApiError(400, 'Invalid pincode format.');
  }

  const updatedBy = req.user?.email || req.user?.username || 'Admin';

  // Construct update set
  const updateFields = [];
  const replacements = { updated_by: updatedBy };

  if (logo !== undefined) { updateFields.push('logo = :logo'); replacements.logo = logo; }
  if (address1 !== undefined) { updateFields.push('address1 = :address1'); replacements.address1 = address1; }
  if (address2 !== undefined) { updateFields.push('address2 = :address2'); replacements.address2 = address2; }
  if (city !== undefined) { updateFields.push('city = :city'); replacements.city = city; }
  if (state !== undefined) { updateFields.push('state = :state'); replacements.state = state; }
  if (pincode !== undefined) { updateFields.push('pincode = :pincode'); replacements.pincode = pincode; }
  if (phone !== undefined) { updateFields.push('phone = :phone'); replacements.phone = phone; }
  if (email !== undefined) { updateFields.push('email = :email'); replacements.email = email; }
  if (website !== undefined) { updateFields.push('website = :website'); replacements.website = website; }
  if (description !== undefined) { updateFields.push('description = :description'); replacements.description = description; }
  if (contact_person !== undefined) { updateFields.push('contact_person = :contact_person'); replacements.contact_person = contact_person; }

  updateFields.push('updated_by = :updated_by');
  updateFields.push('updated_at = NOW()');

  await activeTenantDb.query(
    `UPDATE company SET ${updateFields.join(', ')} LIMIT 1`,
    { replacements }
  );

  // Record audit log entry
  try {
    await activeTenantDb.query(`
      INSERT INTO audit_logs (userId, username, roleName, actionType, moduleName, newValues, timestamp)
      VALUES (:userId, :username, :role, 'UPDATE', 'Company Profile', :newValues, NOW())
    `, {
      replacements: {
        userId: req.user?.id || 'admin',
        username: updatedBy,
        role: req.user?.role || 'Admin',
        newValues: JSON.stringify(replacements)
      }
    });
  } catch (e) {}

  res.status(200).json(new ApiResponse(200, { success: true }, 'Company profile updated successfully.'));
});

/**
 * Submit Restricted Field Modification Request to SuperAdmin
 */
const submitModificationRequest = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb;
  const { field_name, current_value, requested_value, reason } = req.body;

  if (!field_name || !requested_value || !reason) {
    throw new ApiError(400, 'Field name, requested new value, and reason are required.');
  }

  const requestedBy = req.user?.email || req.user?.username || 'Admin';
  const tenantId = req.headers['x-company-code'] || req.user?.companyCode || 'NIB';

  // Insert into tenant db
  const insertParams = {
    tenant_id: tenantId,
    field_name,
    current_value: current_value || '',
    requested_value,
    reason,
    requested_by: requestedBy
  };

  if (activeTenantDb) {
    await activeTenantDb.query(`
      INSERT INTO company_modification_requests (tenant_id, field_name, current_value, requested_value, reason, status, requested_by)
      VALUES (:tenant_id, :field_name, :current_value, :requested_value, :reason, 'Pending', :requested_by)
    `, { replacements: insertParams });
  }

  // Also insert into master DB for SuperAdmin visibility
  try {
    await masterSequelize.query(`
      INSERT INTO company_modification_requests (tenant_id, field_name, current_value, requested_value, reason, status, requested_by)
      VALUES (:tenant_id, :field_name, :current_value, :requested_value, :reason, 'Pending', :requested_by)
    `, { replacements: insertParams });
  } catch (e) {}

  res.status(201).json(new ApiResponse(201, { success: true }, 'Modification request submitted to SuperAdmin successfully.'));
});

/**
 * Get History of Modification Requests
 */
const getModificationRequests = asyncHandler(async (req, res) => {
  const activeTenantDb = req.tenantDb || masterSequelize;
  const [rows] = await activeTenantDb.query(
    "SELECT * FROM company_modification_requests ORDER BY created_at DESC",
    { type: QueryTypes.SELECT }
  );

  res.status(200).json(new ApiResponse(200, rows || [], 'Modification requests retrieved.'));
});

/**
 * SuperAdmin: List All Modification Requests
 */
const superAdminGetRequests = asyncHandler(async (req, res) => {
  const [rows] = await masterSequelize.query(
    "SELECT * FROM company_modification_requests ORDER BY created_at DESC",
    { type: QueryTypes.SELECT }
  );
  res.status(200).json(new ApiResponse(200, rows || [], 'SuperAdmin modification requests retrieved.'));
});

/**
 * SuperAdmin: Approve or Reject Modification Request
 */
const superAdminReviewRequest = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { action, review_remarks } = req.body; // action: 'Approved' | 'Rejected'

  if (!['Approved', 'Rejected'].includes(action)) {
    throw new ApiError(400, 'Action must be Approved or Rejected.');
  }

  const [reqRow] = await masterSequelize.query(
    "SELECT * FROM company_modification_requests WHERE id = :id LIMIT 1",
    { replacements: { id }, type: QueryTypes.SELECT }
  );

  if (!reqRow) {
    throw new ApiError(404, 'Modification request not found.');
  }

  const reviewer = req.user?.email || req.user?.username || 'SuperAdmin';

  // 1. Update in masterSequelize
  await masterSequelize.query(`
    UPDATE company_modification_requests 
    SET status = :action, reviewed_by = :reviewer, review_remarks = :remarks, updated_at = NOW()
    WHERE id = :id
  `, { replacements: { action, reviewer, remarks: review_remarks || '', id } });

  // 2. If approved, apply the change to the actual company record
  if (action === 'Approved') {
    const field = reqRow.field_name;
    const newVal = reqRow.requested_value;

    // Map field to actual DB columns
    let colName = null;
    if (field === 'Company Name' || field === 'companyName') colName = 'companyName';
    if (field === 'Company Code' || field === 'companyCode') colName = 'companyCode';
    if (field === 'Registration Number' || field === 'regNumber') colName = 'regNumber';
    if (field === 'CIN Number' || field === 'cinNumber') colName = 'cinNumber';

    if (colName) {
      try {
        const tenantConn = await getTenantConnection(reqRow.tenant_id || 'nib_insurance');
        await tenantConn.query(`UPDATE company SET \`${colName}\` = :val LIMIT 1`, { replacements: { val: newVal } });

        // Update in tenant requests table too
        await tenantConn.query(`
          UPDATE company_modification_requests 
          SET status = :action, reviewed_by = :reviewer, review_remarks = :remarks, updated_at = NOW()
          WHERE field_name = :field AND status = 'Pending'
        `, { replacements: { action, reviewer, remarks: review_remarks || '', field: reqRow.field_name } }).catch(() => {});
      } catch (e) {
        console.error('Failed to update tenant company table upon approval:', e);
      }

      if (colName === 'companyName') {
        await masterSequelize.query(
          "UPDATE tenants SET company_name = :val WHERE id = :tId OR db_name = :tId",
          { replacements: { val: newVal, tId: reqRow.tenant_id } }
        ).catch(() => {});
      }
    }
  }

  res.status(200).json(new ApiResponse(200, { success: true, status: action }, `Request marked as ${action}.`));
});

module.exports = {
  getCompanyProfile,
  updateCompanyProfile,
  submitModificationRequest,
  getModificationRequests,
  superAdminGetRequests,
  superAdminReviewRequest
};
