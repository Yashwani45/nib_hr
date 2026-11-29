import React, { useState, useEffect, useMemo } from "react";
import {
  ReceiptPercentIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  PlusIcon,
  FunnelIcon,
  CurrencyRupeeIcon,
  BuildingLibraryIcon,
  ArrowDownTrayIcon,
  DocumentCheckIcon,
  ShieldCheckIcon,
  TagIcon
} from "@heroicons/react/24/outline";
import { fetchFinanceEndpoint, postFinanceEndpoint } from "../../services/hrApi";

export default function FinanceExpense({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "expense-claims");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Data states
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [reimbursements, setReimbursements] = useState([]);

  // Modal states
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showDisburseModal, setShowDisburseModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  // Forms
  const [expenseForm, setExpenseForm] = useState({
    employee_name: "",
    emp_id: "",
    category: "Travel & Fuel",
    amount: "",
    date: new Date().toISOString().split("T")[0],
    description: "",
    receipt_ref: ""
  });

  const [categoryForm, setCategoryForm] = useState({
    name: "",
    code: "",
    monthly_budget: ""
  });

  const [approvalForm, setApprovalForm] = useState({
    action: "approve",
    remarks: ""
  });

  const [disburseForm, setDisburseForm] = useState({
    payment_mode: "NEFT",
    transaction_ref: "",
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
      const [expRes, catRes, rmbRes] = await Promise.allSettled([
        fetchFinanceEndpoint("expenses"),
        fetchFinanceEndpoint("expenses/categories"),
        fetchFinanceEndpoint("reimbursements")
      ]);

      if (expRes.status === "fulfilled" && Array.isArray(expRes.value?.data)) {
        setExpenses(expRes.value.data);
      }
      if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
        setCategories(catRes.value.data);
      }
      if (rmbRes.status === "fulfilled" && Array.isArray(rmbRes.value?.data || rmbRes.value)) {
        setReimbursements(rmbRes.value.data || rmbRes.value || []);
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

  // Form Handlers
  const handleSaveExpense = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("expenses", expenseForm);
      onShowToast?.("Expense claim submitted to database successfully!", "success");
      setShowExpenseModal(false);
      setExpenseForm({
        employee_name: "",
        emp_id: "",
        category: "Travel & Fuel",
        amount: "",
        date: new Date().toISOString().split("T")[0],
        description: "",
        receipt_ref: ""
      });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to submit expense.", "error");
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("expenses/categories", categoryForm);
      onShowToast?.("Expense category created in database successfully!", "success");
      setShowCategoryModal(false);
      setCategoryForm({ name: "", code: "", monthly_budget: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to create category.", "error");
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
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to process expense approval.", "error");
    }
  };

  const handleDisburseReimbursement = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      await postFinanceEndpoint(`reimbursements/${selectedItem.id}/pay`, disburseForm);
      onShowToast?.("Reimbursement disbursed successfully via NEFT batch!", "success");
      setShowDisburseModal(false);
      setSelectedItem(null);
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to disburse reimbursement.", "error");
    }
  };

  // Filtered Lists
  const pendingApprovals = useMemo(() => {
    return expenses.filter(e => (e.status || "").toLowerCase() === "pending" || !e.status);
  }, [expenses]);

  const approvedClaims = useMemo(() => {
    return expenses.filter(e => (e.status || "").toLowerCase() === "approved");
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return expenses;
    return expenses.filter(e =>
      String(e.employee_name || "").toLowerCase().includes(q) ||
      String(e.claim_code || e.id || "").toLowerCase().includes(q) ||
      String(e.category || "").toLowerCase().includes(q)
    );
  }, [expenses, search]);

  const exportCSV = (data, filename) => {
    if (!data?.length) return;
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map(r => Object.values(r).map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
    const blob = new Blob([headers + "\n" + rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  // Subpoints Configuration
  const subpoints = [
    {
      id: "expense-claims",
      title: "Expense Claims",
      subtitle: "Employee expense claims",
      icon: ReceiptPercentIcon,
      count: expenses.length
    },
    {
      id: "categories",
      title: "Categories",
      subtitle: "Budgets & policy ledger",
      icon: TagIcon,
      count: categories.length
    },
    {
      id: "approvals",
      title: "Approvals",
      subtitle: "Claims review & sanction",
      icon: DocumentCheckIcon,
      count: pendingApprovals.length
    },
    {
      id: "reimbursements",
      title: "Reimbursements",
      subtitle: "Disbursement batch payout",
      icon: BuildingLibraryIcon,
      count: reimbursements.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* ============================================================== */}
      {/* LEFT COLUMN: MODULE OPERATIONS MENU */}
      {/* ============================================================== */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              EXPENSE SUITE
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

      {/* ============================================================== */}
      {/* RIGHT COLUMN: WORKBENCH */}
      {/* ============================================================== */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Top Header & Action */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Expense Management
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live expense vouchers, category policies, manager approvals, and bank reimbursements.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "expense-claims" && (
              <button
                onClick={() => setShowExpenseModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + New Expense Claim
              </button>
            )}
            {currentView === "categories" && (
              <button
                onClick={() => setShowCategoryModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Category
              </button>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Data"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Claims</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{expenses.length}</div>
            <div className="text-[11px] text-blue-600 font-bold mt-1">₹{expenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0).toLocaleString()} submitted</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Pending Approvals</span>
            <div className="text-2xl font-black text-amber-600 mt-1">{pendingApprovals.length}</div>
            <div className="text-[11px] text-amber-600 font-semibold mt-1">Awaiting verification</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Approved Claims</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">{approvedClaims.length}</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">Certified for payment</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Categories</span>
            <div className="text-2xl font-black text-purple-600 mt-1">{categories.length}</div>
            <div className="text-[11px] text-purple-600 font-semibold mt-1">Budgets monitored</div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* SUBVIEW 1: EXPENSE CLAIMS */}
        {/* ============================================================== */}
        {currentView === "expense-claims" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search claims by staff or category..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportCSV(filteredExpenses, "Expense_Claims")}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowDownTrayIcon className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Claim ID</th>
                    <th className="p-3.5">Employee</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Date</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="p-8 text-center text-slate-400">
                        No expense claims recorded in database.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{exp.claim_code || `EXP-${String(exp.id).slice(0, 6)}`}</td>
                        <td className="p-3.5 font-semibold text-slate-800">{exp.employee_name || exp.empName}</td>
                        <td className="p-3.5 text-slate-600">{exp.category || "General"}</td>
                        <td className="p-3.5 text-slate-500">{exp.date || exp.expense_date || "—"}</td>
                        <td className="p-3.5 font-bold text-slate-900">₹{parseFloat(exp.amount || 0).toLocaleString()}</td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            (exp.status || "Pending").toLowerCase() === "approved"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : (exp.status || "").toLowerCase() === "rejected"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}>
                            {exp.status || "Pending"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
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
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 2: CATEGORIES */}
        {/* ============================================================== */}
        {currentView === "categories" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Expense Categories & Budget Limits</h3>
              <button
                onClick={() => setShowCategoryModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + New Category
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Category Name</th>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Monthly Budget</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {categories.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="p-8 text-center text-slate-400">No categories found in database.</td>
                    </tr>
                  ) : (
                    categories.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{c.name}</td>
                        <td className="p-3.5 text-slate-600">{c.code || "—"}</td>
                        <td className="p-3.5 font-bold text-slate-900">₹{parseFloat(c.monthly_budget || 0).toLocaleString()}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 3: APPROVALS */}
        {/* ============================================================== */}
        {currentView === "approvals" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Pending Claims Review ({pendingApprovals.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Employee</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Date</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Description</th>
                    <th className="p-3.5 text-right">Review Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {pendingApprovals.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-emerald-600 font-bold">
                        All expense claims have been processed! No pending items.
                      </td>
                    </tr>
                  ) : (
                    pendingApprovals.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{p.employee_name}</td>
                        <td className="p-3.5 text-slate-600">{p.category}</td>
                        <td className="p-3.5 text-slate-500">{p.date || "—"}</td>
                        <td className="p-3.5 font-bold text-slate-900">₹{parseFloat(p.amount || 0).toLocaleString()}</td>
                        <td className="p-3.5 text-slate-600 max-w-xs truncate">{p.description || "—"}</td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedItem(p);
                              setShowApprovalModal(true);
                            }}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                          >
                            Sanction Claim
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 4: REIMBURSEMENTS */}
        {/* ============================================================== */}
        {currentView === "reimbursements" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Verified Reimbursements Ledger</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Employee</th>
                    <th className="p-3.5">Claim ID</th>
                    <th className="p-3.5">Approved Amount</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Payout Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {reimbursements.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="p-8 text-center text-slate-400">No reimbursement payouts recorded.</td>
                    </tr>
                  ) : (
                    reimbursements.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{r.employee_name}</td>
                        <td className="p-3.5 text-slate-600">{r.claim_code || `RMB-${String(r.id).slice(0, 6)}`}</td>
                        <td className="p-3.5 font-bold text-emerald-600">₹{parseFloat(r.amount || 0).toLocaleString()}</td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            (r.status || "").toLowerCase() === "paid"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-blue-50 text-blue-700 border border-blue-200"
                          }`}>
                            {r.status || "Ready for Payout"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          {(r.status || "").toLowerCase() !== "paid" && (
                            <button
                              onClick={() => {
                                setSelectedItem(r);
                                setShowDisburseModal(true);
                              }}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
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
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: ADD EXPENSE CLAIM */}
      {/* ============================================================== */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">File New Expense Claim</h3>
              <button onClick={() => setShowExpenseModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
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
                    <option value="Travel & Fuel">Travel & Fuel</option>
                    <option value="Client Meals & Entertainment">Client Meals</option>
                    <option value="Office Supplies & Stationery">Office Supplies</option>
                    <option value="Internet & Telephone">Internet & Telecom</option>
                    <option value="Software & Cloud Subscriptions">Software & SaaS</option>
                    <option value="Miscellaneous">Miscellaneous</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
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
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description / Business Purpose</label>
                <textarea
                  rows="2"
                  placeholder="State reason for expenditure..."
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

      {/* ============================================================== */}
      {/* MODAL 2: ADD CATEGORY */}
      {/* ============================================================== */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Expense Category</h3>
              <button onClick={() => setShowCategoryModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveCategory} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Travel & Lodging"
                  value={categoryForm.name}
                  onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category Code</label>
                <input
                  type="text"
                  placeholder="e.g. CAT-TRV"
                  value={categoryForm.code}
                  onChange={(e) => setCategoryForm({ ...categoryForm, code: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Monthly Budget (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 150000"
                  value={categoryForm.monthly_budget}
                  onChange={(e) => setCategoryForm({ ...categoryForm, monthly_budget: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowCategoryModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Create Category</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: APPROVE/REJECT EXPENSE */}
      {/* ============================================================== */}
      {showApprovalModal && selectedItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Review Expense Claim</h3>
              <button onClick={() => setShowApprovalModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <div className="p-3 bg-slate-50 rounded-2xl space-y-1 text-xs">
              <div><span className="font-semibold text-slate-500">Employee:</span> <span className="font-bold text-slate-800">{selectedItem.employee_name}</span></div>
              <div><span className="font-semibold text-slate-500">Category:</span> <span className="text-slate-700">{selectedItem.category}</span></div>
              <div><span className="font-semibold text-slate-500">Claim Amount:</span> <span className="font-bold text-slate-900">₹{parseFloat(selectedItem.amount || 0).toLocaleString()}</span></div>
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

      {/* ============================================================== */}
      {/* MODAL 4: DISBURSE REIMBURSEMENT */}
      {/* ============================================================== */}
      {showDisburseModal && selectedItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Disburse Reimbursement</h3>
              <button onClick={() => setShowDisburseModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <div className="p-3 bg-slate-50 rounded-2xl space-y-1 text-xs">
              <div><span className="font-semibold text-slate-500">Payee:</span> <span className="font-bold text-slate-800">{selectedItem.employee_name}</span></div>
              <div><span className="font-semibold text-slate-500">Disbursement Amount:</span> <span className="font-bold text-emerald-600">₹{parseFloat(selectedItem.amount || 0).toLocaleString()}</span></div>
            </div>
            <form onSubmit={handleDisburseReimbursement} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={disburseForm.payment_mode}
                  onChange={(e) => setDisburseForm({ ...disburseForm, payment_mode: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="NEFT">NEFT Direct Bank Transfer</option>
                  <option value="IMPS">IMPS Immediate Payment</option>
                  <option value="RTGS">RTGS Real-Time Payout</option>
                  <option value="Cheque">Corporate Cheque</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Transaction UTR / Ref</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. UTR-HDFC-99210293"
                  value={disburseForm.transaction_ref}
                  onChange={(e) => setDisburseForm({ ...disburseForm, transaction_ref: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowDisburseModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer">
                  Authorize & Disburse
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
