import React, { useState, useEffect, useMemo } from "react";
import {
  DocumentCheckIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  ReceiptPercentIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  ShieldCheckIcon,
  UserIcon,
  CalendarDaysIcon,
  CurrencyRupeeIcon
} from "@heroicons/react/24/outline";
import {
  fetchHrLeaves,
  approveHrLeave,
  rejectHrLeave,
  fetchHrExpenses,
  approveHrExpense,
  rejectHrExpense
} from "../../services/hrApi";

export default function HrLeaveApprovalsModule({ subTab, onNavigate, onShowToast }) {
  // Normalize subTab to one of the 5 subpoints
  const getInitialView = (tab) => {
    switch (tab) {
      case "pending-leaves":
      case "leave-approvals":
        return "pending-leaves";
      case "approved-leaves":
        return "approved-leaves";
      case "rejected-leaves":
        return "rejected-leaves";
      case "expense-approvals":
        return "expense-approvals";
      case "all-leaves":
      default:
        return "all-leaves";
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

  const [leaves, setLeaves] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Approval Modal State
  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("leave"); // 'leave' or 'expense'
  const [modalAction, setModalAction] = useState("approve"); // 'approve' or 'reject'
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Load Leaves
  const loadLeaves = async () => {
    try {
      setLoading(true);
      const res = await fetchHrLeaves({ search });
      if (res?.success) {
        setLeaves(res.data || []);
      }
    } catch (e) {
      onShowToast?.(e.message || "Failed to load leave records.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Load Expenses
  const loadExpenses = async () => {
    try {
      setLoading(true);
      const res = await fetchHrExpenses({ search });
      if (res?.success) {
        setExpenses(res.data || []);
      }
    } catch (e) {
      onShowToast?.(e.message || "Failed to load expense claims.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaves();
    loadExpenses();
  }, []);

  // Filtered leaves according to active subpoint
  const displayedLeaves = useMemo(() => {
    let base = Array.isArray(leaves) ? leaves : [];
    if (currentView === "pending-leaves") {
      base = base.filter((l) => (l.status || "Pending").toLowerCase().includes("pending"));
    } else if (currentView === "approved-leaves") {
      base = base.filter((l) => {
        const s = (l.status || "").toLowerCase();
        return s === "approved" || s === "final approved";
      });
    } else if (currentView === "rejected-leaves") {
      base = base.filter((l) => (l.status || "").toLowerCase().includes("rejected"));
    }

    const q = String(search || "").toLowerCase().trim();
    if (!q) return base;

    return base.filter((l) => {
      const name = String(l?.employee_name || l?.empName || "").toLowerCase();
      const code = String(l?.employeeCode || l?.employeeId || l?.id || "").toLowerCase();
      const type = String(l?.leave_type || l?.leaveType || "").toLowerCase();
      return name.includes(q) || code.includes(q) || type.includes(q);
    });
  }, [leaves, currentView, search]);

  // Filtered expenses
  const displayedExpenses = useMemo(() => {
    const base = Array.isArray(expenses) ? expenses : [];
    const q = String(search || "").toLowerCase().trim();
    if (!q) return base;
    return base.filter((exp) => {
      const name = String(exp?.employee_name || "").toLowerCase();
      const cat = String(exp?.category || exp?.expenseCategory || "").toLowerCase();
      const desc = String(exp?.description || exp?.expense_name || "").toLowerCase();
      const num = String(exp?.claim_number || exp?.id || "").toLowerCase();
      return name.includes(q) || cat.includes(q) || desc.includes(q) || num.includes(q);
    });
  }, [expenses, search]);

  // Counts for Badges & KPI Stats
  const pendingLeavesCount = useMemo(() => {
    return leaves.filter((l) => (l.status || "Pending").toLowerCase().includes("pending")).length;
  }, [leaves]);

  const approvedLeavesCount = useMemo(() => {
    return leaves.filter((l) => {
      const s = (l.status || "").toLowerCase();
      return s === "approved" || s === "final approved";
    }).length;
  }, [leaves]);

  const rejectedLeavesCount = useMemo(() => {
    return leaves.filter((l) => (l.status || "").toLowerCase().includes("rejected")).length;
  }, [leaves]);

  const totalExpenseAmount = useMemo(() => {
    return expenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
  }, [expenses]);

  // Execute Action
  const handleConfirmAction = async () => {
    if (!selectedItem) return;
    try {
      setSubmitting(true);
      if (modalType === "leave") {
        if (modalAction === "approve") {
          await approveHrLeave(selectedItem.id, { remarks });
          onShowToast?.("Leave request approved successfully!", "success");
        } else {
          await rejectHrLeave(selectedItem.id, { remarks });
          onShowToast?.("Leave request rejected.", "info");
        }
        loadLeaves();
      } else {
        if (modalAction === "approve") {
          await approveHrExpense(selectedItem.id, { remarks });
          onShowToast?.("Expense claim approved and certified for Accounts!", "success");
        } else {
          await rejectHrExpense(selectedItem.id, { remarks });
          onShowToast?.("Expense claim rejected.", "info");
        }
        loadExpenses();
      }
      setIsModalOpen(false);
    } catch (err) {
      onShowToast?.(err.message || "Action failed.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Subpoints Configuration
  const subpoints = [
    {
      id: "all-leaves",
      title: "All Leaves",
      subtitle: "Master leave applications roster",
      icon: DocumentCheckIcon,
      count: leaves.length
    },
    {
      id: "pending-leaves",
      title: "Pending Approvals",
      subtitle: "Awaiting HR review & decision",
      icon: ClockIcon,
      count: pendingLeavesCount
    },
    {
      id: "approved-leaves",
      title: "Approved Leaves",
      subtitle: "Sanctioned staff leaves",
      icon: CheckCircleIcon,
      count: approvedLeavesCount
    },
    {
      id: "rejected-leaves",
      title: "Rejected Leaves",
      subtitle: "Declined leave applications",
      icon: XCircleIcon,
      count: rejectedLeavesCount
    },
    {
      id: "expense-approvals",
      title: "Expense Claims",
      subtitle: "Reimbursements & vouchers",
      icon: ReceiptPercentIcon,
      count: expenses.length
    }
  ];

  return (
    <div className="smarthr-page-layout flex flex-col lg:flex-row items-start gap-4">
      {/* ------------------------------------------------------------ */}
      {/* LEFT VERTICAL SUBPOINTS MENU (LEAVE SUITE) */}
      {/* ------------------------------------------------------------ */}
      <div className="smarthr-card w-full lg:w-64 xl:w-68 bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm shrink-0 space-y-2.5 lg:sticky lg:top-[84px]">
        <div className="border-b border-slate-100 pb-2 px-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
            LEAVE SUITE
          </span>
          <p className="text-xs font-bold text-slate-800">Module Operations</p>
        </div>

        <div className="space-y-1">
          {subpoints.map((sp) => {
            const Icon = sp.icon;
            const isActive = currentView === sp.id;
            return (
              <button
                key={sp.id}
                onClick={() => handleViewChange(sp.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-left transition-all duration-150 cursor-pointer ${
                  isActive
                    ? "bg-[#F26522] text-white font-bold shadow-md shadow-[#F26522]/20 ring-1 ring-[#F26522]"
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
                    <span className={`block text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                      {sp.title}
                    </span>
                    <span className={`block text-[10px] truncate leading-tight mt-0.5 ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                      {sp.subtitle}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                  {sp.count !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold min-w-[20px] text-center ${
                        isActive ? "bg-white text-[#F26522] font-black shadow-2xs" : "bg-slate-100 text-slate-600 border border-slate-200/80"
                      }`}
                    >
                      {sp.count}
                    </span>
                  )}
                  <ChevronRightIcon className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-300"}`} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------------------ */}
      {/* RIGHT WORKBENCH CONTENT AREA */}
      {/* ------------------------------------------------------------ */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* 4 Pastel KPI Summary Stat Cards */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* Card 1: Sky Blue */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-10 h-10">
              <DocumentCheckIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                TOTAL LEAVES
              </span>
              <span className="text-sm font-black text-slate-900">{leaves.length} Requests</span>
            </div>
          </div>

          {/* Card 2: Soft Purple */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-10 h-10">
              <ClockIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                PENDING REVIEW
              </span>
              <span className="text-sm font-black text-amber-700">{pendingLeavesCount} Pending</span>
            </div>
          </div>

          {/* Card 3: Warm Amber */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-10 h-10">
              <CheckCircleIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                SANCTIONED
              </span>
              <span className="text-sm font-black text-slate-900">{approvedLeavesCount} Approved</span>
            </div>
          </div>

          {/* Card 4: Mint Green */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-10 h-10">
              <ReceiptPercentIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                EXPENSE CLAIMS
              </span>
              <span className="text-sm font-black text-slate-900">₹{totalExpenseAmount.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* LEAVES TABLE (All / Pending / Approved / Rejected) */}
        {/* ============================================================== */}
        {currentView !== "expense-approvals" ? (
          <div className="smarthr-card bg-white p-5 border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#EDEDED] pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <DocumentCheckIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    {currentView === "pending-leaves"
                      ? "Pending Leave Approvals"
                      : currentView === "approved-leaves"
                        ? "Approved Leave Records"
                        : currentView === "rejected-leaves"
                          ? "Rejected Leave Requests"
                          : "Leave Management Roster"}
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Review casual, sick, and privilege leave applications with one-click approval & deduction tracking.
                </p>
              </div>

              <button
                onClick={loadLeaves}
                disabled={loading}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
                <span>Refresh Leaves</span>
              </button>
            </div>

            {/* Filter Bar */}
            <div className="relative max-w-lg">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by employee name, ID, or leave type..."
                className="w-full text-xs pl-10 pr-3 py-2.5 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F26522]/20 bg-[#F8F9FA]"
              />
            </div>

            {/* Leaves Table */}
            <div className="overflow-x-auto rounded-md border border-[#EDEDED]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Req ID</th>
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Leave Type</th>
                    <th className="py-3 px-3">From Date</th>
                    <th className="py-3 px-3">To Date</th>
                    <th className="py-3 px-3">Days</th>
                    <th className="py-3 px-3">Reason</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {displayedLeaves.length > 0 ? (
                    displayedLeaves.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                          {l.reqId || l.req_id || String(l.id || "").slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900 block">{l.employee_name || l.empName || "Staff"}</span>
                          <span className="text-[10px] font-mono text-slate-400">{l.employeeCode || l.employeeId || ""}</span>
                        </td>
                        <td className="py-2.5 px-3">{l.department || "General"}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{l.leave_type || l.leaveType || "Casual Leave"}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{l.from_date || l.fromDate || "—"}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{l.to_date || l.toDate || "—"}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{l.total_days || l.totalDays || 1}d</td>
                        <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">{l.reason || "—"}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              ["approved", "final approved"].includes((l.status || "").toLowerCase())
                                ? "bg-emerald-50 text-emerald-700"
                                : (l.status || "").toLowerCase().includes("rejected")
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {l.status || "Pending"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {(l.status || "Pending").toLowerCase().includes("pending") ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => {
                                  setSelectedItem(l);
                                  setModalType("leave");
                                  setModalAction("approve");
                                  setRemarks("Sanctioned by HR Operations");
                                  setIsModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs transition cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedItem(l);
                                  setModalType("leave");
                                  setModalAction("reject");
                                  setRemarks("");
                                  setIsModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400 font-semibold text-[11px]">Reviewed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        {loading ? "Loading leave applications..." : "No leave requests found for this filter."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* ============================================================== */
          /* EXPENSES TABLE */
          /* ============================================================== */
          <div className="smarthr-card bg-white p-5 border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#EDEDED] pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-9 h-9 rounded-[5px] bg-[#EBF4FF] text-[#1B84FF] flex items-center justify-center shrink-0">
                    <ReceiptPercentIcon className="w-5 h-5" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Expense Claims & Reimbursement Approvals
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Audit travel, conveyance, and medical expense claim vouchers certified for accounts disbursement.
                </p>
              </div>

              <button
                onClick={loadExpenses}
                disabled={loading}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-[5px] border border-[#EDEDED] bg-white hover:bg-[#F8F9FA] text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
                <span>Refresh Claims</span>
              </button>
            </div>

            {/* Filter Bar */}
            <div className="relative max-w-lg">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by staff, category, or description..."
                className="w-full text-xs pl-10 pr-3 py-2.5 rounded-[5px] border border-[#EDEDED] focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-[#F8F9FA]"
              />
            </div>

            {/* Expense Table */}
            <div className="overflow-x-auto rounded-[5px] border border-[#EDEDED]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Claim ID</th>
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Expense Date</th>
                    <th className="py-3 px-3">Amount (₹)</th>
                    <th className="py-3 px-3">Description</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {displayedExpenses.length > 0 ? (
                    displayedExpenses.map((exp) => {
                      const expStatus = exp.approval_status || exp.status || "Pending";
                      const isExpPending = expStatus.toLowerCase() === "pending";
                      return (
                      <tr key={exp.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                          {exp.claim_number || String(exp.id || "").slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{exp.employee_name || "Staff"}</td>
                        <td className="py-2.5 px-3">{exp.category || exp.expenseCategory || "Travel"}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">{exp.expense_date || String(exp.created_at || "").slice(0, 10)}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">₹{Number(exp.amount || 0).toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate">{exp.expense_name || exp.description || "—"}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              expStatus.toLowerCase() === "approved"
                                ? "bg-emerald-50 text-emerald-700"
                                : expStatus.toLowerCase() === "rejected"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {expStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {isExpPending ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => {
                                  setSelectedItem(exp);
                                  setModalType("expense");
                                  setModalAction("approve");
                                  setRemarks("Approved based on submitted invoices.");
                                  setIsModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-[5px] bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs transition cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedItem(exp);
                                  setModalType("expense");
                                  setModalAction("reject");
                                  setRemarks("");
                                  setIsModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-[5px] bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs transition cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400 font-semibold text-[11px]">Reviewed</span>
                          )}
                        </td>
                      </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {loading ? "Loading expense claims..." : "No expense claims found."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Confirm Action (Approve / Reject) */}
      {isModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <h3 className="text-sm font-bold text-slate-900">
              {modalAction === "approve" ? "Approve" : "Reject"} {modalType === "leave" ? "Leave Request" : "Expense Claim"}
            </h3>
            <p className="text-xs text-slate-500">
              {modalType === "leave"
                ? `Requested by ${selectedItem.employee_name || selectedItem.empName} (${selectedItem.total_days || selectedItem.totalDays || 1} day/s)`
                : `Claim by ${selectedItem.employee_name} (₹${Number(selectedItem.amount || 0).toLocaleString()})`}
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks / Note</label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Add comments..."
                rows={3}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={submitting}
                className={`px-4 py-1.5 rounded-xl text-white text-xs font-bold transition cursor-pointer ${
                  modalAction === "approve" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {submitting ? "Processing..." : `Confirm ${modalAction === "approve" ? "Approval" : "Rejection"}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
