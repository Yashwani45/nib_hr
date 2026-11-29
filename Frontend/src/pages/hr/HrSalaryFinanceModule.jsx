import React, { useState, useEffect, useMemo } from "react";
import {
  BanknotesIcon,
  CalculatorIcon,
  DocumentCheckIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  MagnifyingGlassIcon,
  EyeIcon,
  PrinterIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  ChevronRightIcon,
  CurrencyRupeeIcon,
  UserIcon,
  UserGroupIcon,
  ShieldCheckIcon
} from "@heroicons/react/24/outline";
import {
  fetchHrSalaryProcess,
  submitHrFinanceRequest,
  fetchHrFinanceRequests
} from "../../services/hrApi";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export default function HrSalaryFinanceModule({ subTab, onNavigate, onShowToast }) {
  const currentMonthName = MONTHS[new Date().getMonth()];
  const currentYearNum = new Date().getFullYear();

  // Normalize subTab
  const getInitialView = (tab) => {
    switch (tab) {
      case "salary-records":
        return "salary-records";
      case "request-finance":
        return "request-finance";
      case "finance-request-history":
        return "finance-request-history";
      case "salary-process":
      default:
        return "salary-process";
    }
  };

  const [currentView, setCurrentView] = useState(() => getInitialView(subTab));

  useEffect(() => {
    if (subTab) {
      setCurrentView(getInitialView(subTab));
    }
  }, [subTab]);

  const handleViewChange = (newView) => {
    setCurrentView(newView);
    onNavigate?.(newView);
  };

  const [selectedMonth, setSelectedMonth] = useState(currentMonthName);
  const [selectedYear, setSelectedYear] = useState(currentYearNum);
  const [salaries, setSalaries] = useState([]);
  const [financeRequests, setFinanceRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Payslip modal state
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [isPayslipOpen, setIsPayslipOpen] = useState(false);

  // Request to Finance Form State
  const [financeForm, setFinanceForm] = useState({
    payrollMonth: currentMonthName,
    payrollYear: currentYearNum,
    totalEmployees: 0,
    totalGrossSalary: 0,
    totalDeductions: 0,
    totalNetPayable: 0,
    remarks: ""
  });
  const [submitting, setSubmitting] = useState(false);

  // Load Salary Process list
  const loadSalaries = async () => {
    try {
      setLoading(true);
      const res = await fetchHrSalaryProcess({ month: selectedMonth, year: selectedYear });
      if (res?.success) {
        const data = res.data || [];
        setSalaries(data);

        // Compute aggregations for Request to Finance form defaults
        const totalEmp = data.length || 0;
        const totalGross = data.reduce((acc, r) => acc + (parseFloat(r.grossSalary) || 0), 0);
        const totalDed = data.reduce((acc, r) => acc + (parseFloat(r.totalDeductions) || 0), 0);
        const totalNet = data.reduce((acc, r) => acc + (parseFloat(r.netSalary) || 0), 0);

        setFinanceForm((prev) => ({
          ...prev,
          payrollMonth: selectedMonth,
          payrollYear: selectedYear,
          totalEmployees: totalEmp,
          totalGrossSalary: totalGross,
          totalDeductions: totalDed,
          totalNetPayable: totalNet
        }));
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load salary calculations.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Load Finance Requests
  const loadFinanceRequests = async () => {
    try {
      setLoading(true);
      const res = await fetchHrFinanceRequests();
      if (res?.success) {
        setFinanceRequests(res.data || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load finance requests.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentView === "finance-request-history") {
      loadFinanceRequests();
    } else {
      loadSalaries();
    }
  }, [currentView, selectedMonth, selectedYear]);

  // Submit Request to Finance
  const handleFinanceSubmit = async (e) => {
    e.preventDefault();
    if (!financeForm.payrollMonth || !financeForm.totalNetPayable) {
      onShowToast?.("Payroll Month and Total Net Payable are required.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await submitHrFinanceRequest(financeForm);
      if (res?.success) {
        onShowToast?.("Payroll authorization request submitted to Finance team successfully!", "success");
        handleViewChange("finance-request-history");
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to submit request to Finance.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    const headers = ["Employee ID,Name,Department,Basic,HRA,Gross Salary,PF,ESI,PT,Deductions,Net Salary\n"];
    const rows = salaries.map((s) =>
      `"${s.employeeCode || ""}","${s.employee_name || ""}","${s.department || ""}","${s.basicSalary || 0}","${s.hra || 0}","${s.grossSalary || 0}","${s.pf || 0}","${s.esi || 0}","${s.professionalTax || 0}","${s.totalDeductions || 0}","${s.netSalary || 0}"`
    );
    const blob = new Blob([...headers, ...rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Payroll_${selectedMonth}_${selectedYear}.csv`;
    link.click();
  };

  const filteredSalaries = useMemo(() => {
    return (Array.isArray(salaries) ? salaries : []).filter((s) => {
      const name = String(s?.employee_name || "").toLowerCase();
      const code = String(s?.employeeCode || s?.id || "").toLowerCase();
      const q = String(search || "").toLowerCase().trim();
      return !q || name.includes(q) || code.includes(q);
    });
  }, [salaries, search]);

  // Payroll Metrics
  const payrollMetrics = useMemo(() => {
    const totalEmp = salaries.length;
    const totalGross = salaries.reduce((acc, r) => acc + (parseFloat(r.grossSalary) || 0), 0);
    const totalDed = salaries.reduce((acc, r) => acc + (parseFloat(r.totalDeductions) || 0), 0);
    const totalNet = salaries.reduce((acc, r) => acc + (parseFloat(r.netSalary) || 0), 0);
    return { totalEmp, totalGross, totalDed, totalNet };
  }, [salaries]);

  // Subcomponent navigation items
  const subComponents = [
    {
      id: "salary-process",
      title: "Salary Processing",
      subtitle: "Monthly calculations & breakdown",
      icon: CalculatorIcon,
      badge: salaries.length
    },
    {
      id: "salary-records",
      title: "Salary Master Records",
      subtitle: "Gross, PF, ESI & Net payout",
      icon: BanknotesIcon
    },
    {
      id: "request-finance",
      title: "Request to Finance",
      subtitle: "Certify payroll disbursement",
      icon: DocumentCheckIcon
    },
    {
      id: "finance-request-history",
      title: "Finance Requests",
      subtitle: "Accountant approval tracking",
      icon: ClockIcon,
      badge: financeRequests.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* ============================================================== */}
      {/* LEFT COLUMN: PAYROLL SUITE - Module Operations Card */}
      {/* ============================================================== */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-3">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              PAYROLL SUITE
            </span>
            <h2 className="text-xs font-bold text-slate-800">Module Operations</h2>
          </div>

          <div className="space-y-1">
            {subComponents.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleViewChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 ring-1 ring-blue-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div
                        className={`text-[10px] truncate leading-tight mt-0.5 ${
                          isActive ? "text-blue-100" : "text-slate-400"
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                    {item.badge !== undefined && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center ${
                          isActive
                            ? "bg-white text-blue-600 font-black shadow-2xs"
                            : "bg-slate-100 text-slate-600 border border-slate-200/80"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    <ChevronRightIcon
                      className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-300"}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* RIGHT COLUMN: MAIN CONTENT & SUBCOMPONENTS */}
      {/* ============================================================== */}
      <div className="flex-1 min-w-0 w-full space-y-6">
        {/* Top Header Row with Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Payroll & Statutory Engine
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <BanknotesIcon className="w-6 h-6 text-blue-600" />
              {currentView === "salary-process" && "Monthly Salary Processing Engine"}
              {currentView === "salary-records" && "Historical Payroll Master Records"}
              {currentView === "request-finance" && "Submit Payroll Request to Finance"}
              {currentView === "finance-request-history" && "Finance Department Audit History"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Statutory earnings breakdown, PF/ESI/PT deductions calculation, and accountant disbursement authorization.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <ArrowDownTrayIcon className="w-4 h-4 text-slate-600" />
              Export CSV
            </button>
            <button
              onClick={() => handleViewChange("request-finance")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <DocumentCheckIcon className="w-4 h-4" />
              Request to Finance
            </button>
          </div>
        </div>

        {/* 4 Pastel KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
              <CurrencyRupeeIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">TOTAL GROSS</div>
              <div className="text-xl font-black text-blue-950 font-mono">
                ₹{Number(payrollMetrics.totalGross).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
              <BanknotesIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-700">NET PAYABLE</div>
              <div className="text-xl font-black text-purple-950 font-mono">
                ₹{Number(payrollMetrics.totalNet).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              <CalculatorIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">TOTAL DEDUCTIONS</div>
              <div className="text-xl font-black text-amber-950 font-mono">
                ₹{Number(payrollMetrics.totalDed).toLocaleString()}
              </div>
            </div>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
              <UserGroupIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">PROCESSED STAFF</div>
              <div className="text-xl font-black text-emerald-950 font-mono">
                {payrollMetrics.totalEmp} Employees
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* SUBCOMPONENT 1 & 2: SALARY PROCESS & SALARY RECORDS */}
        {/* ============================================================== */}
        {(currentView === "salary-process" || currentView === "salary-records") && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4">
            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="relative">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search staff, code, department..."
                  className="w-full text-xs pl-9 pr-3 py-2 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold cursor-pointer"
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold font-mono cursor-pointer"
                >
                  <option value={2026}>2026</option>
                  <option value={2025}>2025</option>
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  onClick={loadSalaries}
                  className="p-2 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                  title="Recalculate / Refresh"
                >
                  <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>

            {/* Salary Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200/90">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Basic (₹)</th>
                    <th className="py-3 px-3">HRA (₹)</th>
                    <th className="py-3 px-3">Gross Salary</th>
                    <th className="py-3 px-3">PF (12%)</th>
                    <th className="py-3 px-3">ESI</th>
                    <th className="py-3 px-3">PT</th>
                    <th className="py-3 px-3">Total Deductions</th>
                    <th className="py-3 px-3 text-blue-900 font-bold">Net Salary (₹)</th>
                    <th className="py-3 px-3 text-center">Payslip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredSalaries.length > 0 ? (
                    filteredSalaries.map((s) => (
                      <tr key={s.id || s.employeeId} className="hover:bg-slate-50/60 transition">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{s.employee_name || "Employee"}</div>
                          <div className="text-[10px] font-mono text-blue-600">{s.employeeCode || s.employeeId} • {s.department}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono">₹{Number(s.basicSalary || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 font-mono">₹{Number(s.hra || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                          ₹{Number(s.grossSalary || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-rose-600">₹{Number(s.pf || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 font-mono text-rose-600">₹{Number(s.esi || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 font-mono text-rose-600">₹{Number(s.professionalTax || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 font-mono text-rose-700 font-semibold">
                          ₹{Number(s.totalDeductions || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-black text-blue-700 text-sm">
                          ₹{Number(s.netSalary || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => {
                              setSelectedPayslip(s);
                              setIsPayslipOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition cursor-pointer"
                          >
                            View Payslip
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        {loading ? "Calculating salary schedules..." : `No active payroll records for ${selectedMonth} ${selectedYear}.`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBCOMPONENT 3: REQUEST TO FINANCE */}
        {/* ============================================================== */}
        {currentView === "request-finance" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-5 max-w-3xl">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <DocumentCheckIcon className="w-5 h-5 text-blue-600" />
                Submit Payroll Request to Finance Department
              </h2>
              <p className="text-xs text-slate-500">
                Submit verified net payable amount to Accounts/Finance for disbursement authorization and ledger entry.
              </p>
            </div>

            <form onSubmit={handleFinanceSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payroll Month</label>
                  <select
                    value={financeForm.payrollMonth}
                    onChange={(e) => setFinanceForm((p) => ({ ...p, payrollMonth: e.target.value }))}
                    required
                    className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold cursor-pointer"
                  >
                    {MONTHS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payroll Year</label>
                  <input
                    type="number"
                    value={financeForm.payrollYear}
                    onChange={(e) => setFinanceForm((p) => ({ ...p, payrollYear: Number(e.target.value) }))}
                    required
                    className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-[11px] text-slate-500 block">Total Staff</span>
                  <strong className="text-lg font-mono text-slate-900">{financeForm.totalEmployees}</strong>
                </div>
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <span className="text-[11px] text-slate-500 block">Total Gross Salary</span>
                  <strong className="text-lg font-mono text-slate-900">₹{Number(financeForm.totalGrossSalary).toLocaleString()}</strong>
                </div>
                <div className="p-3 bg-blue-50 rounded-2xl border border-blue-100">
                  <span className="text-[11px] text-blue-800 block">Total Net Payable</span>
                  <strong className="text-lg font-mono text-blue-700">₹{Number(financeForm.totalNetPayable).toLocaleString()}</strong>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">HR Remarks / Notes for Finance</label>
                <textarea
                  value={financeForm.remarks}
                  onChange={(e) => setFinanceForm((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="e.g. November 2026 salaries prepared including new joinee allowances..."
                  rows={3}
                  className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleViewChange("salary-process")}
                  className="px-4 py-2 rounded-2xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Back to Salary Table
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit to Finance"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBCOMPONENT 4: FINANCE REQUEST HISTORY */}
        {/* ============================================================== */}
        {currentView === "finance-request-history" && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ClockIcon className="w-5 h-5 text-blue-600" />
                  Finance Department Request Audit History
                </h2>
                <p className="text-xs text-slate-500">Track approvals and disbursement status updates from Accounts.</p>
              </div>
              <button
                onClick={loadFinanceRequests}
                className="p-2 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/90">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Request Code</th>
                    <th className="py-3 px-3">Payroll Month</th>
                    <th className="py-3 px-3">Staff Count</th>
                    <th className="py-3 px-3">Gross (₹)</th>
                    <th className="py-3 px-3">Net Payable (₹)</th>
                    <th className="py-3 px-3">Request Date</th>
                    <th className="py-3 px-3">Finance Status</th>
                    <th className="py-3 px-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {financeRequests.length > 0 ? (
                    financeRequests.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                          {r.request_code || r.requestCode || String(r.id).slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">{r.payroll_month} {r.payroll_year}</td>
                        <td className="py-2.5 px-3 font-mono">{r.total_employees}</td>
                        <td className="py-2.5 px-3 font-mono">₹{Number(r.total_gross_salary || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 font-mono font-black text-blue-700">₹{Number(r.total_net_payable || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-slate-500">{r.request_date ? new Date(r.request_date).toLocaleDateString() : "—"}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.status === "Approved" || r.status === "Disbursed"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : r.status === "Rejected"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {r.status || "Submitted"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">{r.hr_remarks || "—"}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {loading ? "Loading finance requests..." : "No finance requests submitted yet."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* PAYSLIP MODAL */}
      {/* ============================================================== */}
      {isPayslipOpen && selectedPayslip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">OFFICIAL PAYSLIP</span>
                <h3 className="text-lg font-black text-slate-900">
                  {selectedPayslip.employee_name} ({selectedPayslip.employeeCode})
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedPayslip.department} • {selectedMonth} {selectedYear}
                </p>
              </div>
              <button
                onClick={() => setIsPayslipOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <XCircleIcon className="w-6 h-6" />
              </button>
            </div>

            {/* Earnings & Deductions Breakdown */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-xs font-black uppercase text-slate-700 block border-b border-slate-200 pb-1">Earnings</span>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Basic Salary</span>
                  <span className="font-mono">₹{Number(selectedPayslip.basicSalary || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>House Rent Allowance (HRA)</span>
                  <span className="font-mono">₹{Number(selectedPayslip.hra || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Conveyance Allowance</span>
                  <span className="font-mono">₹{Number(selectedPayslip.conveyance || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Special Allowance</span>
                  <span className="font-mono">₹{Number(selectedPayslip.specialAllowance || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-900 border-t border-slate-200 pt-2">
                  <span>Gross Earnings</span>
                  <span className="font-mono">₹{Number(selectedPayslip.grossSalary || 0).toLocaleString()}</span>
                </div>
              </div>

              <div className="space-y-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-xs font-black uppercase text-rose-700 block border-b border-slate-200 pb-1">Deductions</span>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Provident Fund (PF - 12%)</span>
                  <span className="font-mono text-rose-600">₹{Number(selectedPayslip.pf || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Employee State Insurance (ESI)</span>
                  <span className="font-mono text-rose-600">₹{Number(selectedPayslip.esi || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Professional Tax (PT)</span>
                  <span className="font-mono text-rose-600">₹{Number(selectedPayslip.professionalTax || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-rose-900 border-t border-slate-200 pt-2">
                  <span>Total Deductions</span>
                  <span className="font-mono">₹{Number(selectedPayslip.totalDeductions || 0).toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Net Payout Banner */}
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-blue-900 block">NET DISBURSEMENT PAYABLE</span>
                <span className="text-[11px] text-blue-700">Direct Deposit / Bank Transfer</span>
              </div>
              <div className="text-2xl font-black text-blue-700 font-mono">
                ₹{Number(selectedPayslip.netSalary || 0).toLocaleString()}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-2 rounded-2xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <PrinterIcon className="w-4 h-4" />
                Print Payslip
              </button>
              <button
                onClick={() => setIsPayslipOpen(false)}
                className="px-5 py-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
