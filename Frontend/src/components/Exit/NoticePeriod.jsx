// Frontend/src/components/Exit/NoticePeriod.jsx
import React, { useEffect, useState, useMemo } from "react";
import { apiFetch } from "../../services/hrApi";
import { 
  MagnifyingGlassIcon, 
  BuildingOfficeIcon, 
  PlusIcon, 
  XMarkIcon,
  CheckCircleIcon,
  ClockIcon,
  ArrowPathIcon
} from "@heroicons/react/24/outline";
import { SAMPLE_NOTICES, SAMPLE_RESIGNATIONS, matchesDepartment } from "./exitData";

const NoticePeriod = ({ user, isHR: propIsHR, isDeptHead: propIsDeptHead, isEmployee: propIsEmployee, readOnly, departmentFilter: propDeptFilter }) => {
  const userRole = String(
    (typeof user?.role === "object" ? user?.role?.name : user?.role) || ""
  ).toLowerCase().trim();

  const isElevatedAdmin = userRole === "admin" || userRole === "superadmin" || userRole === "system_admin";
  const isDeptHead = !isElevatedAdmin && (propIsDeptHead !== undefined ? propIsDeptHead : (userRole.includes("head") || userRole === "hod" || userRole === "departmenthead" || (userRole.includes("manager") && !userRole.includes("hr"))));
  const hasFullAccess = isElevatedAdmin || userRole === "hr" || userRole === "hradmin" || userRole === "human resources" || userRole.includes("hr manager") || userRole.includes("hr executive");
  const isHR = readOnly ? false : (propIsHR !== undefined ? propIsHR : (hasFullAccess && !isDeptHead));
  const isEmployee = propIsEmployee !== undefined ? propIsEmployee : (!hasFullAccess && !isDeptHead);

  const getInitialRecords = () => {
    try {
      const stored = localStorage.getItem("hrms_exit_notices");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map(r => ({
            ...r,
            department: (String(r.department || "").trim().toLowerCase() === "information technology" || String(r.department || "").trim().toLowerCase() === "engineering") ? "Engineering & IT Operations" : r.department
          }));
          const ids = new Set(normalized.map(p => String(p.employee_id || p.id)));
          const missing = SAMPLE_NOTICES.filter(s => !ids.has(String(s.employee_id || s.id)));
          const merged = [...normalized, ...missing];
          localStorage.setItem("hrms_exit_notices", JSON.stringify(merged));
          return merged;
        }
      }
    } catch (e) {}
    return SAMPLE_NOTICES;
  };

  const [records, setRecords] = useState(getInitialRecords);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState(isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations") : (propDeptFilter || "All Departments"));
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editingId, setEditingId] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newNoticeForm, setNewNoticeForm] = useState({
    employeeName: "",
    employee_id: "",
    department: "Engineering & IT Operations",
    email: "",
    startDate: new Date().toISOString().split("T")[0],
    originalLwd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    noticePeriodDays: 30,
    earlyRelease: false,
    noticeBuyout: false,
    noticeBuyoutAmount: 0
  });

  const [formData, setFormData] = useState({
    revisedLwd: "",
    earlyRelease: false,
    noticeBuyout: false,
    noticeBuyoutAmount: 0,
    extensionDays: 0,
    status: "Active"
  });

  // Sync with propDeptFilter if passed from parent
  useEffect(() => {
    if (isDeptHead) {
      setSelectedDept(propDeptFilter || user?.department || "Engineering & IT Operations");
    } else if (propDeptFilter) {
      setSelectedDept(propDeptFilter);
    }
  }, [propDeptFilter, isDeptHead, user]);

  const persistAndSync = (newRecords) => {
    setRecords(newRecords);
    try {
      localStorage.setItem("hrms_exit_notices", JSON.stringify(newRecords));
      window.dispatchEvent(new Event("hrms_exit_data_updated"));
    } catch (err) {
      console.warn("Storage sync failed:", err);
    }
  };

  const fetchNoticePeriods = async () => {
    try {
      const response = await apiFetch("/api/exit/notice-periods");
      if (response && response.success && Array.isArray(response.data) && response.data.length > 0) {
        const raw = response.data || [];
        const normalized = raw.map(r => ({
          ...r,
          employeeName: r.employeeName || r.employee?.employeeName || r.employee_id || "Employee",
          department: (r.department === "Information Technology" || r.department === "Engineering") ? "Engineering & IT Operations" : (r.department || r.employee?.department || "General"),
          email: r.email || r.employee?.email || `${(r.employee_id || "emp").toLowerCase()}@nibhr.com`,
          startDate: r.notice_start_date || r.startDate || r.resignation_date || "2026-10-15",
          revisedLwd: r.revised_lwd || r.revisedLwd || r.original_lwd || r.originalLwd || r.proposed_lwd || "2026-11-15",
          originalLwd: r.original_lwd || r.originalLwd || r.proposed_lwd || "2026-11-15",
          noticePeriodDays: r.notice_days || r.noticePeriodDays || 30,
          completedDays: r.completed_days !== undefined ? r.completed_days : (r.completedDays || 0),
          remainingDays: r.remaining_days !== undefined ? r.remaining_days : (r.remainingDays || 0),
          earlyRelease: !!(r.early_release || r.earlyRelease),
          noticeBuyout: !!(r.notice_buyout || r.noticeBuyout),
          noticeBuyoutAmount: Number(r.buyout_amount || r.noticeBuyoutAmount || 0),
          extensionDays: Number(r.extension_days || r.extensionDays || 0),
          status: r.status || "Active"
        }));
        setRecords(normalized);
      } else {
        const stored = localStorage.getItem("hrms_exit_notices");
        if (!stored || stored === "[]") {
          setRecords(SAMPLE_NOTICES);
        }
      }
    } catch (err) {
      console.warn("Using sample fallback for notice periods:", err);
      const stored = localStorage.getItem("hrms_exit_notices");
      if (!stored || stored === "[]") {
        setRecords(SAMPLE_NOTICES);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNoticePeriods();
  }, []);

  // Real-time synchronization
  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem("hrms_exit_notices");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRecords(parsed);
          }
        }
      } catch (e) {}
    };
    window.addEventListener("hrms_exit_data_updated", handleSync);
    return () => window.removeEventListener("hrms_exit_data_updated", handleSync);
  }, []);

  const departmentList = useMemo(() => {
    const set = new Set(["All Departments"]);
    records.forEach(r => {
      if (r.department) set.add(r.department.trim());
    });
    ["Information Technology", "Human Resources", "Finance & Accounts", "Sales & Marketing", "Underwriting & Operations", "Front Desk & Administration"].forEach(d => set.add(d));
    return Array.from(set);
  }, [records]);

  const filteredRecords = useMemo(() => {
    let list = records;

    // Strict Employee Isolation: Employees only view their own notice period
    if (isEmployee) {
      const empId = String(user?.employeeId || user?.empId || user?.id || "").toLowerCase().trim();
      const empName = String(user?.name || user?.employeeName || "").toLowerCase().trim();
      const empEmail = String(user?.email || "").toLowerCase().trim();

      const myRecords = list.filter(r => {
        const rEmpId = String(r.employee_id || r.employeeId || "").toLowerCase().trim();
        const rName = String(r.employeeName || r.employee || "").toLowerCase().trim();
        const rEmail = String(r.email || "").toLowerCase().trim();
        return (empId && rEmpId === empId) || (empName && (rName.includes(empName) || empName.includes(rName))) || (empEmail && rEmail === empEmail);
      });

      if (myRecords.length > 0) {
        list = myRecords;
      }
    }

    return list.filter(r => {
      const q = String(search || "").trim().toLowerCase();
      const empName = String(r.employeeName || r.employee?.employeeName || "").toLowerCase();
      const empId = String(r.employee_id || r.employeeId || "").toLowerCase();
      const empDept = String(r.department || r.employee?.department || "").toLowerCase();

      const matchSearch = !q || empName.includes(q) || empId.includes(q) || empDept.includes(q);

      const targetDept = isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations").trim() : String(selectedDept || "").trim();
      const isAll = !isDeptHead && (!selectedDept || targetDept.toLowerCase() === "all departments" || targetDept.toLowerCase() === "all");
      const matchDept = isAll || matchesDepartment(r.department, targetDept);

      const matchStatus = statusFilter === "ALL" || String(r.status || "").toUpperCase() === statusFilter.toUpperCase();

      return matchSearch && matchDept && matchStatus;
    });
  }, [records, search, selectedDept, statusFilter, isDeptHead, propDeptFilter, user, isEmployee]);

  // Summary Metrics
  const noticeStats = useMemo(() => {
    const list = filteredRecords;
    const active = list.filter(r => r.status === "Active").length;
    const completed = list.filter(r => r.status === "Completed").length;
    const waived = list.filter(r => r.status === "Waived" || r.earlyRelease).length;
    const buyoutTotal = list.reduce((sum, r) => sum + Number(r.noticeBuyoutAmount || 0), 0);
    return { active, completed, waived, buyoutTotal, total: list.length };
  }, [filteredRecords]);

  const handleEdit = (r) => {
    setEditingId(r.id);
    setFormData({
      revisedLwd: r.revisedLwd || r.originalLwd || "",
      earlyRelease: r.earlyRelease || false,
      noticeBuyout: r.noticeBuyout || false,
      noticeBuyoutAmount: r.noticeBuyoutAmount || 0,
      extensionDays: r.extensionDays || 0,
      status: r.status || "Active"
    });
  };

  const handleSave = async (id) => {
    const updated = records.map(item => item.id === id ? { ...item, ...formData } : item);
    persistAndSync(updated);
    setEditingId(null);

    try {
      await apiFetch(`/api/exit/notice-periods/${id}`, {
        method: "PUT",
        body: JSON.stringify(formData)
      });
    } catch (err) {
      console.warn("Notice update API warning:", err);
    }
  };

  const handleMarkCompleted = (id) => {
    const updated = records.map(item =>
      item.id === id
        ? { ...item, status: "Completed", remainingDays: 0 }
        : item
    );
    persistAndSync(updated);
    alert("Notice period marked as Completed successfully.");
  };

  const handleWaiveNotice = (id) => {
    const updated = records.map(item =>
      item.id === id
        ? { ...item, status: "Waived", earlyRelease: true, remainingDays: 0 }
        : item
    );
    persistAndSync(updated);
    alert("Notice period waived / early release confirmed.");
  };

  const handleCreateNotice = (e) => {
    e.preventDefault();
    if (!newNoticeForm.employeeName.trim()) {
      alert("Please enter employee name.");
      return;
    }
    const newRecord = {
      id: Date.now(),
      employeeName: newNoticeForm.employeeName.trim(),
      employee_id: newNoticeForm.employee_id.trim() || `EMP${Math.floor(1000 + Math.random() * 9000)}`,
      department: newNoticeForm.department,
      designation: "Staff Specialist",
      email: newNoticeForm.email.trim() || `${newNoticeForm.employeeName.toLowerCase().replace(/\s+/g, ".")}@nibhr.com`,
      startDate: newNoticeForm.startDate,
      originalLwd: newNoticeForm.originalLwd,
      revisedLwd: newNoticeForm.originalLwd,
      noticePeriodDays: parseInt(newNoticeForm.noticePeriodDays) || 30,
      completedDays: 0,
      remainingDays: parseInt(newNoticeForm.noticePeriodDays) || 30,
      earlyRelease: newNoticeForm.earlyRelease,
      noticeBuyout: newNoticeForm.noticeBuyout,
      noticeBuyoutAmount: parseFloat(newNoticeForm.noticeBuyoutAmount) || 0,
      extensionDays: 0,
      status: "Active"
    };

    persistAndSync([newRecord, ...records]);
    setIsAddModalOpen(false);
    setNewNoticeForm({
      employeeName: "",
      employee_id: "",
      department: "Information Technology",
      email: "",
      startDate: new Date().toISOString().split("T")[0],
      originalLwd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      noticePeriodDays: 30,
      earlyRelease: false,
      noticeBuyout: false,
      noticeBuyoutAmount: 0
    });
    alert(`Notice tracker activated for ${newRecord.employeeName}.`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header and Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Notice Execution Tracker
              </span>
              <span className="text-xs text-slate-400 font-semibold">• Total Tracked: {filteredRecords.length}</span>
            </div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Notice Period Management</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Live monitoring of separation notice countdowns, early release approvals, buyout waivers, and handover extensions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative w-48 sm:w-60">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search employee / ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold focus:outline-indigo-500 shadow-2xs"
              />
            </div>

            {/* Department Filter Dropdown */}
            <div className="relative">
              {isDeptHead ? (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 text-xs font-bold text-indigo-700 flex items-center gap-1.5 shadow-sm">
                  <span>🏢 {selectedDept}</span>
                </div>
              ) : (
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="bg-slate-50 border border-slate-200 hover:border-indigo-400 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-indigo-500 shadow-sm cursor-pointer transition"
                >
                  {departmentList.map(dept => (
                    <option key={dept} value={dept}>
                      {dept === "All Departments" ? "🏢 All Departments" : dept}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* + Add Notice Tracker Button for HR */}
            {isHR && !readOnly && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                <span>+ Add Notice Tracker</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Filters Bar & KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div 
            onClick={() => setStatusFilter("ALL")}
            className={`p-3 rounded-2xl border cursor-pointer transition ${statusFilter === "ALL" ? "bg-indigo-50 border-indigo-300 text-indigo-900 shadow-2xs" : "bg-slate-50/70 border-slate-200 hover:bg-slate-100/70 text-slate-700"}`}
          >
            <span className="text-[10px] font-black uppercase text-slate-400 block">Total Records</span>
            <span className="text-xl font-black">{noticeStats.total}</span>
          </div>
          <div 
            onClick={() => setStatusFilter("Active")}
            className={`p-3 rounded-2xl border cursor-pointer transition ${statusFilter === "Active" ? "bg-amber-50 border-amber-300 text-amber-900 shadow-2xs" : "bg-slate-50/70 border-slate-200 hover:bg-slate-100/70 text-slate-700"}`}
          >
            <span className="text-[10px] font-black uppercase text-amber-600 block">Active Countdown</span>
            <span className="text-xl font-black text-amber-700">{noticeStats.active}</span>
          </div>
          <div 
            onClick={() => setStatusFilter("Completed")}
            className={`p-3 rounded-2xl border cursor-pointer transition ${statusFilter === "Completed" ? "bg-emerald-50 border-emerald-300 text-emerald-900 shadow-2xs" : "bg-slate-50/70 border-slate-200 hover:bg-slate-100/70 text-slate-700"}`}
          >
            <span className="text-[10px] font-black uppercase text-emerald-600 block">Notice Completed</span>
            <span className="text-xl font-black text-emerald-700">{noticeStats.completed}</span>
          </div>
          <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 text-slate-700">
            <span className="text-[10px] font-black uppercase text-slate-400 block">Total Buyouts</span>
            <span className="text-xl font-black text-indigo-700">₹{noticeStats.buyoutTotal.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Notice Period Cards Grid */}
      <div className="space-y-4">
        {filteredRecords.map((r) => {
          // Calculations
          const start = new Date(r.startDate);
          const end = new Date(r.revisedLwd || r.originalLwd);
          const today = new Date();

          const totalDays = Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
          const completedDays = r.status === "Completed" ? totalDays : Math.max(0, Math.min(totalDays, Math.round((today - start) / (1000 * 60 * 60 * 24))));
          const remainingDays = r.status === "Completed" ? 0 : Math.max(0, totalDays - completedDays);
          const pct = Math.round((completedDays / totalDays) * 100);

          const isEditing = editingId === r.id;

          return (
            <div key={r.id} className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4 hover:shadow-md transition">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 font-black flex items-center justify-center text-sm shadow-2xs">
                    {(r.employeeName || "EM").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm">
                      {r.employeeName || r.employee?.employeeName || "Standard Employee"}
                      <span className="ml-2 text-xs font-semibold text-slate-400">({r.employee_id || r.employeeId || "EMP"})</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
                      {r.department || r.employee?.department || "General"} • {r.email || r.employee?.email}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black border uppercase tracking-wider ${
                    r.status === "Completed" ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                    r.status === "Waived" ? "bg-blue-50 text-blue-700 border-blue-200" :
                    r.status === "Extended" ? "bg-purple-50 text-purple-700 border-purple-200" :
                    "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    Notice Status: {r.status}
                  </span>

                  {isHR && !isEditing && (
                    <div className="flex items-center gap-1.5">
                      {r.status !== "Completed" && (
                        <button
                          onClick={() => handleMarkCompleted(r.id)}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-[10px] rounded-lg transition cursor-pointer"
                          title="Mark Notice Served"
                        >
                          ✓ Complete
                        </button>
                      )}
                      {r.status !== "Waived" && (
                        <button
                          onClick={() => handleWaiveNotice(r.id)}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-[10px] rounded-lg transition cursor-pointer"
                          title="Waive remaining notice days"
                        >
                          Waive
                        </button>
                      )}
                      <button
                        onClick={() => handleEdit(r)}
                        className="px-3 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 font-extrabold text-[10px] rounded-lg hover:bg-indigo-100 transition cursor-pointer"
                      >
                        Edit / Revise
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Progress Bar & Countdown */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-bold text-slate-600">
                  <span>
                    Countdown Progress: <strong className="text-slate-900">{completedDays}</strong> of <strong className="text-slate-900">{totalDays}</strong> Days Served
                  </span>
                  <span className="text-indigo-600 font-black">
                    {r.status === "Completed" ? "Completed" : `${remainingDays} Days Remaining (${pct}%)`}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/60">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${r.status === "Completed" ? "bg-emerald-500" : (pct > 75 ? "bg-indigo-600" : "bg-blue-500")}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-semibold pt-0.5">
                  <span>Notice Start: <strong>{r.startDate}</strong></span>
                  <span>Confirmed LWD: <strong>{r.revisedLwd || r.originalLwd}</strong></span>
                </div>
              </div>

              {/* Parameters Breakdown Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/70 p-4 rounded-2xl border border-slate-100 text-xs">
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Notice Period</span>
                  <span className="font-extrabold text-slate-800">{r.noticePeriodDays} Days</span>
                </div>
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Early Release</span>
                  <span className={`font-extrabold ${r.earlyRelease ? "text-emerald-700" : "text-slate-800"}`}>
                    {r.earlyRelease ? "Approved" : "Standard"}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Buyout Amount</span>
                  <span className="font-extrabold text-slate-800">
                    {r.noticeBuyout ? `₹${Number(r.noticeBuyoutAmount).toLocaleString()}` : "None"}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] font-black uppercase text-slate-400 block">Extension Days</span>
                  <span className={`font-extrabold ${r.extensionDays > 0 ? "text-purple-700" : "text-slate-800"}`}>
                    {r.extensionDays > 0 ? `+${r.extensionDays} Days` : "None"}
                  </span>
                </div>
              </div>

              {/* Edit Panel Drawer */}
              {isEditing && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mt-4 space-y-4 animate-fade-in">
                  <div className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <ArrowPathIcon className="w-4 h-4 text-indigo-600" />
                    <span>Configure Notice Execution Parameters</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Revised LWD</label>
                      <input
                        type="date"
                        value={formData.revisedLwd}
                        onChange={(e) => setFormData({ ...formData, revisedLwd: e.target.value })}
                        className="w-full bg-white border border-slate-200 rounded-xl p-2 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Extension Days</label>
                      <input
                        type="number"
                        value={formData.extensionDays}
                        onChange={(e) => setFormData({ ...formData, extensionDays: parseInt(e.target.value) || 0 })}
                        className="w-full bg-white border border-slate-200 rounded-xl p-2 font-semibold"
                        min="0"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1">Status</label>
                      <select
                        value={formData.status}
                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                        className="w-full bg-white border border-slate-200 rounded-xl p-2 font-semibold"
                      >
                        <option value="Active">Active</option>
                        <option value="Completed">Completed</option>
                        <option value="Waived">Waived</option>
                        <option value="Extended">Extended</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2 pt-4">
                      <input
                        type="checkbox"
                        id={`early-${r.id}`}
                        checked={formData.earlyRelease}
                        onChange={(e) => setFormData({ ...formData, earlyRelease: e.target.checked })}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <label htmlFor={`early-${r.id}`} className="text-xs font-bold text-slate-700">Early Release Authorized</label>
                    </div>
                    <div className="flex items-center gap-2 pt-4">
                      <input
                        type="checkbox"
                        id={`buyout-${r.id}`}
                        checked={formData.noticeBuyout}
                        onChange={(e) => setFormData({ ...formData, noticeBuyout: e.target.checked })}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <label htmlFor={`buyout-${r.id}`} className="text-xs font-bold text-slate-700">Notice Buyout</label>
                    </div>
                    {formData.noticeBuyout && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">Buyout Amount (₹)</label>
                        <input
                          type="number"
                          value={formData.noticeBuyoutAmount}
                          onChange={(e) => setFormData({ ...formData, noticeBuyoutAmount: parseFloat(e.target.value) || 0 })}
                          className="w-full bg-white border border-slate-200 rounded-xl p-2 font-semibold"
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                    <button
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 bg-slate-200 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-300 transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleSave(r.id)}
                      className="px-4 py-1.5 bg-indigo-600 text-white font-bold text-xs rounded-xl hover:bg-indigo-700 transition cursor-pointer"
                    >
                      Save Configuration
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {filteredRecords.length === 0 && (
          <div className="bg-white border border-slate-200/80 rounded-3xl p-12 text-center space-y-2">
            <BuildingOfficeIcon className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No notice period records found</p>
            <p className="text-xs text-slate-400">
              No employees currently serving notice period matching filters.
            </p>
          </div>
        )}
      </div>

      {/* Add Notice Tracker Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="bg-slate-900 px-6 py-4 text-white flex justify-between items-center">
              <div>
                <h3 className="text-sm font-black tracking-tight">Initiate Notice Period Tracker</h3>
                <p className="text-[11px] text-slate-400">Configure separation notice countdown and buyout parameters</p>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNotice} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Employee Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Rahul Sharma"
                    value={newNoticeForm.employeeName}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, employeeName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Employee ID</label>
                  <input
                    type="text"
                    placeholder="e.g. EMP1024"
                    value={newNoticeForm.employee_id}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, employee_id: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Department</label>
                  <select
                    value={newNoticeForm.department}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, department: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  >
                    {["Information Technology", "Human Resources", "Finance & Accounts", "Sales & Marketing", "Underwriting & Operations", "Front Desk & Administration"].map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Official Email</label>
                  <input
                    type="email"
                    placeholder="emp@nibhr.com"
                    value={newNoticeForm.email}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, email: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Notice Start Date *</label>
                  <input
                    type="date"
                    value={newNoticeForm.startDate}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, startDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Original LWD *</label>
                  <input
                    type="date"
                    value={newNoticeForm.originalLwd}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, originalLwd: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Notice Duration (Days)</label>
                  <input
                    type="number"
                    value={newNoticeForm.noticePeriodDays}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, noticePeriodDays: parseInt(e.target.value) || 30 })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                    min="1"
                  />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="new-early"
                    checked={newNoticeForm.earlyRelease}
                    onChange={(e) => setNewNoticeForm({ ...newNoticeForm, earlyRelease: e.target.checked })}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <label htmlFor="new-early" className="text-xs font-bold text-slate-700">Early Release Authorized</label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-sm cursor-pointer"
                >
                  Start Notice Tracker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default NoticePeriod;