import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Cog6ToothIcon,
  ShieldCheckIcon,
  EnvelopeIcon,
  DocumentDuplicateIcon,
  ClockIcon,
  UserGroupIcon,
  FolderOpenIcon,
  BellAlertIcon,
  ArrowPathIcon,
  PlusIcon,
  TrashIcon,
  ChevronRightIcon,
  CheckCircleIcon
} from "@heroicons/react/24/outline";
import { fetchHrSettings, updateHrSettings } from "../../services/hrApi";

const DEFAULT_DOC_CATEGORIES = [
  { id: "aadhaar", name: "Aadhaar Card / National ID", required: true },
  { id: "pan", name: "PAN Card / Tax ID", required: true },
  { id: "bank", name: "Bank Passbook / Cancelled Cheque", required: true },
  { id: "offer", name: "Signed Offer & Appointment Letter", required: true },
  { id: "education", name: "Educational Certificates", required: false },
  { id: "experience", name: "Previous Experience / Relieving Letter", required: false }
];

const SETTINGS_TABS = new Set([
  "hr-config",
  "employee-config",
  "document-categories",
  "approval-config",
  "notification-settings"
]);

const DEFAULT_CONFIG = {
  working_hours_per_day: "8.5",
  grace_period_minutes: "15",
  allow_remote_checkin: "true",
  auto_generate_payslips: "true",
  probation_period_days: "90",
  probation_period_months: "3",
  employee_id_prefix: "EMP-",
  default_annual_leaves: "18",
  notice_period_days: "60",
  multi_level_approvals: "true",
  leave_requires_hr_final: "true",
  expense_auto_forward_finance: "true",
  payslip_dual_approval: "true",
  expense_auto_approve_limit: "500",
  email_alerts_leaves: "true",
  email_alerts_expenses: "true",
  email_alerts_finance: "true",
  email_on_leave_apply: "true",
  sms_on_salary_credit: "false",
  document_categories: JSON.stringify(DEFAULT_DOC_CATEGORIES),
  employee_custom_rules: "[]",
  custom_approval_workflows: "[]"
};

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <label className="flex items-start justify-between gap-4 p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 transition cursor-pointer">
      <div className="min-w-0">
        <span className="block text-xs font-bold text-slate-800">{title}</span>
        {description && <span className="block text-[11px] text-slate-500 mt-0.5">{description}</span>}
      </div>
      <div className="relative inline-flex items-center shrink-0 mt-0.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only peer"
        />
        <div className="w-10 h-5 bg-slate-300 rounded-full peer peer-checked:bg-blue-600 transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5 shadow-inner" />
      </div>
    </label>
  );
}

