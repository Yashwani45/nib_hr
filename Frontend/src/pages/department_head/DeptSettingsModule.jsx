import React, { useState, useEffect } from "react";
import {
  Cog6ToothIcon,
  BuildingOffice2Icon,
  UserGroupIcon,
  ShieldCheckIcon,
  PlusIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  XCircleIcon,
  BellIcon,
  MegaphoneIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  TrashIcon,
  ExclamationTriangleIcon,
  EnvelopeIcon,
  BriefcaseIcon,
  MapPinIcon,
  AdjustmentsHorizontalIcon
} from "@heroicons/react/24/outline";
import {
  fetchDepartmentHeadEndpoint,
  postDepartmentHeadEndpoint,
  putDepartmentHeadEndpoint,
  deleteDepartmentHeadEndpoint
} from "../../services/hrApi";

export default function DeptSettingsModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => {
    if (["alerts", "announcements", "messages"].includes(subTab)) return "notifications";
    return subTab || "dept-info";
  });
  const [loading, setLoading] = useState(false);

  // Department settings master state
  const [settings, setSettings] = useState({
    info: {
      department_name: "Engineering & IT Operations",
      hod_name: "Dr. Rajesh Kulkarni",
      department_email: "engineering@nibinsurance.com",
      cost_center: "CC-ENG-401",
      facility_branch: "Headquarters",
      annual_budget: 7500000,
      team_size: 28,
      description: "Core technical development, cloud infrastructure, and internal enterprise systems.",
      policy_notes: "Standard 5-day work week, 2-tier approval for expenses above ₹25,000. Core hours 10:00 to 17:00."
    },
    rules: [],
    notification_protocols: {
      inapp_approvals: true,
      email_high_expense: true,
      weekly_budget_digest: true,
      ticket_sla_escalation: true,
      announcement_broadcast: true,
      audio_chime: true
    },
    operating_policies: {
      work_start_time: "09:00",
      work_end_time: "18:00",
      grace_period_mins: 15,
      max_wfh_days: 4,
      overtime_approval_mode: "Mandatory Pre-Approval",
      min_leave_notice_days: 3
    }
  });

  // Notifications & Announcements data
  const [notificationsData, setNotificationsData] = useState({
    alerts: [
      { id: "1", title: "Quarterly Budget Audit Scheduled", time: "2 hours ago", type: "warning", message: "Finance team will audit Q4 budget next Tuesday." },
      { id: "2", title: "SLA Metric Achieved 99.95%", time: "5 hours ago", type: "success", message: "Production team achieved peak SLA target for November." },
      { id: "3", title: "Mandatory Fire & Safety Drill", time: "1 day ago", type: "info", message: "All staff are required to attend at 3:00 PM." }
    ],
    announcements: [],
    messages: [
      { id: "1", sender: "Priya Sharma (HR)", subject: "New Joinee Onboarding Plan", preview: "Please review the laptop allocation for developer...", time: "Yesterday" },
      { id: "2", sender: "Anand Verma (Finance)", subject: "Vendor Invoice Cleared", preview: "Server maintenance invoice for Dell has been paid...", time: "2 days ago" }
    ]
  });

  // Modals state
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    rule_name: "",
    request_type: "Expense Claim",
    min_amount: "0",
    max_amount: "25000",
    required_levels: 1
  });

  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    message: "",
    audience: "All Department Staff",
    category: "General Alert",
    priority: "Normal"
  });

  useEffect(() => {
    if (subTab) {
      if (["alerts", "announcements", "messages"].includes(subTab)) {
        setCurrentView("notifications");
      } else {
        setCurrentView(subTab);
      }
    }
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchDepartmentHeadEndpoint("settings");
      if (res?.success && res?.data) {
        setSettings((prev) => ({
          ...prev,
          info: { ...prev.info, ...(res.data.info || {}) },
          rules: res.data.rules || []
        }));
      }

      // Also load notifications & announcements
      const notifRes = await fetchDepartmentHeadEndpoint("notifications").catch(() => null);
      if (notifRes?.success && notifRes?.data) {
        setNotificationsData({
          alerts: notifRes.data.alerts || [],
          announcements: notifRes.data.announcements || [],
          messages: notifRes.data.messages || []
        });
      }
    } catch (e) {
      console.error("Settings fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Update Department Info
  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    try {
      await putDepartmentHeadEndpoint("settings", settings.info);
      onShowToast?.("Department information updated successfully in database!", "success");
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to update settings.", "error");
    }
  };

  // Save Approval Rule
  const handleSaveRule = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("settings/rules", ruleForm);
      onShowToast?.("Approval policy rule saved in database successfully!", "success");
      setShowRuleModal(false);
      setRuleForm({ rule_name: "", request_type: "Expense Claim", min_amount: "0", max_amount: "25000", required_levels: 1 });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save rule.", "error");
    }
  };

  // Delete Approval Rule
  const handleDeleteRule = async (ruleId, ruleName) => {
    if (!window.confirm(`Are you sure you want to delete rule "${ruleName}"?`)) return;
    try {
      await deleteDepartmentHeadEndpoint(`settings/rules/${ruleId}`);
      onShowToast?.("Approval rule deleted successfully!", "success");
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to delete rule.", "error");
    }
  };

  // Post Announcement
  const handleSaveAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("announcements", announcementForm);
      onShowToast?.("Announcement published to department bulletin successfully!", "success");
      setShowAnnouncementModal(false);
      setAnnouncementForm({ title: "", message: "", audience: "All Department Staff", category: "General Alert", priority: "Normal" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to publish announcement.", "error");
    }
  };

  // Save Notification Protocols
  const handleSaveNotificationProtocols = (e) => {
    e?.preventDefault?.();
    try {
      localStorage.setItem("dept_head_notification_protocols", JSON.stringify(settings.notification_protocols));
      onShowToast?.("Notification protocols & alert preferences saved successfully!", "success");
    } catch (err) {
      onShowToast?.("Failed to save notification preferences.", "error");
    }
  };

  // Save Operating Policies
  const handleSaveOperatingPolicies = (e) => {
    e?.preventDefault?.();
    try {
      localStorage.setItem("dept_head_operating_policies", JSON.stringify(settings.operating_policies));
      onShowToast?.("Department operating policies & shift rules saved successfully!", "success");
    } catch (err) {
      onShowToast?.("Failed to save operating policies.", "error");
    }
  };

  const subpoints = [
    {
      id: "dept-info",
      title: "Department Info",
      subtitle: "Charter, budget & mandate",
      icon: BuildingOffice2Icon
    },
    {
      id: "team-structure",
      title: "Team Structure",
      subtitle: "Hierarchy & reporting lines",
      icon: UserGroupIcon,
      count: settings.info?.team_size || 28
    },
    {
      id: "approval-rules",
      title: "Approval Rules",
      subtitle: "Limits & delegation matrix",
      icon: ShieldCheckIcon,
      count: settings.rules?.length || 0
    },
    {
      id: "notifications",
      title: "Alerts & Notifications",
      subtitle: "Protocols, bulletins & alerts",
      icon: BellIcon,
      count: notificationsData.alerts.length + notificationsData.announcements.length
    },
    {
      id: "policies",
      title: "Operating Policies",
      subtitle: "Shifts, grace & WFH rules",
      icon: ClockIcon
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-68 xl:w-72 shrink-0 space-y-3">
        <div className="bg-white rounded-3xl p-4 border border-slate-200/90 shadow-sm space-y-3">
          <div className="border-b border-slate-100 pb-2.5 px-1 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
                DEPARTMENT SETTINGS
              </span>
              <p className="text-xs font-bold text-slate-800">Configuration Suite</p>
            </div>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition cursor-pointer"
              title="Reload settings"
            >
              <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>

          <div className="space-y-1.5">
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

        {/* Quick Department Snapshot Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-4 shadow-sm space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold text-slate-400">Department Status</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Operational
            </span>
          </div>
          <div className="font-black text-sm text-slate-100">{settings.info?.department_name}</div>
          <div className="space-y-1 text-slate-300 text-[11px] pt-1 border-t border-slate-700/60">
            <div className="flex justify-between">
              <span className="text-slate-400">HOD:</span>
              <span className="font-semibold text-slate-200">{settings.info?.hod_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Budget:</span>
              <span className="font-semibold text-emerald-300">₹{(Number(settings.info?.annual_budget) || 7500000).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Team Size:</span>
              <span className="font-semibold text-blue-300">{settings.info?.team_size || 28} Members</span>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: WORKBENCH */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Top Header */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Department Configuration
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView === "notifications" ? "Alerts & Notifications" : currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentView === "dept-info" && "Charter, budgetary cap, leadership contacts, and departmental operational guidelines."}
              {currentView === "team-structure" && "Team hierarchy, reporting lines, technical leads, and individual contributor breakdown."}
              {currentView === "approval-rules" && "Multi-tier approval matrix, financial thresholds, and delegation rules for requests."}
              {currentView === "notifications" && "System audit triggers, communication channels, and department announcement bulletins."}
              {currentView === "policies" && "Shift timing, attendance grace allowances, WFH rules, and overtime authorization."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "approval-rules" && (
              <button
                onClick={() => setShowRuleModal(true)}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20 flex items-center gap-1.5"
              >
                <PlusIcon className="w-4 h-4" /> New Approval Rule
              </button>
            )}
            {currentView === "notifications" && (
              <button
                onClick={() => setShowAnnouncementModal(true)}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20 flex items-center gap-1.5"
              >
                <MegaphoneIcon className="w-4 h-4" /> Post Announcement
              </button>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Settings"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* SUBVIEW 1: DEPARTMENT INFO */}
        {/* ============================================================== */}
        {currentView === "dept-info" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Departmental Master Record</h3>
                <p className="text-xs text-slate-500">Official organizational records, leadership allocation, and financial budget.</p>
              </div>
            </div>

            <form onSubmit={handleUpdateInfo} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department Name *</label>
                  <input
                    type="text"
                    required
                    value={settings.info?.department_name || ""}
                    onChange={(e) => setSettings({ ...settings, info: { ...settings.info, department_name: e.target.value } })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Head of Department (HOD) *</label>
                  <input
                    type="text"
                    required
                    value={settings.info?.hod_name || ""}
                    onChange={(e) => setSettings({ ...settings, info: { ...settings.info, hod_name: e.target.value } })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department Email</label>
                  <input
                    type="email"
                    value={settings.info?.department_email || "engineering@nibinsurance.com"}
                    onChange={(e) => setSettings({ ...settings, info: { ...settings.info, department_email: e.target.value } })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cost Center Code</label>
                  <input
                    type="text"
                    value={settings.info?.cost_center || "CC-ENG-401"}
                    onChange={(e) => setSettings({ ...settings, info: { ...settings.info, cost_center: e.target.value } })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Facility Branch / Location</label>
                  <select
                    value={settings.info?.facility_branch || "Headquarters"}
                    onChange={(e) => setSettings({ ...settings, info: { ...settings.info, facility_branch: e.target.value } })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:bg-white"
                  >
                    <option value="Headquarters">Headquarters</option>
                    <option value="Mumbai Corporate Office">Mumbai Corporate Office</option>
                    <option value="Bengaluru Tech Hub">Bengaluru Tech Hub</option>
                    <option value="Delhi NCR Hub">Delhi NCR Hub</option>
                    <option value="Pune Innovation Center">Pune Innovation Center</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Annual Budget Allocation (₹)</label>
                  <input
                    type="number"
                    value={settings.info?.annual_budget || 0}
                    onChange={(e) => setSettings({ ...settings, info: { ...settings.info, annual_budget: parseFloat(e.target.value) || 0 } })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Authorized Headcount Capacity</label>
                  <input
                    type="number"
                    value={settings.info?.team_size || 28}
                    onChange={(e) => setSettings({ ...settings, info: { ...settings.info, team_size: parseInt(e.target.value, 10) || 0 } })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department Description & Mandate</label>
                <textarea
                  rows="2"
                  value={settings.info?.description || ""}
                  onChange={(e) => setSettings({ ...settings, info: { ...settings.info, description: e.target.value } })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Internal Policy Notes & Guidelines</label>
                <textarea
                  rows="2"
                  value={settings.info?.policy_notes || ""}
                  onChange={(e) => setSettings({ ...settings, info: { ...settings.info, policy_notes: e.target.value } })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer shadow-md shadow-blue-500/20 flex items-center gap-1.5"
                >
                  <CheckCircleIcon className="w-4 h-4" /> Save Department Settings
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 2: TEAM STRUCTURE */}
        {/* ============================================================== */}
        {currentView === "team-structure" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Departmental Organizational Hierarchy</h3>
                <p className="text-xs text-slate-500">Tiered structural levels, reporting lines, and delegation hierarchy.</p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3.5 text-xs">
              {/* Level 1 */}
              <div className="p-4 bg-white rounded-2xl border border-blue-200 shadow-2xs flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-bold flex items-center justify-center text-sm">
                    L1
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Executive Leadership</span>
                    <div className="font-bold text-slate-900 text-sm mt-0.5">{settings.info?.hod_name} (HOD)</div>
                    <p className="text-[11px] text-slate-500">Overall department strategy, budgeting, and final approval signatory.</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-100">
                  Level 1 Approver
                </span>
              </div>

              {/* Level 2 */}
              <div className="pl-6 border-l-2 border-blue-200 space-y-3">
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 font-bold flex items-center justify-center text-sm">
                      L2
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider">Team Leads & Module Owners</span>
                      <div className="font-bold text-slate-800 text-sm mt-0.5">Senior Technical Leads (4 Members)</div>
                      <p className="text-[11px] text-slate-500">Sprint planning, technical reviews, and primary leave endorsement.</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 font-bold text-[10px] border border-purple-100">
                    Level 2 Approver
                  </span>
                </div>

                {/* Level 3 */}
                <div className="pl-6 border-l-2 border-purple-200 space-y-3">
                  <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold flex items-center justify-center text-sm">
                        L3
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Individual Contributors</span>
                        <div className="font-bold text-slate-800 text-sm mt-0.5">Software Developers, QA & DevOps (23 Members)</div>
                        <p className="text-[11px] text-slate-500">Core engineering, deliverables, maintenance, and support tickets.</p>
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-100">
                      Standard Contributor
                    </span>
                  </div>

                  {/* Level 4 */}
                  <div className="pl-6 border-l-2 border-emerald-200">
                    <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Trainees & Interns</span>
                        <div className="font-semibold text-slate-800 mt-0.5">Graduate Trainees (1 Member)</div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold text-[10px]">
                        Probationary
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 3: APPROVAL RULES */}
        {/* ============================================================== */}
        {currentView === "approval-rules" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden space-y-0">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Approval Matrix & Delegation Rules</h3>
                <p className="text-xs text-slate-500">Set multi-tier approval rules and financial authorization limits.</p>
              </div>
              <button
                onClick={() => setShowRuleModal(true)}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <PlusIcon className="w-4 h-4" /> Add Rule
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Policy / Rule Name</th>
                    <th className="p-3.5">Request Type</th>
                    <th className="p-3.5">Min Threshold</th>
                    <th className="p-3.5">Max Threshold</th>
                    <th className="p-3.5">Required Levels</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {settings.rules?.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="p-8 text-center text-slate-400">
                        No custom approval rules defined. Default HOD review applies for all requests.
                      </td>
                    </tr>
                  ) : (
                    settings.rules?.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{r.rule_name}</td>
                        <td className="p-3.5 text-slate-600">{r.request_type}</td>
                        <td className="p-3.5 font-semibold text-slate-800">₹{parseFloat(r.min_amount || 0).toLocaleString()}</td>
                        <td className="p-3.5 font-bold text-slate-900">₹{parseFloat(r.max_amount || 0).toLocaleString()}</td>
                        <td className="p-3.5 text-blue-600 font-bold">{r.required_levels} Level(s)</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => handleDeleteRule(r.id, r.rule_name)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete Rule"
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
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 4: ALERTS & NOTIFICATIONS */}
        {/* ============================================================== */}
        {currentView === "notifications" && (
          <div className="space-y-5">
            {/* 1. Notification Channels & Protocols Card */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Notification Protocols & Trigger Channels</h3>
                  <p className="text-xs text-slate-500">Configure how and when notifications are delivered to the department head.</p>
                </div>
              </div>

              <form onSubmit={handleSaveNotificationProtocols} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">Approval & Finance Triggers</span>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notification_protocols?.inapp_approvals}
                        onChange={(e) => setSettings({
                          ...settings,
                          notification_protocols: { ...settings.notification_protocols, inapp_approvals: e.target.checked }
                        })}
                        className="mt-0.5 rounded text-blue-600 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">In-App Notification on Pending Approvals</span>
                        <p className="text-[11px] text-slate-500">Send instant dashboard notification when staff submits leave or expense claim.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notification_protocols?.email_high_expense}
                        onChange={(e) => setSettings({
                          ...settings,
                          notification_protocols: { ...settings.notification_protocols, email_high_expense: e.target.checked }
                        })}
                        className="mt-0.5 rounded text-blue-600 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Email Alerts on High-Value Claims (&gt; ₹25,000)</span>
                        <p className="text-[11px] text-slate-500">Direct email alert to HOD inbox for expenses requiring multi-tier executive approval.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notification_protocols?.weekly_budget_digest}
                        onChange={(e) => setSettings({
                          ...settings,
                          notification_protocols: { ...settings.notification_protocols, weekly_budget_digest: e.target.checked }
                        })}
                        className="mt-0.5 rounded text-blue-600 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Weekly Department Budget & Task Digest</span>
                        <p className="text-[11px] text-slate-500">Receive Monday morning executive summary of deliverables and burn rate.</p>
                      </div>
                    </label>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">Operational & SLA Alerts</span>
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notification_protocols?.ticket_sla_escalation}
                        onChange={(e) => setSettings({
                          ...settings,
                          notification_protocols: { ...settings.notification_protocols, ticket_sla_escalation: e.target.checked }
                        })}
                        className="mt-0.5 rounded text-blue-600 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Support Ticket SLA Breach Warnings</span>
                        <p className="text-[11px] text-slate-500">Alert HOD when high-severity department tickets exceed the resolution SLA.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notification_protocols?.announcement_broadcast}
                        onChange={(e) => setSettings({
                          ...settings,
                          notification_protocols: { ...settings.notification_protocols, announcement_broadcast: e.target.checked }
                        })}
                        className="mt-0.5 rounded text-blue-600 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Emergency & Fire Drill Broadcasts</span>
                        <p className="text-[11px] text-slate-500">Deliver high-priority bulletins directly across all departmental workstations.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.notification_protocols?.audio_chime}
                        onChange={(e) => setSettings({
                          ...settings,
                          notification_protocols: { ...settings.notification_protocols, audio_chime: e.target.checked }
                        })}
                        className="mt-0.5 rounded text-blue-600 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Audible Desktop Chime</span>
                        <p className="text-[11px] text-slate-500">Play chime alert on workstation when an urgent message arrives.</p>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer shadow-md shadow-blue-500/20 flex items-center gap-1.5"
                  >
                    <CheckCircleIcon className="w-4 h-4" /> Save Notification Protocols
                  </button>
                </div>
              </form>
            </div>

            {/* 2. Active Department Bulletins & Announcements */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Department Bulletins & Announcements</h3>
                  <p className="text-xs text-slate-500">Official notices broadcast to all team members.</p>
                </div>
                <button
                  onClick={() => setShowAnnouncementModal(true)}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <PlusIcon className="w-4 h-4" /> New Bulletin
                </button>
              </div>

              {notificationsData.announcements && notificationsData.announcements.length > 0 ? (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden text-xs">
                  {notificationsData.announcements.map((a) => (
                    <div key={a.id} className="p-4 hover:bg-slate-50 transition flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{a.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100">
                            {a.category || "General"}
                          </span>
                        </div>
                        <p className="text-slate-600 text-xs mt-1">{a.message}</p>
                        <span className="text-[10px] text-slate-400 mt-2 block">
                          Audience: {a.audience} • Published: {new Date(a.published_at || a.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-2xl">
                  No bulletins currently posted. Click "+ New Bulletin" to publish a departmental notice.
                </div>
              )}
            </div>

            {/* 3. System Alerts & Audit Triggers */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-slate-900">Live System Alerts & Audit Triggers</h3>
                <p className="text-xs text-slate-500">Automated triggers from compliance, finance, and system operations.</p>
              </div>

              <div className="space-y-2.5 text-xs">
                {notificationsData.alerts.map((al) => (
                  <div
                    key={al.id}
                    className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 flex items-center justify-between hover:bg-slate-50 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        al.type === "warning"
                          ? "bg-amber-100 text-amber-700"
                          : al.type === "success"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-blue-100 text-blue-700"
                      }`}>
                        <BellIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{al.title}</div>
                        <div className="text-[11px] text-slate-500">{al.message}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400 shrink-0">{al.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 5: OPERATING POLICIES */}
        {/* ============================================================== */}
        {currentView === "policies" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-5">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Department Operational & Attendance Policies</h3>
                <p className="text-xs text-slate-500">Set core working shifts, grace period, overtime pre-requisites, and WFH quotas.</p>
              </div>
            </div>

            <form onSubmit={handleSaveOperatingPolicies} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Core Work Start Time</label>
                  <input
                    type="time"
                    value={settings.operating_policies?.work_start_time || "09:00"}
                    onChange={(e) => setSettings({
                      ...settings,
                      operating_policies: { ...settings.operating_policies, work_start_time: e.target.value }
                    })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Core Work End Time</label>
                  <input
                    type="time"
                    value={settings.operating_policies?.work_end_time || "18:00"}
                    onChange={(e) => setSettings({
                      ...settings,
                      operating_policies: { ...settings.operating_policies, work_end_time: e.target.value }
                    })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Attendance Grace Window (Minutes)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={settings.operating_policies?.grace_period_mins || 15}
                    onChange={(e) => setSettings({
                      ...settings,
                      operating_policies: { ...settings.operating_policies, grace_period_mins: parseInt(e.target.value, 10) || 0 }
                    })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Monthly Allowed WFH Days</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={settings.operating_policies?.max_wfh_days || 4}
                    onChange={(e) => setSettings({
                      ...settings,
                      operating_policies: { ...settings.operating_policies, max_wfh_days: parseInt(e.target.value, 10) || 0 }
                    })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Overtime Authorization Mode</label>
                  <select
                    value={settings.operating_policies?.overtime_approval_mode || "Mandatory Pre-Approval"}
                    onChange={(e) => setSettings({
                      ...settings,
                      operating_policies: { ...settings.operating_policies, overtime_approval_mode: e.target.value }
                    })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:bg-white"
                  >
                    <option value="Mandatory Pre-Approval">Mandatory Pre-Approval</option>
                    <option value="Manager Discretionary">Manager Discretionary</option>
                    <option value="Auto-Approved up to 2 hrs">Auto-Approved up to 2 hrs</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Planned Leave Notice (Days)</label>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={settings.operating_policies?.min_leave_notice_days || 3}
                    onChange={(e) => setSettings({
                      ...settings,
                      operating_policies: { ...settings.operating_policies, min_leave_notice_days: parseInt(e.target.value, 10) || 1 }
                    })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer shadow-md shadow-blue-500/20 flex items-center gap-1.5"
                >
                  <CheckCircleIcon className="w-4 h-4" /> Save Operating Policies
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* RULE MODAL */}
      {showRuleModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Approval Matrix Rule</h3>
              <button onClick={() => setShowRuleModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveRule} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rule Policy Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Standard Petty Expense Auto-Approve"
                  value={ruleForm.rule_name}
                  onChange={(e) => setRuleForm({ ...ruleForm, rule_name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Request Type</label>
                <select
                  value={ruleForm.request_type}
                  onChange={(e) => setRuleForm({ ...ruleForm, request_type: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="Expense Claim">Expense Claim</option>
                  <option value="Leave Application">Leave Application</option>
                  <option value="Purchase Order">Purchase Order</option>
                  <option value="Asset Request">Asset Request</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Amount (₹)</label>
                  <input
                    type="number"
                    value={ruleForm.min_amount}
                    onChange={(e) => setRuleForm({ ...ruleForm, min_amount: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Amount (₹)</label>
                  <input
                    type="number"
                    value={ruleForm.max_amount}
                    onChange={(e) => setRuleForm({ ...ruleForm, max_amount: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Required Approval Levels</label>
                <input
                  type="number"
                  min="1"
                  max="3"
                  value={ruleForm.required_levels}
                  onChange={(e) => setRuleForm({ ...ruleForm, required_levels: parseInt(e.target.value, 10) || 1 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowRuleModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Create Rule</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ANNOUNCEMENT MODAL */}
      {showAnnouncementModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Post Department Bulletin</h3>
              <button onClick={() => setShowAnnouncementModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveAnnouncement} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bulletin Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q4 Sprint Planning Schedule"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={announcementForm.category}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, category: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="General Alert">General Alert</option>
                    <option value="Operational Update">Operational Update</option>
                    <option value="Security & Safety">Security & Safety</option>
                    <option value="Meeting Notice">Meeting Notice</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={announcementForm.priority}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, priority: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Audience</label>
                <select
                  value={announcementForm.audience}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, audience: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="All Department Staff">All Department Staff</option>
                  <option value="Team Leads Only">Team Leads Only</option>
                  <option value="Core Engineering Staff">Core Engineering Staff</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Message Content *</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Enter the announcement message to broadcast..."
                  value={announcementForm.message}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowAnnouncementModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Publish Bulletin</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
