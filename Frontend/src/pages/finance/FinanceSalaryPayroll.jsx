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

const normalizePayrollTab = (tab) => {
  if (!tab || tab === "salary-master" || tab === "salary-structure" || tab === "loans" || tab === "deductions") {
    return "employee-salary-records";
  }
  if (tab === "payroll" || tab === "monthly-payroll") return "payroll-verification";
  if (tab === "payslips") return "payslip-records";
  return tab;
};

export default function FinanceSalaryPayroll({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(normalizePayrollTab(subTab));
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [search, setSearch] = useState("");

  // Data states
  const [structures, setStructures] = useState([]);
  const [employeeSalaries, setEmployeeSalaries] = useState([]);
  const [payrollRuns, setPayrollRuns] = useState([]);
  const [disbursements, setDisbursements] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [payrollHistory, setPayrollHistory] = useState([]);
  const [loans, setLoans] = useState([]);
  const [deductions, setDeductions] = useState([]);

  // Modals
  const [showStructureModal, setShowStructureModal] = useState(false);
  const [showEmpSalaryModal, setShowEmpSalaryModal] = useState(false);
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [showDeductionModal, setShowDeductionModal] = useState(false);
  const [showCalcModal, setShowCalcModal] = useState(false);
  const [branchesList, setBranchesList] = useState([]);

  // Forms
  const [empSalaryForm, setEmpSalaryForm] = useState({
    employee_code: "",
    employee_name: "",
    department: "Engineering & IT Operations",
    designation: "Associate",
    branch: "NIB Corporate Headquarters",
    salary_structure_name: "Standard Compensation Band",
    basic_salary: "",
    hra: "",
    conveyance_allowance: "3000",
    special_allowance: "",
    pf_deduction: "",
    professional_tax: "200",
    tds: "",
    salary_status: "Active"
  });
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
    month: "November",
    year: "2026",
    remarks: ""
  });

  useEffect(() => {
    if (subTab) setCurrentView(normalizePayrollTab(subTab));
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [strRes, empSalRes, prRes, disbRes, psRes, histRes, lnRes, dedRes, brRes] = await Promise.allSettled([
        fetchFinanceEndpoint("salary-structures"),
        fetchFinanceEndpoint("employee-salaries"),
        fetchFinanceEndpoint("payroll-batches"),
        fetchFinanceEndpoint("disbursements"),
        fetchFinanceEndpoint("payslip-records"),
        fetchFinanceEndpoint("payroll-history"),
        fetchFinanceEndpoint("loans"),
        fetchFinanceEndpoint("deductions"),
        fetchFinanceEndpoint("branches")
      ]);

      if (brRes.status === "fulfilled" && Array.isArray(brRes.value?.data)) setBranchesList(brRes.value.data);

      if (strRes.status === "fulfilled" && Array.isArray(strRes.value?.data)) setStructures(strRes.value.data);
      if (empSalRes.status === "fulfilled") {
        const empList = empSalRes.value?.data?.records || empSalRes.value?.data;
        if (Array.isArray(empList)) setEmployeeSalaries(empList);
      }
      if (prRes.status === "fulfilled" && Array.isArray(prRes.value?.data)) setPayrollRuns(prRes.value.data);
      if (disbRes.status === "fulfilled" && Array.isArray(disbRes.value?.data)) setDisbursements(disbRes.value.data);
      if (psRes.status === "fulfilled" && Array.isArray(psRes.value?.data)) setPayslips(psRes.value.data);
      if (histRes.status === "fulfilled" && Array.isArray(histRes.value?.data)) setPayrollHistory(histRes.value.data);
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

  // Helper to extract Basic / HRA / Special from salary_components array
  const extractStructureBreakdown = (str) => {
    const comps = Array.isArray(str.components) ? str.components : [];
    const findVal = (keywords) => {
      const match = comps.find(c =>
        keywords.some(k => String(c.component_code || c.name || c.component_name || "").toLowerCase().includes(k))
      );
      return Number(match?.value ?? match?.amount ?? 0);
    };
    const basic = Number(str.basic_salary || 0) || findVal(["basic"]);
    const hra = Number(str.hra || 0) || findVal(["hra", "house rent"]);
    const special = Number(str.special_allowance || 0) || findVal(["special"]);
    return { basic, hra, special };
  };

  // Flattened master components list for Salary Master tab
  const masterComponents = useMemo(() => {
    const rows = [];
    structures.forEach(str => {
      (str.components || []).forEach(c => {
        rows.push({
          ...c,
          structure_name: str.name,
          grade: str.grade
        });
      });
    });
    return rows;
  }, [structures]);

  // Save Handlers
  const handleSaveStructure = async (e) => {
    e.preventDefault();
    try {
      const components = [
        { name: "Basic Salary", component_code: "BASIC", type: "Earning", calculation_type: "Fixed", value: Number(structureForm.basic_salary || 0) },
        { name: "House Rent Allowance (HRA)", component_code: "HRA", type: "Earning", calculation_type: "Fixed", value: Number(structureForm.hra || 0) },
        { name: "Special Allowance", component_code: "SPECIAL", type: "Earning", calculation_type: "Fixed", value: Number(structureForm.special_allowance || 0) }
      ].filter(c => c.value > 0);
      await postFinanceEndpoint("salary-structures", { ...structureForm, components });
      onShowToast?.("Salary structure created in database successfully!", "success");
      setShowStructureModal(false);
      setStructureForm({ name: "", grade: "Grade A", basic_salary: "", hra: "", special_allowance: "", conveyance: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save salary structure.", "error");
    }
  };

  const handleSaveEmpSalary = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("employee-salaries", empSalaryForm);
      onShowToast?.("Employee salary record added successfully!", "success");
      setShowEmpSalaryModal(false);
      setEmpSalaryForm({
        employee_code: "",
        employee_name: "",
        department: "General",
        designation: "Staff",
        branch: branchesList[0]?.branch_name || "",
        salary_structure_name: "Standard Compensation Band",
        basic_salary: "",
        hra: "",
        conveyance_allowance: "3000",
        special_allowance: "",
        pf_deduction: "",
        professional_tax: "200",
        tds: "",
        salary_status: "Active"
      });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to add employee salary record.", "error");
    }
  };

  const handleBatchAction = async (batchId, action) => {
    try {
      setActionLoadingId(batchId);
      await postFinanceEndpoint(`payroll-batches/${batchId}/${action}`, {});
      onShowToast?.(`Payroll batch ${action}ed successfully!`, "success");
      loadData();
    } catch (err) {
      onShowToast?.(err.message || `Failed to ${action} batch.`, "error");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePayDisbursement = async (paymentId) => {
    try {
      setActionLoadingId(paymentId);
      await postFinanceEndpoint(`disbursements/${paymentId}/pay`, {
        paymentMode: "NEFT",
        utrNumber: `UTR${Date.now().toString().slice(-10)}`
      });
      onShowToast?.("Salary payment marked as Paid with UTR reference!", "success");
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to process disbursement.", "error");
    } finally {
      setActionLoadingId(null);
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
      setDeductionForm({ employee_name: "", emp_id: "", deduction_type: "Income Tax (TDS)", amount: "", month: "November", year: "2026", remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to record deduction.", "error");
    }
  };

  const handleCalculatePayroll = async () => {
    try {
      await calculatePayroll({ payrollMonth: "2026-11", payrollYear: "2026" });
      onShowToast?.("Payroll verified and calculated successfully!", "success");
      setShowCalcModal(false);
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to run payroll.", "error");
    }
  };

  const subcomponents = [
    { id: "employee-salary-records", title: "Employee Salary Records", subtitle: "Staff compensation sheet", icon: BanknotesIcon, count: employeeSalaries.length },
    { id: "payroll-verification", title: "Payroll Verification", subtitle: "Batch verify & approve", icon: CheckCircleIcon, count: payrollRuns.length },
    { id: "payslip-records", title: "Payslip Records", subtitle: "Staff slips & net pay", icon: DocumentTextIcon, count: payslips.length },
    { id: "payroll-history", title: "Payroll History", subtitle: "Audited cycle ledger", icon: ClockIcon, count: payrollHistory.length || payrollRuns.length }
  ];

  // Dynamic Processed Total KPI
  const totalProcessedAmount = useMemo(() => {
    const paidFromBatches = payrollRuns.reduce((sum, b) => sum + Number(b.total_net_payable || 0), 0);
    if (paidFromBatches > 0) return paidFromBatches;
    return payslips.reduce((sum, p) => sum + Number(p.netSalary ?? p.net_salary ?? 0), 0);
  }, [payrollRuns, payslips]);

  const formattedProcessed = totalProcessedAmount >= 100000
    ? `₹${(totalProcessedAmount / 100000).toFixed(2)}L`
    : `₹${totalProcessedAmount.toLocaleString("en-IN")}`;

  const q = search.toLowerCase().trim();
  const matchSearch = (...fields) => !q || fields.some(f => String(f || "").toLowerCase().includes(q));

  return (
    <div className="flex flex-col lg:flex-row items-start gap-2.5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-56 xl:w-60 shrink-0 space-y-1.5">
        <div className="bg-white rounded-2xl p-2 border border-slate-200/90 shadow-sm space-y-1.5">
          <div className="border-b border-slate-100 pb-1.5 px-1">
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
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 ring-1 ring-blue-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div className={`text-[10px] truncate leading-tight ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    {item.count !== undefined && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center ${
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
      <div className="flex-1 min-w-0 w-full space-y-2">
        {/* Top Header & Action */}
        <div className="bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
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
            {currentView === "employee-salary-records" && (
              <button
                onClick={() => setShowEmpSalaryModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Salary Record
              </button>
            )}
            {(currentView === "salary-structure" || currentView === "salary-master") && (
              <button
                onClick={() => setShowStructureModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Salary Structure
              </button>
            )}
            {currentView === "payroll-verification" && (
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <CalculatorIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">STRUCTURES</div>
              <div className="text-base font-black text-blue-950 font-mono leading-tight">{structures.length}</div>
            </div>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <BanknotesIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">PROCESSED</div>
              <div className="text-base font-black text-emerald-950 font-mono leading-tight">{formattedProcessed}</div>
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <CreditCardIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">ACTIVE LOANS</div>
              <div className="text-base font-black text-amber-950 font-mono leading-tight">{loans.length}</div>
            </div>
          </div>
          <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
              <ReceiptPercentIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-600">DEDUCTIONS</div>
              <div className="text-base font-black text-purple-950 font-mono leading-tight">{deductions.length}</div>
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="bg-white p-2 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-2">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={`Search ${currentView.replace(/-/g, " ")} by name, code, department...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* DATA TABLE VIEW */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          {currentView === "salary-master" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Component Name</th>
                    <th className="py-2 px-3">Structure &amp; Grade</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Calculation</th>
                    <th className="py-2 px-3">Value / Amount</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {masterComponents
                    .filter(c => matchSearch(c.component_code, c.name, c.component_name, c.structure_name, c.grade))
                    .map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 font-mono font-bold text-blue-600">{c.component_code || "COMP"}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{c.name || c.component_name}</td>
                        <td className="py-2 px-3 text-slate-600">{c.structure_name} <span className="text-[10px] text-slate-400">({c.grade})</span></td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            c.type === "Deduction"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}>
                            {c.type || "Earning"}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-600">{c.calculation_type || "Fixed"}</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">
                          {c.calculation_type === "Percentage" ? `${c.value}%` : `₹${Number(c.value || c.amount || 0).toLocaleString("en-IN")}`}
                        </td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  {masterComponents.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">No salary master components found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "salary-structure" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Structure Name</th>
                    <th className="py-2 px-3">Grade</th>
                    <th className="py-2 px-3">Basic Pay</th>
                    <th className="py-2 px-3">HRA</th>
                    <th className="py-2 px-3">Special Allowance</th>
                    <th className="py-2 px-3">Monthly Gross</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {structures
                    .filter(s => matchSearch(s.name, s.grade, s.description))
                    .map((item) => {
                      const { basic, hra, special } = extractStructureBreakdown(item);
                      const totalMonthly = basic + hra + special;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-800 block">{item.name}</span>
                            {item.description && <span className="text-[10px] text-slate-400 block truncate max-w-xs">{item.description}</span>}
                          </td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {item.grade}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold text-slate-900">₹{basic.toLocaleString("en-IN")}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">₹{hra.toLocaleString("en-IN")}</td>
                          <td className="py-2 px-3 font-mono text-slate-600">₹{special.toLocaleString("en-IN")}</td>
                          <td className="py-2 px-3 font-mono font-black text-blue-700">₹{totalMonthly.toLocaleString("en-IN")}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {item.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  {structures.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">No salary structures found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "employee-salary-records" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Emp Code</th>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Department &amp; Role</th>
                    <th className="py-2 px-3">Basic</th>
                    <th className="py-2 px-3">Gross Salary</th>
                    <th className="py-2 px-3">Deductions</th>
                    <th className="py-2 px-3">Net Salary</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {employeeSalaries
                    .filter(e => matchSearch(e.employee_code, e.employee_name, e.department, e.designation))
                    .map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 font-mono font-bold text-blue-600">{e.employee_code}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{e.employee_name}</td>
                        <td className="py-2 px-3">
                          <span className="text-slate-700 font-semibold block">{e.department || "General"}</span>
                          <span className="text-[10px] text-slate-400 block">{e.designation || "Staff"}{e.branch ? ` • ${e.branch}` : ""}</span>
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-700">₹{Number(e.basic_salary || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-800">₹{Number(e.gross_salary || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono text-rose-600">₹{Number(e.total_deductions || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono font-black text-emerald-700">₹{Number(e.net_salary || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            e.is_unconfigured || e.salary_status === "Pending Setup"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}>
                            {e.salary_status || "Active"}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEmpSalaryForm({
                                employee_code: e.employee_code || "",
                                employee_name: e.employee_name || "",
                                department: e.department || "General",
                                designation: e.designation || "Staff",
                                branch: e.branch || branchesList[0]?.branch_name || "",
                                salary_structure_name: e.salary_structure_name || "Standard Compensation Band",
                                basic_salary: e.basic_salary ? String(e.basic_salary) : "",
                                hra: e.hra ? String(e.hra) : "",
                                conveyance_allowance: e.conveyance_allowance ? String(e.conveyance_allowance) : "3000",
                                special_allowance: e.special_allowance ? String(e.special_allowance) : "",
                                pf_deduction: e.pf_deduction ? String(e.pf_deduction) : "",
                                professional_tax: e.professional_tax ? String(e.professional_tax) : "200",
                                tds: e.tds ? String(e.tds) : "",
                                salary_status: "Active"
                              });
                              setShowEmpSalaryModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/70 cursor-pointer transition"
                          >
                            {e.is_unconfigured ? "Set Salary" : "Update"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  {employeeSalaries.length === 0 && (
                    <tr><td colSpan={9} className="py-8 text-center text-slate-400">No employee salary records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "payroll-verification" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Batch Code</th>
                    <th className="py-2 px-3">Cycle &amp; FY</th>
                    <th className="py-2 px-3">Staff Count</th>
                    <th className="py-2 px-3">Gross Payout</th>
                    <th className="py-2 px-3">Deductions</th>
                    <th className="py-2 px-3">Net Payable</th>
                    <th className="py-2 px-3">Verification Status</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payrollRuns
                    .filter(r => matchSearch(r.batch_code, r.payroll_month, r.financial_year, r.status, r.branch))
                    .map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 font-bold text-blue-600 font-mono">{r.batch_code || `PR-${r.id}`}</td>
                        <td className="py-2 px-3">
                          <span className="font-bold text-slate-800 block">{r.payroll_month} ({r.financial_year})</span>
                          <span className="text-[10px] text-slate-400 block">{r.branch || "Corporate HQ"}</span>
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-800">{r.total_employees || 0}</td>
                        <td className="py-2 px-3 font-mono text-slate-700">₹{Number(r.total_gross_salary || r.total_gross || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono text-rose-600">₹{Number(r.total_deductions || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono font-black text-slate-900">₹{Number(r.total_net_payable || r.total_net || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            r.status === "Paid"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : r.status === "Verified" || r.status === "Approved"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}>
                            {r.status || "Calculated"}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          {r.status === "Calculated" && (
                            <button
                              onClick={() => handleBatchAction(r.id, "verify")}
                              disabled={actionLoadingId === r.id}
                              className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 rounded-lg text-[11px] font-bold cursor-pointer"
                            >
                              Verify Batch
                            </button>
                          )}
                          {r.status === "Verified" && (
                            <button
                              onClick={() => handleBatchAction(r.id, "approve")}
                              disabled={actionLoadingId === r.id}
                              className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-lg text-[11px] font-bold cursor-pointer"
                            >
                              Approve for Payout
                            </button>
                          )}
                          {(r.status === "Approved" || r.status === "Paid") && (
                            <span className="text-[11px] font-bold text-slate-400">
                              {r.status === "Paid" ? "Disbursed" : "Ready for Payment"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  {payrollRuns.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-slate-400">No payroll batches found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "salary-payments" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Payment #</th>
                    <th className="py-2 px-3">Employee &amp; Dept</th>
                    <th className="py-2 px-3">Bank &amp; A/C</th>
                    <th className="py-2 px-3">Mode</th>
                    <th className="py-2 px-3">Amount</th>
                    <th className="py-2 px-3">UTR Reference</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {disbursements
                    .filter(d => matchSearch(d.payment_number, d.employee_name, d.department, d.utr_number, d.payment_status))
                    .map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 font-mono font-bold text-blue-600">{d.payment_number}</td>
                        <td className="py-2 px-3">
                          <span className="font-bold text-slate-900 block">{d.employee_name}</span>
                          <span className="text-[10px] text-slate-400 block">{d.department || "Operations"}</span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="text-slate-700 font-semibold block">{d.bank_name || "HDFC Bank"}</span>
                          <span className="text-[10px] font-mono text-slate-400 block">{d.bank_account_masked || "XXXX"}</span>
                        </td>
                        <td className="py-2 px-3 text-slate-600">{d.payment_mode || "NEFT"}</td>
                        <td className="py-2 px-3 font-mono font-black text-slate-900">₹{Number(d.amount || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{d.utr_number || "Pending"}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            d.payment_status === "Paid"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : d.payment_status === "Failed"
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}>
                            {d.payment_status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right">
                          {d.payment_status !== "Paid" ? (
                            <button
                              onClick={() => handlePayDisbursement(d.id)}
                              disabled={actionLoadingId === d.id}
                              className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-lg text-[11px] font-bold cursor-pointer"
                            >
                              Disburse Now
                            </button>
                          ) : (
                            <span className="text-[11px] font-bold text-emerald-600">Settled</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  {disbursements.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-slate-400">No salary payment records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "payslip-records" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Payslip Code</th>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Period</th>
                    <th className="py-2 px-3">Gross</th>
                    <th className="py-2 px-3">Deductions</th>
                    <th className="py-2 px-3">Net Salary</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payslips
                    .filter(p => matchSearch(p.payslipId, p.payslip_number, p.employee, p.employee_name, p.employeeCode, p.department))
                    .map((p) => {
                      const code = p.payslipId || p.payslip_number || `PS-${String(p.id).slice(0, 8)}`;
                      const empName = p.employee || p.employee_name || "Employee";
                      const period = `${p.salaryMonth || p.month || ""} ${p.salaryYear || p.year || ""}`.trim() || p.payroll_month || "--";
                      const gross = Number(p.grossSalary ?? p.gross_salary ?? 0);
                      const ded = Number(p.total_deductions ?? p.deductions ?? 0);
                      const net = Number(p.netSalary ?? p.net_salary ?? 0);
                      const status = p.payslipStatus || p.payment_status || "Paid";

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-2 px-3 font-mono font-bold text-blue-600">{code}</td>
                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-900 block">{empName}</span>
                            <span className="text-[10px] font-mono text-slate-400 block">{p.employeeCode || p.employee_code || ""}</span>
                          </td>
                          <td className="py-2 px-3 text-slate-600">{p.department || "General"}</td>
                          <td className="py-2 px-3 text-slate-600 font-medium">{period}</td>
                          <td className="py-2 px-3 font-mono text-slate-700">₹{gross.toLocaleString("en-IN")}</td>
                          <td className="py-2 px-3 font-mono text-rose-600">₹{ded.toLocaleString("en-IN")}</td>
                          <td className="py-2 px-3 font-mono font-black text-emerald-700">₹{net.toLocaleString("en-IN")}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  {payslips.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-slate-400">No payslip records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "payroll-history" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Batch Code</th>
                    <th className="py-2 px-3">Cycle &amp; FY</th>
                    <th className="py-2 px-3">Staff Count</th>
                    <th className="py-2 px-3">Net Disbursed</th>
                    <th className="py-2 px-3">UTR Reference</th>
                    <th className="py-2 px-3">Payment Method</th>
                    <th className="py-2 px-3">Audit Remarks</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(payrollHistory.length > 0 ? payrollHistory : payrollRuns)
                    .filter(h => matchSearch(h.batch_code, h.payroll_month, h.utr_number, h.payment_method, h.status))
                    .map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 font-mono font-bold text-blue-600">{h.batch_code}</td>
                        <td className="py-2 px-3 font-bold text-slate-800">{h.payroll_month} ({h.financial_year})</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-700">{h.total_employees}</td>
                        <td className="py-2 px-3 font-mono font-black text-emerald-700">₹{Number(h.total_net_payable || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-700">{h.utr_number || "Awaiting UTR"}</td>
                        <td className="py-2 px-3 text-slate-600">{h.payment_method || "NEFT / RTGS"}</td>
                        <td className="py-2 px-3 text-slate-500 max-w-xs truncate" title={h.remarks || ""}>{h.remarks || "--"}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            h.payment_status === "Paid"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}>
                            {h.payment_status || h.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  {payrollHistory.length === 0 && payrollRuns.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-slate-400">No payroll history found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "loans" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Loan Code</th>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Principal Amount</th>
                    <th className="py-2 px-3">Tenure (Months)</th>
                    <th className="py-2 px-3">Monthly EMI</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loans
                    .filter(l => matchSearch(l.loan_code, l.employee_name, l.department, l.status))
                    .map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 font-bold font-mono text-blue-600">{l.loan_code || `LN-${String(l.id).slice(0, 6)}`}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{l.employee_name || l.requested_by || "Employee"}</td>
                        <td className="py-2 px-3 text-slate-600">{l.department || "General"}</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">₹{Number(l.loan_amount || l.principal_amount || l.requested_amount || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 font-mono text-slate-700">{l.tenure_months} M</td>
                        <td className="py-2 px-3 font-mono font-semibold text-rose-600">₹{Number(l.emi_amount || l.installment_amount || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            {l.status || "Active"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  {loans.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">No loan records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "deductions" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Deduction Code</th>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Amount</th>
                    <th className="py-2 px-3">Period</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deductions
                    .filter(d => matchSearch(d.deduction_code, d.employee_name, d.deduction_type, d.month))
                    .map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70 transition">
                        <td className="py-2 px-3 font-mono font-bold text-slate-700">{d.deduction_code || `DED-${String(d.id).slice(0, 6)}`}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{d.employee_name}</td>
                        <td className="py-2 px-3 text-slate-700">{d.deduction_type}</td>
                        <td className="py-2 px-3 font-mono font-bold text-rose-600">₹{Number(d.amount || 0).toLocaleString("en-IN")}</td>
                        <td className="py-2 px-3 text-slate-500">{d.month} {d.year || ""}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {d.status || "Applied"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  {deductions.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400">No deduction records found.</td></tr>
                  )}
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

      {/* MODAL 5: ADD EMPLOYEE SALARY RECORD */}
      {showEmpSalaryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Add Employee Salary Record</h3>
              <button onClick={() => setShowEmpSalaryModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveEmpSalary} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Employee Code</label>
                  <input
                    type="text"
                    placeholder="e.g. EMP-1025"
                    value={empSalaryForm.employee_code}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, employee_code: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Employee Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={empSalaryForm.employee_name}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, employee_name: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Department</label>
                  <input
                    type="text"
                    value={empSalaryForm.department}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, department: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Designation</label>
                  <input
                    type="text"
                    value={empSalaryForm.designation}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, designation: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div className="col-span-2">
                  <label className="font-semibold text-slate-700">Branch</label>
                  <select
                    value={empSalaryForm.branch}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, branch: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl bg-white"
                  >
                    {branchesList.length > 0 ? (
                      branchesList.map((b) => (
                        <option key={b.id || b.branch_name} value={b.branch_name}>{b.branch_name}</option>
                      ))
                    ) : (
                      <option value="NIB Corporate Headquarters">NIB Corporate Headquarters</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Basic Salary (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 40000"
                    value={empSalaryForm.basic_salary}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, basic_salary: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">HRA (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 16000"
                    value={empSalaryForm.hra}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, hra: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Special Allowance (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 10000"
                    value={empSalaryForm.special_allowance}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, special_allowance: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">TDS (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 2500"
                    value={empSalaryForm.tds}
                    onChange={(e) => setEmpSalaryForm({ ...empSalaryForm, tds: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEmpSalaryModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Save Salary Record</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
