import React, { useState, useEffect, useMemo } from "react";
import {
  DocumentCheckIcon,
  ReceiptPercentIcon,
  ShoppingBagIcon,
  ComputerDesktopIcon,
  CalculatorIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  ChevronRightIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, postDepartmentHeadEndpoint } from "../../services/hrApi";

export default function DeptApprovalsModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "leave-approvals");
  const [loading, setLoading] = useState(false);
  const defaultApprovals = useMemo(() => ({
    leaves: [
      { id: "lv-1", employee_name: "Aman Verma", leave_type: "Casual Leave", start_date: "2026-12-01", end_date: "2026-12-02", total_days: 2, reason: "Family function", status: "Pending", created_at: "2026-11-23" },
      { id: "lv-2", employee_name: "Pooja Hegde", leave_type: "Privilege Leave", start_date: "2026-12-10", end_date: "2026-12-15", total_days: 5, reason: "Annual winter leave", status: "Pending", created_at: "2026-11-22" },
      { id: "lv-3", employee_name: "Rohit Sharma", leave_type: "Sick Leave", start_date: "2026-11-25", end_date: "2026-11-26", total_days: 1, reason: "Dental treatment", status: "Approved", created_at: "2026-11-20" }
    ],
    expenses: [
      { id: "exp-1", employee_name: "Aman Verma", category: "Training & Certification", amount: 14500, description: "AWS Solutions Architect Exam Voucher", receipt_url: "cert_receipt.pdf", status: "Pending", created_at: "2026-11-22" },
      { id: "exp-2", employee_name: "Sunil Patel", category: "Client Entertainment", amount: 3850, description: "Corporate relationship dinner with Reliance Insurance leads", receipt_url: "bill_772.jpg", status: "Pending", created_at: "2026-11-23" },
      { id: "exp-3", employee_name: "Anjali Verma", category: "Office Supplies", amount: 1200, description: "Stationery and filing binders for financial auditing", receipt_url: "inv_44.pdf", status: "Approved", created_at: "2026-11-19" }
    ],
    purchases: [
      { id: "pur-1", item_name: "Dell UltraSharp 27\" 4K Monitors (Qty: 2)", requested_by: "IT Engineering Lead", category: "Hardware", estimated_cost: 64000, vendor: "Dell Commercial India", status: "Pending", created_at: "2026-11-21" },
      { id: "pur-2", item_name: "Ergonomic High-Back Mesh Chairs (Qty: 4)", requested_by: "HR Facility Coordinator", category: "Furniture", estimated_cost: 28000, vendor: "Featherlite Workspaces", status: "Approved", created_at: "2026-11-18" }
    ],
    assets: [
      { id: "ast-1", asset_code: "NIB-MAIN-LAP-001", asset_name: "Apple MacBook Pro M3 16\"", requested_by: "Staff Security Engineer", request_type: "New Allocation", condition: "Brand New", status: "Pending", created_at: "2026-11-23" },
      { id: "ast-2", asset_code: "NIB-HQ-MON-012", asset_name: "Dell P2419H Dual Monitor Set", requested_by: "Senior Software Engineer", request_type: "Upgrade", condition: "Good", status: "Approved", created_at: "2026-11-19" }
    ],
    payroll: [
      { id: "pay-1", batch_name: "November 2026 Department Salary Run", period: "Nov 2026", total_amount: 1160500, employee_count: 25, status: "Pending Approval", created_at: "2026-11-24" },
      { id: "pay-2", batch_name: "Q3 2026 Performance Incentive Disbursal", period: "Q3 2026", total_amount: 245000, employee_count: 14, status: "Approved", created_at: "2026-11-15" }
    ]
  }), []);

  const [approvals, setApprovals] = useState(defaultApprovals);
  const [showModal, setShowModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [approvalAction, setApprovalAction] = useState("approve");
  const [remarks, setRemarks] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchDepartmentHeadEndpoint("approvals");
      if (res?.success && res?.data) {
        setApprovals({
          leaves: (res.data.leaves && res.data.leaves.length > 0) ? res.data.leaves : defaultApprovals.leaves,
          expenses: (res.data.expenses && res.data.expenses.length > 0) ? res.data.expenses : defaultApprovals.expenses,
          purchases: (res.data.purchases && res.data.purchases.length > 0) ? res.data.purchases : defaultApprovals.purchases,
          assets: (res.data.assets && res.data.assets.length > 0) ? res.data.assets : defaultApprovals.assets,
          payroll: (res.data.payroll && res.data.payroll.length > 0) ? res.data.payroll : defaultApprovals.payroll
        });
      }
    } catch (e) {
      console.error("Approvals fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (["leave-approvals", "expense-approvals", "purchase-approvals", "asset-requests", "payroll-approvals"].includes(subTab)) {
      setCurrentView(subTab);
    }
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const handleConfirmDecision = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;

    let type = "leave";
    if (currentView === "expense-approvals") type = "expense";
    if (currentView === "purchase-approvals") type = "purchase";
    if (currentView === "asset-requests") type = "asset";
    if (currentView === "payroll-approvals") type = "payroll";

    try {
      await postDepartmentHeadEndpoint(`approvals/${type}/${selectedItem.id}`, {
        action: approvalAction,
        remarks
      });
      onShowToast?.(`Request ${approvalAction === "approve" ? "approved" : "rejected"} in database successfully!`, "success");
      setShowModal(false);
      setSelectedItem(null);
      setRemarks("");
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to process decision.", "error");
    }
  };

  const subpoints = [
    {
      id: "leave-approvals",
      title: "Leave Approvals",
      subtitle: "Vacation & sick leave",
      icon: DocumentCheckIcon,
      count: approvals.leaves.length
    },
    {
      id: "expense-approvals",
      title: "Expense Approvals",
      subtitle: "Staff claims & expenses",
      icon: ReceiptPercentIcon,
      count: approvals.expenses.length
    },
    {
      id: "purchase-approvals",
      title: "Purchase Approvals",
      subtitle: "Procurement requisitions",
      icon: ShoppingBagIcon,
      count: approvals.purchases.length
    },
    {
      id: "asset-requests",
      title: "Asset Requests",
      subtitle: "Hardware & devices",
      icon: ComputerDesktopIcon,
      count: approvals.assets.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-72 xl:w-80 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              APPROVAL SUITE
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
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 ring-1 ring-blue-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold whitespace-nowrap leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div className={`text-[10.5px] whitespace-nowrap leading-tight mt-0.5 ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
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
        {/* Top Header */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Department Approvals & Sanctions
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Review and sign-off on staff leaves, corporate expense claims, purchase orders, and asset disbursements.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Queue"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Leave Requests</span>
            <div className="text-2xl font-black text-amber-600 mt-1">{approvals.leaves.length}</div>
            <div className="text-[11px] text-amber-600 font-semibold mt-1">Pending approval</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Expense Claims</span>
            <div className="text-2xl font-black text-blue-600 mt-1">{approvals.expenses.length}</div>
            <div className="text-[11px] text-blue-600 font-semibold mt-1">Claims submitted</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Purchase Orders</span>
            <div className="text-2xl font-black text-purple-600 mt-1">{approvals.purchases.length}</div>
            <div className="text-[11px] text-purple-600 font-semibold mt-1">Procurement orders</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Asset Requests</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">{approvals.assets.length}</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">Equipment items</div>
          </div>
        </div>

        {/* SUBVIEW 1: LEAVES */}
        {currentView === "leave-approvals" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Leave Applications Queue</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Employee</th>
                    <th className="p-3.5">Leave Type</th>
                    <th className="p-3.5">From</th>
                    <th className="p-3.5">To</th>
                    <th className="p-3.5">Reason</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {approvals.leaves.length === 0 ? (
                    <tr><td colSpan="7" className="p-8 text-center text-emerald-600 font-bold">No pending leave applications. All processed!</td></tr>
                  ) : (
                    approvals.leaves.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{l.employee_name || l.empName}</td>
                        <td className="p-3.5 font-semibold text-slate-700">{l.leave_type || "Privilege Leave"}</td>
                        <td className="p-3.5 text-slate-500">{l.start_date || l.from_date || "—"}</td>
                        <td className="p-3.5 text-slate-500">{l.end_date || l.to_date || "—"}</td>
                        <td className="p-3.5 text-slate-600 max-w-xs truncate">{l.reason || "—"}</td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            (l.status || "Pending").toLowerCase() === "approved" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                            (l.status || "").toLowerCase() === "rejected" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                            "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}>
                            {l.status || "Pending"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedItem(l);
                              setShowModal(true);
                            }}
                            className="px-3 py-1 bg-blue-600 text-white rounded-xl font-bold text-xs cursor-pointer"
                          >
                            Sanction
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

        {/* SUBVIEW 2: EXPENSES */}
        {currentView === "expense-approvals" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Expense Claims Queue</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Employee</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Description</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {approvals.expenses.length === 0 ? (
                    <tr><td colSpan="6" className="p-8 text-center text-slate-400">No expense claims in queue.</td></tr>
                  ) : (
                    approvals.expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{e.employee_name}</td>
                        <td className="p-3.5 text-slate-600">{e.category}</td>
                        <td className="p-3.5 font-bold text-slate-900">₹{parseFloat(e.amount || 0).toLocaleString()}</td>
                        <td className="p-3.5 text-slate-600 max-w-xs truncate">{e.description || "—"}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            {e.status || "Pending"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedItem(e);
                              setShowModal(true);
                            }}
                            className="px-3 py-1 bg-blue-600 text-white rounded-xl font-bold text-xs cursor-pointer"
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

        {/* SUBVIEW 3: PURCHASES */}
        {currentView === "purchase-approvals" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Purchase Orders Verification</h3>
              <span className="text-xs font-semibold text-slate-500">{approvals.purchases.length} Records</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[650px]">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Item / PO</th>
                    <th className="p-3.5">Vendor</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Est. Cost</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {approvals.purchases.length === 0 ? (
                    <tr><td colSpan="6" className="p-8 text-center text-slate-400">No purchase orders in queue.</td></tr>
                  ) : (
                    approvals.purchases.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">
                          <div>{p.item_name || p.po_number || "Procurement Item"}</div>
                          {p.requested_by && <div className="text-[11px] text-slate-400 font-normal mt-0.5">Req by: {p.requested_by}</div>}
                        </td>
                        <td className="p-3.5 font-semibold text-slate-800">{p.vendor || p.vendor_name || "Commercial Vendor"}</td>
                        <td className="p-3.5 text-slate-600">{p.category || (p.items_count ? `${p.items_count} items` : "General")}</td>
                        <td className="p-3.5 font-bold text-slate-900">₹{parseFloat(p.estimated_cost || p.total_amount || 0).toLocaleString()}</td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            (p.status || "").toLowerCase() === "approved" || (p.status || "").toLowerCase() === "verified"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}>
                            {p.status || "Pending"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedItem(p);
                              setShowModal(true);
                            }}
                            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs cursor-pointer transition shadow-2xs"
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

        {/* SUBVIEW 4: ASSETS */}
        {currentView === "asset-requests" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Asset Disbursal & Handover Approvals</h3>
              <span className="text-xs font-semibold text-slate-500">{approvals.assets.length} Records</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[650px]">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Asset Code</th>
                    <th className="p-3.5">Equipment / Item</th>
                    <th className="p-3.5">Requested By</th>
                    <th className="p-3.5">Type / Condition</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {approvals.assets.length === 0 ? (
                    <tr><td colSpan="6" className="p-8 text-center text-slate-400">No pending asset requests.</td></tr>
                  ) : (
                    approvals.assets.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-mono font-bold text-blue-600">{a.asset_code || `AST-${a.id}`}</td>
                        <td className="p-3.5 font-bold text-slate-900">{a.asset_name || a.asset_code || "IT Workstation Device"}</td>
                        <td className="p-3.5 text-slate-700 font-medium">{a.requested_by || a.employee_name || "Department Member"}</td>
                        <td className="p-3.5 text-slate-600">
                          <span className="font-semibold text-slate-800">{a.request_type || "Allocation"}</span>
                          <span className="text-[11px] text-slate-400 block">Cond: {a.condition || a.condition_state || a.condition_status || "Good"}</span>
                        </td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            (a.status || "").toLowerCase() === "approved"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}>
                            {a.status || "Pending"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedItem(a);
                              setShowModal(true);
                            }}
                            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs cursor-pointer transition shadow-2xs"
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

        {/* SUBVIEW 5: PAYROLL */}
        {currentView === "payroll-approvals" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Department Payroll Verification & Sign-Off</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Payroll Run</th>
                    <th className="p-3.5">Month</th>
                    <th className="p-3.5">Staff Count</th>
                    <th className="p-3.5">Net Payout</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {approvals.payroll.length === 0 ? (
                    <tr><td colSpan="5" className="p-8 text-center text-slate-400">No pending payroll sign-offs.</td></tr>
                  ) : (
                    approvals.payroll.map((pr) => (
                      <tr key={pr.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-mono font-bold text-slate-900">{pr.run_code || `PR-${pr.id}`}</td>
                        <td className="p-3.5 text-slate-600">{pr.payroll_month}</td>
                        <td className="p-3.5 text-slate-700 font-semibold">{pr.total_employees} staff</td>
                        <td className="p-3.5 font-bold text-slate-900">₹{parseFloat(pr.total_net || 0).toLocaleString()}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {pr.status || "Certified"}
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
      </div>

      {/* APPROVAL ACTION MODAL */}
      {showModal && selectedItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Authorize Decision</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <div className="p-3 bg-slate-50 rounded-2xl text-xs space-y-1">
              <div>
                <span className="font-semibold text-slate-500">Subject / Applicant:</span>{" "}
                <span className="font-bold text-slate-900">
                  {selectedItem.employee_name || selectedItem.requested_by || selectedItem.item_name || selectedItem.asset_name || selectedItem.asset_code || selectedItem.empName || "Department Item"}
                </span>
              </div>
              {(selectedItem.amount || selectedItem.estimated_cost || selectedItem.total_amount) && (
                <div>
                  <span className="font-semibold text-slate-500">Amount / Value:</span>{" "}
                  <span className="font-bold text-slate-900">
                    ₹{parseFloat(selectedItem.amount || selectedItem.estimated_cost || selectedItem.total_amount || 0).toLocaleString()}
                  </span>
                </div>
              )}
              {(selectedItem.leave_type || selectedItem.category || selectedItem.request_type) && (
                <div>
                  <span className="font-semibold text-slate-500">Type / Classification:</span>{" "}
                  <span className="font-semibold text-slate-800">
                    {selectedItem.leave_type || selectedItem.category || selectedItem.request_type}
                  </span>
                </div>
              )}
            </div>
            <form onSubmit={handleConfirmDecision} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Decision</label>
                <select
                  value={approvalAction}
                  onChange={(e) => setApprovalAction(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="approve">Approve Request</option>
                  <option value="reject">Reject Request</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">HOD Remarks</label>
                <textarea
                  rows="2"
                  placeholder="Decision notes or justification..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className={`px-4 py-2 text-white rounded-xl font-bold cursor-pointer ${approvalAction === "approve" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-rose-600 hover:bg-rose-700"}`}>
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

