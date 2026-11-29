// Frontend/src/components/Tickets/HierarchyTicketManagement.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  TicketIcon,
  ChatBubbleLeftRightIcon,
  ArrowUpRightIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  PaperClipIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  PlusIcon,
  ArrowPathIcon,
  UserCircleIcon,
  ChevronRightIcon,
  ShieldCheckIcon,
  EyeIcon,
  FolderArrowDownIcon,
  ArrowTrendingUpIcon,
  LockClosedIcon,
  InformationCircleIcon,
  CheckBadgeIcon,
  ChevronDownIcon,
  SparklesIcon,
  DocumentCheckIcon
} from "@heroicons/react/24/outline";
import { useAuth } from "../../auth/AuthProvider";
import DeptApprovalsModule from "../../pages/department_head/DeptApprovalsModule";
import {
  fetchHierarchyTickets,
  getTicketDetails,
  createHierarchyTicket,
  addTicketConversationMessage,
  updateTicketWorkflowStatus,
  escalateHierarchyTicket,
  previewTicketHierarchy,
  fetchTicketStats,
  fetchTicketCategories,
  submitTicketApproval
} from "../../services/hrApi";

// Predefined fallback categories matching prompt specifications
const DEFAULT_CATEGORIES = [
  "HR Support",
  "IT Support",
  "Payroll",
  "Attendance",
  "Leave Management",
  "Administration",
  "General Support"
];

