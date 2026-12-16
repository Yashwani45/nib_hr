// Frontend/src/services/hrApi.js

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

// Helper functions
export const formatDate = (value) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString();
};

export const diffDays = (fromDate, toDate) => {
  if (!fromDate || !toDate) return 0;
  const from = new Date(fromDate);
  const to = new Date(toDate);
  return Math.round((to - from) / 86400000) + 1;
};

// Base API fetch function
export const getActiveCompanyContext = () => {
  // Auto-migrate legacy or stale "NIB Master Operations" session to "NIB Insurance"
  try {
    const currentName = localStorage.getItem("selected_company_name");
    if (currentName && (currentName === "NIB Master Operations" || currentName.toLowerCase().includes("master operations"))) {
      localStorage.setItem("selected_company_name", "NIB Insurance");
      localStorage.setItem("selected_company_code", "2731b266-27c4-483d-a699-382b022d6c50");
      localStorage.setItem("selected_tenant_db", "nib_insurance");
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      if (u) {
        u.companyName = "NIB Insurance";
        u.companyCode = "2731b266-27c4-483d-a699-382b022d6c50";
        u.tenantDb = "nib_insurance";
        localStorage.setItem("user", JSON.stringify(u));
      }
    }
  } catch (e) {}

  // Employee requests must stay in the tenant assigned at login, even if this browser
  // has a stale company selector value from a previous session.
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const role = String(typeof user.role === "object" ? user.role?.name : user.role || "").toLowerCase().trim();
    const assignedTenant = user.companyCode || user.company_code || user.companyId || user.company_id || user.tenantDb;
    if (role === "employee" && assignedTenant && String(assignedTenant).trim() && assignedTenant !== "system_master_db") {
      return String(assignedTenant).trim();
    }
  } catch (e) {}

  // 1. Explicit user selection has highest precedence
  const selectedDb = localStorage.getItem("selected_tenant_db");
  if (selectedDb && selectedDb.trim() && selectedDb !== "system_master_db") {
    return selectedDb.trim();
  }

  const selectedCode = localStorage.getItem("selected_company_code");
  if (selectedCode && selectedCode.trim() && selectedCode !== "system_master_db") {
    const norm = selectedCode.toUpperCase().replace(/[\s\-_()]+/g, '');
    if (norm === 'NIB' || norm === 'NIB01' || norm.includes('NIBMASTER') || norm === 'NIBINSURANCE') {
      return '2731b266-27c4-483d-a699-382b022d6c50';
    }
    if (norm.includes('NIBALT') || norm === 'NIBINSURANCEALT' || norm === 'NIBINSURANCEALT001') {
      return 'nib-insurance-alt-001';
    }
    if (norm.includes('YASHTECH')) {
      return '983b8e34-1df2-4f9b-af07-693be0b23681';
    }
    return selectedCode.trim();
  }

  // 2. User profile context
  try {
    const user = JSON.parse(localStorage.getItem("user"));
    if (user) {
      if (user.tenantDb && user.tenantDb.trim() && user.tenantDb !== "system_master_db") return user.tenantDb.trim();
      const rawCode = user.companyCode || user.company_code || user.companyId || user.company_id;
      if (rawCode && String(rawCode).trim()) {
        const norm = String(rawCode).toUpperCase().replace(/[\s\-_()]+/g, '');
        if (norm === 'NIB' || norm === 'NIB01' || norm.includes('NIBMASTER') || norm === 'NIBINSURANCE') {
          return '2731b266-27c4-483d-a699-382b022d6c50';
        }
        if (norm.includes('NIBALT') || norm === 'NIBINSURANCEALT') {
          return 'nib-insurance-alt-001';
        }
        if (norm.includes('YASHTECH')) {
          return '983b8e34-1df2-4f9b-af07-693be0b23681';
        }
        return String(rawCode).trim();
      }
      if (user.companyName || user.company) {
        const norm = String(user.companyName || user.company).toUpperCase().replace(/[\s\-_()]+/g, '');
        if (norm.includes('NIBMASTER') || norm.includes('NIBINSURANCE') || norm === 'NIB') {
          return '2731b266-27c4-483d-a699-382b022d6c50';
        }
        if (norm.includes('NIBALT')) return 'nib-insurance-alt-001';
        if (norm.includes('YASHTECH')) return '983b8e34-1df2-4f9b-af07-693be0b23681';
        return String(user.companyName || user.company).toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
      }
    }
  } catch (e) {}

  const selectedName = localStorage.getItem("selected_company_name");
  if (selectedName && selectedName.trim()) {
    const norm = String(selectedName).toUpperCase().replace(/[\s\-_()]+/g, '');
    if (norm.includes('NIBMASTER') || norm.includes('NIBINSURANCE') || norm === 'NIB') {
      return '2731b266-27c4-483d-a699-382b022d6c50';
    }
    if (norm.includes('NIBALT')) return 'nib-insurance-alt-001';
    if (norm.includes('YASHTECH')) return '983b8e34-1df2-4f9b-af07-693be0b23681';
    return selectedName.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
  }

  return "2731b266-27c4-483d-a699-382b022d6c50";
};

// Concurrency limiter for browser requests to strictly prevent net::ERR_INSUFFICIENT_RESOURCES
let activeHttpRequests = 0;
const MAX_CONCURRENT_REQUESTS = 6;
const requestQueue = [];

