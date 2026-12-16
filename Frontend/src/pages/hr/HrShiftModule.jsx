import React, { useState, useEffect } from "react";
import {
  CalendarDaysIcon,
  ClockIcon,
  UserPlusIcon,
  ArrowPathIcon
} from "@heroicons/react/24/outline";
import {
  fetchHrShifts,
  assignHrShift,
  fetchHrEmployees
} from "../../services/hrApi";

export default function HrShiftModule({ subTab, onNavigate, onShowToast }) {
  const [shifts, setShifts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);

  // Shift assignment state
  const [assignForm, setAssignForm] = useState({
    employeeId: "",
    shift: "General Shift",
    effectiveFrom: new Date().toISOString().split("T")[0],
    effectiveTo: "",
    remarks: ""
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [shiftRes, empRes] = await Promise.all([
        fetchHrShifts(),
        fetchHrEmployees({ status: "Active" })
      ]);
      if (shiftRes?.success) setShifts(shiftRes.data || []);
      if (empRes?.success) {
        setEmployees(empRes.data || []);
        if (empRes.data.length > 0 && !assignForm.employeeId) {
          setAssignForm((p) => ({ ...p, employeeId: empRes.data[0].employeeCode || empRes.data[0].id }));
        }
      }
    } catch (e) {
      onShowToast?.(e.message || "Failed to load shift data.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignForm.employeeId || !assignForm.shift) {
      onShowToast?.("Employee and Shift selection are required.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await assignHrShift(assignForm);
      if (res?.success) {
        onShowToast?.("Shift assigned to employee successfully!", "success");
        onNavigate("shift-master");
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to assign shift.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="smarthr-page-layout space-y-4">
      {/* 1. SHIFT MASTER SUBTAB */}
      {(subTab === "shift-master" || subTab === "shift-schedule" || subTab === "shift-history") && (
        <div className="smarthr-card bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarDaysIcon className="w-5 h-5 text-indigo-600" />
                Shift Master & Roster Definitions
              </h2>
              <p className="text-xs text-slate-500">Configure shift codes, working windows, break durations, and grace limits.</p>
            </div>
            <button
              onClick={() => onNavigate("assign-shift")}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <UserPlusIcon className="w-4 h-4" /> Assign Shift
            </button>
          </div>

          <div className="overflow-x-auto rounded-md border border-[#EDEDED]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3 px-3">Shift Code</th>
                  <th className="py-3 px-3">Shift Name</th>
                  <th className="py-3 px-3">Start Time</th>
                  <th className="py-3 px-3">End Time</th>
                  <th className="py-3 px-3">Grace Limit</th>
                  <th className="py-3 px-3">Break Duration</th>
                  <th className="py-3 px-3">Working Hours</th>
                  <th className="py-3 px-3">Weekly Off</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {shifts.length > 0 ? (
                  shifts.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-600">{s.shiftCode || s.shift_code || "GEN-01"}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{s.shiftName || s.shift_name}</td>
                      <td className="py-2.5 px-3 font-mono">{s.startTime || s.start_time || "09:00"}</td>
                      <td className="py-2.5 px-3 font-mono">{s.endTime || s.end_time || "18:00"}</td>
                      <td className="py-2.5 px-3 font-mono">{s.gracePeriod || s.grace_period || 15} mins</td>
                      <td className="py-2.5 px-3 font-mono">{s.breakDuration || s.break_duration || 60} mins</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-800">{s.workingHours || s.working_hours || 8.0} hrs</td>
                      <td className="py-2.5 px-3">{s.weeklyOff || s.weekly_off || "Saturday, Sunday"}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          {s.status || "Active"}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      {loading ? "Loading shifts..." : "No shifts defined."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. ASSIGN SHIFT SUBTAB */}
      {subTab === "assign-shift" && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-5 max-w-xl">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ClockIcon className="w-5 h-5 text-indigo-600" />
              Employee Shift Assignment
            </h2>
            <p className="text-xs text-slate-500">Allocate operational work hours to employee profiles.</p>
          </div>

          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Select Employee</label>
              <select
                value={assignForm.employeeId}
                onChange={(e) => setAssignForm((p) => ({ ...p, employeeId: e.target.value }))}
                required
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.employeeCode || e.id}>
                    {e.employee_name || e.employeeName} ({e.employeeCode}) — {e.department}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Select Shift</label>
              <select
                value={assignForm.shift}
                onChange={(e) => setAssignForm((p) => ({ ...p, shift: e.target.value }))}
                required
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
              >
                <option value="General Shift">General Shift (09:00 - 18:00)</option>
                <option value="Morning Shift">Morning Shift (07:00 - 16:00)</option>
                <option value="Evening Shift">Evening Shift (14:00 - 23:00)</option>
                <option value="Night Shift">Night Shift (22:00 - 07:00)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Effective From</label>
                <input
                  type="date"
                  value={assignForm.effectiveFrom}
                  onChange={(e) => setAssignForm((p) => ({ ...p, effectiveFrom: e.target.value }))}
                  required
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Effective To (Optional)</label>
                <input
                  type="date"
                  value={assignForm.effectiveTo}
                  onChange={(e) => setAssignForm((p) => ({ ...p, effectiveTo: e.target.value }))}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
              <textarea
                value={assignForm.remarks}
                onChange={(e) => setAssignForm((p) => ({ ...p, remarks: e.target.value }))}
                placeholder="Shift allocation notes..."
                rows={2}
                className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onNavigate("shift-master")}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
              >
                {submitting ? "Assigning..." : "Assign Shift"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
