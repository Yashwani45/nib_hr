import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  BanknotesIcon,
  CalculatorIcon,
  CurrencyRupeeIcon,
  CreditCardIcon,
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
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  ShieldCheckIcon,
  BuildingOffice2Icon,
  BuildingLibraryIcon,
  CalendarDaysIcon,
  CheckBadgeIcon
} from "@heroicons/react/24/outline";
import {
  fetchSalaryStructures,
  createSalaryStructure,
  updateSalaryStructure,
  deleteSalaryStructure,
  fetchEmployeeSalaries,
  updateEmployeeSalary,
  fetchPayrollBatches,
  generatePayrollBatch,
  fetchPayrollBatchDetails,
  verifyPayrollBatch,
  approvePayrollBatch,
  disbursePayrollBatch,
  fetchFinancePayslips,
  fetchFinancePayrollHistory
} from "../../services/hrApi";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const FINANCIAL_YEARS = [
  "2024-2025", "2025-2026", "2026-2027", "2027-2028"
];

export default function FinanceSalaryPayrollModule({ subTab = "monthly-payroll", onNavigate, onShowToast }) {
  const currentMonthName = MONTHS[new Date().getMonth()];
  const currentYear = new Date().getFullYear();
  const defaultFinYear = `${currentYear}-${currentYear + 1}`;

  // Global Filter States
  const [selectedMonth, setSelectedMonth] = useState(currentMonthName);
  const [selectedFinYear, setSelectedFinYear] = useState("2026-2027");
  const [selectedBranch, setSelectedBranch] = useState("ALL");
  const [selectedDepartment, setSelectedDepartment] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Data States
  const [salaryStructures, setSalaryStructures] = useState([]);
  const [employeeSalaries, setEmployeeSalaries] = useState([]);
  const [employeeSummary, setEmployeeSummary] = useState(null);
  const [payrollBatches, setPayrollBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [selectedBatchDetails, setSelectedBatchDetails] = useState(null);
  const [payslips, setPayslips] = useState([]);
  const [payrollHistory, setPayrollHistory] = useState([]);

  // Modals
  const [isStructureModalOpen, setIsStructureModalOpen] = useState(false);
  const [isEditSalaryModalOpen, setIsEditSalaryModalOpen] = useState(false);
  const [editingSalaryRecord, setEditingSalaryRecord] = useState(null);
  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState(false);
  const [activePayslip, setActivePayslip] = useState(null);

  // Form States
  const [newStructure, setNewStructure] = useState({
    name: "",
    grade: "Grade A",
    pay_frequency: "Monthly",
    currency: "INR",
    reference_salary_type: "Monthly Gross",
    description: "",
    is_active: 1,
    components: [
      { name: "Basic Salary", type: "Earning", calculation_type: "Percentage", value: 50, is_statutory: 1, is_taxable: 1 },
      { name: "House Rent Allowance (HRA)", type: "Earning", calculation_type: "Percentage", value: 20, is_statutory: 0, is_taxable: 1 },
      { name: "Conveyance Allowance", type: "Earning", calculation_type: "Fixed", value: 3000, is_statutory: 0, is_taxable: 0 },
      { name: "Special Allowance", type: "Earning", calculation_type: "Percentage", value: 10, is_statutory: 0, is_taxable: 1 },
      { name: "Provident Fund (PF)", type: "Deduction", calculation_type: "Percentage", value: 12, is_statutory: 1, is_taxable: 0 },
      { name: "Professional Tax (PT)", type: "Deduction", calculation_type: "Fixed", value: 200, is_statutory: 1, is_taxable: 0 }
    ]
  });

  const [disbursementForm, setDisbursementForm] = useState({
    paymentMethod: "Bank Transfer (NEFT/RTGS)",
    paymentReference: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    remarks: ""
  });
  const [disbursing, setDisbursing] = useState(false);
  const [generatingBatch, setGeneratingBatch] = useState(false);

  // -------------------------------------------------------------------------
  // Data Loaders
  // -------------------------------------------------------------------------

  // 1. Load Salary Structures
  const loadStructures = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchSalaryStructures();
      if (res?.success) {
        setSalaryStructures(res.data || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load salary structures.", "error");
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  // 2. Load Employee Salary Records
  const loadEmployeeSalaries = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchEmployeeSalaries({
        search: searchQuery,
        department: selectedDepartment,
        branch: selectedBranch
      });
      if (res?.success) {
        setEmployeeSalaries(res.data?.records || []);
        setEmployeeSummary(res.data?.summary || null);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load employee salaries.", "error");
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedDepartment, selectedBranch, onShowToast]);

  // 3. Load Payroll Batches
  const loadPayrollBatches = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchPayrollBatches({
        month: selectedMonth,
        financialYear: selectedFinYear
      });
      if (res?.success) {
        setPayrollBatches(res.data || []);
        if (res.data?.length > 0 && !selectedBatchId) {
          setSelectedBatchId(res.data[0].id);
        }
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load payroll batches.", "error");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedFinYear, selectedBatchId, onShowToast]);

  // 4. Load Single Batch Details
  const loadBatchDetails = useCallback(async (batchId) => {
    if (!batchId) return;
    try {
      setLoading(true);
      const res = await fetchPayrollBatchDetails(batchId);
      if (res?.success) {
        setSelectedBatchDetails(res.data);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load batch details.", "error");
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  // 5. Load Payslip Records
  const loadPayslips = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchFinancePayslips({
        month: selectedMonth,
        year: selectedFinYear.split("-")[0],
        search: searchQuery,
        department: selectedDepartment
      });
      if (res?.success) {
        setPayslips(res.data || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load payslip records.", "error");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedFinYear, searchQuery, selectedDepartment, onShowToast]);

  // 6. Load Payroll History
  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetchFinancePayrollHistory();
      if (res?.success) {
        setPayrollHistory(res.data || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load payroll history.", "error");
    } finally {
      setLoading(false);
    }
  }, [onShowToast]);

  // Trigger relevant loader based on active subTab
  useEffect(() => {
    if (subTab === "salary-master" || subTab === "salary-structure") {
      loadStructures();
    } else if (subTab === "employee-salary-records") {
      loadEmployeeSalaries();
    } else if (subTab === "monthly-payroll") {
      loadPayrollBatches();
    } else if (subTab === "payroll-verification" || subTab === "salary-payments") {
      loadPayrollBatches();
      if (selectedBatchId) {
        loadBatchDetails(selectedBatchId);
      }
    } else if (subTab === "payslip-records") {
      loadPayslips();
    } else if (subTab === "payroll-history") {
      loadHistory();
    }
  }, [subTab, refreshKey, loadStructures, loadEmployeeSalaries, loadPayrollBatches, loadBatchDetails, selectedBatchId, loadPayslips, loadHistory]);

  // When selectedBatchId changes, load details
  useEffect(() => {
    if (selectedBatchId && (subTab === "payroll-verification" || subTab === "salary-payments")) {
      loadBatchDetails(selectedBatchId);
    }
  }, [selectedBatchId, subTab, loadBatchDetails]);

  // -------------------------------------------------------------------------
  // Handlers & Actions
  // -------------------------------------------------------------------------

  // Generate / Recalculate Payroll Batch
  const handleGenerateBatch = async () => {
    try {
      setGeneratingBatch(true);
      const res = await generatePayrollBatch({
        payrollMonth: selectedMonth,
        financialYear: selectedFinYear,
        branch: selectedBranch,
        department: selectedDepartment,
        remarks: `Batch generated for ${selectedMonth} ${selectedFinYear}`
      });
      if (res?.success) {
        onShowToast?.(res.message || "Payroll batch generated successfully!", "success");
        setRefreshKey(prev => prev + 1);
        if (res.data?.batchId) {
          setSelectedBatchId(res.data.batchId);
          onNavigate?.("payroll-verification");
        }
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to generate payroll batch.", "error");
    } finally {
      setGeneratingBatch(false);
    }
  };

  // Verify Batch
  const handleVerifyBatch = async (batchId) => {
    try {
      setLoading(true);
      const res = await verifyPayrollBatch(batchId, { remarks: `Verified by Finance for ${selectedMonth}` });
      if (res?.success) {
        onShowToast?.("Payroll batch verified successfully!", "success");
        setRefreshKey(prev => prev + 1);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to verify batch.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Approve Batch
  const handleApproveBatch = async (batchId) => {
    try {
      setLoading(true);
      const res = await approvePayrollBatch(batchId, { remarks: `Approved by Finance for disbursement` });
      if (res?.success) {
        onShowToast?.("Payroll batch approved for payment!", "success");
        setRefreshKey(prev => prev + 1);
        onNavigate?.("salary-payments");
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to approve batch.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Disburse Payments
  const handleDisbursePayments = async (e) => {
    e.preventDefault();
    if (!selectedBatchId) {
      onShowToast?.("Please select a valid payroll batch to disburse.", "error");
      return;
    }
    try {
      setDisbursing(true);
      const res = await disbursePayrollBatch(selectedBatchId, disbursementForm);
      if (res?.success) {
        onShowToast?.(res.message || "Salary payments disbursed successfully!", "success");
        setRefreshKey(prev => prev + 1);
        onNavigate?.("payslip-records");
      }
    } catch (err) {
      onShowToast?.(err.message || "Disbursement failed.", "error");
    } finally {
      setDisbursing(false);
    }
  };

  // Create Structure
  const handleCreateStructure = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await createSalaryStructure(newStructure);
      if (res?.success) {
        onShowToast?.("Salary structure created successfully!", "success");
        setIsStructureModalOpen(false);
        loadStructures();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to create structure.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Save Edited Salary Record
  const handleSaveSalaryRecord = async (e) => {
    e.preventDefault();
    if (!editingSalaryRecord) return;
    try {
      setLoading(true);
      const res = await updateEmployeeSalary(editingSalaryRecord.id, editingSalaryRecord);
      if (res?.success) {
        onShowToast?.("Employee salary record updated successfully!", "success");
        setIsEditSalaryModalOpen(false);
        loadEmployeeSalaries();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to update salary record.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Auto-recalculate editing record totals
  const handleSalaryFieldChange = (field, value) => {
    setEditingSalaryRecord(prev => {
      const updated = { ...prev, [field]: value };
      const basic = parseFloat(updated.basic_salary) || 0;
      const hra = parseFloat(updated.hra) || 0;
      const conv = parseFloat(updated.conveyance_allowance) || 0;
      const spec = parseFloat(updated.special_allowance) || 0;
      const otherA = parseFloat(updated.other_allowances) || 0;
      const gross = basic + hra + conv + spec + otherA;

      const pf = parseFloat(updated.pf_deduction) || 0;
      const esi = parseFloat(updated.esi_deduction) || 0;
      const pt = parseFloat(updated.professional_tax) || 0;
      const tds = parseFloat(updated.tds) || 0;
      const otherD = parseFloat(updated.other_deductions) || 0;
      const totalDed = pf + esi + pt + tds + otherD;

      return {
        ...updated,
        gross_salary: gross,
        total_deductions: totalDed,
        net_salary: Math.max(0, gross - totalDed)
      };
    });
  };

  // Print Payslip
  const handlePrintPayslip = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* TOP SUB-TAB NAVIGATION BAR */}
      {/* ============================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-thin">
            {[
              { id: "salary-master", label: "Salary Master", icon: CalculatorIcon },
              { id: "salary-structure", label: "Salary Structure", icon: BuildingLibraryIcon },
              { id: "employee-salary-records", label: "Employee Salary Records", icon: CurrencyRupeeIcon },
              { id: "monthly-payroll", label: "Monthly Payroll", icon: BanknotesIcon },
              { id: "payroll-verification", label: "Payroll Verification", icon: DocumentCheckIcon },
              { id: "salary-payments", label: "Salary Payments", icon: CreditCardIcon },
              { id: "payslip-records", label: "Payslip Records", icon: PrinterIcon },
              { id: "payroll-history", label: "Payroll History", icon: ClockIcon }
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onNavigate?.(tab.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setRefreshKey(prev => prev + 1)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
          >
            <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 1. SALARY MASTER & STRUCTURES */}
      {/* ============================================================== */}
      {(subTab === "salary-master" || subTab === "salary-structure") && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Enterprise Salary Structures</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Manage corporate compensation templates, pay grades, and statutory earning/deduction formulas.
                </p>
              </div>
              <button
                onClick={() => setIsStructureModalOpen(true)}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-sm transition-colors"
              >
                <PlusIcon className="w-4 h-4" />
                <span>Create Salary Structure</span>
              </button>
            </div>

            {/* Structure List */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Structure Name</th>
                    <th className="py-3 px-4">Grade</th>
                    <th className="py-3 px-4">Pay Frequency</th>
                    <th className="py-3 px-4">Currency</th>
                    <th className="py-3 px-4">Reference Type</th>
                    <th className="py-3 px-4 text-center">Components</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {salaryStructures.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-400">
                        No salary structures configured yet. Click "Create Salary Structure" to begin.
                      </td>
                    </tr>
                  ) : (
                    salaryStructures.map(str => (
                      <tr key={str.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {str.name || str.structure_name}
                          {str.description && <p className="text-[10px] text-slate-400 font-normal">{str.description}</p>}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-block bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium text-[11px]">
                            {str.grade || "Standard"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{str.pay_frequency || "Monthly"}</td>
                        <td className="py-3 px-4 text-slate-600">{str.currency || "INR"}</td>
                        <td className="py-3 px-4 text-slate-600">{str.reference_salary_type || "Monthly Gross"}</td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full font-bold text-[11px]">
                            {str.components?.length || str.component_count || 0} Components
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            str.is_active ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${str.is_active ? "bg-emerald-600" : "bg-rose-600"}`} />
                            {str.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={async () => {
                              if (window.confirm(`Are you sure you want to archive structure "${str.name}"?`)) {
                                await deleteSalaryStructure(str.id);
                                loadStructures();
                              }
                            }}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Archive"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. EMPLOYEE SALARY RECORDS */}
      {/* ============================================================== */}
      {subTab === "employee-salary-records" && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Total Employees</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{employeeSummary?.totalEmployees || employeeSalaries.length}</p>
                <p className="text-[11px] text-emerald-600 font-medium mt-0.5">{employeeSummary?.activeCount || 0} Active Salaries</p>
              </div>
              <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
                <CalculatorIcon className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Total Monthly Gross</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">
                  ₹{Number(employeeSummary?.totalGross || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Base CTC Breakdown</p>
              </div>
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
                <CurrencyRupeeIcon className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Total Deductions</p>
                <p className="text-2xl font-bold text-rose-600 mt-1">
                  ₹{Number(employeeSummary?.totalDeductions || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">PF, ESI, PT & TDS</p>
              </div>
              <div className="p-3 bg-rose-50 text-rose-600 rounded-lg">
                <CreditCardIcon className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Total Net Payable</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  ₹{Number(employeeSummary?.totalNet || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Monthly Net Outflow</p>
              </div>
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
                <BanknotesIcon className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Records Table with Search & Filters */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Employee Salary Master Records</h3>
                <p className="text-xs text-slate-500">
                  Individual compensation breakdowns persisted in employee_salary_structures table.
                </p>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search employee, code..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-100 rounded-lg">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Structure</th>
                    <th className="py-3 px-3 text-right">Basic</th>
                    <th className="py-3 px-3 text-right">HRA</th>
                    <th className="py-3 px-3 text-right">Conveyance</th>
                    <th className="py-3 px-3 text-right">Special</th>
                    <th className="py-3 px-3 text-right bg-blue-50/50 font-bold text-blue-900">Gross</th>
                    <th className="py-3 px-3 text-right">PF</th>
                    <th className="py-3 px-3 text-right">PT</th>
                    <th className="py-3 px-3 text-right">TDS</th>
                    <th className="py-3 px-3 text-right bg-rose-50/50 font-bold text-rose-900">Total Ded.</th>
                    <th className="py-3 px-3 text-right bg-emerald-50/50 font-bold text-emerald-900">Net Salary</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {employeeSalaries.length === 0 ? (
                    <tr>
                      <td colSpan="15" className="py-8 text-center text-slate-400">
                        No employee salary records found.
                      </td>
                    </tr>
                  ) : (
                    employeeSalaries.map(rec => (
                      <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900">{rec.employee_name}</p>
                          <p className="text-[10px] text-slate-400">{rec.employee_code} • {rec.designation}</p>
                        </td>
                        <td className="py-3 px-3 text-slate-600">{rec.department || "General"}</td>
                        <td className="py-3 px-3 text-slate-600 text-[11px]">{rec.salary_structure_name || "Standard Structure"}</td>
                        <td className="py-3 px-3 text-right font-medium">₹{Number(rec.basic_salary).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(rec.hra).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(rec.conveyance_allowance).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(rec.special_allowance).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right bg-blue-50/30 font-bold text-blue-900">
                          ₹{Number(rec.gross_salary).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(rec.pf_deduction).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(rec.professional_tax).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(rec.tds).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right bg-rose-50/30 font-bold text-rose-900">
                          ₹{Number(rec.total_deductions).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-3 text-right bg-emerald-50/30 font-bold text-emerald-900">
                          ₹{Number(rec.net_salary).toLocaleString("en-IN")}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            rec.salary_status === "Active" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700"
                          }`}>
                            {rec.salary_status || "Active"}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => {
                              setEditingSalaryRecord(rec);
                              setIsEditSalaryModalOpen(true);
                            }}
                            className="p-1 text-blue-600 hover:text-blue-800 transition-colors"
                            title="Edit Salary"
                          >
                            <PencilSquareIcon className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. MONTHLY PAYROLL GENERATION & BATCHES */}
      {/* ============================================================== */}
      {subTab === "monthly-payroll" && (
        <div className="space-y-6">
          {/* Batch Generation Control Panel */}
          <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-xl shadow-md p-6">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-800/80 text-blue-200 text-xs font-semibold mb-2">
                  <CalculatorIcon className="w-3.5 h-3.5" /> Monthly Payroll Engine
                </span>
                <h2 className="text-xl font-bold">Calculate & Process Monthly Payroll</h2>
                <p className="text-xs text-blue-200 mt-1 max-w-xl">
                  Automate monthly salary calculations by merging employee salary structures with approved attendance logs, leaves, and statutory deductions.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="bg-blue-800/90 text-white border border-blue-700 rounded-lg px-3 py-2 text-xs font-semibold outline-none"
                >
                  {MONTHS.map(m => (
                    <option key={m} value={m} className="bg-slate-900 text-white">{m}</option>
                  ))}
                </select>

                <select
                  value={selectedFinYear}
                  onChange={(e) => setSelectedFinYear(e.target.value)}
                  className="bg-blue-800/90 text-white border border-blue-700 rounded-lg px-3 py-2 text-xs font-semibold outline-none"
                >
                  {FINANCIAL_YEARS.map(y => (
                    <option key={y} value={y} className="bg-slate-900 text-white">{y}</option>
                  ))}
                </select>

                <button
                  onClick={handleGenerateBatch}
                  disabled={generatingBatch}
                  className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-md transition-all disabled:opacity-50"
                >
                  {generatingBatch ? (
                    <ArrowPathIcon className="w-4 h-4 animate-spin" />
                  ) : (
                    <CalculatorIcon className="w-4 h-4" />
                  )}
                  <span>{generatingBatch ? "Calculating..." : "Generate Payroll Batch"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Batches Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Generated Payroll Batches</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Batch Code</th>
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4 text-center">Employees</th>
                    <th className="py-3 px-4 text-right">Total Gross</th>
                    <th className="py-3 px-4 text-right">Total Deductions</th>
                    <th className="py-3 px-4 text-right">Net Payable</th>
                    <th className="py-3 px-4 text-center">Batch Status</th>
                    <th className="py-3 px-4 text-center">Payment Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {payrollBatches.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-8 text-center text-slate-400">
                        No payroll batches generated for {selectedMonth} {selectedFinYear}. Click "Generate Payroll Batch" above.
                      </td>
                    </tr>
                  ) : (
                    payrollBatches.map(b => (
                      <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-bold text-blue-600">{b.batch_code}</td>
                        <td className="py-3 px-4 text-slate-700 font-medium">{b.payroll_month} {b.financial_year}</td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block bg-slate-100 text-slate-800 px-2 py-0.5 rounded font-bold">
                            {b.total_employees}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-700 font-medium">₹{Number(b.total_gross_salary).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-4 text-right text-rose-600 font-medium">₹{Number(b.total_deductions).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-4 text-right text-emerald-700 font-bold">₹{Number(b.total_net_payable).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            b.status === "Paid" ? "bg-emerald-100 text-emerald-800" :
                            b.status === "Approved" ? "bg-blue-100 text-blue-800" :
                            b.status === "Verified" ? "bg-indigo-100 text-indigo-800" :
                            "bg-amber-100 text-amber-800"
                          }`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            b.payment_status === "Paid" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}>
                            {b.payment_status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <button
                            onClick={() => {
                              setSelectedBatchId(b.id);
                              onNavigate?.("payroll-verification");
                            }}
                            className="bg-blue-50 text-blue-700 hover:bg-blue-100 px-2.5 py-1 rounded text-[11px] font-semibold"
                          >
                            Verify
                          </button>
                          {b.status === "Approved" && b.payment_status !== "Paid" && (
                            <button
                              onClick={() => {
                                setSelectedBatchId(b.id);
                                onNavigate?.("salary-payments");
                              }}
                              className="bg-emerald-600 text-white hover:bg-emerald-700 px-2.5 py-1 rounded text-[11px] font-semibold"
                            >
                              Disburse
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. PAYROLL VERIFICATION WORKBENCH */}
      {/* ============================================================== */}
      {subTab === "payroll-verification" && (
        <div className="space-y-6">
          {/* Active Batch Summary Card */}
          {selectedBatchDetails?.batch ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-600 uppercase tracking-wide">Batch ID: {selectedBatchDetails.batch.batch_code}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      selectedBatchDetails.batch.status === "Approved" ? "bg-blue-100 text-blue-800" :
                      selectedBatchDetails.batch.status === "Verified" ? "bg-indigo-100 text-indigo-800" :
                      "bg-amber-100 text-amber-800"
                    }`}>
                      {selectedBatchDetails.batch.status}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">
                    Payroll Verification for {selectedBatchDetails.batch.payroll_month} {selectedBatchDetails.batch.financial_year}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review individual employee attendance deductions, working days, tax withholdings, and net pay.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedBatchDetails.batch.status === "Calculated" && (
                    <button
                      onClick={() => handleVerifyBatch(selectedBatchDetails.batch.id)}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors"
                    >
                      Verify Calculations
                    </button>
                  )}
                  {selectedBatchDetails.batch.status === "Verified" && (
                    <button
                      onClick={() => handleApproveBatch(selectedBatchDetails.batch.id)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors"
                    >
                      Approve for Disbursement
                    </button>
                  )}
                  {selectedBatchDetails.batch.status === "Approved" && selectedBatchDetails.batch.payment_status !== "Paid" && (
                    <button
                      onClick={() => onNavigate?.("salary-payments")}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors"
                    >
                      Proceed to Disburse
                    </button>
                  )}
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">Headcount</p>
                  <p className="text-xl font-bold text-slate-900 mt-0.5">{selectedBatchDetails.batch.total_employees} Employees</p>
                </div>
                <div className="bg-blue-50/50 p-3 rounded-lg border border-blue-100">
                  <p className="text-[11px] font-bold text-blue-700 uppercase">Total Gross</p>
                  <p className="text-xl font-bold text-blue-900 mt-0.5">₹{Number(selectedBatchDetails.batch.total_gross_salary).toLocaleString("en-IN")}</p>
                </div>
                <div className="bg-rose-50/50 p-3 rounded-lg border border-rose-100">
                  <p className="text-[11px] font-bold text-rose-700 uppercase">Total Deductions</p>
                  <p className="text-xl font-bold text-rose-900 mt-0.5">₹{Number(selectedBatchDetails.batch.total_deductions).toLocaleString("en-IN")}</p>
                </div>
                <div className="bg-emerald-50/50 p-3 rounded-lg border border-emerald-100">
                  <p className="text-[11px] font-bold text-emerald-700 uppercase">Net Payable</p>
                  <p className="text-xl font-bold text-emerald-900 mt-0.5">₹{Number(selectedBatchDetails.batch.total_net_payable).toLocaleString("en-IN")}</p>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="overflow-x-auto border border-slate-100 rounded-lg">
                <table className="w-full text-left border-collapse whitespace-nowrap">
                  <thead>
                    <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <th className="py-3 px-3">Employee</th>
                      <th className="py-3 px-3 text-center">Days (Work/Pres/Abs)</th>
                      <th className="py-3 px-3 text-center">OT Hours</th>
                      <th className="py-3 px-3 text-right">Gross Salary</th>
                      <th className="py-3 px-3 text-right text-rose-600">Att. Ded.</th>
                      <th className="py-3 px-3 text-right">PF</th>
                      <th className="py-3 px-3 text-right">PT</th>
                      <th className="py-3 px-3 text-right">TDS</th>
                      <th className="py-3 px-3 text-right bg-rose-50/50 font-bold text-rose-900">Total Ded.</th>
                      <th className="py-3 px-3 text-right bg-emerald-50/50 font-bold text-emerald-900">Net Payable</th>
                      <th className="py-3 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {(selectedBatchDetails.items || []).map(item => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3">
                          <p className="font-semibold text-slate-900">{item.employee_name}</p>
                          <p className="text-[10px] text-slate-400">{item.employee_code} • {item.department}</p>
                        </td>
                        <td className="py-3 px-3 text-center text-slate-700">
                          {item.total_working_days} / <span className="text-emerald-600 font-bold">{item.present_days}</span> / <span className="text-rose-600 font-bold">{item.absent_days}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-medium">{item.overtime_hours || "0.0"} hrs</td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-900">₹{Number(item.gross_salary).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-rose-600 font-medium">₹{Number(item.attendance_deduction).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(item.pf_deduction).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(item.professional_tax).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right text-slate-600">₹{Number(item.tds).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right bg-rose-50/30 font-bold text-rose-900">₹{Number(item.total_deductions).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-right bg-emerald-50/30 font-bold text-emerald-900">₹{Number(item.net_payable).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-3 text-center">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            item.payment_status === "Paid" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                          }`}>
                            {item.payment_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400">
              Please generate or select a payroll batch from "Monthly Payroll" tab to review and verify line items.
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. SALARY PAYMENTS EXECUTION CONSOLE */}
      {/* ============================================================== */}
      {subTab === "salary-payments" && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Salary Payment Disbursement Console</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Authorize commercial bank transfer execution. Prevents duplicate payroll payouts.
                </p>
              </div>

              {selectedBatchDetails?.batch?.payment_status === "Paid" && (
                <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-bold">
                  <CheckBadgeIcon className="w-4 h-4 text-emerald-600" />
                  <span>Disbursed (Batch {selectedBatchDetails.batch.batch_code})</span>
                </div>
              )}
            </div>

            {selectedBatchDetails?.batch ? (
              <form onSubmit={handleDisbursePayments} className="mt-6 space-y-6 max-w-2xl">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Selected Payroll Batch:</span>
                    <span className="font-bold text-slate-900">{selectedBatchDetails.batch.batch_code} ({selectedBatchDetails.batch.payroll_month} {selectedBatchDetails.batch.financial_year})</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Total Beneficiaries:</span>
                    <span className="font-bold text-slate-900">{selectedBatchDetails.batch.total_employees} Employees</span>
                  </div>
                  <div className="flex justify-between items-center text-sm border-t border-slate-200 pt-2 font-bold">
                    <span className="text-slate-700">Total Disbursement Amount:</span>
                    <span className="text-emerald-700 text-lg">₹{Number(selectedBatchDetails.batch.total_net_payable).toLocaleString("en-IN")}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
                    <select
                      value={disbursementForm.paymentMethod}
                      onChange={(e) => setDisbursementForm({ ...disbursementForm, paymentMethod: e.target.value })}
                      disabled={selectedBatchDetails.batch.payment_status === "Paid"}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-500 outline-none"
                    >
                      <option value="Bank Transfer (NEFT/RTGS)">Bank Transfer (NEFT/RTGS)</option>
                      <option value="Corporate Net Banking">Corporate Net Banking</option>
                      <option value="Company Cheque">Company Cheque</option>
                      <option value="UPI / Instant IMPS">UPI / Instant IMPS</option>
                      <option value="Cash">Cash</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Disbursement Date</label>
                    <input
                      type="date"
                      value={disbursementForm.paymentDate}
                      onChange={(e) => setDisbursementForm({ ...disbursementForm, paymentDate: e.target.value })}
                      disabled={selectedBatchDetails.batch.payment_status === "Paid"}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Bank Transaction / UTR Reference Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. UTR-HDFC-9928172635"
                      value={disbursementForm.paymentReference}
                      onChange={(e) => setDisbursementForm({ ...disbursementForm, paymentReference: e.target.value })}
                      disabled={selectedBatchDetails.batch.payment_status === "Paid"}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">Remarks / Audit Note</label>
                    <textarea
                      rows="2"
                      placeholder="e.g. Authorized by CFO for November 2026 Salary run"
                      value={disbursementForm.remarks}
                      onChange={(e) => setDisbursementForm({ ...disbursementForm, remarks: e.target.value })}
                      disabled={selectedBatchDetails.batch.payment_status === "Paid"}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={disbursing || selectedBatchDetails.batch.payment_status === "Paid"}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-lg text-xs font-bold shadow-md transition-all disabled:opacity-50"
                  >
                    {disbursing ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <CreditCardIcon className="w-4 h-4" />}
                    <span>{selectedBatchDetails.batch.payment_status === "Paid" ? "Batch Already Disbursed" : "Confirm & Execute Payment"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-4 text-xs text-slate-400">Please select an approved batch to initiate salary payment.</p>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. PAYSLIP RECORDS */}
      {/* ============================================================== */}
      {subTab === "payslip-records" && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Employee Payslip Records</h3>
                <p className="text-xs text-slate-500">Official company payslips generated from finalized payroll runs.</p>
              </div>

              <div className="flex items-center gap-3">
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none"
                >
                  {MONTHS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-100 rounded-lg">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Payslip ID</th>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4 text-right">Gross Salary</th>
                    <th className="py-3 px-4 text-right">Deductions</th>
                    <th className="py-3 px-4 text-right">Net Payable</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {payslips.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-400">
                        No payslips found for {selectedMonth}.
                      </td>
                    </tr>
                  ) : (
                    payslips.map(ps => (
                      <tr key={ps.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-blue-600">{ps.payslipId || ps.payslip_number || "PS-2026-NIB"}</td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{ps.employee}</p>
                          <p className="text-[10px] text-slate-400">{ps.employeeCode || ps.employee_code} • {ps.department}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{ps.salaryMonth || ps.month} {ps.salaryYear || ps.year}</td>
                        <td className="py-3 px-4 text-right text-slate-700 font-medium">₹{Number(ps.grossSalary || ps.gross_salary || 0).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-4 text-right text-rose-600 font-medium">₹{Number(ps.deductions || ps.total_deductions || 0).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-4 text-right text-emerald-700 font-bold">₹{Number(ps.netSalary || ps.net_salary || 0).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {ps.payslipStatus || ps.payment_status || "Paid"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => {
                              setActivePayslip(ps);
                              setIsPayslipModalOpen(true);
                            }}
                            className="flex items-center gap-1.5 ml-auto text-blue-600 hover:text-blue-800 font-semibold px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 transition-colors"
                          >
                            <PrinterIcon className="w-3.5 h-3.5" />
                            <span>View / Print</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7. PAYROLL HISTORY AUDIT LOG */}
      {/* ============================================================== */}
      {subTab === "payroll-history" && (
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Payroll Disbursement Audit History</h3>
            <p className="text-xs text-slate-500">Historical records of all approved and executed salary disbursements.</p>

            <div className="overflow-x-auto border border-slate-100 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3 px-4">Batch Code</th>
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4 text-center">Employees</th>
                    <th className="py-3 px-4 text-right">Net Disbursed</th>
                    <th className="py-3 px-4">UTR Reference</th>
                    <th className="py-3 px-4">Payment Date</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {payrollHistory.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400">
                        No previous payroll history found.
                      </td>
                    </tr>
                  ) : (
                    payrollHistory.map(h => (
                      <tr key={h.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-blue-600">{h.batch_code}</td>
                        <td className="py-3 px-4 font-medium text-slate-800">{h.payroll_month} {h.financial_year}</td>
                        <td className="py-3 px-4 text-center font-bold">{h.total_employees}</td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">₹{Number(h.total_net_payable).toLocaleString("en-IN")}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600">{h.utr_number || "UTR-VERIFIED"}</td>
                        <td className="py-3 px-4 text-slate-600">{h.disburse_date || new Date(h.updated_at).toLocaleDateString()}</td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {h.payment_status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: CREATE SALARY STRUCTURE */}
      {/* ============================================================== */}
      {isStructureModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Create New Salary Structure Template</h3>
              <button
                onClick={() => setIsStructureModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <XCircleIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStructure} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Structure Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Senior Executive Salary Band"
                    value={newStructure.name}
                    onChange={(e) => setNewStructure({ ...newStructure, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pay Grade</label>
                  <input
                    type="text"
                    placeholder="e.g. Grade A / Band 3"
                    value={newStructure.grade}
                    onChange={(e) => setNewStructure({ ...newStructure, grade: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pay Frequency</label>
                  <select
                    value={newStructure.pay_frequency}
                    onChange={(e) => setNewStructure({ ...newStructure, pay_frequency: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-1 focus:ring-blue-500 outline-none"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Bi-Weekly">Bi-Weekly</option>
                    <option value="Annual">Annual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Currency</label>
                  <input
                    type="text"
                    value={newStructure.currency}
                    onChange={(e) => setNewStructure({ ...newStructure, currency: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  placeholder="Optional details regarding eligibility and role band..."
                  value={newStructure.description}
                  onChange={(e) => setNewStructure({ ...newStructure, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsStructureModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm"
                >
                  Save Structure Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: EDIT EMPLOYEE SALARY RECORD */}
      {/* ============================================================== */}
      {isEditSalaryModalOpen && editingSalaryRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Update Salary Record: {editingSalaryRecord.employee_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Employee Code: {editingSalaryRecord.employee_code} • {editingSalaryRecord.designation}
                </p>
              </div>
              <button
                onClick={() => setIsEditSalaryModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <XCircleIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSalaryRecord} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Earnings Section */}
                <div className="space-y-3 bg-blue-50/30 p-3.5 rounded-xl border border-blue-100">
                  <h4 className="text-xs font-bold text-blue-900 uppercase">Earnings (Monthly)</h4>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">Basic Salary (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.basic_salary}
                      onChange={(e) => handleSalaryFieldChange("basic_salary", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">House Rent Allowance (HRA) (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.hra}
                      onChange={(e) => handleSalaryFieldChange("hra", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">Conveyance Allowance (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.conveyance_allowance}
                      onChange={(e) => handleSalaryFieldChange("conveyance_allowance", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">Special Allowance (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.special_allowance}
                      onChange={(e) => handleSalaryFieldChange("special_allowance", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">Other Allowances (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.other_allowances}
                      onChange={(e) => handleSalaryFieldChange("other_allowances", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div className="pt-2 border-t border-blue-200 flex justify-between items-center text-xs font-bold text-blue-900">
                    <span>Gross Salary:</span>
                    <span>₹{Number(editingSalaryRecord.gross_salary || 0).toLocaleString("en-IN")}</span>
                  </div>
                </div>

                {/* Deductions Section */}
                <div className="space-y-3 bg-rose-50/30 p-3.5 rounded-xl border border-rose-100">
                  <h4 className="text-xs font-bold text-rose-900 uppercase">Deductions (Monthly)</h4>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">Provident Fund (PF) (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.pf_deduction}
                      onChange={(e) => handleSalaryFieldChange("pf_deduction", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">ESI Deduction (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.esi_deduction}
                      onChange={(e) => handleSalaryFieldChange("esi_deduction", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">Professional Tax (PT) (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.professional_tax}
                      onChange={(e) => handleSalaryFieldChange("professional_tax", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">TDS / Income Tax (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.tds}
                      onChange={(e) => handleSalaryFieldChange("tds", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700">Other Deductions (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingSalaryRecord.other_deductions}
                      onChange={(e) => handleSalaryFieldChange("other_deductions", e.target.value)}
                      className="w-full mt-1 px-3 py-1.5 border border-slate-200 rounded text-xs outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                  <div className="pt-2 border-t border-rose-200 flex justify-between items-center text-xs font-bold text-rose-900">
                    <span>Total Deductions:</span>
                    <span>₹{Number(editingSalaryRecord.total_deductions || 0).toLocaleString("en-IN")}</span>
                  </div>
                </div>
              </div>

              {/* Status and Net Summary */}
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex flex-col sm:flex-row justify-between items-center gap-3">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-900">Status</label>
                    <select
                      value={editingSalaryRecord.salary_status}
                      onChange={(e) => setEditingSalaryRecord({ ...editingSalaryRecord, salary_status: e.target.value })}
                      className="mt-0.5 px-2.5 py-1 bg-white border border-emerald-300 rounded text-xs font-semibold"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Revision Pending">Revision Pending</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-emerald-900">Effective Date</label>
                    <input
                      type="date"
                      value={editingSalaryRecord.effective_date?.slice(0, 10) || ""}
                      onChange={(e) => setEditingSalaryRecord({ ...editingSalaryRecord, effective_date: e.target.value })}
                      className="mt-0.5 px-2.5 py-1 bg-white border border-emerald-300 rounded text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-xs font-bold text-emerald-800 uppercase">Calculated Net Salary</p>
                  <p className="text-xl font-black text-emerald-900">
                    ₹{Number(editingSalaryRecord.net_salary || 0).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditSalaryModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm"
                >
                  Save Salary Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: VIEW & PRINT PAYSLIP */}
      {/* ============================================================== */}
      {isPayslipModalOpen && activePayslip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto print:p-0 print:bg-white">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full p-8 space-y-6 my-8 print:border-none print:shadow-none print:m-0">
            {/* Payslip Header */}
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <h2 className="text-2xl font-black tracking-tight text-slate-900">NIB INSURANCE BROKERS</h2>
                <p className="text-xs text-slate-600 font-medium mt-0.5">Corporate Financial & Payroll Operations</p>
                <p className="text-[11px] text-slate-500">Reg. Office: Main Branch, Sector 4, Financial District</p>
              </div>
              <div className="text-right">
                <span className="inline-block bg-slate-900 text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded">
                  PAYSLIP
                </span>
                <p className="text-xs font-bold text-slate-800 mt-2 font-mono">
                  {activePayslip.payslipId || activePayslip.payslip_number || "PS-2026-NIB"}
                </p>
                <p className="text-[11px] text-slate-500">
                  Month: {activePayslip.salaryMonth || activePayslip.month} {activePayslip.salaryYear || activePayslip.year}
                </p>
              </div>
            </div>

            {/* Employee Particulars Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div>
                <p className="text-slate-400 font-bold uppercase text-[10px]">Employee Name</p>
                <p className="font-bold text-slate-900 mt-0.5">{activePayslip.employee}</p>
              </div>
              <div>
                <p className="text-slate-400 font-bold uppercase text-[10px]">Employee Code</p>
                <p className="font-bold text-slate-900 mt-0.5 font-mono">{activePayslip.employeeCode || activePayslip.employee_code}</p>
              </div>
              <div>
                <p className="text-slate-400 font-bold uppercase text-[10px]">Department</p>
                <p className="font-bold text-slate-900 mt-0.5">{activePayslip.department || "General"}</p>
              </div>
              <div>
                <p className="text-slate-400 font-bold uppercase text-[10px]">Designation</p>
                <p className="font-bold text-slate-900 mt-0.5">{activePayslip.designation || "Executive"}</p>
              </div>
            </div>

            {/* Earnings & Deductions Tables */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Earnings */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 border-b border-slate-200">
                  Earnings
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-100">
                    <tr><td className="py-2 px-4 text-slate-600">Basic Salary</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.basic || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">HRA</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.hra || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">Conveyance</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.conveyance || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">Special Allowance</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.special || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">Other Allowances</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.other_allowances || 0).toLocaleString("en-IN")}</td></tr>
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-bold border-t border-slate-200 text-slate-900">
                      <td className="py-2.5 px-4">Gross Earnings</td>
                      <td className="py-2.5 px-4 text-right">₹{Number(activePayslip.grossSalary || activePayslip.gross_salary || 0).toLocaleString("en-IN")}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Deductions */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-4 py-2 text-xs font-bold text-slate-800 border-b border-slate-200">
                  Deductions
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-100">
                    <tr><td className="py-2 px-4 text-slate-600">Provident Fund (PF)</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.pf || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">Professional Tax (PT)</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.pt || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">TDS / Tax</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.tds || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">ESI Deduction</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.esi || 0).toLocaleString("en-IN")}</td></tr>
                    <tr><td className="py-2 px-4 text-slate-600">Other Deductions</td><td className="py-2 px-4 text-right font-medium">₹{Number(activePayslip.other_deductions || 0).toLocaleString("en-IN")}</td></tr>
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-bold border-t border-slate-200 text-rose-700">
                      <td className="py-2.5 px-4">Total Deductions</td>
                      <td className="py-2.5 px-4 text-right">₹{Number(activePayslip.deductions || activePayslip.total_deductions || 0).toLocaleString("en-IN")}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Net Pay Callout */}
            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-800 uppercase">Net Disbursed Amount</p>
                <p className="text-2xl font-black text-emerald-950 mt-0.5">
                  ₹{Number(activePayslip.netSalary || activePayslip.net_salary || 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="text-right text-xs">
                <span className="bg-emerald-600 text-white font-bold px-3 py-1 rounded-full">
                  Status: {activePayslip.payslipStatus || "Paid"}
                </span>
                <p className="text-[11px] text-slate-500 mt-1">Payment Mode: {activePayslip.paymentMode || "Bank Transfer"}</p>
              </div>
            </div>

            {/* Signatures & Footer */}
            <div className="pt-8 border-t border-slate-200 flex justify-between items-end text-xs text-slate-500">
              <div className="text-center">
                <div className="w-36 border-b border-slate-400 mb-1" />
                <p>Employee Signature</p>
              </div>
              <div className="text-center">
                <div className="w-36 border-b border-slate-400 mb-1" />
                <p>Authorized Finance Signatory</p>
              </div>
            </div>

            {/* Action Buttons (Hidden on Print) */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 print:hidden">
              <button
                type="button"
                onClick={() => setIsPayslipModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handlePrintPayslip}
                className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                <PrinterIcon className="w-4 h-4" />
                <span>Print Payslip</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