const processQueue = () => {
  while (activeHttpRequests < MAX_CONCURRENT_REQUESTS && requestQueue.length > 0) {
    activeHttpRequests++;
    const next = requestQueue.shift();
    try {
      next();
    } catch (e) {
      activeHttpRequests = Math.max(0, activeHttpRequests - 1);
      processQueue();
    }
  }
};

const enqueueRequest = (fetcher) => {
  return new Promise((resolve, reject) => {
    requestQueue.push(() => {
      try {
        fetcher()
          .then(resolve)
          .catch(reject)
          .finally(() => {
            activeHttpRequests = Math.max(0, activeHttpRequests - 1);
            processQueue();
          });
      } catch (err) {
        activeHttpRequests = Math.max(0, activeHttpRequests - 1);
        processQueue();
        reject(err);
      }
    });
    processQueue();
  });
};

export const apiFetch = async (path, options = {}) => {
  const token = localStorage.getItem("token");
  const companyCode = getActiveCompanyContext();

  const headers = {
    "X-Company-Code": companyCode,
    ...(options.headers || {}),
  };

  const isBranchTable = path.includes('/table/branch') || path.includes('/table/branches') || path.includes('/super-admin') || path.includes('/auth');
  const activeBranchId = localStorage.getItem("selected_branch_id");
  const activeBranchName = localStorage.getItem("selected_branch_name");
  const activeBranchCode = localStorage.getItem("selected_branch_code");
  if (!isBranchTable) {
    if (!headers["X-Branch-Id"]) {
      if (activeBranchId && activeBranchId !== "ALL") {
        headers["X-Branch-Id"] = activeBranchId;
        if (activeBranchName) {
          headers["X-Branch-Name"] = /^[\x20-\x7E]+$/.test(activeBranchName)
            ? activeBranchName
            : encodeURIComponent(activeBranchName);
        }
        if (activeBranchCode) headers["X-Branch-Code"] = activeBranchCode;
      } else {
        headers["X-Branch-Id"] = "ALL";
      }
    }
  }

  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // Prevent caching for GET requests
  let fetchUrl = `${API_BASE}${path}`;
  if (!options.method || options.method.toUpperCase() === 'GET') {
    headers["Cache-Control"] = "no-cache, no-store, must-revalidate";
    fetchUrl += (fetchUrl.includes('?') ? '&' : '?') + '_t=' + Date.now();
  }

  let timeoutId = null;
  let signalToUse = options.signal;
  if (!signalToUse && typeof AbortController !== 'undefined') {
    const timeoutMs = options.timeout || 12000;
    const controller = new AbortController();
    timeoutId = setTimeout(() => controller.abort(new Error(`Request timeout after ${timeoutMs}ms`)), timeoutMs);
    signalToUse = controller.signal;
  }

  try {
    const response = await enqueueRequest(() => fetch(fetchUrl, {
      ...options,
      signal: signalToUse,
      headers,
    }));
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }

    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        if (!response.ok) {
          throw new Error(`Request failed (${response.status}): Endpoint unavailable.`);
        }
        throw new Error("Server returned an unexpected non-JSON response.");
      }
    }

    if (response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }

    if (!response.ok) {
      throw new Error(data.message || data.error || `Request failed: ${response.status}`);
    }

    return data;
  } catch (error) {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    console.error(`API Error (${path}):`, error);
    throw error;
  }
};

// In-memory caching & request deduplication to completely eliminate perceived loading times
const tableCache = new Map();
const tableInflight = new Map();
const TABLE_CACHE_TTL = 30000; // 30s cache TTL

export const invalidateTableCache = (tableName) => {
  if (tableName) {
    const currentCompany = getActiveCompanyContext();
    tableCache.delete(`${currentCompany}:${tableName}`);
    tableCache.delete(tableName);
    for (const key of tableCache.keys()) {
      if (key.endsWith(`:${tableName}`)) {
        tableCache.delete(key);
      }
    }
    for (const key of tableInflight.keys()) {
      if (key.endsWith(`:${tableName}`)) {
        tableInflight.delete(key);
      }
    }
  } else {
    tableCache.clear();
    tableInflight.clear();
  }
};

// Generic MySQL Table CRUD Operations (with Instant In-Memory SWR Caching & Deduping)
export const getTableData = async (tableName, bypassCache = false, branchScopeOverride = null) => {
  const isBranchTable = tableName === 'branch' || tableName === 'branches';
  // Older backend instances may still reject the singular `department` alias
  // for Employee, even though the canonical `departments` table is readable.
  let requestTableName = tableName;
  try {
    const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
    const currentRole = String(typeof currentUser.role === "object" ? currentUser.role?.name : currentUser.role || "").toLowerCase().trim();
    if (currentRole === "employee" && tableName === "department") requestTableName = "departments";
  } catch (e) {}
  const currentCompany = getActiveCompanyContext();
  const currentBranch = branchScopeOverride || (isBranchTable ? 'ALL' : (localStorage.getItem("selected_branch_id") || "ALL"));
  const cacheKey = `${currentCompany}:${currentBranch}:${tableName}`;
  const now = Date.now();

  if (!bypassCache) {
    const cached = tableCache.get(cacheKey);
    if (cached && (now - cached.time < TABLE_CACHE_TTL)) {
      return cached.data;
    }
  }

  const inflightKey = `${currentCompany}:${currentBranch}:${tableName}`;
  if (tableInflight.has(inflightKey)) {
    return tableInflight.get(inflightKey);
  }

  const fetchPromise = (async () => {
    try {
      const fetchHeaders = {};
      if (branchScopeOverride) {
        fetchHeaders["X-Branch-Id"] = branchScopeOverride;
      }
      const response = await apiFetch(`/api/table/${requestTableName}`, { headers: fetchHeaders });
      const data = response && response.success ? response.data : [];
      tableCache.set(cacheKey, { data, time: Date.now() });
      return data;
    } catch (err) {
      console.warn(`[hrApi] Warning loading table '${tableName}' for tenant '${currentCompany}':`, err.message);
      const cached = tableCache.get(cacheKey);
      return cached ? cached.data : [];
    } finally {
      tableInflight.delete(inflightKey);
    }
  })();

  tableInflight.set(inflightKey, fetchPromise);
  return fetchPromise;
};

