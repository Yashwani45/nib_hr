// backend/controllers/finance/payslip.controller.js
const payslipService = require('../../services/finance/payslip.service');
const ApiResponse = require('../../utils/apiResponse');
const ApiError = require('../../utils/apiError');
const asyncHandler = require('../../utils/asyncHandler');
const { QueryTypes } = require('sequelize');

const normalizePayslipRow = (p) => {
  const month = p.month || p.salaryMonth || 'November';
  const year = p.year || p.salaryYear || 2026;
  const basic = Number(p.basic || 0);
  const hra = Number(p.hra || 0);
  const conveyance = Number(p.conveyance || 0);
  const special = Number(p.special || 0);
  const otherAllowances = Number(p.other_allowances || 0);
  const gross = Number(p.grossSalary || p.gross_salary || (basic + hra + conveyance + special + otherAllowances));
  const pf = Number(p.pf || 0);
  const esi = Number(p.esi || 0);
  const pt = Number(p.pt || 0);
  const tds = Number(p.tds || 0);
  const totalDeductions = Number(p.total_deductions || p.deductions || (pf + esi + pt + tds));
  const netSalary = Number(p.netSalary || p.net_salary || Math.max(0, gross - totalDeductions));

  return {
    id: p.id,
    payslipId: p.payslipId || p.payslip_id || `PAY-${p.employeeCode || p.employee_code || 'EMP'}`,
    employeeId: p.employee_id,
    employeeCode: p.employeeCode || p.employee_code || '',
    employeeName: p.employee || 'Staff Member',
    department: p.department || 'General',
    designation: p.designation || 'Associate',
    branch: p.branch || 'NIB Corporate Headquarters',
    month,
    year,
    basic,
    hra,
    conveyance,
    special,
    otherAllowances,
    grossSalary: gross,
    pf,
    esi,
    pt,
    tds,
    totalDeductions,
    netSalary,
    paymentDate: p.paymentDate || p.payment_date || '2026-11-30',
    paymentMode: p.paymentMode || p.payment_mode || 'Bank Transfer',
    status: p.payslipStatus || p.status || p.payment_status || 'Paid',
    workingDays: Number(p.working_days || 26),
    paidDays: Number(p.paid_days || p.payable_days || 26)
  };
};

const getPayslips = asyncHandler(async (req, res) => {
  if (!req.tenantDb) {
    const payslips = await payslipService.getPayslips(req.query, req.user);
    return res.status(200).json(new ApiResponse(200, payslips, 'Payslips retrieved successfully.'));
  }

  const { employeeId, month, year } = req.query;
  const rawRole = req.user?.role?.roleName || req.user?.role?.name || req.user?.role || 'Employee';
  const roleLower = String(rawRole).toLowerCase().trim();
  const isPriv = ['admin', 'superadmin', 'hr', 'hradmin', 'accountant', 'finance', 'payroll'].includes(roleLower);

  const [currentEmp] = await req.tenantDb.query(`
    SELECT id, COALESCE(emp_code, employeeCode) as emp_code, department
    FROM employees
    WHERE user_id = :uid OR id = :uid OR LOWER(email) = LOWER(:email)
    LIMIT 1
  `, {
    replacements: { uid: req.user?.id || '', email: req.user?.email || '' },
    type: QueryTypes.SELECT
  }).catch(() => []);

  let whereSql = 'WHERE deleted_at IS NULL';
  const replacements = {};

  if (!isPriv && roleLower === 'employee') {
    const targetId = currentEmp?.id || employeeId || req.user?.id;
    const targetCode = currentEmp?.emp_code || '';
    whereSql += ' AND (employee_id = :targetId OR employeeCode = :targetCode OR employee_code = :targetCode)';
    replacements.targetId = targetId || '';
    replacements.targetCode = targetCode || '';
  } else if (employeeId) {
    whereSql += ' AND (employee_id = :empId OR employeeCode = :empId OR employee_code = :empId)';
    replacements.empId = employeeId;
  } else if (currentEmp?.id) {
    whereSql += ' AND (employee_id = :empId OR employeeCode = :empCode OR employee_code = :empCode)';
    replacements.empId = currentEmp.id;
    replacements.empCode = currentEmp.emp_code || '';
  }

  if (month) {
    whereSql += ' AND (month = :month OR salaryMonth = :month)';
    replacements.month = month;
  }
  if (year) {
    whereSql += ' AND (year = :year OR salaryYear = :year)';
    replacements.year = parseInt(year, 10);
  }

  const rows = await req.tenantDb.query(`
    SELECT * FROM payslips
    ${whereSql}
    ORDER BY year DESC,
      FIELD(COALESCE(NULLIF(month, ''), salaryMonth), 'December', 'November', 'October', 'September', 'August', 'July', 'June', 'May', 'April', 'March', 'February', 'January') ASC,
      created_at DESC
    LIMIT 100
  `, { replacements, type: QueryTypes.SELECT }).catch(() => []);

  const mapped = rows.map(normalizePayslipRow);
  res.status(200).json(new ApiResponse(200, mapped, 'Payslips retrieved successfully.'));
});

