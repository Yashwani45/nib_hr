import React, { useState, useEffect, useMemo } from "react";
import {
  ReceiptPercentIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  ArrowLeftIcon,
  ArrowDownTrayIcon,
  BuildingOffice2Icon,
  UsersIcon,
  ClockIcon,
  CheckCircleIcon
} from "@heroicons/react/24/outline";
import { fetchFinanceEndpoint, postFinanceEndpoint, formatDate } from "../../services/hrApi";

const getEmpName = (e) => e.employee_name || e.emp_name || e.empName || e.payee || e.employee || "Employee";
const getEmpId = (e) => e.employee_id || e.emp_id || "";
const getDeptName = (e) => String(e.department || "").trim() || "General";
const getClaimCode = (e) => e.claim_id || e.claim_code || e.claim_number || e.claimId || `EXP-${String(e.id).slice(0, 6)}`;
const getItemTitle = (e) => e.expense_name || e.description || e.category || "Expense Claim";

export default function FinanceExpense({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState("expense-claims");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState(null);

  // Data state
  const [expenses, setExpenses] = useState([]);

  // Modal states
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  // Forms
  const [expenseForm, setExpenseForm] = useState({
    employee_name: "",
    emp_id: "",
    department: "Information Technology",
    expense_name: "",
    category: "Travel & Transport",
    amount: "",
    date: new Date().toISOString().split("T")[0],
    description: ""
  });

  const [approvalForm, setApprovalForm] = useState({
    action: "approve",
    remarks: ""
  });

  useEffect(() => {
    setCurrentView("expense-claims");
    if (subTab && subTab !== "expense-claims") {
      onNavigate?.("expense-claims");
    }
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    setSelectedDepartment(null);
    setSearch("");
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const expRes = await fetchFinanceEndpoint("expenses");
      if (Array.isArray(expRes?.data)) {
        setExpenses(expRes.data);
      } else if (Array.isArray(expRes)) {
        setExpenses(expRes);
      }
    } catch (e) {
      console.error("Expense data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("expenses", expenseForm);
      onShowToast?.("Expense claim submitted to database successfully!", "success");
      setShowExpenseModal(false);
      setExpenseForm({
        employee_name: "",
        emp_id: "",
        department: "Information Technology",
        expense_name: "",
        category: "Travel & Transport",
        amount: "",
        date: new Date().toISOString().split("T")[0],
        description: ""
      });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to submit expense.", "error");
    }
  };

  const handleApproveExpense = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      await postFinanceEndpoint(`expenses/${selectedItem.id}/approve`, approvalForm);
      onShowToast?.(`Expense claim ${approvalForm.action === "approve" ? "approved" : "rejected"}!`, "success");
      setShowApprovalModal(false);
      setSelectedItem(null);
      setApprovalForm({ action: "approve", remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to process expense approval.", "error");
    }
  };

  const pendingApprovals = useMemo(
    () => expenses.filter((e) => (e.status || "Pending").toLowerCase() === "pending"),
    [expenses]
  );

  const approvedClaims = useMemo(
    () => expenses.filter((e) => (e.status || "").toLowerCase() === "approved"),
    [expenses]
  );

  // Group claims by Department
  const departmentSummaries = useMemo(() => {
    const groups = new Map();
    expenses.forEach((exp) => {
      const dept = getDeptName(exp);
      if (!groups.has(dept)) {
        groups.set(dept, {
          department: dept,
          claims: [],
          employeesSet: new Set(),
          pendingCount: 0,
          approvedCount: 0,
          totalAmount: 0
        });
      }
      const g = groups.get(dept);
      g.claims.push(exp);
      g.employeesSet.add(getEmpName(exp));
      const statusLower = (exp.status || "Pending").toLowerCase();
      if (statusLower === "approved") g.approvedCount += 1;
      else if (statusLower !== "rejected") g.pendingCount += 1;
      g.totalAmount += parseFloat(exp.amount || 0) || 0;
    });

    return Array.from(groups.values())
      .map((g) => {
        const names = Array.from(g.employeesSet);
        return {
          department: g.department,
          claims: g.claims,
          claimsCount: g.claims.length,
          employeesCount: names.length,
          employeePreview: names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3} more` : ""),
          pendingCount: g.pendingCount,
          approvedCount: g.approvedCount,
          totalAmount: g.totalAmount
        };
      })
      .sort((a, b) => b.totalAmount - a.totalAmount);
  }, [expenses]);

  const filteredDepartments = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return departmentSummaries;
    return departmentSummaries.filter(
      (d) =>
        d.department.toLowerCase().includes(q) ||
        d.claims.some(
          (c) =>
            getEmpName(c).toLowerCase().includes(q) ||
            getItemTitle(c).toLowerCase().includes(q) ||
            String(c.category || "").toLowerCase().includes(q)
        )
    );
  }, [departmentSummaries, search]);

  const selectedDeptClaims = useMemo(() => {
    if (!selectedDepartment) return [];
    const list = expenses.filter((e) => getDeptName(e) === selectedDepartment);
    const q = search.toLowerCase().trim();
    if (!q) return list;
    return list.filter(
      (e) =>
        getEmpName(e).toLowerCase().includes(q) ||
        getEmpId(e).toLowerCase().includes(q) ||
        getClaimCode(e).toLowerCase().includes(q) ||
        getItemTitle(e).toLowerCase().includes(q) ||
        String(e.description || "").toLowerCase().includes(q) ||
        String(e.category || "").toLowerCase().includes(q)
    );
  }, [expenses, selectedDepartment, search]);

  const selectedDeptSummary = useMemo(() => {
    if (!selectedDepartment) return null;
    return departmentSummaries.find((d) => d.department === selectedDepartment) || null;
  }, [departmentSummaries, selectedDepartment]);

  const exportCSV = (data, filename) => {
    if (!data?.length) return;
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map((r) =>
      Object.values(r)
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([headers + "\n" + rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  // Subpoints Configuration (Only Expense Claims)
  const subpoints = [
    {
      id: "expense-claims",
      title: "Expense Claims",
      subtitle: "Department-wise staff claims",
      icon: ReceiptPercentIcon,
      count: expenses.length
    }
  ];

  return (
    <div className="smarthr-page-layout flex flex-col lg:flex-row items-start gap-4">
      {/* LEFT COLUMN: MODULE OPERATIONS MENU */}
      <div className="w-full lg:w-56 xl:w-60 shrink-0 space-y-1.5 lg:sticky lg:top-[84px]">
        <div className="smarthr-card bg-white rounded-[5px] p-3 border border-slate-200/90 shadow-sm space-y-2">
          <div className="border-b border-slate-100 pb-1.5 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              04 EXPENSE SUITE
            </span>
            <p className="text-xs font-bold text-slate-800">Module Operations</p>
          </div>

          <div className="space-y-1">
            {subpoints.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSubChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[5px] text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-[#F26522] text-white font-bold shadow-md shadow-[#F26522]/20 ring-1 ring-[#F26522]"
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
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center ${
                          isActive ? "bg-white text-[#F26522] font-black shadow-2xs" : "bg-slate-100 text-slate-600 border border-slate-200/80"
                        }`}
                      >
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
        <div className="smarthr-card bg-white px-5 py-4 rounded-[5px] border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Expense Management
            </span>
            <h1 className="text-xl font-bold text-[#202C4B] tracking-tight">
              {selectedDepartment ? `${selectedDepartment} — Employee Claims` : "Expense Claims (Department-Wise)"}
            </h1>
            <p className="text-[11px] text-slate-500">
              {selectedDepartment
                ? `Detailed breakdown of expense items submitted by employees in ${selectedDepartment}.`
                : "Click any department below to view employee-wise expense items and claim details."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowExpenseModal(true)}
              className="px-3.5 py-2 bg-[#F26522] hover:bg-[#E05615] text-white rounded-[5px] text-xs font-bold cursor-pointer shadow-md shadow-[#F26522]/20"
            >
              + New Expense Claim
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-[#EDEDED] rounded-[5px] hover:bg-[#F8F9FA] text-slate-600 cursor-pointer"
              title="Refresh Data"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="smarthr-kpi-card p-4 flex items-start gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-10 h-10">
              <ReceiptPercentIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Claims</span>
              <div className="text-lg font-black text-slate-900 mt-0.5 leading-tight">{expenses.length}</div>
              <div className="text-[11px] text-blue-600 font-bold">
                ₹{expenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0).toLocaleString("en-IN")} submitted
              </div>
            </div>
          </div>
          <div className="smarthr-kpi-card p-4 flex items-start gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-10 h-10">
              <BuildingOffice2Icon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Departments</span>
              <div className="text-lg font-black text-purple-600 mt-0.5 leading-tight">{departmentSummaries.length}</div>
              <div className="text-[11px] text-purple-600 font-semibold">Active cost centers</div>
            </div>
          </div>
          <div className="smarthr-kpi-card p-4 flex items-start gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-10 h-10">
              <ClockIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending Approvals</span>
              <div className="text-lg font-black text-amber-600 mt-0.5 leading-tight">{pendingApprovals.length}</div>
              <div className="text-[11px] text-amber-600 font-semibold">Awaiting verification</div>
            </div>
          </div>
          <div className="smarthr-kpi-card p-4 flex items-start gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-10 h-10">
              <CheckCircleIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Approved Claims</span>
              <div className="text-lg font-black text-emerald-600 mt-0.5 leading-tight">{approvedClaims.length}</div>
              <div className="text-[11px] text-emerald-600 font-semibold">Certified for payment</div>
            </div>
          </div>
        </div>

        {/* EXPENSE CLAIMS CARD */}
        <div className="smarthr-card bg-white rounded-[5px] border border-slate-200/90 shadow-sm overflow-hidden">
          {/* Toolbar */}
          <div className="px-4 py-3 border-b border-[#EDEDED] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              {selectedDepartment && (
                <button
                  onClick={() => {
                    setSelectedDepartment(null);
                    setSearch("");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] bg-[#F8F9FA] hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer shrink-0"
                >
                  <ArrowLeftIcon className="w-3.5 h-3.5" />
                  <span>All Departments</span>
                </button>
              )}

              <div className="relative flex-1 max-w-sm">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder={
                    selectedDepartment
                      ? `Search ${selectedDepartment} by employee or item...`
                      : "Search department, employee, or item..."
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-[#F8F9FA] border border-[#EDEDED] rounded-[5px] text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedDeptSummary && (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-blue-50 text-blue-700 border border-blue-100">
                  {selectedDeptSummary.claimsCount} Claims • ₹{selectedDeptSummary.totalAmount.toLocaleString("en-IN")}
                </span>
              )}
              <button
                onClick={() =>
                  exportCSV(
                    selectedDepartment ? selectedDeptClaims : expenses,
                    selectedDepartment ? `Expense_${selectedDepartment}` : "Expense_Claims_All"
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[#EDEDED] rounded-[5px] text-xs font-semibold text-slate-600 hover:bg-[#F8F9FA] cursor-pointer"
              >
                <ArrowDownTrayIcon className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* LEVEL 1: DEPARTMENT-WISE LISTING */}
          {!selectedDepartment ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Employees</th>
                    <th className="py-2 px-3">Claims</th>
                    <th className="py-2 px-3">Status Breakdown</th>
                    <th className="py-2 px-3">Total Amount</th>
                    <th className="py-2 px-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredDepartments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">
                        No department expense claims found.
                      </td>
                    </tr>
                  ) : (
                    filteredDepartments.map((dept) => (
                      <tr
                        key={dept.department}
                        onClick={() => {
                          setSelectedDepartment(dept.department);
                          setSearch("");
                        }}
                        className="hover:bg-blue-50/40 transition cursor-pointer group"
                      >
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                              <BuildingOffice2Icon className="w-4 h-4" />
                            </div>
                            <span className="font-bold text-slate-900 group-hover:text-blue-700 transition">
                              {dept.department}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <UsersIcon className="w-3.5 h-3.5 text-slate-400" />
                            <span>{dept.employeesCount} Staff</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[220px]">
                            {dept.employeePreview}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200/80">
                            {dept.claimsCount} Claims
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {dept.approvedCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {dept.approvedCount} Approved
                              </span>
                            )}
                            {dept.pendingCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                {dept.pendingCount} Pending
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3 font-black text-slate-900 font-mono">
                          ₹{dept.totalAmount.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white font-bold text-[11px] transition">
                            <span>View Claims</span>
                            <ChevronRightIcon className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            /* LEVEL 2: EMPLOYEE-WISE CLAIMS FOR CLICKED DEPARTMENT */
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Claim ID</th>
                    <th className="py-2 px-3">Expense Item & Details</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Amount</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {selectedDeptClaims.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="p-8 text-center text-slate-400">
                        No matching expense claims found in {selectedDepartment}.
                      </td>
                    </tr>
                  ) : (
                    selectedDeptClaims.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-900">{getEmpName(exp)}</div>
                          {getEmpId(exp) && (
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5">{getEmpId(exp)}</div>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-blue-700">{getClaimCode(exp)}</td>
                        <td className="py-2 px-3 max-w-xs">
                          <div className="font-bold text-slate-800">{getItemTitle(exp)}</div>
                          {exp.description && exp.description !== getItemTitle(exp) && (
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">{exp.description}</div>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{exp.category || "General"}</td>
                        <td className="py-2 px-3 text-slate-500">
                          {formatDate(exp.expense_date || exp.claim_date || exp.submitted_date || exp.date || exp.created_at)}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900 font-mono">
                          ₹{parseFloat(exp.amount || 0).toLocaleString("en-IN")}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                (exp.status || "Pending").toLowerCase() === "approved"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : (exp.status || "").toLowerCase() === "rejected"
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                            >
                              {exp.status || "Pending"}
                            </span>
                            {exp.reimbursement_status && exp.reimbursement_status !== exp.status && (
                              <span className="text-[10px] text-slate-400 font-semibold">
                                {exp.reimbursement_status}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedItem(exp);
                              setShowApprovalModal(true);
                            }}
                            className="px-2.5 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg font-bold text-[11px] cursor-pointer"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: ADD EXPENSE CLAIM */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">File New Expense Claim</h3>
              <button onClick={() => setShowExpenseModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Patel"
                    value={expenseForm.employee_name}
                    onChange={(e) => setExpenseForm({ ...expenseForm, employee_name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Information Technology"
                    value={expenseForm.department}
                    onChange={(e) => setExpenseForm({ ...expenseForm, department: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Code</label>
                  <input
                    type="text"
                    placeholder="e.g. EMP-104"
                    value={expenseForm.emp_id}
                    onChange={(e) => setExpenseForm({ ...expenseForm, emp_id: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="Travel & Transport">Travel & Transport</option>
                    <option value="Food & Meals">Food & Meals</option>
                    <option value="Office Supplies & Stationery">Office Supplies</option>
                    <option value="Internet & Telephone">Internet & Telecom</option>
                    <option value="Software & Cloud Subscriptions">Software & SaaS</option>
                    <option value="Miscellaneous">Miscellaneous</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expense Item / Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Client Transit / Keyboard"
                    value={expenseForm.expense_name}
                    onChange={(e) => setExpenseForm({ ...expenseForm, expense_name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="e.g. 2450.00"
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expense Date</label>
                <input
                  type="date"
                  required
                  value={expenseForm.date}
                  onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description / Business Purpose</label>
                <textarea
                  rows="2"
                  placeholder="State details of expenditure..."
                  value={expenseForm.description}
                  onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowExpenseModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Submit Claim</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: APPROVE/REJECT EXPENSE */}
      {showApprovalModal && selectedItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Review Expense Claim</h3>
              <button onClick={() => setShowApprovalModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <div className="p-3 bg-slate-50 rounded-2xl space-y-1 text-xs">
              <div><span className="font-semibold text-slate-500">Department:</span> <span className="font-bold text-blue-700">{getDeptName(selectedItem)}</span></div>
              <div><span className="font-semibold text-slate-500">Employee:</span> <span className="font-bold text-slate-800">{getEmpName(selectedItem)}</span></div>
              <div><span className="font-semibold text-slate-500">Item:</span> <span className="font-semibold text-slate-800">{getItemTitle(selectedItem)}</span></div>
              <div><span className="font-semibold text-slate-500">Category:</span> <span className="text-slate-700">{selectedItem.category}</span></div>
              <div><span className="font-semibold text-slate-500">Claim Amount:</span> <span className="font-bold text-slate-900">₹{parseFloat(selectedItem.amount || 0).toLocaleString("en-IN")}</span></div>
              <div><span className="font-semibold text-slate-500">Description:</span> <span className="text-slate-700">{selectedItem.description || "—"}</span></div>
            </div>
            <form onSubmit={handleApproveExpense} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Decision</label>
                <select
                  value={approvalForm.action}
                  onChange={(e) => setApprovalForm({ ...approvalForm, action: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="approve">Approve Claim</option>
                  <option value="reject">Reject Claim</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Verification Remarks</label>
                <textarea
                  rows="2"
                  placeholder="Verification notes or rejection reason..."
                  value={approvalForm.remarks}
                  onChange={(e) => setApprovalForm({ ...approvalForm, remarks: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowApprovalModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className={`px-4 py-2 text-white rounded-xl font-bold cursor-pointer ${approvalForm.action === "approve" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"}`}>
                  Confirm Decision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