export const fetchSuperAdminTenantLiveData = async (tenantIdentifier) => {
  return await apiFetch(`/api/super-admin/tenants/${encodeURIComponent(tenantIdentifier)}/live-data`);
};

export const createTableRecord = async (tableName, data) => {
  const response = await apiFetch(`/api/table/${tableName}`, {
    method: "POST",
    body: JSON.stringify(data),
  });
  invalidateTableCache(tableName);
  return response.success ? response.data : null;
};

export const updateTableRecord = async (tableName, id, data) => {
  const response = await apiFetch(`/api/table/${tableName}/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
    timeout: 30000,
  });
  invalidateTableCache(tableName);
  return response.success ? response.data : null;
};

export const deleteTableRecord = async (tableName, id) => {
  const response = await apiFetch(`/api/table/${tableName}/${id}`, {
    method: "DELETE",
  });
  invalidateTableCache(tableName);
  return response.success;
};

// ==================== DEPARTMENT MASTER CORE APIS (INSTANT 0ms CACHED) ====================

let deptsCache = null;
let deptsCacheTime = 0;
const DEPTS_CACHE_TTL = 30000;

export const invalidateDepartmentsCache = () => {
  deptsCache = null;
  deptsCacheTime = 0;
  invalidateTableCache("department");
};

export const fetchDepartmentsApi = async (params = {}, bypassCache = false) => {
  const isDefaultQuery = !params.search && !params.branchId && !params.status && (!params.page || Number(params.page) === 1);
  const now = Date.now();
  if (!bypassCache && isDefaultQuery && deptsCache && (now - deptsCacheTime < DEPTS_CACHE_TTL)) {
    return deptsCache;
  }

  try {
    const query = new URLSearchParams(params).toString();
    const response = await apiFetch(`/api/core/departments?${query}`);
    if (response && response.data && Array.isArray(response.data.departments)) {
      if (isDefaultQuery) {
        deptsCache = response.data;
        deptsCacheTime = now;
      }
      return response.data;
    }
  } catch (e) {}

  // Resilient Fallback to direct table API
  const tableData = await getTableData("department", bypassCache);
  const depts = Array.isArray(tableData) ? tableData : [];
  const fallbackResult = {
    totalItems: depts.length,
    totalPages: 1,
    currentPage: 1,
    limit: 100,
    departments: depts
  };
  if (isDefaultQuery) {
    deptsCache = fallbackResult;
    deptsCacheTime = now;
  }
  return fallbackResult;
};

export const fetchDepartmentByIdApi = async (id) => {
  const response = await apiFetch(`/api/core/departments/${id}`);
  return response.data;
};

export const createNewDepartmentApi = async (data) => {
  const response = await apiFetch('/api/core/departments', {
    method: 'POST',
    body: JSON.stringify(data)
  });
  invalidateDepartmentsCache();
  return response.data;
};

export const updateExistingDepartmentApi = async (id, data) => {
  const response = await apiFetch(`/api/core/departments/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
  invalidateDepartmentsCache();
  return response.data;
};

export const toggleDepartmentStatusApi = async (id, status) => {
  const response = await apiFetch(`/api/core/departments/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
  invalidateDepartmentsCache();
  return response.data;
};

export const deleteDepartmentApi = async (id) => {
  const response = await apiFetch(`/api/core/departments/${id}`, {
    method: 'DELETE'
  });
  invalidateDepartmentsCache();
  return response.data;
};

// ==================== COMPATIBILITY ALIASES ====================

export const getAllDepartments = () => getTableData("department");
export const createDepartment = (data) => createTableRecord("department", data);
export const updateDepartment = (id, data) => updateTableRecord("department", id, data);
export const deleteDepartment = (id) => deleteTableRecord("department", id);

export const getAllEmployees = () => getTableData("employee_profile");
export const createEmployee = (data) => createTableRecord("employee_profile", data);
export const updateEmployee = (id, data) => updateTableRecord("employee_profile", id, data);
export const deleteEmployee = (id) => deleteTableRecord("employee_profile", id);

export const getAllLeaves = () => getTableData("leave_requests");
export const createLeave = (data) => createTableRecord("leave_requests", data);
export const updateLeaveStatus = async (id, status) => {
  return updateTableRecord("leave_requests", id, { status });
};

export const getAllPasses = () => getTableData("daily_attendance");
export const createPass = (data) => createTableRecord("daily_attendance", data);
export const updatePass = (id, data) => updateTableRecord("daily_attendance", id, data);
export const deletePass = (id) => deleteTableRecord("daily_attendance", id);

// Mapping adapters for compatibility
export const mapEmployee = (employee) => ({
  id: employee.id,
  employeeId: employee.empCode || `EMP${String(employee.id).padStart(3, "0")}`,
  employeeName: `${employee.firstName || ""} ${employee.lastName || ""}`.trim(),
  email: employee.companyEmail || employee.personalEmail || "",
  department: employee.department || "",
  designation: employee.designation || "",
  joiningDate: employee.joiningDate || formatDate(employee.created_at),
  contactNo: employee.phone || "",
  panNo: employee.pan || "",
  aadharNo: employee.aadhaar || "",
  status: employee.employmentStatus || "Active",
  bankName: employee.bankName || "",
  accountNo: employee.accountNo || "",
  ifscCode: employee.ifscCode || "",
});

export const mapLeave = (leave) => ({
  id: leave.id,
  employeeId: leave.empName || "",
  employeeName: leave.empName || "",
  department: "",
  leaveType: leave.leaveType || "",
  fromDate: leave.fromDate || "",
  toDate: leave.toDate || "",
  totalDays: leave.totalDays || 0,
  reason: leave.reason || "",
  status: leave.status || "Pending",
});

export const mapPass = (pass) => ({
  id: pass.id,
  employeeName: pass.name || "",
  employeeId: pass.empId || "",
  email: "",
  department: "",
  passType: pass.status || "",
  status: pass.status || "",
  validFrom: pass.checkIn || "",
  validTo: pass.checkOut || "",
});

export const downloadFile = async (path, filename = "download.csv") => {
  const token = localStorage.getItem("token");
  let companyCode = localStorage.getItem("selected_company_code") || "NIB01";
  try {
    const user = JSON.parse(localStorage.getItem("user"));
    if (user && (user.companyCode || user.company_code)) {
      companyCode = user.companyCode || user.company_code;
    }
  } catch (e) {}

  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "X-Company-Code": companyCode,
    },
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(err || "Failed to download file");
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(downloadUrl);
};

export const uploadEmployeeFile = async (formData) => {
  const response = await apiFetch(`/api/core/upload`, {
    method: "POST",
    body: formData,
  });
  return response.success ? response.data : null;
};

// Branch Management & Policy Helpers
export const toggleBranchStatus = async (branchId, status) => {
  const response = await apiFetch(`/api/core/branches/${branchId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });
  return response.success ? response.data : null;
};

export const updateBranchPolicy = async (branchId, policyData) => {
  const response = await apiFetch(`/api/core/branches/${branchId}/policy`, {
    method: "PUT",
    body: JSON.stringify(policyData)
  });
  return response.success ? response.data : null;
};

export const transferEmployeeBranch = async (transferData) => {
  const response = await apiFetch(`/api/core/branches/transfer-employee`, {
    method: "POST",
    body: JSON.stringify(transferData)
  });
  return response.success ? response.data : null;
};

export const getEmployeeTransferHistory = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  const response = await apiFetch(`/api/core/branches/transfer-history?${query}`);
  return response.success ? response.data : [];
};

