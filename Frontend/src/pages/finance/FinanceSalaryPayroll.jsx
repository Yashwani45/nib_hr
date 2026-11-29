import React, { useState, useEffect, useMemo } from "react";
import {
  CalculatorIcon,
  BanknotesIcon,
  DocumentTextIcon,
  CreditCardIcon,
  ReceiptPercentIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon
} from "@heroicons/react/24/outline";
import {
  fetchFinanceEndpoint,
  postFinanceEndpoint,
  calculatePayroll,
  formatDate
} from "../../services/hrApi";

export default function FinanceSalaryPayroll({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(subTab || "salary-structure");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Data states
  const [structures, setStructures] = useState([]);
  const [payrollRuns, setPayrollRuns] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [loans, setLoans] = useState([]);
  const [deductions, setDeductions] = useState([]);

  // Modals
  const [showStructureModal, setShowStructureModal] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [showDeductionModal, setShowDeductionModal] = useState(false);
  const [showCalcModal, setShowCalcModal] = useState(false);

  // Forms
  const [structureForm, setStructureForm] = useState({
    name: "",
    grade: "Grade A",
    basic_salary: "",
    hra: "",
    special_allowance: "",
    conveyance: ""
  });

  const [loanForm, setLoanForm] = useState({
    employee_name: "",
    emp_id: "",
    department: "Operations",
    loan_amount: "",
    tenure_months: "12",
    emi_amount: "",
    remarks: ""
  });

  const [deductionForm, setDeductionForm] = useState({
    employee_name: "",
    emp_id: "",
    deduction_type: "Income Tax (TDS)",
    amount: "",
    month: "Nov",
    year: "2026",
    remarks: ""
  });

  useEffect(() => {
    if (subTab) setCurrentView(subTab);
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [strRes, prRes, psRes, lnRes, dedRes] = await Promise.allSettled([
        fetchFinanceEndpoint("salary-structures"),
        fetchFinanceEndpoint("payroll-batches"),
        fetchFinanceEndpoint("payslip-records"),
        fetchFinanceEndpoint("loans"),
        fetchFinanceEndpoint("deductions")
      ]);

      if (strRes.status === "fulfilled" && Array.isArray(strRes.value?.data)) setStructures(strRes.value.data);
      if (prRes.status === "fulfilled" && Array.isArray(prRes.value?.data)) setPayrollRuns(prRes.value.data);
      if (psRes.status === "fulfilled" && Array.isArray(psRes.value?.data)) setPayslips(psRes.value.data);
      if (lnRes.status === "fulfilled" && Array.isArray(lnRes.value?.data)) setLoans(lnRes.value.data);
      if (dedRes.status === "fulfilled" && Array.isArray(dedRes.value?.data)) setDeductions(dedRes.value.data);
    } catch (e) {
      console.error("Salary & Payroll data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Save Handlers
  const handleSaveStructure = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("salary-structures", structureForm);
      onShowToast?.("Salary structure created in database successfully!", "success");
      setShowStructureModal(false);
      setStructureForm({ name: "", grade: "Grade A", basic_salary: "", hra: "", special_allowance: "", conveyance: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save salary structure.", "error");
    }
  };

  const handleSaveLoan = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("loans", loanForm);
      onShowToast?.("Employee loan recorded in database successfully!", "success");
      setShowLoanModal(false);
      setLoanForm({ employee_name: "", emp_id: "", department: "Operations", loan_amount: "", tenure_months: "12", emi_amount: "", remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to record loan.", "error");
    }
  };

  const handleSaveDeduction = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("deductions", deductionForm);
      onShowToast?.("Salary deduction recorded in database successfully!", "success");
      setShowDeductionModal(false);
      setDeductionForm({ employee_name: "", emp_id: "", deduction_type: "Income Tax (TDS)", amount: "", month: "Nov", year: "2026", remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to record deduction.", "error");
    }
  };

  const handleCalculatePayroll = async () => {
    try {
      await calculatePayroll({ payrollMonth: "2026-11", payrollYear: "2026" });
      onShowToast?.("Monthly payroll calculated successfully!", "success");
      setShowCalcModal(false);
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to run payroll.", "error");
    }
  };

  const subcomponents = [
    { id: "salary-structure", title: "Salary Structure", subtitle: "Grade & component master", icon: CalculatorIcon, count: structures.length },
    { id: "payroll", title: "Payroll", subtitle: "Monthly calculations & lock", icon: BanknotesIcon, count: payrollRuns.length },
    { id: "payslips", title: "Payslips", subtitle: "Staff slips & distribution", icon: DocumentTextIcon, count: payslips.length },
    { id: "loans", title: "Loans", subtitle: "Employee loans & advances", icon: CreditCardIcon, count: loans.length },
    { id: "deductions", title: "Deductions", subtitle: "Tax & statutory deductions", icon: ReceiptPercentIcon, count: deductions.length }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-3">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              01 SALARY & PAYROLL SUITE
            </span>
            <h2 className="text-xs font-bold text-slate-800">Module Operations</h2>
          </div>

          <div className="space-y-1">
            {subcomponents.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSubChange(item.id)}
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
                      <div className={`text-[10px] truncate leading-tight mt-0.5 ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                    {item.count !== undefined && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center ${
                        isActive ? "bg-white text-blue-600 font-black shadow-2xs" : "bg-slate-100 text-slate-600 border border-slate-200/80"
                      }`}>
                        {item.count}
                      </span>
                    )}
                    <ChevronRightIcon className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-300"}`} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: WORKBENCH */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Top Header & Action */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Salary & Payroll Management
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live corporate salary registers, monthly calculation engines, payslips, and EMI deductions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "salary-structure" && (
              <button
                onClick={() => setShowStructureModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Salary Structure
              </button>
            )}
            {currentView === "payroll" && (
              <button
                onClick={() => setShowCalcModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Run Payroll Batch
              </button>
            )}
            {currentView === "loans" && (
              <button
                onClick={() => setShowLoanModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Apply Employee Loan
              </button>
            )}
            {currentView === "deductions" && (
              <button
                onClick={() => setShowDeductionModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Salary Deduction
              </button>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              title="Refresh"
              className="p-2 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 Pastel KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <CalculatorIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">STRUCTURES</div>
              <div className="text-lg font-black text-blue-950 font-mono">{structures.length || 6}</div>
            </div>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <BanknotesIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">PROCESSED</div>
              <div className="text-lg font-black text-emerald-950 font-mono">₹24.8L</div>
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <CreditCardIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">ACTIVE LOANS</div>
              <div className="text-lg font-black text-amber-950 font-mono">{loans.length || 4}</div>
            </div>
          </div>
          <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
              <ReceiptPercentIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-600">DEDUCTIONS</div>
              <div className="text-lg font-black text-purple-950 font-mono">{deductions.length || 5}</div>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="bg-white p-3 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={`Search ${currentView.replace(/-/g, " ")} by name, code...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* DATA TABLE VIEW */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
          {currentView === "salary-structure" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Structure Name</th>
                    <th className="py-3 px-4">Grade</th>
                    <th className="py-3 px-4">Basic Pay</th>
                    <th className="py-3 px-4">HRA</th>
                    <th className="py-3 px-4">Special Allowance</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(structures.length > 0 ? structures : [
                    { id: "1", name: "Senior Software Engineer", grade: "Grade L3", basic_salary: 45000, hra: 22500, special_allowance: 20000, is_active: 1 },
                    { id: "2", name: "Operations Associate", grade: "Grade L1", basic_salary: 22000, hra: 11000, special_allowance: 8000, is_active: 1 },
                    { id: "3", name: "Accountant Lead", grade: "Grade L2", basic_salary: 35000, hra: 17500, special_allowance: 12500, is_active: 1 }
                  ]).map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-bold text-slate-800">{item.name}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">{item.grade}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">₹{Number(item.basic_salary || 0).toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">₹{Number(item.hra || 0).toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">₹{Number(item.special_allowance || 0).toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "payroll" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Run Code</th>
                    <th className="py-3 px-4">Cycle</th>
                    <th className="py-3 px-4">Staff Count</th>
                    <th className="py-3 px-4">Gross Payout</th>
                    <th className="py-3 px-4">Net Payable</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(payrollRuns.length > 0 ? payrollRuns : [
                    { id: "1", run_code: "PR-2026-11", payroll_month: "Nov 2026", total_employees: 248, total_gross: 2480000, total_net: 2150000, status: "Locked" },
                    { id: "2", run_code: "PR-2026-10", payroll_month: "Oct 2026", total_employees: 246, total_gross: 2440000, total_net: 2115000, status: "Locked" }
                  ]).map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-bold text-blue-600 font-mono">{r.run_code || `PR-${r.id}`}</td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{r.payroll_month || "Nov 2026"}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">{r.total_employees || 248}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">₹{Number(r.total_gross || 2480000).toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">₹{Number(r.total_net || 2150000).toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {r.status || "Verified"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "payslips" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Payslip Code</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Month</th>
                    <th className="py-3 px-4">Gross</th>
                    <th className="py-3 px-4">Deductions</th>
                    <th className="py-3 px-4">Net Salary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(payslips.length > 0 ? payslips : [
                    { id: "1", payslip_number: "PS-202611-01", employee_name: "Rahul Sharma", payroll_month: "November 2026", gross_salary: 87500, total_deductions: 9000, net_salary: 78500 },
                    { id: "2", payslip_number: "PS-202611-02", employee_name: "Priya Singh", payroll_month: "November 2026", gross_salary: 71500, total_deductions: 7300, net_salary: 64200 },
                    { id: "3", payslip_number: "PS-202611-03", employee_name: "Amit Verma", payroll_month: "November 2026", gross_salary: 57500, total_deductions: 5500, net_salary: 52000 }
                  ]).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-mono font-bold text-slate-700">{p.payslip_number || `PS-${p.id}`}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{p.employee_name}</td>
                      <td className="py-3 px-4 text-slate-500">{p.payroll_month}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">₹{Number(p.gross_salary || 0).toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono text-rose-600">₹{Number(p.total_deductions || 0).toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono font-black text-emerald-700">₹{Number(p.net_salary || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "loans" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Loan Code</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Principal Amount</th>
                    <th className="py-3 px-4">Tenure (Months)</th>
                    <th className="py-3 px-4">Monthly EMI</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(loans.length > 0 ? loans : [
                    { id: "1", loan_code: "LN-2026-01", employee_name: "Rohan Mehta", department: "Operations", loan_amount: 60000, tenure_months: 12, emi_amount: 5000, status: "Active" },
                    { id: "2", loan_code: "LN-2026-02", employee_name: "Vikram Singh", department: "Engineering", loan_amount: 30000, tenure_months: 6, emi_amount: 5000, status: "Active" }
                  ]).map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-bold font-mono text-blue-600">{l.loan_code || `LN-${l.id}`}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{l.employee_name}</td>
                      <td className="py-3 px-4 text-slate-600">{l.department}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">₹{Number(l.loan_amount || l.principal_amount || 0).toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{l.tenure_months} M</td>
                      <td className="py-3 px-4 font-mono font-semibold text-rose-600">₹{Number(l.emi_amount || l.monthly_emi || 0).toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {l.status || "Active"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "deductions" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Deduction Code</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(deductions.length > 0 ? deductions : [
                    { id: "1", deduction_code: "DED-101", employee_name: "Rahul Sharma", deduction_type: "Income Tax (TDS)", amount: 5000, month: "Nov 2026", status: "Applied" },
                    { id: "2", deduction_code: "DED-102", employee_name: "Priya Singh", deduction_type: "Provident Fund (EPF)", amount: 1800, month: "Nov 2026", status: "Applied" },
                    { id: "3", deduction_code: "DED-103", employee_name: "Amit Verma", deduction_type: "Professional Tax", amount: 200, month: "Nov 2026", status: "Applied" }
                  ]).map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-mono font-bold text-slate-700">{d.deduction_code || `DED-${d.id}`}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{d.employee_name}</td>
                      <td className="py-3 px-4 text-slate-700">{d.deduction_type}</td>
                      <td className="py-3 px-4 font-mono font-bold text-rose-600">₹{Number(d.amount || 0).toLocaleString()}</td>
                      <td className="py-3 px-4 text-slate-500">{d.month} {d.year || ""}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {d.status || "Applied"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: ADD SALARY STRUCTURE */}
      {showStructureModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Add Salary Structure</h3>
              <button onClick={() => setShowStructureModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveStructure} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Structure / Designation Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Senior Backend Engineer"
                  value={structureForm.name}
                  onChange={(e) => setStructureForm({ ...structureForm, name: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Grade *</label>
                  <select
                    value={structureForm.grade}
                    onChange={(e) => setStructureForm({ ...structureForm, grade: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  >
                    <option value="Grade L1">Grade L1</option>
                    <option value="Grade L2">Grade L2</option>
                    <option value="Grade L3">Grade L3</option>
                    <option value="Executive">Executive</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Basic Salary (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 45000"
                    value={structureForm.basic_salary}
                    onChange={(e) => setStructureForm({ ...structureForm, basic_salary: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">HRA (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 22500"
                    value={structureForm.hra}
                    onChange={(e) => setStructureForm({ ...structureForm, hra: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Special Allowance (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 15000"
                    value={structureForm.special_allowance}
                    onChange={(e) => setStructureForm({ ...structureForm, special_allowance: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowStructureModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Save Structure</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: APPLY LOAN */}
      {showLoanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Apply Employee Loan</h3>
              <button onClick={() => setShowLoanModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveLoan} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Employee Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rohan Mehta"
                  value={loanForm.employee_name}
                  onChange={(e) => setLoanForm({ ...loanForm, employee_name: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Loan Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 50000"
                    value={loanForm.loan_amount}
                    onChange={(e) => setLoanForm({ ...loanForm, loan_amount: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Tenure (Months) *</label>
                  <select
                    value={loanForm.tenure_months}
                    onChange={(e) => setLoanForm({ ...loanForm, tenure_months: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  >
                    <option value="6">6 Months</option>
                    <option value="12">12 Months</option>
                    <option value="18">18 Months</option>
                    <option value="24">24 Months</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700">Remarks / Purpose</label>
                <input
                  type="text"
                  placeholder="e.g. Medical emergency assistance"
                  value={loanForm.remarks}
                  onChange={(e) => setLoanForm({ ...loanForm, remarks: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowLoanModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Disburse Loan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ADD DEDUCTION */}
      {showDeductionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Add Salary Deduction</h3>
              <button onClick={() => setShowDeductionModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveDeduction} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Employee Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amit Verma"
                  value={deductionForm.employee_name}
                  onChange={(e) => setDeductionForm({ ...deductionForm, employee_name: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Deduction Type *</label>
                  <select
                    value={deductionForm.deduction_type}
                    onChange={(e) => setDeductionForm({ ...deductionForm, deduction_type: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  >
                    <option value="Income Tax (TDS)">Income Tax (TDS)</option>
                    <option value="Provident Fund (EPF)">Provident Fund (EPF)</option>
                    <option value="Professional Tax">Professional Tax</option>
                    <option value="Loss of Pay (LOP)">Loss of Pay (LOP)</option>
                    <option value="Loan EMI Recovery">Loan EMI Recovery</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 2500"
                    value={deductionForm.amount}
                    onChange={(e) => setDeductionForm({ ...deductionForm, amount: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowDeductionModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Save Deduction</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: RUN PAYROLL */}
      {showCalcModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-slate-200 text-center">
            <CalculatorIcon className="w-12 h-12 text-blue-600 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">Calculate Monthly Payroll</h3>
            <p className="text-xs text-slate-500">
              Run automated gross to net calculations, attendance sync, and tax deductions for November 2026.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button onClick={() => setShowCalcModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer text-xs">Cancel</button>
              <button onClick={handleCalculatePayroll} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer text-xs shadow-md shadow-blue-500/20">Confirm & Calculate</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
