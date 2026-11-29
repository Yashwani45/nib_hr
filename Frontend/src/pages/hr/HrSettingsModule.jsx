import React, { useState, useEffect } from "react";
import {
  Cog6ToothIcon,
  CheckCircleIcon,
  ShieldCheckIcon,
  EnvelopeIcon,
  DocumentDuplicateIcon,
  ClockIcon
} from "@heroicons/react/24/outline";
import { fetchHrSettings, updateHrSettings } from "../../services/hrApi";

export default function HrSettingsModule({ subTab, onNavigate, onShowToast }) {
  const [config, setConfig] = useState({
    working_hours_per_day: "8.5",
    grace_period_minutes: "15",
    probation_period_days: "90",
    employee_id_prefix: "EMP-",
    default_annual_leaves: "18",
    auto_generate_payslips: "true",
    email_alerts_leaves: "true",
    email_alerts_expenses: "true",
    email_alerts_finance: "true",
    multi_level_approvals: "true"
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetchHrSettings();
        if (res?.success && res.data) {
          setConfig((prev) => ({ ...prev, ...res.data }));
        }
      } catch (e) {
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await updateHrSettings(config);
      if (res?.success) {
        onShowToast?.("HR Configuration settings saved to database successfully!", "success");
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to update settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-6 max-w-2xl">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Cog6ToothIcon className="w-5 h-5 text-slate-700" />
            HR Operational Configuration & Policies
          </h2>
          <p className="text-xs text-slate-500">
            Define organization-wide parameters for attendance grace time, probation periods, and notification workflows.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Section 1: Working Hours & Attendance */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-700">
              <ClockIcon className="w-4 h-4" /> Attendance & Shift Rules
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Standard Work Hours / Day</label>
                <input
                  type="text"
                  value={config.working_hours_per_day}
                  onChange={(e) => setConfig((p) => ({ ...p, working_hours_per_day: e.target.value }))}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Grace Period (Minutes)</label>
                <input
                  type="number"
                  value={config.grace_period_minutes}
                  onChange={(e) => setConfig((p) => ({ ...p, grace_period_minutes: e.target.value }))}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Employee Enrollment */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-700">
              <DocumentDuplicateIcon className="w-4 h-4" /> Employee Defaults
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Employee ID Prefix</label>
                <input
                  type="text"
                  value={config.employee_id_prefix}
                  onChange={(e) => setConfig((p) => ({ ...p, employee_id_prefix: e.target.value }))}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Default Annual Leave Quota</label>
                <input
                  type="number"
                  value={config.default_annual_leaves}
                  onChange={(e) => setConfig((p) => ({ ...p, default_annual_leaves: e.target.value }))}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Notification Alerts */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-700">
              <EnvelopeIcon className="w-4 h-4" /> Automated Email Notifications
            </h3>
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.email_alerts_leaves === "true"}
                  onChange={(e) => setConfig((p) => ({ ...p, email_alerts_leaves: String(e.target.checked) }))}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span className="text-slate-700">Send email alert on new leave requests and status decisions</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.email_alerts_finance === "true"}
                  onChange={(e) => setConfig((p) => ({ ...p, email_alerts_finance: String(e.target.checked) }))}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span className="text-slate-700">Send notification to Finance team on monthly payroll submission</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.email_alerts_expenses === "true"}
                  onChange={(e) => setConfig((p) => ({ ...p, email_alerts_expenses: String(e.target.checked) }))}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span className="text-slate-700">Alert employee on expense claim approval or rejection</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              {saving ? "Saving Policies..." : "Save HR Configuration"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