export const getBranchAnalytics = async () => {
  const response = await apiFetch(`/api/core/branches/analytics`);
  return response.success ? response.data : null;
};

export const getBranchHolidays = async (branchId) => {
  const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
  const response = await apiFetch(`/api/core/branches/holidays${query}`);
  return response.success ? response.data : [];
};

export const addBranchHoliday = async (holidayData) => {
  const response = await apiFetch(`/api/core/branches/holidays`, {
    method: "POST",
    body: JSON.stringify(holidayData)
  });
  return response.success ? response.data : null;
};

export const deleteBranchHoliday = async (holidayId) => {
  const response = await apiFetch(`/api/core/branches/holidays/${holidayId}`, {
    method: "DELETE"
  });
  return response.success ? response.data : null;
};

// ==================== ROLE-BASED DASHBOARD APIS ====================

// --- HR APIS ---
export const fetchHrOverview = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/hr/overview${q ? '?' + q : ''}`);
};

export const onboardEmployee = async (data) => {
  return await apiFetch('/api/hr/onboarding', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchPendingLeavesForHr = async () => {
  return await apiFetch('/api/hr/leaves/pending');
};

export const approveLeaveByHr = async (id, remarks) => {
  return await apiFetch(`/api/hr/leaves/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ remarks })
  });
};

export const rejectLeaveByHr = async (id, rejectionReason) => {
  return await apiFetch(`/api/hr/leaves/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ rejectionReason })
  });
};

// --- ACCOUNTANT APIS ---
export const fetchAccountantOverview = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/accountant/overview${q ? '?' + q : ''}`);
};

