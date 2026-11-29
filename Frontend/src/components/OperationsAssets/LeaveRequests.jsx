import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { updateTableRecord, createTableRecord, apiFetch } from "../../services/hrApi";
import { useAuth } from "../../auth/AuthProvider";
import LeaveBalanceReports from "./LeaveBalanceReports";
import { 
  CheckIcon, 
  XMarkIcon, 
  PaperClipIcon, 
  InboxIcon, 
  ClockIcon, 
  XCircleIcon,
  CheckCircleIcon,
  ScaleIcon,
  DocumentTextIcon,
  UserIcon,
  ArrowPathIcon,
  SparklesIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  BuildingOffice2Icon,
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ChevronDownIcon,
  EyeIcon,
  CalendarDaysIcon
} from "@heroicons/react/24/outline";

export default function LeaveRequests({ 
  records = [], 
  dbData = {}, 
  onRefreshData, 
  selectedTab, 
  initialSection 
}) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [localLeaves, setLocalLeaves] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toastAlert, setToastAlert] = useState(null);

  const showToast = (message, type = "success") => {
    setToastAlert({ message, type });
    setTimeout(() => setToastAlert(null), 4500);
  };

  // 1. Fetch live leave requests from backend API
  const fetchLiveLeaves = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/table/leave_requests");
      if (res && res.data && Array.isArray(res.data)) {
        setLocalLeaves(res.data);
      }
    } catch (err) {
      console.error("Error fetching live leave requests:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLiveLeaves();
  }, [fetchLiveLeaves]);

  // Combine records, dbData, or local leaves
  const rawLeavesList = useMemo(() => {
    const isLeave = (r) => r && (r.leaveType || r.fromDate || r.reqId || r.totalDays || r.deptHeadStatus);
    if (localLeaves.length > 0 && isLeave(localLeaves[0])) {
      return localLeaves;
    }
    if (Array.isArray(records) && records.length > 0 && isLeave(records[0])) {
      return records;
    }
    const fromDb = dbData["leave_requests"] || dbData["Leave Requests"] || dbData["Leave Request"] || [];
    if (Array.isArray(fromDb) && fromDb.length > 0 && isLeave(fromDb[0])) {
      return fromDb;
    }
    return [];
  }, [records, localLeaves, dbData]);

  // Resolve Employee Profiles for department lookup and user matching
  const allEmployees = useMemo(() => {
    const list = dbData["Employee Profile"] || dbData["employee_profile"] || dbData["employees"] || [];
    return Array.isArray(list) ? list : [];
  }, [dbData]);

  // Identify current logged-in user's role and departmental scope
  const userRoleStr = useMemo(() => {
    const r = typeof user?.role === "object" ? user?.role?.name : user?.role;
    return String(r || "").toLowerCase().trim();
  }, [user]);

  const isSuperAdmin = userRoleStr === "superadmin" || userRoleStr === "admin";
  const isHr = isSuperAdmin || userRoleStr === "hr" || userRoleStr === "hradmin" || userRoleStr === "departmenthr";
  const isDeptHead = userRoleStr === "departmenthead" || userRoleStr === "manager" || userRoleStr === "hod";
  const isEmployee = !isSuperAdmin && !isHr && !isDeptHead;

  // Resolve user's department
  const userDepartment = useMemo(() => {
    if (user?.department) return user.department;
    if (user?.departmentName) return user.departmentName;
    const email = String(user?.email || "").toLowerCase().trim();
    const matched = allEmployees.find(e => String(e.email || "").toLowerCase().trim() === email);
    return matched?.department || "";
  }, [user, allEmployees]);

  // Distinct departments list for filter dropdown
  const departmentOptions = useMemo(() => {
    const deptsFromDb = (dbData["Department"] || dbData["departments"] || []).map(d => d.deptName || d.dept_name || d.name).filter(Boolean);
    const deptsFromEmps = allEmployees.map(e => e.department).filter(Boolean);
    const deptsFromLeaves = rawLeavesList.map(l => l.department).filter(Boolean);
    const unique = Array.from(new Set([...deptsFromDb, ...deptsFromEmps, ...deptsFromLeaves, "Information Technology", "Human Resources", "Finance", "Operations", "Sales & Marketing"]));
    return unique.sort();
  }, [dbData, allEmployees, rawLeavesList]);

  // Active filters state
  const [selectedDeptFilter, setSelectedDeptFilter] = useState(() => {
    if (isDeptHead && userDepartment) return userDepartment;
    return "ALL";
  });
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("ALL");
  const [selectedLeaveTypeFilter, setSelectedLeaveTypeFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Sub-Navigation Section State: 'requests' | 'pending' | 'approved' | 'rejected' | 'balance'
  const [activeSection, setActiveSection] = useState(() => {
    const subTab = searchParams.get("subTab");
    if (subTab === "approval") return "pending";
    if (subTab === "balance") return "balance";
    return "requests";
  });

  // Rejection modal / input state
  const [rejectionModal, setRejectionModal] = useState({ isOpen: false, item: null, stage: "Dept Head", reason: "" });

  // Add / Apply Leave Modal State
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({
    employeeId: "",
    empName: "",
    department: "",
    leaveType: "Casual Leave",
    fromDate: new Date().toISOString().split("T")[0],
    toDate: new Date().toISOString().split("T")[0],
    halfDay: "Full Day",
    reason: "",
    attachment: ""
  });
  const [applyLoading, setApplyLoading] = useState(false);

  // Status classifier helpers
  const isApproved = (status) => {
    const s = String(status || "").toUpperCase().trim();
    return s === "APPROVED" || s === "FINAL APPROVED" || s === "HR APPROVED" || s === "COMPLETED";
  };

  const isRejected = (status) => {
    const s = String(status || "").toUpperCase().trim();
    return s.includes("REJECTED");
  };

  const isPending = (status) => {
    return !isApproved(status) && !isRejected(status);
  };

  // Base Scoped Leaves: Enforces user role and departmental security
  const baseScopedLeaves = useMemo(() => {
    let list = rawLeavesList;

    // If Employee: Can only view their own leave requests
    if (isEmployee) {
      const email = String(user?.email || "").toLowerCase().trim();
      const code = String(user?.username || user?.employeeCode || "").toLowerCase().trim();
      list = list.filter(r => {
        const rEmail = String(r.email || r.officialEmail || "").toLowerCase().trim();
        const rCode = String(r.employeeId || r.employee_id || r.empId || "").toLowerCase().trim();
        const rName = String(r.empName || r.employeeName || "").toLowerCase().trim();
        const uName = String(user?.name || "").toLowerCase().trim();
        return (rEmail && rEmail === email) || (rCode && rCode === code) || (rName && uName && rName === uName);
      });
    } else if (isDeptHead && !isSuperAdmin && !isHr) {
      // Department Head: scoped to their own department
      if (userDepartment) {
        list = list.filter(r => String(r.department || "").toLowerCase().trim() === userDepartment.toLowerCase().trim());
      }
    }

    return list;
  }, [rawLeavesList, isEmployee, isDeptHead, isSuperAdmin, isHr, user, userDepartment]);

  // Filtered leaves according to user controls (Dept, Status, Type, Search)
  const filteredLeaves = useMemo(() => {
    return baseScopedLeaves.filter(item => {
      // Department filter
      if (selectedDeptFilter !== "ALL") {
        const itemDept = String(item.department || "").toLowerCase().trim();
        if (itemDept !== selectedDeptFilter.toLowerCase().trim()) return false;
      }

      // Status filter
      if (selectedStatusFilter !== "ALL") {
        const s = String(item.status || "").toLowerCase().trim();
        if (selectedStatusFilter === "pending_hod") {
          if (item.deptHeadStatus === "Approved" || isApproved(item.status) || isRejected(item.status)) return false;
        } else if (selectedStatusFilter === "pending_hr") {
          if (item.deptHeadStatus !== "Approved" || isApproved(item.status) || isRejected(item.status)) return false;
        } else if (selectedStatusFilter === "approved") {
          if (!isApproved(item.status)) return false;
        } else if (selectedStatusFilter === "rejected") {
          if (!isRejected(item.status)) return false;
        }
      }

      // Leave Type filter
      if (selectedLeaveTypeFilter !== "ALL") {
        const lt = String(item.leaveType || item.leave_type || "").toLowerCase().trim();
        if (lt !== selectedLeaveTypeFilter.toLowerCase().trim()) return false;
      }

      // Live search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const reqId = String(item.reqId || item.id || "").toLowerCase();
        const empName = String(item.empName || item.employeeName || "").toLowerCase();
        const empId = String(item.employeeId || item.employee_id || item.empId || "").toLowerCase();
        const dept = String(item.department || "").toLowerCase();
        const reason = String(item.reason || "").toLowerCase();
        const leaveType = String(item.leaveType || item.leave_type || "").toLowerCase();

        const matches = reqId.includes(q) || empName.includes(q) || empId.includes(q) || dept.includes(q) || reason.includes(q) || leaveType.includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [baseScopedLeaves, selectedDeptFilter, selectedStatusFilter, selectedLeaveTypeFilter, searchQuery]);

  // Categorized collections
  const pendingLeaves = useMemo(() => filteredLeaves.filter(r => isPending(r.status)), [filteredLeaves]);
  const approvedLeaves = useMemo(() => filteredLeaves.filter(r => isApproved(r.status)), [filteredLeaves]);
  const rejectedLeaves = useMemo(() => filteredLeaves.filter(r => isRejected(r.status)), [filteredLeaves]);

  // Pending breakdown: Awaiting HOD vs Awaiting HR
  const pendingHodLeaves = useMemo(() => {
    return pendingLeaves.filter(r => r.deptHeadStatus !== "Approved" && !r.status?.includes("Approved by Dept Head"));
  }, [pendingLeaves]);

  const pendingHrLeaves = useMemo(() => {
    return pendingLeaves.filter(r => r.deptHeadStatus === "Approved" || r.status?.includes("Approved by Dept Head"));
  }, [pendingLeaves]);

  // Overall counts for badges
  const totalAllCount = baseScopedLeaves.length;
  const totalPendingCount = baseScopedLeaves.filter(r => isPending(r.status)).length;
  const totalApprovedCount = baseScopedLeaves.filter(r => isApproved(r.status)).length;
  const totalRejectedCount = baseScopedLeaves.filter(r => isRejected(r.status)).length;

  // Level 1 Approval: Department Head
  const handleDeptHeadApprove = async (id, item) => {
    try {
      const approverName = user?.name || user?.employeeName || user?.email || "Department Head";
      const approvalDate = new Date().toISOString().split("T")[0];
      
      const updatePayload = { 
        status: "Approved by Dept Head (Pending HR Approval)",
        approvalStage: "HR",
        deptHeadStatus: "Approved",
        deptHeadApprovedBy: approverName,
        deptHeadApprovalDate: approvalDate,
        deptHeadRemarks: "Approved by Department Head. Forwarded to HR for final validation."
      };

      await updateTableRecord("leave_requests", id, updatePayload);

      setLocalLeaves(prev => prev.map(l => (l.id === id || l.reqId === id) ? {
        ...l,
        ...updatePayload
      } : l));
      
      showToast(`Level 1 Approved! Request #${item?.reqId || id} forwarded to HR for Final Approval.`);
      fetchLiveLeaves();
      if (onRefreshData) onRefreshData();
    } catch (e) {
      console.error(e);
      showToast(e.message || "Failed to record Department Head approval.", "error");
    }
  };

  // Level 2 Approval: HR / Final Executive Approval (VALIDATED)
  const handleHrFinalApprove = async (id, item) => {
    try {
      const approverName = user?.name || user?.email || "HR Admin";
      const approvalDate = new Date().toISOString().split("T")[0];
      
      const updatePayload = { 
        status: "Approved",
        approvalStage: "Completed",
        hrStatus: "Approved",
        hrApprovedBy: approverName,
        hrApprovalDate: approvalDate,
        hrRemarks: "Final HR validation granted. Quota debited and attendance marked.",
        approved_by: approverName,
        approval_date: approvalDate
      };

      await updateTableRecord("leave_requests", id, updatePayload);

      setLocalLeaves(prev => prev.map(l => (l.id === id || l.reqId === id) ? {
        ...l,
        ...updatePayload
      } : l));
      
      showToast(`🎉 Final Approval granted! Leave #${item?.reqId || id} is officially validated & active.`);
      fetchLiveLeaves();
      if (onRefreshData) onRefreshData();
    } catch (e) {
      console.error(e);
      showToast(e.message || "Failed to grant final HR approval.", "error");
    }
  };

  // Direct Full Approval: SuperAdmin Override
  const handleDirectFullApprove = async (id, item) => {
    try {
      const approverName = user?.name || user?.email || "SuperAdmin";
      const approvalDate = new Date().toISOString().split("T")[0];
      
      const updatePayload = { 
        status: "Approved",
        approvalStage: "Completed",
        deptHeadStatus: "Approved",
        hrStatus: "Approved",
        deptHeadApprovedBy: `${approverName} (Admin Override)`,
        deptHeadApprovalDate: approvalDate,
        hrApprovedBy: approverName,
        hrApprovalDate: approvalDate,
        approved_by: approverName,
        approval_date: approvalDate,
        hrRemarks: "Direct dual-stage validation executed by Admin."
      };

      await updateTableRecord("leave_requests", id, updatePayload);

      setLocalLeaves(prev => prev.map(l => (l.id === id || l.reqId === id) ? {
        ...l,
        ...updatePayload
      } : l));
      
      showToast(`⚡ Direct Full Approval applied! Leave #${item?.reqId || id} is active and validated.`);
      fetchLiveLeaves();
      if (onRefreshData) onRefreshData();
    } catch (e) {
      console.error(e);
      showToast(e.message || "Failed to execute full approval.", "error");
    }
  };

  // Submit Rejection
  const handleConfirmRejection = async (e) => {
    e.preventDefault();
    if (!rejectionModal.item) return;
    if (!rejectionModal.reason.trim()) {
      showToast("Please enter a reason for rejection.", "error");
      return;
    }

    const { item, stage, reason } = rejectionModal;
    const rejectorName = user?.name || user?.email || stage;

    try {
      const updatePayload = {
        status: `Rejected by ${stage}`,
        approvalStage: "Rejected",
        deptHeadStatus: stage.includes("Dept") ? "Rejected" : item.deptHeadStatus,
        hrStatus: stage.includes("HR") ? "Rejected" : item.hrStatus,
        rejectionReason: reason,
        rejection_reason: reason,
        rejectedBy: rejectorName
      };

      await updateTableRecord("leave_requests", item.id, updatePayload);

      setLocalLeaves(prev => prev.map(l => (l.id === item.id || l.reqId === item.id) ? {
        ...l,
        ...updatePayload
      } : l));

      showToast(`Leave #${item.reqId || item.id} rejected by ${stage}.`);
      setRejectionModal({ isOpen: false, item: null, stage: "Dept Head", reason: "" });
      fetchLiveLeaves();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      showToast(err.message || "Failed to reject leave request.", "error");
    }
  };

  // Open Apply Leave Modal
  const handleOpenApplyModal = () => {
    let defaultEmpId = "";
    let defaultEmpName = "";
    let defaultDept = "";

    if (isEmployee || allEmployees.length > 0) {
      const email = String(user?.email || "").toLowerCase().trim();
      const me = allEmployees.find(e => String(e.email || "").toLowerCase().trim() === email) || allEmployees[0];
      if (me) {
        defaultEmpId = me.employeeCode || me.id || "";
        defaultEmpName = `${me.firstName || ""} ${me.lastName || ""}`.trim() || me.employeeName || user?.name || "";
        defaultDept = me.department || "Operations";
      }
    }

    setApplyForm({
      employeeId: defaultEmpId,
      empName: defaultEmpName,
      department: defaultDept,
      leaveType: "Casual Leave",
      fromDate: new Date().toISOString().split("T")[0],
      toDate: new Date().toISOString().split("T")[0],
      halfDay: "Full Day",
      reason: "",
      attachment: ""
    });
    setShowApplyModal(true);
  };

  // Save New Leave Application
  const handleSaveLeaveApplication = async (e) => {
    e.preventDefault();
    if (!applyForm.fromDate || !applyForm.toDate || !applyForm.reason.trim()) {
      showToast("Please fill in from date, to date, and reason.", "error");
      return;
    }

    const start = new Date(applyForm.fromDate);
    const end = new Date(applyForm.toDate);
    if (end < start) {
      showToast("To Date cannot be earlier than From Date.", "error");
      return;
    }

    const diffDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const totalDays = applyForm.halfDay === "Half Day" ? 0.5 : diffDays;

    try {
      setApplyLoading(true);
      const reqId = `LRQ-${Math.floor(100000 + Math.random() * 900000)}`;

      const newRecord = {
        reqId,
        empName: applyForm.empName || user?.name || "Employee",
        employeeId: applyForm.employeeId || "EMP-001",
        employee_id: applyForm.employeeId || "EMP-001",
        department: applyForm.department || "General",
        leaveType: applyForm.leaveType,
        fromDate: applyForm.fromDate,
        toDate: applyForm.toDate,
        totalDays,
        halfDay: applyForm.halfDay,
        reason: applyForm.reason,
        attachment: applyForm.attachment || null,
        status: "Pending Dept Head Approval",
        approvalStage: "Department Head",
        deptHeadStatus: "Pending",
        hrStatus: "Pending"
      };

      await createTableRecord("leave_requests", newRecord);
      showToast(`Leave request #${reqId} submitted! Routed to Department Head for Level 1 approval.`);
      setShowApplyModal(false);
      fetchLiveLeaves();
      if (onRefreshData) onRefreshData();
    } catch (err) {
      showToast(err.message || "Failed to submit leave request.", "error");
    } finally {
      setApplyLoading(false);
    }
  };

  // Helper date formatter
  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    return isNaN(date.getTime()) ? dateStr : date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Toast Alert */}
      {toastAlert && (
        <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-md transition-all animate-fadeIn ${
          toastAlert.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"
        }`}>
          <div className="flex items-center gap-2">
            <span>{toastAlert.type === "success" ? "✅" : "⚠️"}</span>
            <span>{toastAlert.message}</span>
          </div>
          <button onClick={() => setToastAlert(null)} className="text-slate-400 hover:text-slate-700 font-bold px-2 cursor-pointer">✕</button>
        </div>
      )}

      {/* 1. Multi-Stage Workflow Information Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-slate-800 rounded-3xl p-5 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0">
            <ShieldCheckIcon className="w-6 h-6 text-white stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black tracking-tight">Two-Tier Dual Validation Workflow Active</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-[9px] font-black uppercase tracking-wider">
                Enforced by Policy
              </span>
            </div>
            <p className="text-xs text-blue-100 font-medium mt-0.5">
              Employee requests leave → <strong>1. Department Head</strong> must approve → <strong>2. HR/Admin</strong> grants Final Approval. Both approvals are mandatory for live quota deduction and attendance validation.
            </p>
          </div>
        </div>

        {/* Workflow Pipeline Pill */}
        <div className="flex items-center gap-2 bg-black/20 backdrop-blur-md border border-white/10 px-3.5 py-2 rounded-2xl shrink-0 text-[11px] font-bold">
          <span className="flex items-center gap-1.5 text-amber-300">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            <span>1. HOD Review</span>
          </span>
          <span className="text-white/40">➔</span>
          <span className="flex items-center gap-1.5 text-blue-300">
            <span className="w-2 h-2 rounded-full bg-blue-400"></span>
            <span>2. HR Approval</span>
          </span>
          <span className="text-white/40">➔</span>
          <span className="flex items-center gap-1.5 text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Active & Validated</span>
          </span>
        </div>
      </div>

      {/* 2. Top Sub-Navigation Tabs & "+ Apply Leave" Button */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto">
          <button
            type="button"
            onClick={() => setActiveSection("requests")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSection === "requests"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>📋 All Leave Requests</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeSection === "requests" ? "bg-blue-500 text-white" : "bg-slate-200 text-slate-700"}`}>
              {totalAllCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("pending")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSection === "pending"
                ? "bg-amber-600 text-white shadow-md shadow-amber-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ClockIcon className="w-3.5 h-3.5" />
            <span>⏳ Pending Approvals</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeSection === "pending" ? "bg-amber-500 text-white" : "bg-amber-100 text-amber-800"}`}>
              {totalPendingCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("approved")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSection === "approved"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <CheckCircleIcon className="w-3.5 h-3.5" />
            <span>✅ Approved & Validated</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeSection === "approved" ? "bg-emerald-500 text-white" : "bg-emerald-100 text-emerald-800"}`}>
              {totalApprovedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("rejected")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSection === "rejected"
                ? "bg-rose-600 text-white shadow-md shadow-rose-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <XCircleIcon className="w-3.5 h-3.5" />
            <span>❌ Rejected Records</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeSection === "rejected" ? "bg-rose-500 text-white" : "bg-rose-100 text-rose-800"}`}>
              {totalRejectedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("balance")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSection === "balance"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ScaleIcon className="w-3.5 h-3.5" />
            <span>⚖️ Leave Balance & Quotas</span>
          </button>
        </div>

        {/* Top Right Action Button: + Apply Leave */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            type="button"
            onClick={fetchLiveLeaves}
            disabled={loading}
            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
            title="Refresh database records"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
          </button>

          <button
            type="button"
            onClick={handleOpenApplyModal}
            className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-black shadow-md shadow-blue-500/25 transition active:scale-95 flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <PlusIcon className="w-4 h-4 stroke-[3]" />
            <span>+ Apply Leave</span>
          </button>
        </div>
      </div>

      {/* 3. Multi-Filter Toolbar (Department-Wise, Employee Search, Status, Type) */}
      {activeSection !== "balance" && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search leaves by Employee Name, ID (#EMP-..), Request ID (#LRQ-..), or reason..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 shadow-inner"
              />
            </div>

            {/* Department Filter Dropdown (Crucial for Admin & HOD scoping) */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
                <BuildingOffice2Icon className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">Department:</span>
                {isDeptHead && !isSuperAdmin && !isHr ? (
                  <span className="text-xs font-black text-blue-700 px-2 py-0.5 bg-blue-100 rounded-lg">
                    {userDepartment || "My Department"} (Locked)
                  </span>
                ) : (
                  <select
                    value={selectedDeptFilter}
                    onChange={(e) => setSelectedDeptFilter(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer pr-1"
                  >
                    <option value="ALL">All Departments (Organization-Wide)</option>
                    {departmentOptions.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                )}
              </div>

              {/* Status Filter Dropdown */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
                <FunnelIcon className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">Status:</span>
                <select
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer pr-1"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="pending_hod">⏳ Awaiting HOD Review</option>
                  <option value="pending_hr">⏳ Awaiting HR Final Approval</option>
                  <option value="approved">✅ Approved & Validated</option>
                  <option value="rejected">❌ Rejected</option>
                </select>
              </div>

              {/* Leave Type Filter Dropdown */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">Type:</span>
                <select
                  value={selectedLeaveTypeFilter}
                  onChange={(e) => setSelectedLeaveTypeFilter(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer pr-1"
                >
                  <option value="ALL">All Leave Types</option>
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Sick Leave">Sick Leave</option>
                  <option value="Privilege Leave">Privilege Leave</option>
                  <option value="Earned Leave">Earned Leave</option>
                  <option value="Maternity Leave">Maternity Leave</option>
                  <option value="Paternity Leave">Paternity Leave</option>
                </select>
              </div>

              {/* Reset Filters */}
              {(selectedDeptFilter !== "ALL" || selectedStatusFilter !== "ALL" || selectedLeaveTypeFilter !== "ALL" || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    if (!isDeptHead || isSuperAdmin || isHr) setSelectedDeptFilter("ALL");
                    setSelectedStatusFilter("ALL");
                    setSelectedLeaveTypeFilter("ALL");
                    setSearchQuery("");
                  }}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Department Head Notice Pill */}
          {isDeptHead && !isSuperAdmin && !isHr && userDepartment && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold">
              <span>🏢</span>
              <span>
                Department Head View Active for <strong>{userDepartment}</strong>: You are viewing and reviewing leave requests strictly submitted by employees belonging to your department.
              </span>
            </div>
          )}
        </div>
      )}

      {/* 4. Tab Content Rendering */}
      {activeSection === "balance" ? (
        <LeaveBalanceReports dbData={dbData} onRefreshData={fetchLiveLeaves} />
      ) : (
        <div className="space-y-4">
          {/* Detailed Table View */}
          {filteredLeaves.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center flex flex-col items-center justify-center space-y-3 shadow-sm">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <InboxIcon className="w-8 h-8" />
              </div>
              <h4 className="font-bold text-slate-800 text-sm">No leave requests match your criteria</h4>
              <p className="text-xs text-slate-400 max-w-md">
                Try resetting your department or status filter, or apply for a new leave using the + Apply Leave button.
              </p>
              <button
                type="button"
                onClick={handleOpenApplyModal}
                className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 cursor-pointer transition shadow-sm"
              >
                + Apply for Leave
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-150 text-left">
                  <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th scope="col" className="px-5 py-4">Request ID</th>
                      <th scope="col" className="px-5 py-4">Employee &amp; Dept</th>
                      <th scope="col" className="px-5 py-4">Leave Type</th>
                      <th scope="col" className="px-5 py-4">Duration &amp; Days</th>
                      <th scope="col" className="px-5 py-4">Reason</th>
                      <th scope="col" className="px-5 py-4 text-center">Dual Approval Pipeline</th>
                      <th scope="col" className="px-5 py-4 text-center">Current Status</th>
                      <th scope="col" className="px-5 py-4 text-right">Approval Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700">
                    {filteredLeaves.map((item) => {
                      const isDeptHeadApproved = item.deptHeadStatus === "Approved" || item.status?.includes("Approved by Dept Head");
                      const isDeptHeadRejected = item.deptHeadStatus === "Rejected" || item.status?.includes("Rejected by Dept Head");
                      const isHrApproved = item.hrStatus === "Approved" || isApproved(item.status);
                      const isHrRejected = item.hrStatus === "Rejected" || item.status?.includes("Rejected by HR");

                      // Authorization: Can current user approve at Level 1?
                      const canApproveHod = (isDeptHead || isSuperAdmin || isHr) && !isDeptHeadApproved && !isDeptHeadRejected && !isApproved(item.status);

                      // Authorization: Can current user approve at Level 2 (HR)?
                      const canApproveHr = (isHr || isSuperAdmin) && isDeptHeadApproved && !isHrApproved && !isHrRejected;

                      // Admin override: SuperAdmin can approve everything directly
                      const canDirectApprove = isSuperAdmin && !isApproved(item.status) && !isRejected(item.status);

                      return (
                        <tr key={item.id || item.reqId} className="hover:bg-slate-50/60 transition">
                          {/* Request ID */}
                          <td className="px-5 py-4 font-mono font-bold text-blue-700 text-[11px]">
                            <span className="bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                              #{item.reqId || `LRQ-${item.id}`}
                            </span>
                          </td>

                          {/* Employee & Department */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                                {(item.empName || item.employeeName || "EMP").slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-bold text-slate-900 block leading-tight">
                                  {item.empName || item.employeeName || "Employee"}
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium block mt-0.5 flex items-center gap-1">
                                  <BuildingOffice2Icon className="w-3 h-3 text-slate-400" />
                                  <span className="font-bold text-slate-700">{item.department || "Operations"}</span>
                                  <span>• {item.employeeId || item.employee_id || item.empId || "EMP"}</span>
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Leave Type */}
                          <td className="px-5 py-4">
                            <span className="px-2.5 py-1 bg-slate-100 text-slate-800 rounded-lg text-[10px] font-bold border border-slate-200">
                              {item.leaveType || item.leave_type || "Casual Leave"}
                            </span>
                          </td>

                          {/* Duration & Days */}
                          <td className="px-5 py-4">
                            <div className="leading-tight">
                              <span className="font-bold text-slate-900 block">
                                {item.totalDays || item.total_days || 1} Days
                                {item.halfDay && item.halfDay !== "Full Day" && (
                                  <span className="ml-1 text-[10px] text-amber-600 font-bold">({item.halfDay})</span>
                                )}
                              </span>
                              <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                                {formatDate(item.fromDate || item.start_date)} → {formatDate(item.toDate || item.end_date)}
                              </span>
                            </div>
                          </td>

                          {/* Reason */}
                          <td className="px-5 py-4 max-w-[180px]">
                            <span className="truncate block text-slate-600 font-medium text-[11px]" title={item.reason}>
                              {item.reason || "--"}
                            </span>
                            {item.attachment && (
                              <a 
                                href={item.attachment} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                className="text-[10px] text-blue-600 hover:underline flex items-center gap-1 mt-0.5 font-bold"
                              >
                                <PaperClipIcon className="w-3 h-3" />
                                <span>View Attachment</span>
                              </a>
                            )}
                            {item.rejectionReason && (
                              <div className="mt-1 p-1 bg-rose-50 border border-rose-200 rounded text-[10px] text-rose-700 leading-tight">
                                <strong>Rejected:</strong> {item.rejectionReason}
                              </div>
                            )}
                          </td>

                          {/* Visual 2-Step Approval Pipeline Stepper */}
                          <td className="px-5 py-4 text-center">
                            <div className="inline-flex items-center gap-1.5 p-1.5 bg-slate-50 rounded-2xl border border-slate-200 text-[10px]">
                              {/* Stage 1: Department Head */}
                              <div 
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold ${
                                  isDeptHeadApproved
                                    ? "bg-emerald-100 text-emerald-800"
                                    : isDeptHeadRejected
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-amber-100 text-amber-800"
                                }`}
                                title={item.deptHeadApprovedBy ? `Approved by ${item.deptHeadApprovedBy} on ${item.deptHeadApprovalDate}` : "Pending Department Head review"}
                              >
                                <span>1. HOD:</span>
                                <span>{isDeptHeadApproved ? "✓ Approved" : isDeptHeadRejected ? "✕ Rejected" : "⏳ Pending"}</span>
                              </div>

                              <span className="text-slate-300 font-bold">➔</span>

                              {/* Stage 2: HR Final Approval */}
                              <div 
                                className={`flex items-center gap-1 px-2.5 py-1 rounded-xl font-bold ${
                                  isHrApproved
                                    ? "bg-emerald-100 text-emerald-800"
                                    : isHrRejected
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-slate-200 text-slate-600"
                                }`}
                                title={item.hrApprovedBy ? `Approved by ${item.hrApprovedBy} on ${item.hrApprovalDate}` : "Pending HR Final Validation"}
                              >
                                <span>2. HR:</span>
                                <span>{isHrApproved ? "✓ Approved" : isHrRejected ? "✕ Rejected" : "⏳ Pending"}</span>
                              </div>
                            </div>
                          </td>

                          {/* Current Status Pill */}
                          <td className="px-5 py-4 text-center">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border uppercase tracking-wider inline-flex items-center gap-1 ${
                              isHrApproved
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : isDeptHeadApproved
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : isRejected(item.status)
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                isHrApproved ? "bg-emerald-500" : isDeptHeadApproved ? "bg-blue-500" : isRejected(item.status) ? "bg-rose-500" : "bg-amber-500"
                              }`}></span>
                              <span>{isHrApproved ? "Validated & Approved" : item.status}</span>
                            </span>
                          </td>

                          {/* Action Buttons */}
                          <td className="px-5 py-4 text-right">
                            <div className="flex flex-col items-end space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                {/* Level 1: HOD Approve Button */}
                                {canApproveHod && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeptHeadApprove(item.id, item)}
                                    className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold shadow-2xs transition flex items-center gap-1 cursor-pointer"
                                    title="Approve Level 1 (Dept Head) and forward to HR"
                                  >
                                    <CheckIcon className="h-3.5 w-3.5 stroke-[2.5]" />
                                    <span>HOD Approve</span>
                                  </button>
                                )}

                                {/* Level 2: HR Final Approve Button */}
                                {canApproveHr && (
                                  <button
                                    type="button"
                                    onClick={() => handleHrFinalApprove(item.id, item)}
                                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold shadow-2xs transition flex items-center gap-1 cursor-pointer"
                                    title="Grant Final HR Approval and validate leave in ledger"
                                  >
                                    <CheckIcon className="h-3.5 w-3.5 stroke-[3]" />
                                    <span>HR Final Approve</span>
                                  </button>
                                )}

                                {/* SuperAdmin Override */}
                                {canDirectApprove && !canApproveHr && (
                                  <button
                                    type="button"
                                    onClick={() => handleDirectFullApprove(item.id, item)}
                                    className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold shadow-2xs transition flex items-center gap-1 cursor-pointer"
                                    title="Admin override: validates both levels immediately"
                                  >
                                    <SparklesIcon className="h-3.5 w-3.5 stroke-[2]" />
                                    <span>Direct Validate</span>
                                  </button>
                                )}

                                {/* Reject Button */}
                                {!isApproved(item.status) && !isRejected(item.status) && (
                                  <button
                                    type="button"
                                    onClick={() => setRejectionModal({
                                      isOpen: true,
                                      item,
                                      stage: isDeptHeadApproved ? "HR" : "Dept Head",
                                      reason: ""
                                    })}
                                    className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                                  >
                                    <XMarkIcon className="h-3.5 w-3.5 stroke-[2.5]" />
                                    <span>Reject</span>
                                  </button>
                                )}

                                {/* If already fully approved */}
                                {isApproved(item.status) && (
                                  <span className="text-[10px] text-emerald-600 font-bold px-2 py-1 bg-emerald-50 rounded-lg border border-emerald-200">
                                    Validated ✓
                                  </span>
                                )}

                                {/* If already rejected */}
                                {isRejected(item.status) && (
                                  <span className="text-[10px] text-rose-600 font-bold px-2 py-1 bg-rose-50 rounded-lg border border-rose-200">
                                    Rejected ✕
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* 5. MODAL: Apply Leave / Raise Leave Request              */}
      {/* ========================================================= */}
      {showApplyModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden animate-fadeIn">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CalendarDaysIcon className="w-5 h-5 text-blue-200" />
                <h3 className="font-extrabold text-sm">Apply for Leave Request</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowApplyModal(false)}
                className="text-white/80 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveLeaveApplication} className="p-6 space-y-4">
              {/* Employee Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Employee</label>
                {!isEmployee && allEmployees.length > 0 ? (
                  <select
                    value={applyForm.employeeId}
                    onChange={(e) => {
                      const empId = e.target.value;
                      const matched = allEmployees.find(emp => (emp.employeeCode || emp.id) === empId);
                      setApplyForm(prev => ({
                        ...prev,
                        employeeId: empId,
                        empName: matched ? `${matched.firstName || ""} ${matched.lastName || ""}`.trim() || matched.employeeName : prev.empName,
                        department: matched ? matched.department || prev.department : prev.department
                      }));
                    }}
                    className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {allEmployees.map(emp => {
                      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employeeName || emp.email;
                      const code = emp.employeeCode || emp.id;
                      return (
                        <option key={code} value={code}>
                          {name} ({code}) - {emp.department || "General"}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={`${applyForm.empName} (${applyForm.employeeId})`}
                    disabled
                    className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-bold text-slate-500 bg-slate-50"
                  />
                )}
              </div>

              {/* Department */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  value={applyForm.department || "Operations"}
                  onChange={(e) => setApplyForm(prev => ({ ...prev, department: e.target.value }))}
                  disabled={isEmployee}
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-bold text-slate-700 bg-slate-50"
                />
              </div>

              {/* Leave Type & Half Day */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Leave Type</label>
                  <select
                    value={applyForm.leaveType}
                    onChange={(e) => setApplyForm(prev => ({ ...prev, leaveType: e.target.value }))}
                    className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="Casual Leave">Casual Leave</option>
                    <option value="Sick Leave">Sick Leave</option>
                    <option value="Privilege Leave">Privilege Leave</option>
                    <option value="Earned Leave">Earned Leave</option>
                    <option value="Maternity Leave">Maternity Leave</option>
                    <option value="Paternity Leave">Paternity Leave</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Duration Type</label>
                  <select
                    value={applyForm.halfDay}
                    onChange={(e) => setApplyForm(prev => ({ ...prev, halfDay: e.target.value }))}
                    className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="Full Day">Full Day</option>
                    <option value="Half Day">Half Day (First Half)</option>
                    <option value="Half Day">Half Day (Second Half)</option>
                  </select>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">From Date</label>
                  <input
                    type="date"
                    value={applyForm.fromDate}
                    onChange={(e) => setApplyForm(prev => ({ ...prev, fromDate: e.target.value }))}
                    className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">To Date</label>
                  <input
                    type="date"
                    value={applyForm.toDate}
                    onChange={(e) => setApplyForm(prev => ({ ...prev, toDate: e.target.value }))}
                    className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    required
                  />
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Leave</label>
                <textarea
                  rows="3"
                  value={applyForm.reason}
                  onChange={(e) => setApplyForm(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="Provide detailed reason for leave..."
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  required
                />
              </div>

              {/* Notice */}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-800 font-semibold">
                ℹ️ Once submitted, this request will be sent to your <strong>Department Head</strong> for review. After Department Head approval, it will move to <strong>HR</strong> for final validation.
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowApplyModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={applyLoading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/25 cursor-pointer flex items-center gap-1.5"
                >
                  {applyLoading ? "Submitting..." : "Submit Leave Application"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 6. MODAL: Rejection Reason Dialog                        */}
      {/* ========================================================= */}
      {rejectionModal.isOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-fadeIn">
            <div className="px-6 py-4 bg-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <XCircleIcon className="w-5 h-5" />
                <h3 className="font-extrabold text-sm">Reject Leave Request</h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectionModal({ isOpen: false, item: null, stage: "Dept Head", reason: "" })}
                className="text-white/80 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmRejection} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 font-medium">
                You are rejecting leave request <strong>#{rejectionModal.item?.reqId}</strong> for <strong>{rejectionModal.item?.empName}</strong> as <strong>{rejectionModal.stage}</strong>. Please provide a clear reason:
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason for Rejection *</label>
                <textarea
                  rows="3"
                  value={rejectionModal.reason}
                  onChange={(e) => setRejectionModal(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="e.g. Critical deployment sprint scheduled, leave balance exhausted, etc."
                  className="w-full text-xs border border-slate-200 rounded-xl p-2.5 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRejectionModal({ isOpen: false, item: null, stage: "Dept Head", reason: "" })}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-500/25 cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