const getPayslipDetails = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!req.tenantDb) {
    const payslip = await payslipService.getPayslipDetails(id, req.user);
    return res.status(200).json(new ApiResponse(200, payslip, 'Payslip details retrieved successfully.'));
  }

  const [row] = await req.tenantDb.query(
    'SELECT * FROM payslips WHERE id = :id AND deleted_at IS NULL LIMIT 1',
    { replacements: { id }, type: QueryTypes.SELECT }
  ).catch(() => []);

  if (!row) throw new ApiError(404, 'Payslip not found.');
  res.status(200).json(new ApiResponse(200, normalizePayslipRow(row), 'Payslip details retrieved successfully.'));
});

const getPayslipPdf = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!req.tenantDb) {
    const htmlContent = await payslipService.getPayslipPdf(id, req.user);
    res.setHeader('Content-Type', 'text/html');
    return res.status(200).send(htmlContent);
  }

  const [row] = await req.tenantDb.query(
    'SELECT * FROM payslips WHERE id = :id AND deleted_at IS NULL LIMIT 1',
    { replacements: { id }, type: QueryTypes.SELECT }
  ).catch(() => []);

  if (!row) throw new ApiError(404, 'Payslip not found.');
  const p = normalizePayslipRow(row);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Payslip - ${p.month} ${p.year}</title>
  <style>body{font-family:Inter,Arial,sans-serif;padding:32px;color:#0f172a;max-width:760px;margin:auto}
  .hdr{display:flex;justify-content:space-between;border-bottom:2px solid #1e293b;padding-bottom:14px;margin-bottom:20px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px}
  table{width:100%;border-collapse:collapse;margin-bottom:20px}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left;font-size:13px}
  th{background:#f1f5f9}.net{background:#ecfdf5;border:1px solid #10b981;padding:14px;border-radius:8px;display:flex;justify-content:space-between;font-weight:bold;font-size:16px}
  </style></head><body>
  <div class="hdr"><div><h2 style="margin:0">NIB Insurance</h2><div style="font-size:12px;color:#475569">${p.branch}</div></div>
  <div style="text-align:right"><strong>PAYSLIP</strong><div style="font-size:12px">${p.month} ${p.year} • ${p.payslipId}</div></div></div>
  <div class="grid"><div><strong>Employee:</strong> ${p.employeeName} (${p.employeeCode})<br><strong>Department:</strong> ${p.department}<br><strong>Designation:</strong> ${p.designation}</div>
  <div style="text-align:right"><strong>Payment Date:</strong> ${p.paymentDate}<br><strong>Mode:</strong> ${p.paymentMode}<br><strong>Paid Days:</strong> ${p.paidDays}/${p.workingDays}</div></div>
  <table><tr><th>Earnings</th><th>Amount (₹)</th><th>Deductions</th><th>Amount (₹)</th></tr>
  <tr><td>Basic Salary</td><td>₹${p.basic.toLocaleString('en-IN')}</td><td>Provident Fund (PF)</td><td>₹${p.pf.toLocaleString('en-IN')}</td></tr>
  <tr><td>HRA</td><td>₹${p.hra.toLocaleString('en-IN')}</td><td>Professional Tax</td><td>₹${p.pt.toLocaleString('en-IN')}</td></tr>
  <tr><td>Conveyance</td><td>₹${p.conveyance.toLocaleString('en-IN')}</td><td>Income Tax (TDS)</td><td>₹${p.tds.toLocaleString('en-IN')}</td></tr>
  <tr><td>Special &amp; Allowances</td><td>₹${(p.special + p.otherAllowances).toLocaleString('en-IN')}</td><td>Total Deductions</td><td><strong>₹${p.totalDeductions.toLocaleString('en-IN')}</strong></td></tr>
  <tr><th>Gross Earnings</th><th>₹${p.grossSalary.toLocaleString('en-IN')}</th><th>Status</th><th>${p.status}</th></tr></table>
  <div class="net"><span>Net Payable Salary</span><span>₹${p.netSalary.toLocaleString('en-IN')}</span></div>
  </body></html>`;
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(html);
});

module.exports = {
  getPayslips,
  getPayslipDetails,
  getPayslipPdf,
};