export const calculatePayroll = async (data) => {
  return await apiFetch('/api/accountant/payroll/calculate', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const lockPayrollRun = async (data) => {
  return await apiFetch('/api/accountant/payroll/lock', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchDisbursements = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/accountant/disbursements${q ? '?' + q : ''}`);
};

export const recordPaymentDisbursement = async (id, data) => {
  return await apiFetch(`/api/accountant/disbursements/${id}/pay`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const recordPaymentFailure = async (id, data) => {
  return await apiFetch(`/api/accountant/disbursements/${id}/fail`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchPfContributions = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/accountant/statutory/pf${q ? '?' + q : ''}`);
};

export const payPfChallan = async (data) => {
  return await apiFetch('/api/accountant/statutory/pf/challan', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchReimbursements = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/accountant/reimbursements${q ? '?' + q : ''}`);
};

export const verifyReimbursement = async (id, data) => {
  return await apiFetch(`/api/accountant/reimbursements/${id}/verify`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const disburseReimbursement = async (id, data) => {
  return await apiFetch(`/api/accountant/reimbursements/${id}/pay`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchCompanyExpenses = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/accountant/expenses${q ? '?' + q : ''}`);
};

export const createCompanyExpense = async (data) => {
  return await apiFetch('/api/accountant/expenses', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchFinanceEndpoint = async (endpoint, params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/accountant/${endpoint}${q ? '?' + q : ''}`);
};

export const postFinanceEndpoint = async (endpoint, data) => {
  return await apiFetch(`/api/accountant/${endpoint}`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchDepartmentHeadEndpoint = async (endpoint, params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/department-head/${endpoint}${q ? '?' + q : ''}`);
};

export const postDepartmentHeadEndpoint = async (endpoint, data) => {
  return await apiFetch(`/api/department-head/${endpoint}`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const putDepartmentHeadEndpoint = async (endpoint, data) => {
  return await apiFetch(`/api/department-head/${endpoint}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const deleteDepartmentHeadEndpoint = async (endpoint) => {
  return await apiFetch(`/api/department-head/${endpoint}`, {
    method: 'DELETE'
  });
};

export const buildCleanQuery = (params = {}) => {
  const clean = {};
  if (params && typeof params === 'object') {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '' && v !== 'undefined' && v !== 'null' && v !== 'ALL') {
        clean[k] = v;
      }
    }
  }
  const q = new URLSearchParams(clean).toString();
  return q ? `?${q}` : '';
};

// --- RECEPTIONIST APIS ---
export const fetchReceptionBranches = async () => {
  return await apiFetch('/api/reception/branches');
};

export const fetchReceptionOverview = async (params = {}) => {
  return await apiFetch(`/api/reception/overview${buildCleanQuery(params)}`);
};

export const fetchVisitors = async (params = {}) => {
  return await apiFetch(`/api/reception/visitors${buildCleanQuery(params)}`);
};

export const lookupRepeatVisitor = async (mobile) => {
  return await apiFetch(`/api/reception/visitors/lookup/${encodeURIComponent(mobile)}`);
};

export const registerVisitor = async (data) => {
  return await apiFetch('/api/reception/visitors', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateVisitor = async (id, data) => {
  return await apiFetch(`/api/reception/visitors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const cancelVisitor = async (id, reason) => {
  return await apiFetch(`/api/reception/visitors/${id}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  });
};

export const updateMeetingStatus = async (id, meeting_status, remarks) => {
  return await apiFetch(`/api/reception/visitors/${id}/meeting-status`, {
    method: 'POST',
    body: JSON.stringify({ meeting_status, remarks })
  });
};

export const checkInVisitor = async (id) => {
  return await apiFetch(`/api/reception/visitors/${id}/check-in`, { method: 'POST' });
};

export const checkOutVisitor = async (id, data = {}) => {
  return await apiFetch(`/api/reception/visitors/${id}/check-out`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const approveVisitor = async (id, remarks) => {
  return await apiFetch(`/api/reception/visitors/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify({ remarks })
  });
};

export const rejectVisitor = async (id, remarks) => {
  return await apiFetch(`/api/reception/visitors/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify({ remarks })
  });
};

export const fetchVisitorPasses = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/passes${q ? '?' + q : ''}`);
};

export const generateVisitorPass = async (data) => {
  return await apiFetch('/api/reception/passes/generate', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const verifyVisitorPass = async (token) => {
  return await apiFetch(`/api/reception/passes/verify/${encodeURIComponent(token)}`);
};

export const revokeVisitorPass = async (id, reason) => {
  return await apiFetch(`/api/reception/passes/${id}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  });
};

export const fetchAppointments = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/appointments${q ? '?' + q : ''}`);
};

export const createAppointment = async (data) => {
  return await apiFetch('/api/reception/appointments', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const rescheduleAppointment = async (id, data) => {
  return await apiFetch(`/api/reception/appointments/${id}/reschedule`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const cancelAppointment = async (id, reason) => {
  return await apiFetch(`/api/reception/appointments/${id}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  });
};

export const fetchEmergencyList = async () => {
  return await apiFetch('/api/reception/emergency-list');
};

export const fetchDailyReceptionReports = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/reports/daily${q ? '?' + q : ''}`);
};

export const fetchMonthlyReceptionReports = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/reports/monthly${q ? '?' + q : ''}`);
};

export const fetchVisitorAuditLogs = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/logs${q ? '?' + q : ''}`);
};

export const fetchMeetingRooms = async () => {
  return await apiFetch('/api/reception/rooms');
};

export const createMeetingRoom = async (data) => {
  return await apiFetch('/api/reception/rooms', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchMeetings = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/meetings${q ? '?' + q : ''}`);
};

export const scheduleMeeting = async (data) => {
  return await apiFetch('/api/reception/meetings', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const cancelMeeting = async (id) => {
  return await apiFetch(`/api/reception/meetings/${id}/cancel`, { method: 'POST' });
};

export const fetchCalls = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/calls${q ? '?' + q : ''}`);
};

export const logCall = async (data) => {
  return await apiFetch('/api/reception/calls', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchEnquiries = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/enquiries${q ? '?' + q : ''}`);
};

export const createEnquiry = async (data) => {
  return await apiFetch('/api/reception/enquiries', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const resolveEnquiry = async (id, resolution_notes) => {
  return await apiFetch(`/api/reception/enquiries/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolution_notes })
  });
};

export const fetchCouriers = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/couriers${q ? '?' + q : ''}`);
};

export const receiveCourier = async (data) => {
  return await apiFetch('/api/reception/couriers', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const handoverCourier = async (id, handover_confirmation) => {
  return await apiFetch(`/api/reception/couriers/${id}/handover`, {
    method: 'POST',
    body: JSON.stringify({ handover_confirmation })
  });
};

export const fetchReceptionDirectory = async (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return await apiFetch(`/api/reception/directory${q ? '?' + q : ''}`);
};

// Enterprise Visits APIs
export const fetchVisits = async (params = {}) => {
  return await apiFetch(`/api/reception/visits${buildCleanQuery(params)}`);
};

export const fetchCurrentlyInsideVisits = async () => {
  return await apiFetch('/api/reception/visits/currently-inside');
};

export const fetchEligibleCheckinVisits = async (params = {}) => {
  return await apiFetch(`/api/reception/visits/eligible-checkin${buildCleanQuery(params)}`);
};

export const createVisit = async (data) => {
  return await apiFetch('/api/reception/visits', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const checkInVisit = async (id, data = {}) => {
  return await apiFetch(`/api/reception/visits/${id}/check-in`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const checkOutVisit = async (id, data = {}) => {
  return await apiFetch(`/api/reception/visits/${id}/check-out`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchVisitorById = async (id) => {
  return await apiFetch(`/api/reception/visitors/${id}`);
};

export const deleteVisitor = async (id) => {
  return await apiFetch(`/api/reception/visitors/${id}`, {
    method: 'DELETE'
  });
};

export const confirmAppointment = async (id) => {
  return await apiFetch(`/api/reception/appointments/${id}/confirm`, {
    method: 'POST'
  });
};

export const markAppointmentNoShow = async (id) => {
  return await apiFetch(`/api/reception/appointments/${id}/no-show`, {
    method: 'POST'
  });
};

export const checkInAppointment = async (id) => {
  return await apiFetch(`/api/reception/appointments/${id}/check-in`, {
    method: 'POST'
  });
};

// 8 Distinct Reports APIs
export const fetchDepartmentReports = async (params = {}) => {
  return await apiFetch(`/api/reception/reports/department${buildCleanQuery(params)}`);
};

export const fetchEmployeeReports = async (params = {}) => {
  return await apiFetch(`/api/reception/reports/employee${buildCleanQuery(params)}`);
};

export const fetchCategoryReports = async (params = {}) => {
  return await apiFetch(`/api/reception/reports/category${buildCleanQuery(params)}`);
};

export const fetchCheckinCheckoutReports = async (params = {}) => {
  return await apiFetch(`/api/reception/reports/checkin-checkout${buildCleanQuery(params)}`);
};

export const fetchPendingCheckoutReports = async (params = {}) => {
  return await apiFetch(`/api/reception/reports/pending-checkout${buildCleanQuery(params)}`);
};

export const fetchAppointmentReports = async (params = {}) => {
  return await apiFetch(`/api/reception/reports/appointments${buildCleanQuery(params)}`);
};

// Settings APIs
export const fetchVisitorCategories = async () => {
  return await apiFetch('/api/reception/settings/categories');
};

export const createVisitorCategory = async (data) => {
  return await apiFetch('/api/reception/settings/categories', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateVisitorCategory = async (id, data) => {
  return await apiFetch(`/api/reception/settings/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const deleteVisitorCategory = async (id) => {
  return await apiFetch(`/api/reception/settings/categories/${id}`, {
    method: 'DELETE'
  });
};

export const fetchVisitPurposes = async () => {
  return await apiFetch('/api/reception/settings/purposes');
};

export const createVisitPurpose = async (data) => {
  return await apiFetch('/api/reception/settings/purposes', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateVisitPurpose = async (id, data) => {
  return await apiFetch(`/api/reception/settings/purposes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const deleteVisitPurpose = async (id) => {
  return await apiFetch(`/api/reception/settings/purposes/${id}`, {
    method: 'DELETE'
  });
};

export const fetchPassSettings = async () => {
  return await apiFetch('/api/reception/settings/pass');
};

export const updatePassSettings = async (data) => {
  return await apiFetch('/api/reception/settings/pass', {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const fetchNotificationSettings = async () => {
  return await apiFetch('/api/reception/settings/notifications');
};

export const updateNotificationSettings = async (data) => {
  return await apiFetch('/api/reception/settings/notifications', {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

// ==================== HR ENTERPRISE APIs ====================
export const fetchHrEmployees = async (params = {}) => {
  return await apiFetch(`/api/hr/employees${buildCleanQuery(params)}`);
};

export const createHrEmployee = async (data) => {
  return await apiFetch('/api/hr/employees', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrEmployeeDetails = async (id) => {
  return await apiFetch(`/api/hr/employees/${id}`);
};

export const updateHrEmployee = async (id, data) => {
  return await apiFetch(`/api/hr/employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const fetchHrBankDetails = async (params = {}) => {
  return await apiFetch(`/api/hr/banks${buildCleanQuery(params)}`);
};

export const verifyHrBankDetails = async (id, data) => {
  return await apiFetch(`/api/hr/banks/${id}/verify`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrDailyAttendance = async (params = {}) => {
  return await apiFetch(`/api/hr/attendance/daily${buildCleanQuery(params)}`);
};

export const recordHrCheckIn = async (data) => {
  return await apiFetch('/api/hr/attendance/check-in', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const recordHrCheckOut = async (data) => {
  return await apiFetch('/api/hr/attendance/check-out', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrAutoPunchRules = async () => {
  try {
    return await apiFetch('/api/hr/attendance/auto-punch');
  } catch (err) {
    if (!String(err.message || '').includes('404')) throw err;
    const settingsRes = await fetchHrSettings();
    let rules = [];
    try {
      const raw = settingsRes?.data?.auto_punch_rules;
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) rules = parsed;
    } catch {}
    return { success: true, data: { rules, shifts: [] } };
  }
};

export const saveHrAutoPunchRule = async (data) => {
  try {
    return await apiFetch('/api/hr/attendance/auto-punch', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  } catch (err) {
    if (!String(err.message || '').includes('404')) throw err;
    const current = await fetchHrAutoPunchRules();
    const rules = [...(current?.data?.rules || [])];
    const nextRule = {
      employeeId: data.employeeId,
      employeeCode: data.employeeCode,
      checkInTime: data.checkInTime || '09:00',
      checkOutTime: data.checkOutTime || '18:00',
      autoCheckIn: Boolean(data.autoCheckIn),
      autoCheckOut: Boolean(data.autoCheckOut),
      enabled: Boolean(data.enabled),
      updatedAt: new Date().toISOString()
    };
    const idx = rules.findIndex(
      (r) => String(r.employeeId) === String(nextRule.employeeId) || (nextRule.employeeCode && r.employeeCode === nextRule.employeeCode)
    );
    if (idx >= 0) rules[idx] = { ...rules[idx], ...nextRule };
    else rules.push(nextRule);

    await updateHrSettings({ auto_punch_rules: JSON.stringify(rules) });
    return { success: true, data: { rule: nextRule, rules, syncResult: { checkedIn: 0, checkedOut: 0 } } };
  }
};

export const runHrAutoPunchSync = async () => {
  try {
    return await apiFetch('/api/hr/attendance/auto-punch/run', {
      method: 'POST'
    });
  } catch (err) {
    if (!String(err.message || '').includes('404')) throw err;
    const current = await fetchHrAutoPunchRules();
    const activeRules = (current?.data?.rules || []).filter((r) => r && r.enabled && (r.autoCheckIn || r.autoCheckOut));
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dailyRes = await fetchHrDailyAttendance({ date: todayStr }).catch(() => ({ data: [] }));
    const todayRows = dailyRes?.data || [];

    let checkedIn = 0;
    let checkedOut = 0;
    for (const rule of activeRules) {
      const inHHMM = String(rule.checkInTime || '09:00').slice(0, 5);
      const outHHMM = String(rule.checkOutTime || '18:00').slice(0, 5);
      const att = todayRows.find(
        (a) => String(a.empId) === String(rule.employeeCode) || String(a.empId) === String(rule.employeeId) || String(a.employeeCode) === String(rule.employeeCode)
      );
      if (rule.autoCheckIn && currentHHMM >= inHHMM && (!att || !att.checkIn)) {
        await recordHrCheckIn({
          employee_id: rule.employeeCode || rule.employeeId,
          date: todayStr,
          check_in_time: `${inHHMM}:00`,
          source: 'Auto-Timing',
          remarks: 'Auto Punch-In at Office Timing'
        }).catch(() => {});
        checkedIn++;
      }
      if (rule.autoCheckOut && currentHHMM >= outHHMM && att?.checkIn && !att?.checkOut) {
        await recordHrCheckOut({
          employee_id: rule.employeeCode || rule.employeeId,
          date: todayStr,
          check_out_time: `${outHHMM}:00`,
          remarks: 'Auto Punch-Out at Office Timing'
        }).catch(() => {});
        checkedOut++;
      }
    }
    return {
      success: true,
      data: { checkedIn, checkedOut },
      message: `Auto-punch sync completed (${checkedIn} check-in, ${checkedOut} check-out).`
    };
  }
};

export const fetchHrSalaryProcess = async (params = {}) => {
  return await apiFetch(`/api/hr/salary/process${buildCleanQuery(params)}`);
};

export const submitHrFinanceRequest = async (data) => {
  return await apiFetch('/api/hr/finance-requests', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrFinanceRequests = async (params = {}) => {
  return await apiFetch(`/api/hr/finance-requests${buildCleanQuery(params)}`);
};

export const fetchHrAssets = async (params = {}) => {
  return await apiFetch(`/api/hr/assets${buildCleanQuery(params)}`);
};

export const createHrAsset = async (data) => {
  return await apiFetch('/api/hr/assets', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const assignHrAsset = async (data) => {
  return await apiFetch('/api/hr/assets/assign', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const returnHrAsset = async (data) => {
  return await apiFetch('/api/hr/assets/return', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrAssetHistory = async (params = {}) => {
  return await apiFetch(`/api/hr/assets/history${buildCleanQuery(params)}`);
};

export const fetchHrShifts = async (params = {}) => {
  return await apiFetch(`/api/hr/shifts${buildCleanQuery(params)}`);
};

export const assignHrShift = async (data) => {
  return await apiFetch('/api/hr/shifts/assign', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrLeaves = async (params = {}) => {
  return await apiFetch(`/api/hr/leaves${buildCleanQuery(params)}`);
};

export const approveHrLeave = async (id, data = {}) => {
  return await apiFetch(`/api/hr/leaves/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const rejectHrLeave = async (id, data = {}) => {
  return await apiFetch(`/api/hr/leaves/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrExpenses = async (params = {}) => {
  return await apiFetch(`/api/hr/expenses${buildCleanQuery(params)}`);
};

export const approveHrExpense = async (id, data = {}) => {
  return await apiFetch(`/api/hr/expenses/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const rejectHrExpense = async (id, data = {}) => {
  return await apiFetch(`/api/hr/expenses/${id}/reject`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrHelpdesk = async (params = {}) => {
  return await apiFetch(`/api/hr/helpdesk${buildCleanQuery(params)}`);
};

export const updateHrHelpdeskStatus = async (id, data) => {
  return await apiFetch(`/api/hr/helpdesk/${id}/status`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrPerformance = async (params = {}) => {
  return await apiFetch(`/api/hr/performance${buildCleanQuery(params)}`);
};

export const saveHrPerformance = async (data) => {
  return await apiFetch('/api/hr/performance', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchHrReports = async (params = {}) => {
  return await apiFetch(`/api/hr/reports${buildCleanQuery(params)}`);
};

export const fetchHrSettings = async () => {
  return await apiFetch('/api/hr/settings');
};

export const updateHrSettings = async (data) => {
  return await apiFetch('/api/hr/settings', {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

// ==================== FINANCE & ACCOUNTS (PHASE 1: SALARY & PAYROLL) ====================

export const fetchSalaryStructures = async (params = {}) => {
  return await apiFetch(`/api/accountant/salary-structures${buildCleanQuery(params)}`);
};

export const createSalaryStructure = async (data) => {
  return await apiFetch('/api/accountant/salary-structures', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateSalaryStructure = async (id, data) => {
  return await apiFetch(`/api/accountant/salary-structures/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const deleteSalaryStructure = async (id) => {
  return await apiFetch(`/api/accountant/salary-structures/${id}`, {
    method: 'DELETE'
  });
};

export const fetchEmployeeSalaries = async (params = {}) => {
  return await apiFetch(`/api/accountant/employee-salaries${buildCleanQuery(params)}`);
};

export const updateEmployeeSalary = async (id, data) => {
  return await apiFetch(`/api/accountant/employee-salaries/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  });
};

export const fetchPayrollBatches = async (params = {}) => {
  return await apiFetch(`/api/accountant/payroll-batches${buildCleanQuery(params)}`);
};

export const generatePayrollBatch = async (data) => {
  return await apiFetch('/api/accountant/payroll-batches/generate', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchPayrollBatchDetails = async (id) => {
  return await apiFetch(`/api/accountant/payroll-batches/${id}`);
};

export const verifyPayrollBatch = async (id, data = {}) => {
  return await apiFetch(`/api/accountant/payroll-batches/${id}/verify`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const approvePayrollBatch = async (id, data = {}) => {
  return await apiFetch(`/api/accountant/payroll-batches/${id}/approve`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const disbursePayrollBatch = async (id, data) => {
  return await apiFetch(`/api/accountant/payroll-batches/${id}/disburse`, {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const fetchFinancePayslips = async (params = {}) => {
  return await apiFetch(`/api/accountant/payslip-records${buildCleanQuery(params)}`);
};

export const fetchFinancePayrollHistory = async (params = {}) => {
  return await apiFetch(`/api/accountant/payroll-history${buildCleanQuery(params)}`);
};

// ==========================================
// HIERARCHY TICKET MANAGEMENT SYSTEM API
// ==========================================
export const fetchTicketCategories = async () => {
  return await apiFetch("/api/support/tickets/categories");
};

export const fetchTicketStats = async () => {
  return await apiFetch("/api/support/tickets/stats");
};

export const previewTicketHierarchy = async (category = "General Support") => {
  return await apiFetch(`/api/support/tickets/hierarchy/preview?category=${encodeURIComponent(category)}`);
};

export const fetchHierarchyTickets = async (params = {}) => {
  const query = buildCleanQuery(params);
  return await apiFetch(`/api/support/tickets${query}`);
};

export const getTicketDetails = async (ticketId) => {
  return await apiFetch(`/api/support/tickets/${ticketId}`);
};

export const createHierarchyTicket = async (formDataOrPayload) => {
  return await apiFetch("/api/support/tickets", {
    method: "POST",
    body: formDataOrPayload instanceof FormData ? formDataOrPayload : JSON.stringify(formDataOrPayload)
  });
};

export const addTicketConversationMessage = async (ticketId, formDataOrPayload) => {
  return await apiFetch(`/api/support/tickets/${ticketId}/messages`, {
    method: "POST",
    body: formDataOrPayload instanceof FormData ? formDataOrPayload : JSON.stringify(formDataOrPayload)
  });
};

export const updateTicketWorkflowStatus = async (ticketId, payload) => {
  return await apiFetch(`/api/support/tickets/${ticketId}/status`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
};

export const escalateHierarchyTicket = async (ticketId, payload) => {
  return await apiFetch(`/api/support/tickets/${ticketId}/escalate`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
};

export const submitTicketApproval = async (ticketId, payload) => {
  return await apiFetch(`/api/support/tickets/${ticketId}/approve`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
};

export default {
  apiFetch,
  downloadFile,
  formatDate,
  diffDays,
  
  // Generic CRUD
  getTableData,
  createTableRecord,
  updateTableRecord,
  deleteTableRecord,
  uploadEmployeeFile,

  // Compatibility
  getAllDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getAllEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getAllLeaves,
  createLeave,
  updateLeaveStatus,
  getAllPasses,
  createPass,
  updatePass,
  deletePass,
  mapEmployee,
  mapLeave,
  mapPass
};
