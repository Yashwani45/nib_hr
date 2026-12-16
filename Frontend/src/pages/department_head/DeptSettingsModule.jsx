import React, { useState, useEffect } from "react";
import {
  BuildingOffice2Icon,
  UserGroupIcon,
  ShieldCheckIcon,
  PlusIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  TrashIcon,
  TrophyIcon,
  ArrowRightOnRectangleIcon,
  ChartBarIcon,
  ArrowRightIcon,
  Squares2X2Icon
} from "@heroicons/react/24/outline";
import {
  fetchDepartmentHeadEndpoint,
  postDepartmentHeadEndpoint,
  putDepartmentHeadEndpoint,
  deleteDepartmentHeadEndpoint
} from "../../services/hrApi";

const DEFAULT_MODULE_PREFS = {
  dashboard_default_view: "overview",
  dashboard_auto_sync: true,
  work_start_time: "09:00",
  work_end_time: "18:00",
  grace_period_mins: 15,
  max_wfh_days: 4,
  min_leave_notice_days: 3,
  overtime_mode: "Mandatory Pre-Approval",
  review_cycle: "Quarterly",
  task_deadline_reminders: true,
  exit_notice_days: 30,
  exit_asset_clearance_required: true,
  report_default_scope: "Department-Wise",
  ticket_sla_escalation: true,
  weekly_budget_digest: true,
  inapp_approvals: true,
  email_high_expense: true
};

const normalizeSettingsTab = (tab) => {
  if (!tab || tab === "team-structure" || tab === "info" || ["alerts", "announcements", "messages", "notifications"].includes(tab)) return "dept-info";
  if (tab === "policies" || tab === "modules" || tab === "sidebar-modules") return "sidebar-modules";
  if (tab === "approval-rules") return "approval-rules";
  return "dept-info";
};