const PRIORITIES = [
  { value: "Low", label: "Low", color: "bg-slate-100 text-slate-700 border-slate-300" },
  { value: "Medium", label: "Medium", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { value: "High", label: "High", color: "bg-amber-50 text-amber-700 border-amber-200" },
  { value: "Critical", label: "Critical", color: "bg-red-50 text-red-700 border-red-200" }
];

const STATUS_CONFIG = {
  Open: { bg: "bg-sky-50 text-sky-700 border-sky-200", dot: "bg-sky-500", label: "Open" },
  Assigned: { bg: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-500", label: "Assigned" },
  "In Progress": { bg: "bg-blue-50 text-blue-700 border-blue-200", dot: "bg-blue-600 animate-pulse", label: "In Progress" },
  "Waiting for Response": { bg: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500", label: "Waiting Response" },
  Escalated: { bg: "bg-purple-50 text-purple-700 border-purple-200", dot: "bg-purple-600", label: "Escalated" },
  Resolved: { bg: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500", label: "Resolved" },
  Accepted: { bg: "bg-emerald-50 text-emerald-800 border-emerald-300", dot: "bg-emerald-600", label: "Accepted" },
  "Approved by Dept Head (Pending HR)": { bg: "bg-amber-50 text-amber-800 border-amber-300", dot: "bg-amber-500", label: "Dept Head Approved (Pending HR)" },
  "Approved by HR (Pending Dept Head)": { bg: "bg-amber-50 text-amber-800 border-amber-300", dot: "bg-amber-500", label: "HR Approved (Pending Dept Head)" },
  Rejected: { bg: "bg-rose-50 text-rose-800 border-rose-300", dot: "bg-rose-600", label: "Rejected" },
  Closed: { bg: "bg-slate-100 text-slate-700 border-slate-300", dot: "bg-slate-400", label: "Closed" },
  Reopened: { bg: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500", label: "Reopened" }
};

export default function HierarchyTicketManagement({ defaultTab = null }) {
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const replyFileInputRef = useRef(null);

  // User Role Resolution
  const userRole = typeof user?.role === "object" ? user?.role?.name : (user?.role || "Employee");
  const roleLower = String(userRole).toLowerCase();
  const isStrictHR = roleLower === "hr" || roleLower === "hradmin" || (roleLower.includes("hr") && !roleLower.includes("head"));
  const isStrictDeptHead = roleLower.includes("head") || roleLower === "hod" || roleLower === "departmenthead" || (roleLower.includes("manager") && !roleLower.includes("admin") && !roleLower.includes("hr"));
  const isElevatedSuperOrAdmin = (roleLower.includes("admin") || roleLower.includes("superadmin")) && !isStrictHR;

  const isHRUser = isStrictHR || isElevatedSuperOrAdmin;
  const isDeptHeadUser = isStrictDeptHead || isElevatedSuperOrAdmin;
  const isSuperOrAdmin = isElevatedSuperOrAdmin || isStrictHR;
  const isManager = isStrictDeptHead;

  // Active Tab State (Role-based defaults)
  const [activeTab, setActiveTab] = useState(() => {
    if (defaultTab) return defaultTab;
    const urlParams = new URLSearchParams(window.location.search);
    const tabParam = urlParams.get("tab") || urlParams.get("view");
    if (tabParam === "approvals" || tabParam === "approvals_requests" || tabParam?.includes("approval")) return "approvals_requests";
    if (isSuperOrAdmin) return "all_tickets";
    if (isManager) return "assigned_to_me";
    return "my_tickets";
  });

  // Ticket Data States
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    open: 0,
    assigned: 0,
    in_progress: 0,
    escalated: 0,
    waiting: 0,
    resolved: 0,
    closed: 0
  });
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedPriority, setSelectedPriority] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");
  const [selectedDepartment, setSelectedDepartment] = useState("ALL");
  const [departments] = useState([
    "Information Technology",
    "Human Resources",
    "Finance & Accounts",
    "Sales & Marketing",
    "Operations",
    "Front Desk & Administration"
  ]);

  // Create Ticket Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    subject: "",
    category: "IT Support",
    priority: "Medium",
    assignedToId: "auto",
    description: "",
    files: []
  });
  const [hierarchyPreview, setHierarchyPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // Ticket Detail Drawer States
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailActiveTab, setDetailActiveTab] = useState("conversation"); // "conversation", "timeline", "audit", "attachments"

  // Reply / Message States
  const [replyMessage, setReplyMessage] = useState("");
  const [replyIsInternal, setReplyIsInternal] = useState(false);
  const [replyFiles, setReplyFiles] = useState([]);
  const [sendingReply, setSendingReply] = useState(false);

  // Escalation Modal States
  const [showEscalateModal, setShowEscalateModal] = useState(false);
  const [escalateReason, setEscalateReason] = useState("");
  const [submittingEscalate, setSubmittingEscalate] = useState(false);

  // Resolve Modal States
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [submittingResolve, setSubmittingResolve] = useState(false);

  // Dual Approval Modal States
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [approvalDecision, setApprovalDecision] = useState("Approved"); // "Approved" | "Rejected"
  const [approvalRoleType, setApprovalRoleType] = useState("dept_head"); // "dept_head" | "hr"
  const [approvalRemarks, setApprovalRemarks] = useState("");
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [approvingTicketId, setApprovingTicketId] = useState(null);

  // Toast Notification State
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // 1. Fetch Stats & Categories
  const loadStatsAndCategories = async () => {
    try {
      const [statsRes, catRes] = await Promise.all([
        fetchTicketStats().catch(() => null),
        fetchTicketCategories().catch(() => null)
      ]);
      if (statsRes?.data) {
        setStats(statsRes.data);
      }
      if (catRes?.data && Array.isArray(catRes.data) && catRes.data.length > 0) {
        setCategories(catRes.data.map(c => c.name || c));
      }
    } catch (e) {
      console.warn("Could not fetch auxiliary ticket metadata:", e);
    }
  };

  // 2. Fetch Tickets with Scope & Filters
  const loadTickets = async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);

      const params = {
        tab: activeTab,
        category: selectedCategory,
        status: selectedStatus,
        department: selectedDepartment,
        search: searchTerm
      };

      const res = await fetchHierarchyTickets(params);
      if (res?.data) {
        setTickets(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      console.error("Failed to load tickets:", err);
      showToast(err.message || "Failed to load tickets", "error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Trigger loads
  useEffect(() => {
    loadStatsAndCategories();
  }, []);

  useEffect(() => {
    loadTickets();
  }, [activeTab, selectedCategory, selectedStatus, selectedDepartment]);

  // Debounced Search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadTickets(true);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // 3. Load Selected Ticket Details
  const loadTicketDetails = async (ticketId) => {
    if (!ticketId) return;
    try {
      setDetailLoading(true);
      const res = await getTicketDetails(ticketId);
      if (res?.data) {
        setSelectedTicket(res.data);
      }
    } catch (err) {
      showToast("Failed to load ticket details", "error");
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTicketId) {
      loadTicketDetails(selectedTicketId);
    } else {
      setSelectedTicket(null);
    }
  }, [selectedTicketId]);

  // 4. Hierarchy Preview for Ticket Creation
  const fetchHierarchyForForm = async (cat) => {
    try {
      setPreviewLoading(true);
      const res = await previewTicketHierarchy(cat);
      if (res?.data) {
        setHierarchyPreview(res.data);
        const defaultId = res.data.targetAssignee?.assigneeId || (res.data.hierarchyChain?.[0]?.id) || "auto";
        setCreateForm(prev => ({
          ...prev,
          assignedToId: prev.assignedToId && prev.assignedToId !== "auto" ? prev.assignedToId : defaultId
        }));
      }
    } catch (err) {
      console.warn("Hierarchy preview warning:", err);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleOpenCreateModal = () => {
    setShowCreateModal(true);
    fetchHierarchyForForm(createForm.category);
  };

  const handleCategoryChange = (e) => {
    const newCat = e.target.value;
    setCreateForm(prev => ({ ...prev, category: newCat }));
    fetchHierarchyForForm(newCat);
  };

  // File handling for Create Form
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length + createForm.files.length > 5) {
      showToast("Maximum 5 attachments allowed per ticket", "error");
      return;
    }
    setCreateForm(prev => ({ ...prev, files: [...prev.files, ...files] }));
  };

  const removeCreateFile = (index) => {
    setCreateForm(prev => ({
      ...prev,
      files: prev.files.filter((_, i) => i !== index)
    }));
  };

  // Submit Create Ticket
  const handleSubmitCreateTicket = async (e) => {
    e.preventDefault();
    if (!createForm.subject.trim() || !createForm.description.trim()) {
      showToast("Subject and Description are required", "error");
      return;
    }

    try {
      setSubmittingCreate(true);
      const formData = new FormData();
      formData.append("subject", createForm.subject.trim());
      formData.append("category", createForm.category);
      formData.append("priority", createForm.priority);
      formData.append("assignedToId", createForm.assignedToId || "auto");
      formData.append("description", createForm.description.trim());

      createForm.files.forEach(file => {
        formData.append("attachments", file);
      });

      const res = await createHierarchyTicket(formData);
      if (res?.data) {
        showToast(res.message || "Ticket submitted successfully!", "success");
        setShowCreateModal(false);
        setCreateForm({
          subject: "",
          category: "IT Support",
          priority: "Medium",
          description: "",
          files: []
        });
        loadStatsAndCategories();
        loadTickets();
        setSelectedTicketId(res.data.id);
      }
    } catch (err) {
      showToast(err.message || "Failed to submit ticket", "error");
    } finally {
      setSubmittingCreate(false);
    }
  };

  // Send Message / Reply
  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyMessage.trim() && replyFiles.length === 0) return;

    try {
      setSendingReply(true);
      const formData = new FormData();
      formData.append("message", replyMessage.trim());
      formData.append("isInternal", replyIsInternal ? "true" : "false");

      replyFiles.forEach(file => {
        formData.append("attachments", file);
      });

      const res = await addTicketConversationMessage(selectedTicket.id, formData);
      if (res?.data) {
        setReplyMessage("");
        setReplyFiles([]);
        setReplyIsInternal(false);
        showToast("Message added to conversation", "success");
        // Reload ticket details & list
        await loadTicketDetails(selectedTicket.id);
        loadTickets(true);
      }
    } catch (err) {
      showToast(err.message || "Failed to send message", "error");
    } finally {
      setSendingReply(false);
    }
  };

  // Update Status
  const handleStatusTransition = async (newStatus, notes = "") => {
    if (!selectedTicket) return;
    try {
      const res = await updateTicketWorkflowStatus(selectedTicket.id, {
        status: newStatus,
        notes
      });
      if (res?.data) {
        showToast(`Ticket status updated to ${newStatus}`, "success");
        await loadTicketDetails(selectedTicket.id);
        loadStatsAndCategories();
        loadTickets(true);
      }
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    }
  };

  // Handle Escalation
  const handleEscalateTicket = async (e) => {
    e.preventDefault();
    if (!escalateReason.trim()) {
      showToast("Please provide an escalation justification reason", "error");
      return;
    }

    try {
      setSubmittingEscalate(true);
      const res = await escalateHierarchyTicket(selectedTicket.id, {
        reason: escalateReason.trim()
      });
      if (res?.data) {
        showToast(res.message || "Ticket successfully escalated up the hierarchy", "success");
        setShowEscalateModal(false);
        setEscalateReason("");
        await loadTicketDetails(selectedTicket.id);
        loadStatsAndCategories();
        loadTickets(true);
      }
    } catch (err) {
      showToast(err.message || "Failed to escalate ticket", "error");
    } finally {
      setSubmittingEscalate(false);
    }
  };

  // Handle Resolve
  const handleResolveTicket = async (e) => {
    e.preventDefault();
    try {
      setSubmittingResolve(true);
      await handleStatusTransition("Resolved", resolutionNotes.trim() || "Issue resolved by assignee.");
      setShowResolveModal(false);
      setResolutionNotes("");
    } finally {
      setSubmittingResolve(false);
    }
  };

  // Dual Approval Actions (Dept Head & HR)
  const handleOpenApproval = (roleType, decision) => {
    setApprovalRoleType(roleType);
    setApprovalDecision(decision);
    setApprovalRemarks("");
    setShowApprovalModal(true);
  };

  const handleSubmitApproval = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!selectedTicket) return;
    try {
      setSubmittingApproval(true);
      const res = await submitTicketApproval(selectedTicket.id, {
        roleType: approvalRoleType,
        decision: approvalDecision,
        remarks: approvalRemarks.trim()
      });
      showToast(res?.message || `Ticket marked as ${approvalDecision} successfully!`, "success");
      setShowApprovalModal(false);
      await loadTicketDetails(selectedTicket.id);
      loadStatsAndCategories();
      loadTickets(true);
    } catch (err) {
      showToast(err.message || "Failed to submit approval", "error");
    } finally {
      setSubmittingApproval(false);
    }
  };

  // Direct 1-Click Quick Approval from Listing
  const handleQuickApproval = async (ticketId, roleType, decision, e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    try {
      setApprovingTicketId(ticketId);
      const res = await submitTicketApproval(ticketId, {
        roleType,
        decision, // "Approved" or "Rejected"
        remarks: decision === "Approved" 
          ? `Approved directly from listing by ${roleType === "dept_head" ? "Department Head" : "HR"}` 
          : `Not Approved directly from listing by ${roleType === "dept_head" ? "Department Head" : "HR"}`
      });
      showToast(res?.message || `Ticket marked as ${decision === "Approved" ? "Approved" : "Not Approved"}!`, "success");
      await loadTickets(true);
      loadStatsAndCategories();
      if (selectedTicketId === ticketId) {
        await loadTicketDetails(ticketId);
      }
    } catch (err) {
      showToast(err.message || "Approval action failed", "error");
    } finally {
      setApprovingTicketId(null);
    }
  };

  // Calculate permissions for action buttons on selected ticket
  const isAssignee = selectedTicket && (
    selectedTicket.assigned_to_id === user?.id ||
    selectedTicket.assigned_to_email === user?.email
  );
  const isCreator = selectedTicket && (
    selectedTicket.raised_by_id === user?.id ||
    selectedTicket.raised_by_email === user?.email
  );
  const canActOnTicket = isSuperOrAdmin || isAssignee || (isManager && !isCreator);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-xl text-sm font-semibold border transition-all animate-bounce ${
            toast.type === "error"
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          {toast.type === "error" ? (
            <ExclamationTriangleIcon className="w-5 h-5 text-red-600" />
          ) : (
            <CheckCircleIcon className="w-5 h-5 text-emerald-600" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 1. Clean Header & Action Button */}
      <div className="bg-slate-900 rounded-2xl p-5 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
        <div className="flex items-center gap-3">
          <span className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-400/30">
            <TicketIcon className="w-6 h-6" />
          </span>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-white">Ticket</h1>
            <p className="text-xs text-slate-400 font-medium">Hierarchy Support & Dual-Approval Workflow</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              loadStatsAndCategories();
              loadTickets(true);
            }}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition flex items-center justify-center text-xs font-bold"
            title="Refresh Tickets"
          >
            <ArrowPathIcon className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>

          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-indigo-600/30 transition-all border border-indigo-400/40"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Raise New Ticket</span>
          </button>
        </div>
      </div>

      {/* 2. Top Metric KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total</span>
            <TicketIcon className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-800 mt-2">{stats.total || 0}</p>
          <span className="text-[10px] text-slate-400 font-medium">All logged tickets</span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-sky-100 shadow-sm flex flex-col justify-between bg-gradient-to-br from-white to-sky-50/40">
          <div className="flex items-center justify-between text-sky-600">
            <span className="text-[11px] font-bold uppercase tracking-wider">Open / Assigned</span>
            <ClockIcon className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-black text-sky-700 mt-2">
            {(stats.open || 0) + (stats.assigned || 0)}
          </p>
          <span className="text-[10px] text-sky-500 font-medium">Awaiting action</span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-blue-100 shadow-sm flex flex-col justify-between bg-gradient-to-br from-white to-blue-50/40">
          <div className="flex items-center justify-between text-blue-600">
            <span className="text-[11px] font-bold uppercase tracking-wider">In Progress</span>
            <ArrowTrendingUpIcon className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-black text-blue-700 mt-2">{stats.in_progress || 0}</p>
          <span className="text-[10px] text-blue-500 font-medium">Currently being resolved</span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-purple-100 shadow-sm flex flex-col justify-between bg-gradient-to-br from-white to-purple-50/40">
          <div className="flex items-center justify-between text-purple-600">
            <span className="text-[11px] font-bold uppercase tracking-wider">Escalated</span>
            <ArrowUpRightIcon className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-black text-purple-700 mt-2">{stats.escalated || 0}</p>
          <span className="text-[10px] text-purple-500 font-medium">Higher management queue</span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-emerald-100 shadow-sm flex flex-col justify-between bg-gradient-to-br from-white to-emerald-50/40">
          <div className="flex items-center justify-between text-emerald-600">
            <span className="text-[11px] font-bold uppercase tracking-wider">Resolved</span>
            <CheckCircleIcon className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-2">{stats.resolved || 0}</p>
          <span className="text-[10px] text-emerald-500 font-medium">Completed resolutions</span>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Closed</span>
            <LockClosedIcon className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-700 mt-2">{stats.closed || 0}</p>
          <span className="text-[10px] text-slate-400 font-medium">Archived & finalized</span>
        </div>
      </div>

      {/* 3. Main Workspace Area: Role Tabs + Filters + Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Workspace Navigation Bar */}
        <div className="border-b border-slate-100 px-6 pt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 overflow-x-auto pb-[-1px]">
            {isSuperOrAdmin && (
              <button
                onClick={() => setActiveTab("all_tickets")}
                className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                  activeTab === "all_tickets"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <TicketIcon className="w-4 h-4" />
                <span>All Organization Tickets</span>
              </button>
            )}

            {(isSuperOrAdmin || isManager) && (
              <button
                onClick={() => setActiveTab("assigned_to_me")}
                className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
                  activeTab === "assigned_to_me"
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <UserCircleIcon className="w-4 h-4" />
                <span>Assigned To Me / Team Queue</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab("my_tickets")}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
                activeTab === "my_tickets"
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <TicketIcon className="w-4 h-4" />
              <span>My Raised Tickets</span>
            </button>

            <button
              onClick={() => setActiveTab("approvals_requests")}
              className={`px-4 py-3 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
                activeTab === "approvals_requests"
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <DocumentCheckIcon className="w-4 h-4" />
              <span>Approvals & Requests</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 font-medium">
            Active view: <span className="font-bold text-slate-700 capitalize">{activeTab.replace(/_/g, " ")}</span>
          </div>
        </div>

        {activeTab === "approvals_requests" ? (
          <div className="p-6">
            <DeptApprovalsModule />
          </div>
        ) : (
          <>
            {/* Filter Controls Row */}
        <div className="p-5 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Ticket ID, subject, requester..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          {/* Dropdown Filters (3 Options: Category, Department, Status) */}
          <div className="flex flex-wrap items-center gap-2">
            {/* 1. Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* 2. Department Filter */}
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              title="Filter by Employee Department"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {/* 3. Status Filter (Clean 3 States: Pending, Accepted, Not Approved) */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Accepted">Accepted</option>
              <option value="Rejected">Not Approved</option>
            </select>

            {(selectedCategory !== "ALL" || selectedStatus !== "ALL" || selectedDepartment !== "ALL" || searchTerm) && (
              <button
                onClick={() => {
                  setSelectedCategory("ALL");
                  setSelectedStatus("ALL");
                  setSelectedDepartment("ALL");
                  setSearchTerm("");
                }}
                className="px-3 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 hover:bg-slate-200/50 rounded-xl transition"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Tickets Table */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-16 flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-semibold text-slate-500">Loading hierarchy tickets...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-16 text-center space-y-3">
              <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto">
                <TicketIcon className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">No Tickets Found</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                There are no tickets matching your current filter criteria or scope.
              </p>
              <button
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-500 transition shadow-sm"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Raise a Ticket</span>
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-600 border-collapse">
              <thead className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400 tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Ticket</th>
                  <th className="py-3.5 px-4">Subject & Category</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Dual Approvals</th>
                  <th className="py-3.5 px-4">Raised By</th>
                  <th className="py-3.5 px-4">Assigned To (Hierarchy)</th>
                  <th className="py-3.5 px-4">Updated</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((t) => {
                  const statusInfo = STATUS_CONFIG[t.status] || STATUS_CONFIG.Open;
                  const priorityInfo = PRIORITIES.find(p => p.value === t.priority) || PRIORITIES[1];

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50/70 transition"
                    >
                      {/* Ticket Number */}
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-600">
                        {t.ticket_number}
                      </td>

                      {/* Subject & Category & Description */}
                      <td className="py-3.5 px-4 max-w-sm">
                        <div className="font-bold text-slate-800" title={t.subject}>
                          {t.subject}
                        </div>
                        {t.description && (
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2" title={t.description}>
                            {t.description}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                            {t.category}
                          </span>
                          {t.attachments_json && t.attachments_json !== "[]" && (
                            <span className="flex items-center text-slate-400" title="Has Attachments">
                              <PaperClipIcon className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Priority */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${priorityInfo.color}`}
                        >
                          {t.priority}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusInfo.bg}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
                          <span>{t.status}</span>
                        </span>
                      </td>

                      {/* Dual Approvals (Dept Head & HR) */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1 text-[10px]">
                          <div className="flex items-center gap-1">
                            <span className="font-semibold text-slate-400 w-9">Dept:</span>
                            {t.dept_head_status === "Approved" ? (
                              <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                <CheckCircleIcon className="w-3 h-3 text-emerald-600" /> Approved
                              </span>
                            ) : t.dept_head_status === "Rejected" ? (
                              <span className="text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                <XMarkIcon className="w-3 h-3 text-rose-600" /> Rejected
                              </span>
                            ) : (
                              <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                <ClockIcon className="w-3 h-3 text-amber-500" /> Pending
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="font-semibold text-slate-400 w-9">HR:</span>
                            {t.hr_status === "Approved" ? (
                              <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                <CheckCircleIcon className="w-3 h-3 text-emerald-600" /> Approved
                              </span>
                            ) : t.hr_status === "Rejected" ? (
                              <span className="text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                <XMarkIcon className="w-3 h-3 text-rose-600" /> Rejected
                              </span>
                            ) : (
                              <span className="text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                <ClockIcon className="w-3 h-3 text-amber-500" /> Pending
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Raised By */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">{t.raised_by_name}</div>
                        <div className="text-[10px] text-slate-400">{t.raised_by_dept || "General"}</div>
                      </td>

                      {/* Assigned To & Hierarchy */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800 flex items-center gap-1">
                          <span>{t.assigned_to_name}</span>
                          {t.hierarchy_level > 1 && (
                            <span className="text-[9px] bg-purple-100 text-purple-700 px-1 rounded font-bold">
                              L{t.hierarchy_level}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-xs" title={t.hierarchy_step}>
                          {t.assigned_to_role || "Reporting Manager"}
                        </div>
                      </td>

                      {/* Created / Updated */}
                      <td className="py-3.5 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                        {new Date(t.updated_at || t.created_at).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </td>

                      {/* Actions & Quick Approval directly in Listing */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {/* Case 1: Rejected by either authority */}
                          {t.dept_head_status === "Rejected" || t.hr_status === "Rejected" || t.status === "Rejected" ? (
                            <span className="text-[11px] font-black text-rose-800 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                              <XMarkIcon className="w-3.5 h-3.5 text-rose-600" />
                              Not Approved
                            </span>
                          ) : /* Case 2: Accepted by BOTH authorities */
                          t.dept_head_status === "Approved" && t.hr_status === "Approved" ? (
                            <span className="text-[11px] font-black text-emerald-800 bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded-full flex items-center gap-1">
                              <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-600" />
                              Accepted
                            </span>
                          ) : /* Case 3: Logged-in user is HR Admin */
                          isStrictHR ? (
                            t.hr_status !== "Approved" ? (
                              <>
                                <button
                                  onClick={(e) => handleQuickApproval(t.id, "hr", "Approved", e)}
                                  disabled={approvingTicketId === t.id}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow-sm transition flex items-center gap-1 cursor-pointer"
                                  title="Approve ticket as HR"
                                >
                                  {approvingTicketId === t.id ? (
                                    <ArrowPathIcon className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <CheckCircleIcon className="w-3.5 h-3.5" />
                                  )}
                                  <span>Approve</span>
                                </button>
                                <button
                                  onClick={(e) => handleQuickApproval(t.id, "hr", "Rejected", e)}
                                  disabled={approvingTicketId === t.id}
                                  className="px-2 py-1 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 text-rose-700 border border-rose-200 font-bold text-[11px] rounded-lg transition cursor-pointer"
                                  title="Not Approve / Reject as HR"
                                >
                                  Not Approve
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                                HR Approved • Awaiting Dept Head
                              </span>
                            )
                          ) : /* Case 4: Logged-in user is Department Head */
                          isStrictDeptHead ? (
                            t.dept_head_status !== "Approved" ? (
                              <>
                                <button
                                  onClick={(e) => handleQuickApproval(t.id, "dept_head", "Approved", e)}
                                  disabled={approvingTicketId === t.id}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow-sm transition flex items-center gap-1 cursor-pointer"
                                  title="Approve ticket as Department Head"
                                >
                                  {approvingTicketId === t.id ? (
                                    <ArrowPathIcon className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <CheckCircleIcon className="w-3.5 h-3.5" />
                                  )}
                                  <span>Approve</span>
                                </button>
                                <button
                                  onClick={(e) => handleQuickApproval(t.id, "dept_head", "Rejected", e)}
                                  disabled={approvingTicketId === t.id}
                                  className="px-2 py-1 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 text-rose-700 border border-rose-200 font-bold text-[11px] rounded-lg transition cursor-pointer"
                                  title="Not Approve / Reject as Department Head"
                                >
                                  Not Approve
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                                Dept Approved • Awaiting HR
                              </span>
                            )
                          ) : /* Case 5: Logged-in user is Elevated Admin / SuperAdmin (View Status Only - No actions) */
                          isElevatedSuperOrAdmin ? (
                            (t.dept_head_status === "Approved" || t.hr_status === "Approved") ? (
                              <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                                Pending (1 of 2 Approved)
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md">
                                Pending (Dept & HR)
                              </span>
                            )
                          ) : /* Case 6: Logged-in user is Employee */
                          (t.dept_head_status === "Approved" || t.hr_status === "Approved") ? (
                            <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                              Pending (1 of 2 Approved)
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md">
                              Pending Approval
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        </>
        )}
      </div>

      {/* 4. RAISE TICKET MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden my-8 animate-fadeIn">
            {/* Modal Header */}
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 bg-indigo-500/20 text-indigo-300 rounded-lg border border-indigo-400/30">
                  <TicketIcon className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white">Raise Support Ticket</h3>
                  <p className="text-[11px] text-slate-400">
                    Calculates and assigns ticket automatically to your reporting hierarchy
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Hierarchy Assignment Preview Banner */}
            <div className="bg-indigo-50/80 border-b border-indigo-100 p-4">
              <div className="flex items-start gap-2.5">
                <SparklesIcon className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                    <span>Hierarchy Target:</span>
                    {previewLoading ? (
                      <span className="text-indigo-500 italic">Calculating reporting chain...</span>
                    ) : hierarchyPreview?.targetAssignee ? (
                      <span className="text-indigo-700 bg-indigo-100/70 px-2 py-0.5 rounded font-black">
                        {hierarchyPreview.targetAssignee.assigneeName} (
                        {hierarchyPreview.targetAssignee.assigneeRole})
                      </span>
                    ) : (
                      <span className="text-indigo-700">Authorized HR/Admin Desk</span>
                    )}
                  </div>
                  <p className="text-[11px] text-indigo-800/80 font-medium">
                    Route:{" "}
                    <span className="font-semibold">
                      {hierarchyPreview?.hierarchyBreadcrumb || "Employee → Reporting Manager"}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Ticket Form */}
            <form onSubmit={handleSubmitCreateTicket} className="p-6 space-y-4">
              {/* Category & Priority Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={createForm.category}
                    onChange={handleCategoryChange}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    required
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={createForm.priority}
                    onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Hierarchy Assignee Selection: Direct Bhejna Kisko Hai */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Send Ticket To (Reporting Hierarchy) <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded">
                    Hierarchy Routing
                  </span>
                </div>
                <select
                  value={createForm.assignedToId}
                  onChange={(e) => setCreateForm({ ...createForm, assignedToId: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                >
                  {hierarchyPreview?.hierarchyChain && hierarchyPreview.hierarchyChain.length > 0 ? (
                    hierarchyPreview.hierarchyChain.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.level === 1 ? "★ " : ""}{opt.label}
                      </option>
                    ))
                  ) : hierarchyPreview?.targetAssignee ? (
                    <option value={hierarchyPreview.targetAssignee.assigneeId}>
                      ★ Reporting Authority: {hierarchyPreview.targetAssignee.assigneeName} ({hierarchyPreview.targetAssignee.assigneeRole})
                    </option>
                  ) : (
                    <option value="sys-admin-fallback">Pooja Hegde (Senior HR Manager)</option>
                  )}

                  {hierarchyPreview?.availableManagers && hierarchyPreview.availableManagers.length > 0 && (
                    <optgroup label="Other Corporate Authorities & Department Leads">
                      {hierarchyPreview.availableManagers
                        .filter(m => !hierarchyPreview?.hierarchyChain?.some(c => c.id === m.id))
                        .map(m => (
                          <option key={m.id} value={m.id}>
                            {m.name} — {m.role} ({m.department || "Corporate"})
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Automatically defaults to your Reporting Manager. You can also route to Department Head or Senior HR.
                </p>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Subject <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Brief summary of the issue or request"
                  value={createForm.subject}
                  onChange={(e) => setCreateForm({ ...createForm, subject: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="Provide comprehensive details, error messages, and context..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 leading-relaxed"
                  required
                />
              </div>

              {/* File Attachments */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700">Attachments</label>
                  <span className="text-[10px] text-slate-400 font-medium">Up to 5 files (Max 25MB total)</span>
                </div>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/20 rounded-xl p-4 text-center cursor-pointer transition"
                >
                  <PaperClipIcon className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                  <p className="text-xs font-bold text-indigo-600">Click to attach files</p>
                  <p className="text-[10px] text-slate-400">PDF, Images, Word, Excel, CSV, Text, Zip supported</p>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileSelect}
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip,.rar"
                    multiple
                    className="hidden"
                  />
                </div>

                {createForm.files.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {createForm.files.map((file, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs"
                      >
                        <span className="truncate font-medium text-slate-700 max-w-xs">{file.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-400">
                            {Math.round(file.size / 1024)} KB
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCreateFile(i)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <XMarkIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Form Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-600/20 transition"
                >
                  {submittingCreate ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <TicketIcon className="w-4 h-4" />
                      <span>Submit & Route Ticket</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

          </div>
  );
}
