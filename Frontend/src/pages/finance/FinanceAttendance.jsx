import React, { useState, useEffect } from "react";
import {
  ClockIcon,
  CalendarIcon,
  SparklesIcon,
  DocumentTextIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon
} from "@heroicons/react/24/outline";
import { fetchFinanceEndpoint, postFinanceEndpoint } from "../../services/hrApi";

export default function FinanceAttendance({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(subTab || "daily-attendance");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const [dailyAttendance, setDailyAttendance] = useState([]);
  const [monthlySummary, setMonthlySummary] = useState([]);
  const [overtime, setOvertime] = useState([]);
  const [leaveSummary, setLeaveSummary] = useState([]);

  // Modals
  const [showPunchModal, setShowPunchModal] = useState(false);
  const [showOtModal, setShowOtModal] = useState(false);

  // Forms
  const [punchForm, setPunchForm] = useState({
    empId: "",
    name: "",
    department: "Operations",
    date: new Date().toISOString().split("T")[0],
    checkIn: "09:00 AM",
    checkOut: "06:00 PM",
    status: "Present",
    workingHours: "9.0",
    remarks: ""
  });

  const [otForm, setOtForm] = useState({
    date: new Date().toISOString().split("T")[0],
    emp_id: "",
    employee_name: "",
    department: "Operations",
    overtime_hours: "2",
    hourly_rate: "250",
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
      const [sumRes, monRes, otRes, lveRes] = await Promise.allSettled([
        fetchFinanceEndpoint("employee-attendance"),
        fetchFinanceEndpoint("monthly-attendance"),
        fetchFinanceEndpoint("overtime-records"),
        fetchFinanceEndpoint("leave-deduction-summary")
      ]);

      if (sumRes.status === "fulfilled" && Array.isArray(sumRes.value?.data)) setDailyAttendance(sumRes.value.data);
      if (monRes.status === "fulfilled" && Array.isArray(monRes.value?.data)) setMonthlySummary(monRes.value.data);
      if (otRes.status === "fulfilled" && Array.isArray(otRes.value?.data)) setOvertime(otRes.value.data);
      if (lveRes.status === "fulfilled" && Array.isArray(lveRes.value?.data)) setLeaveSummary(lveRes.value.data);
    } catch (e) {
      console.error("Attendance fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSavePunch = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("attendance/punch", punchForm);
      onShowToast?.("Attendance punch saved to database successfully!", "success");
      setShowPunchModal(false);
      setPunchForm({ empId: "", name: "", department: "Operations", date: new Date().toISOString().split("T")[0], checkIn: "09:00 AM", checkOut: "06:00 PM", status: "Present", workingHours: "9.0", remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to record punch.", "error");
    }
  };

  const handleSaveOt = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("overtime", otForm);
      onShowToast?.("Overtime record saved to database successfully!", "success");
      setShowOtModal(false);
      setOtForm({ date: new Date().toISOString().split("T")[0], emp_id: "", employee_name: "", department: "Operations", overtime_hours: "2", hourly_rate: "250", remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to log overtime.", "error");
    }
  };

  const subcomponents = [
    { id: "daily-attendance", title: "Daily Attendance", subtitle: "Live biometric roster", icon: ClockIcon, count: dailyAttendance.length },
    { id: "monthly-summary", title: "Monthly Summary", subtitle: "Aggregated monthly hours", icon: CalendarIcon, count: monthlySummary.length },
    { id: "overtime", title: "Overtime", subtitle: "Overtime hours & payouts", icon: SparklesIcon, count: overtime.length },
    { id: "leave-summary", title: "Leave Summary", subtitle: "Deductions & leave ledger", icon: DocumentTextIcon, count: leaveSummary.length }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-2.5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-56 xl:w-60 shrink-0 space-y-1.5">
        <div className="bg-white rounded-2xl p-2 border border-slate-200/90 shadow-sm space-y-1.5">
          <div className="border-b border-slate-100 pb-1.5 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              02 ATTENDANCE SUITE
            </span>
            <h2 className="text-xs font-bold text-slate-800">Module Operations</h2>
          </div>

          <div className="space-y-1">
            {subcomponents.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSubChange(item.id)}
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 ring-1 ring-blue-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div className={`text-[10px] truncate leading-tight ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    {item.count !== undefined && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center ${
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
      <div className="flex-1 min-w-0 w-full space-y-2">
        {/* Top Header */}
        <div className="bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Staff Attendance & Time Office
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live biometric logs, overtime calculation, shift tracking, and leave deduction audit.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "daily-attendance" && (
              <button
                onClick={() => setShowPunchModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Punch Attendance
              </button>
            )}
            {currentView === "overtime" && (
              <button
                onClick={() => setShowOtModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Log Overtime
              </button>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              title="Refresh"
              className="p-2 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 Pastel KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="bg-sky-50/70 border border-sky-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
              <ClockIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-600">DAILY LOGS</div>
              <div className="text-base font-black text-sky-950 font-mono leading-tight">{dailyAttendance.length}</div>
            </div>
          </div>
          <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">PRESENT RATE</div>
              <div className="text-base font-black text-emerald-950 font-mono leading-tight">
                {dailyAttendance.length > 0
                  ? `${((dailyAttendance.filter(a => String(a.status || "").toLowerCase() === "present").length / dailyAttendance.length) * 100).toFixed(1)}%`
                  : "0%"}
              </div>
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">OVERTIME HRS</div>
              <div className="text-base font-black text-amber-950 font-mono leading-tight">
                {overtime.reduce((sum, o) => sum + Number(o.overtime_hours || 0), 0).toFixed(1)} H
              </div>
            </div>
          </div>
          <div className="bg-rose-50/70 border border-rose-100 rounded-xl p-2.5 flex items-center gap-2 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <DocumentTextIcon className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600">LOP DEDUCTIONS</div>
              <div className="text-base font-black text-rose-950 font-mono leading-tight">{leaveSummary.length}</div>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          {currentView === "daily-attendance" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Staff Name</th>
                    <th className="py-2 px-3">Emp ID</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Punch In</th>
                    <th className="py-2 px-3">Punch Out</th>
                    <th className="py-2 px-3">Hours</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyAttendance.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-2 px-3 font-bold text-slate-900">{a.name || a.employee || "Staff"}</td>
                      <td className="py-2 px-3 font-mono text-slate-600">{a.empId || a.employeeId || "EMP"}</td>
                      <td className="py-2 px-3 text-slate-600">{a.department || "Operations"}</td>
                      <td className="py-2 px-3 text-slate-500">{a.date || "—"}</td>
                      <td className="py-2 px-3 font-mono font-medium text-emerald-700">{a.checkIn || a.check_in || "—"}</td>
                      <td className="py-2 px-3 font-mono font-medium text-blue-700">{a.checkOut || a.check_out || "—"}</td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">{a.workingHours || 0} H</td>
                      <td className="py-2 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {a.status || "Present"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {dailyAttendance.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-slate-400">No daily attendance logs found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "monthly-summary" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Total Days Recorded</th>
                    <th className="py-2 px-3">Present Days</th>
                    <th className="py-2 px-3">Absent Days</th>
                    <th className="py-2 px-3">Late Arrivals</th>
                    <th className="py-2 px-3">Average Hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlySummary.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 transition">
                      <td className="py-2 px-3 font-bold text-slate-900">{m.employee_name}</td>
                      <td className="py-2 px-3 text-slate-600">{m.department}</td>
                      <td className="py-2 px-3 font-mono text-slate-700">{m.total_days_recorded}</td>
                      <td className="py-2 px-3 font-mono font-bold text-emerald-700">{m.present_days}</td>
                      <td className="py-2 px-3 font-mono font-bold text-rose-600">{m.absent_days}</td>
                      <td className="py-2 px-3 font-mono text-amber-600">{m.late_days}</td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-900">{m.avg_hours} H</td>
                    </tr>
                  ))}
                  {monthlySummary.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">No monthly summary records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "overtime" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Overtime Hours</th>
                    <th className="py-2 px-3">Hourly Rate</th>
                    <th className="py-2 px-3">Total Payout</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overtime.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-2 px-3 text-slate-500 font-mono">{o.date}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">{o.employee_name}</td>
                      <td className="py-2 px-3 text-slate-600">{o.department}</td>
                      <td className="py-2 px-3 font-mono font-bold text-blue-700">{o.overtime_hours} H</td>
                      <td className="py-2 px-3 font-mono text-slate-600">₹{o.hourly_rate}</td>
                      <td className="py-2 px-3 font-mono font-black text-emerald-700">₹{Number(o.total_amount || 0).toLocaleString()}</td>
                      <td className="py-2 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {o.status || "Approved"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {overtime.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-400">No overtime records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "leave-summary" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Leave Type</th>
                    <th className="py-2 px-3">Period</th>
                    <th className="py-2 px-3">Days</th>
                    <th className="py-2 px-3">Salary Impact</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaveSummary.map((l, i) => (
                    <tr key={i} className="hover:bg-slate-50/70 transition">
                      <td className="py-2 px-3 font-bold text-slate-900">{l.employee_name || l.name || "Employee"}</td>
                      <td className="py-2 px-3 text-slate-700">{l.leave_type || "Leave"}</td>
                      <td className="py-2 px-3 text-slate-500">{l.period || "—"}</td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">{l.days || 1} Days</td>
                      <td className="py-2 px-3 font-medium text-rose-600">{l.impact || "LOP Deduction"}</td>
                      <td className="py-2 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {l.status || "Approved"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {leaveSummary.length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400">No leave summary records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: PUNCH ATTENDANCE */}
      {showPunchModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Punch Employee Attendance</h3>
              <button onClick={() => setShowPunchModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSavePunch} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Employee ID *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. EMP-101"
                    value={punchForm.empId}
                    onChange={(e) => setPunchForm({ ...punchForm, empId: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Staff Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={punchForm.name}
                    onChange={(e) => setPunchForm({ ...punchForm, name: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Punch In Time</label>
                  <input
                    type="text"
                    placeholder="09:00 AM"
                    value={punchForm.checkIn}
                    onChange={(e) => setPunchForm({ ...punchForm, checkIn: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Punch Out Time</label>
                  <input
                    type="text"
                    placeholder="06:00 PM"
                    value={punchForm.checkOut}
                    onChange={(e) => setPunchForm({ ...punchForm, checkOut: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowPunchModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Save Punch</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LOG OVERTIME */}
      {showOtModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Log Employee Overtime</h3>
              <button onClick={() => setShowOtModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveOt} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Staff Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rohan Mehta"
                  value={otForm.employee_name}
                  onChange={(e) => setOtForm({ ...otForm, employee_name: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Overtime Hours *</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    placeholder="e.g. 2.5"
                    value={otForm.overtime_hours}
                    onChange={(e) => setOtForm({ ...otForm, overtime_hours: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Hourly Rate (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 250"
                    value={otForm.hourly_rate}
                    onChange={(e) => setOtForm({ ...otForm, hourly_rate: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowOtModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Record Overtime</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