export default function DeptSettingsModule({ subTab, onNavigate, onOpenModule, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => normalizeSettingsTab(subTab));
  const [loading, setLoading] = useState(false);

  const [branches, setBranches] = useState([]);
  const [settings, setSettings] = useState({
    info: {
      department_name: "Engineering & IT Operations",
      hod_name: "Dr. Rajesh Kulkarni",
      department_email: "engineering@nibinsurance.com",
      cost_center: "CC-ENG-401",
      facility_branch: "NIB Corporate Headquarters",
      annual_budget: 7500000,
      team_size: 12,
      description: "Engineering, Core Cloud Infrastructure, Security and Software Systems.",
      policy_notes: "Standard 5-day week, 2-tier approval for expenses above ₹25,000."
    },
    module_preferences: (() => {
      try {
        const saved = localStorage.getItem("dept_head_module_preferences");
        if (saved) return { ...DEFAULT_MODULE_PREFS, ...JSON.parse(saved) };
      } catch {}
      return { ...DEFAULT_MODULE_PREFS };
    })(),
    rules: []
  });

  const [showRuleModal, setShowRuleModal] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    rule_name: "",
    request_type: "Expense Claim",
    min_amount: "0",
    max_amount: "25000",
    required_levels: 1
  });

  useEffect(() => {
    if (subTab) setCurrentView(normalizeSettingsTab(subTab));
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
        const data = res.data;
        setBranches(Array.isArray(data.branches) ? data.branches : []);
        setSettings((prev) => ({
          ...prev,
          info: { ...prev.info, ...(data.info || {}) },
          module_preferences: {
            ...prev.module_preferences,
            ...(data.module_preferences || {})
          },
          rules: Array.isArray(data.rules) ? data.rules : []
        }));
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

  const handleUpdateInfo = async (e) => {
    e.preventDefault();
    try {
      await putDepartmentHeadEndpoint("settings", {
        ...settings.info,
        module_preferences: settings.module_preferences
      });
      onShowToast?.("Department profile & branch updated successfully!", "success");
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to update settings.", "error");
    }
  };

  const handleSaveModulePreferences = async (e) => {
    e?.preventDefault?.();
    try {
      localStorage.setItem("dept_head_module_preferences", JSON.stringify(settings.module_preferences));
      await putDepartmentHeadEndpoint("settings", {
        ...settings.info,
        module_preferences: settings.module_preferences
      });
      onShowToast?.("Sidebar module settings saved & applied!", "success");
    } catch (err) {
      localStorage.setItem("dept_head_module_preferences", JSON.stringify(settings.module_preferences));
      onShowToast?.("Sidebar module settings saved locally!", "success");
    }
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("settings/rules", ruleForm);
      onShowToast?.("Approval rule added successfully!", "success");
      setShowRuleModal(false);
      setRuleForm({ rule_name: "", request_type: "Expense Claim", min_amount: "0", max_amount: "25000", required_levels: 1 });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save rule.", "error");
    }
  };

  const handleDeleteRule = async (ruleId, ruleName) => {
    if (!window.confirm(`Delete rule "${ruleName}"?`)) return;
    try {
      await deleteDepartmentHeadEndpoint(`settings/rules/${ruleId}`);
      onShowToast?.("Approval rule deleted.", "success");
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to delete rule.", "error");
    }
  };

  const updatePref = (key, val) => {
    setSettings((prev) => ({
      ...prev,
      module_preferences: {
        ...prev.module_preferences,
        [key]: val
      }
    }));
  };

  const tabs = [
    { id: "dept-info", label: "Department Profile", icon: BuildingOffice2Icon },
    { id: "sidebar-modules", label: "Sidebar Module Controls", icon: Squares2X2Icon },
    { id: "approval-rules", label: `Approval Rules (${settings.rules.length})`, icon: ShieldCheckIcon }
  ];

  const prefs = settings.module_preferences;

  return (
    <div className="w-full space-y-3">
      {/* Compact Header & Live Snapshot Strip */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900">
              {settings.info?.department_name || "Department Settings"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "approval-rules" && (
              <button
                type="button"
                onClick={() => setShowRuleModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1"
              >
                <PlusIcon className="w-4 h-4" /> New Rule
              </button>
            )}
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              title="Refresh Settings"
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* Clean 1-Row Pill Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = currentView === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSubChange(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: DEPARTMENT PROFILE */}
      {currentView === "dept-info" && (
        <form onSubmit={handleUpdateInfo} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 text-xs">
          <div className="border-b border-slate-100 pb-2.5 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Departmental Master Record</h3>
              <p className="text-[11px] text-slate-500">Core department profile used across Dashboard, My Profile, and Reports.</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenModule?.("profile", "personal")}
              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Open My Profile</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department Name *</label>
              <input
                type="text"
                required
                value={settings.info?.department_name || ""}
                onChange={(e) => setSettings({ ...settings, info: { ...settings.info, department_name: e.target.value } })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Head of Department (HOD) *</label>
              <input
                type="text"
                required
                value={settings.info?.hod_name || ""}
                onChange={(e) => setSettings({ ...settings, info: { ...settings.info, hod_name: e.target.value } })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Primary Facility Branch</label>
              <select
                value={settings.info?.facility_branch || ""}
                onChange={(e) => setSettings({ ...settings, info: { ...settings.info, facility_branch: e.target.value } })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 focus:bg-white"
              >
                {branches.length > 0 ? (
                  branches.map((b) => (
                    <option key={b.id || b.branch_name} value={b.branch_name}>
                      {b.branch_name}{b.city ? ` (${b.city})` : ""}
                    </option>
                  ))
                ) : (
                  <option value={settings.info?.facility_branch || "NIB Corporate Headquarters"}>
                    {settings.info?.facility_branch || "NIB Corporate Headquarters"}
                  </option>
                )}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department Email</label>
              <input
                type="email"
                value={settings.info?.department_email || ""}
                onChange={(e) => setSettings({ ...settings, info: { ...settings.info, department_email: e.target.value } })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Cost Center Code</label>
              <input
                type="text"
                value={settings.info?.cost_center || ""}
                onChange={(e) => setSettings({ ...settings, info: { ...settings.info, cost_center: e.target.value } })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 focus:bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Budget (₹)</label>
                <input
                  type="number"
                  value={settings.info?.annual_budget || 0}
                  onChange={(e) => setSettings({ ...settings, info: { ...settings.info, annual_budget: parseFloat(e.target.value) || 0 } })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Team Cap</label>
                <input
                  type="number"
                  value={settings.info?.team_size || 0}
                  onChange={(e) => setSettings({ ...settings, info: { ...settings.info, team_size: parseInt(e.target.value, 10) || 0 } })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Department Mandate / Description</label>
              <textarea
                rows="2"
                value={settings.info?.description || ""}
                onChange={(e) => setSettings({ ...settings, info: { ...settings.info, description: e.target.value } })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Internal Policy Notes</label>
              <textarea
                rows="2"
                value={settings.info?.policy_notes || ""}
                onChange={(e) => setSettings({ ...settings, info: { ...settings.info, policy_notes: e.target.value } })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <CheckCircleIcon className="w-4 h-4" /> Save Department Profile
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: SIDEBAR MODULE CONTROLS (1-to-1 with Portal Sidebar) */}
      {currentView === "sidebar-modules" && (
        <form onSubmit={handleSaveModulePreferences} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* 1. Employee Management & Attendance */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <UserGroupIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Employee Management</h4>
                    <p className="text-[10px] text-slate-400">Shift timings, grace period & WFH allowance</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenModule?.("employees", "directory")}
                  className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Open →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Shift Start</label>
                  <input
                    type="time"
                    value={prefs.work_start_time}
                    onChange={(e) => updatePref("work_start_time", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Shift End</label>
                  <input
                    type="time"
                    value={prefs.work_end_time}
                    onChange={(e) => updatePref("work_end_time", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Grace Period (mins)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={prefs.grace_period_mins}
                    onChange={(e) => updatePref("grace_period_mins", parseInt(e.target.value, 10) || 0)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Max WFH Days / Mo</label>
                  <input
                    type="number"
                    min="0"
                    max="22"
                    value={prefs.max_wfh_days}
                    onChange={(e) => updatePref("max_wfh_days", parseInt(e.target.value, 10) || 0)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>
            </div>

            {/* 2. My Performance & Team Tasks */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                    <TrophyIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Performance & Team Tasks</h4>
                    <p className="text-[10px] text-slate-400">Appraisal cycle, task SLA reminders & overtime</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-semibold text-blue-600">
                  <button type="button" onClick={() => onOpenModule?.("performance", "goals")} className="hover:underline cursor-pointer">
                    Performance
                  </button>
                  <span className="text-slate-300">•</span>
                  <button type="button" onClick={() => onOpenModule?.("tasks", "create-tasks")} className="hover:underline cursor-pointer">
                    Tasks →
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Review Cycle</label>
                  <select
                    value={prefs.review_cycle}
                    onChange={(e) => updatePref("review_cycle", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Monthly">Monthly Check-In</option>
                    <option value="Quarterly">Quarterly KPI Review</option>
                    <option value="Half-Yearly">Half-Yearly Review</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Overtime Mode</label>
                  <select
                    value={prefs.overtime_mode}
                    onChange={(e) => updatePref("overtime_mode", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Mandatory Pre-Approval">Mandatory Pre-Approval</option>
                    <option value="Post-Shift HOD Verify">Post-Shift HOD Verify</option>
                    <option value="Comp-Off Credit Only">Comp-Off Credit Only</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.task_deadline_reminders !== false}
                  onChange={(e) => updatePref("task_deadline_reminders", e.target.checked)}
                  className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                />
                <span className="font-semibold text-slate-700">Auto-send task deadline reminders 24h before due date</span>
              </label>
            </div>

            {/* 3. Exit Management */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                    <ArrowRightOnRectangleIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Exit Management</h4>
                    <p className="text-[10px] text-slate-400">Notice period & clearance handover protocol</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenModule?.("exit", "overview")}
                  className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Open →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Standard Notice (days)</label>
                  <input
                    type="number"
                    min="15"
                    max="90"
                    value={prefs.exit_notice_days}
                    onChange={(e) => updatePref("exit_notice_days", parseInt(e.target.value, 10) || 30)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Leave Notice (days)</label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={prefs.min_leave_notice_days}
                    onChange={(e) => updatePref("min_leave_notice_days", parseInt(e.target.value, 10) || 0)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.exit_asset_clearance_required !== false}
                  onChange={(e) => updatePref("exit_asset_clearance_required", e.target.checked)}
                  className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                />
                <span className="font-semibold text-slate-700">Require HOD IT Asset & Knowledge Transfer clearance</span>
              </label>
            </div>

            {/* 4. Dashboard, Internal Reports & Ticket Management */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <ChartBarIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Dashboard, Reports & Tickets</h4>
                    <p className="text-[10px] text-slate-400">Reporting scope & helpdesk SLA escalation</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-semibold text-blue-600">
                  <button type="button" onClick={() => onOpenModule?.("reports", "employee-reports")} className="hover:underline cursor-pointer">
                    Reports
                  </button>
                  <span className="text-slate-300">•</span>
                  <button type="button" onClick={() => onOpenModule?.("tickets")} className="hover:underline cursor-pointer">
                    Tickets →
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Dashboard Start View</label>
                  <select
                    value={prefs.dashboard_default_view}
                    onChange={(e) => updatePref("dashboard_default_view", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="overview">Executive Overview</option>
                    <option value="metrics">Performance Metrics</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Internal Report Scope</label>
                  <select
                    value={prefs.report_default_scope}
                    onChange={(e) => updatePref("report_default_scope", e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="Department-Wise">Department-Wise</option>
                    <option value="Branch-Wise">Selected Branch</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.ticket_sla_escalation !== false}
                  onChange={(e) => updatePref("ticket_sla_escalation", e.target.checked)}
                  className="rounded text-blue-600 w-4 h-4 cursor-pointer"
                />
                <span className="font-semibold text-slate-700">Escalate breached Ticket Management SLAs to HOD</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer shadow-xs flex items-center gap-1.5"
            >
              <CheckCircleIcon className="w-4 h-4" /> Save Sidebar Module Settings
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: APPROVAL RULES */}
      {currentView === "approval-rules" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Approval Limits & Delegation Matrix</h3>
              <p className="text-[11px] text-slate-500">Multi-tier approval thresholds for expenses, leave, purchases, and assets.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowRuleModal(true)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer flex items-center gap-1"
            >
              <PlusIcon className="w-4 h-4" /> Add Rule
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-4">Rule Policy</th>
                  <th className="py-2.5 px-4">Request Type</th>
                  <th className="py-2.5 px-4">Limit Range</th>
                  <th className="py-2.5 px-4">Tiers</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.rules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-bold text-slate-900">{r.rule_name}</td>
                    <td className="py-2.5 px-4 text-slate-600">{r.request_type}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-800">
                      ₹{Number(r.min_amount || 0).toLocaleString("en-IN")} – ₹{Number(r.max_amount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded-lg bg-purple-50 text-purple-700 font-bold text-[10px]">
                        Level {r.required_levels || 1}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Active
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(r.id, r.rule_name)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="Delete Rule"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {settings.rules.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No approval rules configured yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RULE MODAL */}
      {showRuleModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Approval Rule</h3>
              <button onClick={() => setShowRuleModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveRule} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rule Policy Name *</label>
                <input
                  type="text"
                  required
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
                <label className="block font-semibold text-slate-700 mb-1">Required Levels (1–3)</label>
                <input
                  type="number"
                  min="1"
                  max="3"
                  value={ruleForm.required_levels}
                  onChange={(e) => setRuleForm({ ...ruleForm, required_levels: parseInt(e.target.value, 10) || 1 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowRuleModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Create Rule</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