export default function HrSettingsModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() =>
    SETTINGS_TABS.has(subTab) ? subTab : "hr-config"
  );
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryRequired, setNewCategoryRequired] = useState(true);
  const [newEmpRule, setNewEmpRule] = useState({ title: "", policy: "", appliesTo: "All Employees" });
  const [newWorkflow, setNewWorkflow] = useState({ name: "", module: "Leaves", chain: "Manager -> Department Head -> HR" });
  const [inlineHint, setInlineHint] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const catInputRef = useRef(null);
  const empRuleInputRef = useRef(null);
  const workflowInputRef = useRef(null);

  useEffect(() => {
    if (subTab && SETTINGS_TABS.has(subTab)) {
      setCurrentView(subTab);
    }
  }, [subTab]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await fetchHrSettings();
      if (res?.success && res.data) {
        setConfig((prev) => ({ ...prev, ...res.data }));
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load HR settings.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const docCategories = useMemo(() => {
    try {
      const parsed = JSON.parse(config.document_categories || "[]");
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
    return DEFAULT_DOC_CATEGORIES;
  }, [config.document_categories]);

  const employeeCustomRules = useMemo(() => {
    try {
      const parsed = JSON.parse(config.employee_custom_rules || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [config.employee_custom_rules]);

  const customWorkflows = useMemo(() => {
    try {
      const parsed = JSON.parse(config.custom_approval_workflows || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [config.custom_approval_workflows]);

  const persistPatch = async (patch, successMsg) => {
    const nextConfig = { ...config, ...patch };
    setConfig(nextConfig);
    try {
      setSaving(true);
      const res = await updateHrSettings(patch);
      if (res?.success) {
        onShowToast?.(successMsg || "Saved to database successfully!", "success");
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to persist update.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleViewChange = (tabId) => {
    setCurrentView(tabId);
    onNavigate?.(tabId);
  };

  const handleBoolChange = (key, checked) => {
    setConfig((prev) => ({ ...prev, [key]: String(checked) }));
  };

  const handleAddCategory = async (presetName = null) => {
    const trimmed = String(presetName ?? newCategoryName).trim();
    if (!trimmed) {
      setInlineHint({ type: "category", text: "Please type a document name above or pick a quick preset below." });
      catInputRef.current?.focus();
      return;
    }
    setInlineHint({ type: "", text: "" });
    if (docCategories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      onShowToast?.(`"${trimmed}" category already exists.`, "info");
      return;
    }
    const next = [
      ...docCategories,
      { id: `cat-${Date.now()}`, name: trimmed, required: newCategoryRequired }
    ];
    if (!presetName) setNewCategoryName("");
    await persistPatch(
      { document_categories: JSON.stringify(next) },
      `Document category "${trimmed}" added & synced for all employees!`
    );
  };

  const handleToggleCategoryReq = async (id) => {
    const next = docCategories.map((c) => (c.id === id ? { ...c, required: !c.required } : c));
    await persistPatch(
      { document_categories: JSON.stringify(next) },
      "Document requirement updated for all employees!"
    );
  };

  const handleRemoveCategory = async (id) => {
    const next = docCategories.filter((c) => c.id !== id);
    await persistPatch(
      { document_categories: JSON.stringify(next) },
      "Document category removed!"
    );
  };

  const handleAddEmpRule = async (preset = null) => {
    const title = String(preset?.title ?? newEmpRule.title).trim();
    const policy = String(preset?.policy ?? newEmpRule.policy).trim();
    const appliesTo = preset?.appliesTo ?? newEmpRule.appliesTo;
    if (!title || !policy) {
      setInlineHint({ type: "empRule", text: "Please enter both Rule Title and Policy Detail or click a preset below." });
      empRuleInputRef.current?.focus();
      return;
    }
    setInlineHint({ type: "", text: "" });
    const next = [
      ...employeeCustomRules,
      {
        id: `emp-rule-${Date.now()}`,
        title,
        policy,
        appliesTo,
        active: true
      }
    ];
    if (!preset) setNewEmpRule({ title: "", policy: "", appliesTo: "All Employees" });
    await persistPatch(
      { employee_custom_rules: JSON.stringify(next) },
      `Employee rule "${title}" added and saved!`
    );
  };

  const handleToggleEmpRule = async (id) => {
    const next = employeeCustomRules.map((r) => (r.id === id ? { ...r, active: !r.active } : r));
    await persistPatch({ employee_custom_rules: JSON.stringify(next) }, "Employee rule status updated!");
  };

  const handleRemoveEmpRule = async (id) => {
    const next = employeeCustomRules.filter((r) => r.id !== id);
    await persistPatch({ employee_custom_rules: JSON.stringify(next) }, "Employee rule removed!");
  };

  const handleAddWorkflow = async (preset = null) => {
    const name = String(preset?.name ?? newWorkflow.name).trim();
    const module = preset?.module ?? newWorkflow.module;
    const chain = String(preset?.chain ?? newWorkflow.chain).trim();
    if (!name || !chain) {
      setInlineHint({ type: "workflow", text: "Please enter a Workflow Name or pick a quick template below." });
      workflowInputRef.current?.focus();
      return;
    }
    setInlineHint({ type: "", text: "" });
    const next = [
      ...customWorkflows,
      {
        id: `wf-${Date.now()}`,
        name,
        module,
        chain,
        active: true
      }
    ];
    if (!preset) setNewWorkflow({ name: "", module: "Leaves", chain: "Manager -> Department Head -> HR" });
    await persistPatch(
      { custom_approval_workflows: JSON.stringify(next) },
      `Workflow "${name}" added and saved!`
    );
  };

  const handleToggleWorkflow = async (id) => {
    const next = customWorkflows.map((w) => (w.id === id ? { ...w, active: !w.active } : w));
    await persistPatch({ custom_approval_workflows: JSON.stringify(next) }, "Approval workflow updated!");
  };

  const handleRemoveWorkflow = async (id) => {
    const next = customWorkflows.filter((w) => w.id !== id);
    await persistPatch({ custom_approval_workflows: JSON.stringify(next) }, "Approval workflow removed!");
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      const res = await updateHrSettings(config);
      if (res?.success) {
        onShowToast?.("HR settings saved to database successfully!", "success");
        await loadSettings();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to update settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const activeAlertsCount = [
    config.email_alerts_leaves,
    config.email_alerts_expenses,
    config.email_alerts_finance,
    config.email_on_leave_apply,
    config.sms_on_salary_credit
  ].filter((v) => v === "true").length;

  const subpoints = [
    {
      id: "hr-config",
      title: "HR Configuration",
      subtitle: "Attendance & payroll rules",
      icon: Cog6ToothIcon
    },
    {
      id: "employee-config",
      title: "Employee Defaults",
      subtitle: "Prefix, probation & leaves",
      icon: UserGroupIcon
    },
    {
      id: "document-categories",
      title: "Document Categories",
      subtitle: "KYC & onboarding docs",
      icon: FolderOpenIcon,
      count: docCategories.length
    },
    {
      id: "approval-config",
      title: "Approval Workflows",
      subtitle: "Multi-level & auto rules",
      icon: ShieldCheckIcon
    },
    {
      id: "notification-settings",
      title: "Notifications",
      subtitle: "Email & SMS alerts",
      icon: BellAlertIcon,
      count: activeAlertsCount
    }
  ];

  return (
    <div className="smarthr-page-layout flex flex-col lg:flex-row items-start gap-4">
      {/* Left Vertical Settings Submenu */}
      <div className="smarthr-card w-full lg:w-64 xl:w-68 bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm shrink-0 space-y-2.5 lg:sticky lg:top-[84px]">
        <div className="border-b border-slate-100 pb-2 px-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
            SETTINGS SUITE
          </span>
          <p className="text-xs font-bold text-slate-800">Policy & Rules</p>
        </div>

        <div className="space-y-1">
          {subpoints.map((sp) => {
            const Icon = sp.icon;
            const isActive = currentView === sp.id;
            return (
              <button
                key={sp.id}
                type="button"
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
                        isActive ? "bg-white text-[#F26522] font-black" : "bg-slate-100 text-slate-600 border border-slate-200/80"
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

      {/* Right Content Panel */}
      <div className="flex-1 min-w-0 w-full space-y-5">
        {/* 4 Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-10 h-10">
              <ClockIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                SHIFT STANDARD
              </span>
              <span className="text-sm font-black text-slate-900">{config.working_hours_per_day} Hrs / Day</span>
            </div>
          </div>

          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-10 h-10">
              <DocumentDuplicateIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                PROBATION POLICY
              </span>
              <span className="text-sm font-black text-slate-900">{config.probation_period_days} Days</span>
            </div>
          </div>

          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-10 h-10">
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                APPROVAL CHAIN
              </span>
              <span className="text-sm font-black text-slate-900">
                {config.multi_level_approvals === "true" ? "Multi-Level" : "Single-Step"}
              </span>
            </div>
          </div>

          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-10 h-10">
              <BellAlertIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                ACTIVE ALERTS
              </span>
              <span className="text-sm font-black text-slate-900">{activeAlertsCount} / 5 Enabled</span>
            </div>
          </div>
        </div>

        {/* Main Settings Card */}
        <form onSubmit={handleSave} className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                  <Cog6ToothIcon className="w-5 h-5" />
                </span>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  {subpoints.find((s) => s.id === currentView)?.title || "HR Configuration"}
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Configure organization-wide HRMS rules, defaults, approvals, and automated notifications.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadSettings}
                disabled={loading}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer"
              >
                <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
                <span>Reload</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <CheckCircleIcon className="w-4 h-4" />
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </div>

          {/* VIEW 1: HR CONFIGURATION */}
          {currentView === "hr-config" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Standard Work Hours / Day
                  </label>
                  <input
                    type="text"
                    value={config.working_hours_per_day}
                    onChange={(e) => setConfig((p) => ({ ...p, working_hours_per_day: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Attendance Grace Period (Minutes)
                  </label>
                  <input
                    type="number"
                    value={config.grace_period_minutes}
                    onChange={(e) => setConfig((p) => ({ ...p, grace_period_minutes: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ToggleRow
                  title="Allow Remote / Mobile Check-In"
                  description="Permits employees to punch attendance outside office geo-fence."
                  checked={config.allow_remote_checkin === "true"}
                  onChange={(val) => handleBoolChange("allow_remote_checkin", val)}
                />
                <ToggleRow
                  title="Auto-Generate Monthly Payslips"
                  description="Automatically generate employee payslips when payroll cycle closes."
                  checked={config.auto_generate_payslips === "true"}
                  onChange={(val) => handleBoolChange("auto_generate_payslips", val)}
                />
              </div>
            </div>
          )}

          {/* VIEW 2: EMPLOYEE DEFAULTS & CUSTOM RULES */}
          {currentView === "employee-config" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Employee ID Prefix
                  </label>
                  <input
                    type="text"
                    value={config.employee_id_prefix}
                    onChange={(e) => setConfig((p) => ({ ...p, employee_id_prefix: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Default Annual Leave Quota (Days)
                  </label>
                  <input
                    type="number"
                    value={config.default_annual_leaves}
                    onChange={(e) => setConfig((p) => ({ ...p, default_annual_leaves: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Probation Period (Days)
                  </label>
                  <input
                    type="number"
                    value={config.probation_period_days}
                    onChange={(e) => setConfig((p) => ({ ...p, probation_period_days: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Standard Notice Period (Days)
                  </label>
                  <input
                    type="number"
                    value={config.notice_period_days}
                    onChange={(e) => setConfig((p) => ({ ...p, notice_period_days: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              {/* Custom Employee Rules Builder */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Custom Employee Rules &amp; Policies ({employeeCustomRules.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    ref={empRuleInputRef}
                    type="text"
                    value={newEmpRule.title}
                    onChange={(e) => {
                      setNewEmpRule((p) => ({ ...p, title: e.target.value }));
                      if (inlineHint.type === "empRule") setInlineHint({ type: "", text: "" });
                    }}
                    placeholder="Rule Title (e.g. WFH Allowance)"
                    className="sm:col-span-4 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    value={newEmpRule.policy}
                    onChange={(e) => {
                      setNewEmpRule((p) => ({ ...p, policy: e.target.value }));
                      if (inlineHint.type === "empRule") setInlineHint({ type: "", text: "" });
                    }}
                    placeholder="Policy detail (e.g. Max 2 WFH days per week)"
                    className="sm:col-span-4 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <select
                    value={newEmpRule.appliesTo}
                    onChange={(e) => setNewEmpRule((p) => ({ ...p, appliesTo: e.target.value }))}
                    className="sm:col-span-2 text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="All Employees">All Employees</option>
                    <option value="Full-Time">Full-Time</option>
                    <option value="Probation">Probation</option>
                    <option value="Contract">Contract</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleAddEmpRule()}
                    className="sm:col-span-2 flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <PlusIcon className="w-4 h-4" />
                    <span>Add Rule</span>
                  </button>
                </div>
                {inlineHint.type === "empRule" && (
                  <p className="text-[11px] font-semibold text-amber-600">{inlineHint.text}</p>
                )}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400 font-semibold">Quick Add:</span>
                  {[
                    { title: "Work From Home Policy", policy: "Up to 2 WFH days/week after probation", appliesTo: "Full-Time" },
                    { title: "Comp-Off Credit", policy: "1 Comp-Off day for weekend/holiday shift", appliesTo: "All Employees" },
                    { title: "Probation Leave Cap", policy: "Max 1 paid leave/month during probation", appliesTo: "Probation" }
                  ].map((p) => (
                    <button
                      key={p.title}
                      type="button"
                      onClick={() => handleAddEmpRule(p)}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 font-semibold transition cursor-pointer"
                    >
                      + {p.title}
                    </button>
                  ))}
                </div>

                {employeeCustomRules.length > 0 && (
                  <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden">
                    {employeeCustomRules.map((rule) => (
                      <div key={rule.id} className="flex items-center justify-between gap-3 px-4 py-3 bg-white">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">{rule.title}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {rule.appliesTo}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{rule.policy}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleEmpRule(rule.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                              rule.active
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-500 border border-slate-200"
                            }`}
                          >
                            {rule.active ? "Active" : "Paused"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveEmpRule(rule.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 3: DOCUMENT CATEGORIES */}
          {currentView === "document-categories" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  ref={catInputRef}
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => {
                    setNewCategoryName(e.target.value);
                    if (inlineHint.type === "category") setInlineHint({ type: "", text: "" });
                  }}
                  placeholder="Add document category (e.g. Passport / Driving License)..."
                  className="flex-1 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <label className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer bg-slate-50">
                  <input
                    type="checkbox"
                    checked={newCategoryRequired}
                    onChange={(e) => setNewCategoryRequired(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span>Mandatory</span>
                </label>
                <button
                  type="button"
                  onClick={() => handleAddCategory()}
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                >
                  <PlusIcon className="w-4 h-4" />
                  <span>Add Category</span>
                </button>
              </div>
              {inlineHint.type === "category" && (
                <p className="text-[11px] font-semibold text-amber-600">{inlineHint.text}</p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-400 font-semibold">Quick Add:</span>
                {["Passport", "Driving License", "Police Verification", "Medical Fitness Certificate"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleAddCategory(preset)}
                    className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 font-semibold transition cursor-pointer"
                  >
                    + {preset}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden">
                {docCategories.map((cat) => (
                  <div key={cat.id} className="flex items-center justify-between px-4 py-3 bg-white hover:bg-slate-50/70 transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <FolderOpenIcon className="w-4 h-4 text-blue-600 shrink-0" />
                      <span className="text-xs font-bold text-slate-800 truncate">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleCategoryReq(cat.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition ${
                          cat.required
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {cat.required ? "Mandatory" : "Optional"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(cat.id)}
                        title="Remove Category"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-emerald-600 font-semibold">
                Changes save automatically to database and sync with every employee&apos;s My Documents portal.
              </p>
            </div>
          )}

          {/* VIEW 4: APPROVAL WORKFLOWS */}
          {currentView === "approval-config" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ToggleRow
                  title="Multi-Level Approval Hierarchy"
                  description="Require Department Head approval before final HR sign-off."
                  checked={config.multi_level_approvals === "true"}
                  onChange={(val) => handleBoolChange("multi_level_approvals", val)}
                />
                <ToggleRow
                  title="HR Final Sign-off on Leave Requests"
                  description="Leave requests require HR verification even after manager approval."
                  checked={config.leave_requires_hr_final === "true"}
                  onChange={(val) => handleBoolChange("leave_requires_hr_final", val)}
                />
                <ToggleRow
                  title="Auto-Forward Expenses to Finance"
                  description="Approved expense reimbursements move directly to Finance payout queue."
                  checked={config.expense_auto_forward_finance === "true"}
                  onChange={(val) => handleBoolChange("expense_auto_forward_finance", val)}
                />
                <ToggleRow
                  title="Dual Approval for Payslip Download"
                  description="Require Reporting Manager + Department HR unlock for employee payslip PDFs."
                  checked={config.payslip_dual_approval === "true"}
                  onChange={(val) => handleBoolChange("payslip_dual_approval", val)}
                />
              </div>
              <div className="max-w-xs">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instant Auto-Approve Expense Limit (₹)
                </label>
                <input
                  type="number"
                  value={config.expense_auto_approve_limit}
                  onChange={(e) => setConfig((p) => ({ ...p, expense_auto_approve_limit: e.target.value }))}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>

              {/* Custom Approval Workflows Builder */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                  Custom Approval Workflows ({customWorkflows.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    ref={workflowInputRef}
                    type="text"
                    value={newWorkflow.name}
                    onChange={(e) => {
                      setNewWorkflow((p) => ({ ...p, name: e.target.value }));
                      if (inlineHint.type === "workflow") setInlineHint({ type: "", text: "" });
                    }}
                    placeholder="Workflow Name (e.g. Asset Handover Approval)"
                    className="sm:col-span-4 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <select
                    value={newWorkflow.module}
                    onChange={(e) => setNewWorkflow((p) => ({ ...p, module: e.target.value }))}
                    className="sm:col-span-2 text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Leaves">Leaves</option>
                    <option value="Expenses">Expenses</option>
                    <option value="Documents">Documents</option>
                    <option value="Assets">Assets</option>
                    <option value="Payslip">Payslip</option>
                    <option value="Exit">Exit</option>
                  </select>
                  <input
                    type="text"
                    value={newWorkflow.chain}
                    onChange={(e) => {
                      setNewWorkflow((p) => ({ ...p, chain: e.target.value }));
                      if (inlineHint.type === "workflow") setInlineHint({ type: "", text: "" });
                    }}
                    placeholder="Chain (e.g. Manager -> Dept Head -> HR)"
                    className="sm:col-span-4 text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddWorkflow()}
                    className="sm:col-span-2 flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <PlusIcon className="w-4 h-4" />
                    <span>Add Workflow</span>
                  </button>
                </div>
                {inlineHint.type === "workflow" && (
                  <p className="text-[11px] font-semibold text-amber-600">{inlineHint.text}</p>
                )}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400 font-semibold">Quick Templates:</span>
                  {[
                    { name: "Asset Allocation Approval", module: "Assets", chain: "Manager -> HR -> IT Admin" },
                    { name: "KYC Document Verification", module: "Documents", chain: "HR -> Compliance" },
                    { name: "Exit Clearance Sign-off", module: "Exit", chain: "Manager -> IT -> Finance -> HR" }
                  ].map((wf) => (
                    <button
                      key={wf.name}
                      type="button"
                      onClick={() => handleAddWorkflow(wf)}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 font-semibold transition cursor-pointer"
                    >
                      + {wf.name}
                    </button>
                  ))}
                </div>

                {customWorkflows.length > 0 && (
                  <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden">
                    {customWorkflows.map((wf) => (
                      <div key={wf.id} className="flex items-center justify-between gap-3 px-4 py-3 bg-white">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">{wf.name}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {wf.module}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 font-mono">{wf.chain}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleWorkflow(wf.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                              wf.active
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-500 border border-slate-200"
                            }`}
                          >
                            {wf.active ? "Active" : "Disabled"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveWorkflow(wf.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 5: NOTIFICATIONS */}
          {currentView === "notification-settings" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ToggleRow
                title="Leave Status Decision Emails"
                description="Send email alert on new leave requests and approval/rejection decisions."
                checked={config.email_alerts_leaves === "true"}
                onChange={(val) => handleBoolChange("email_alerts_leaves", val)}
              />
              <ToggleRow
                title="Leave Application Receipt Alert"
                description="Notify reporting manager and HR immediately when staff applies for leave."
                checked={config.email_on_leave_apply === "true"}
                onChange={(val) => handleBoolChange("email_on_leave_apply", val)}
              />
              <ToggleRow
                title="Expense Claim Status Emails"
                description="Notify employees when claims are approved, rejected, or disbursed."
                checked={config.email_alerts_expenses === "true"}
                onChange={(val) => handleBoolChange("email_alerts_expenses", val)}
              />
              <ToggleRow
                title="Finance Payroll Submission Alerts"
                description="Send alert to Finance & Accounts team on monthly salary disbursement request."
                checked={config.email_alerts_finance === "true"}
                onChange={(val) => handleBoolChange("email_alerts_finance", val)}
              />
              <ToggleRow
                title="SMS Alert on Salary Credit"
                description="Send SMS notification to employee mobile number on payroll payout."
                checked={config.sms_on_salary_credit === "true"}
                onChange={(val) => handleBoolChange("sms_on_salary_credit", val)}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <CheckCircleIcon className="w-4 h-4" />
              <span>{saving ? "Saving Policies..." : "Save HR Configuration"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
