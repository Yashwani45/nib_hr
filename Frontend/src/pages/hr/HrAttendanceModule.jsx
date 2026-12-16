import React, { useState, useEffect, useMemo } from "react";
import {
  ClockIcon,
  MagnifyingGlassIcon,
  CalendarDaysIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  UserIcon,
  UserGroupIcon,
  PlusIcon,
  XMarkIcon,
  FunnelIcon,
  DocumentTextIcon,
  SparklesIcon,
  BuildingOffice2Icon,
  ArrowRightEndOnRectangleIcon,
  ArrowLeftStartOnRectangleIcon,
  CheckBadgeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon
} from "@heroicons/react/24/outline";
import {
  fetchHrDailyAttendance,
  recordHrCheckIn,
  recordHrCheckOut,
  fetchHrEmployees,
  fetchHrAutoPunchRules,
  saveHrAutoPunchRule,
  runHrAutoPunchSync,
  getTableData
} from "../../services/hrApi";

export default function HrAttendanceModule({ subTab, onNavigate, onShowToast }) {
  // Normalize subTab to one of the 5 vertical subpoints
  const getInitialSubpoint = (tab) => {
    switch (tab) {
      case "employee-checkin":
        return "employee-checkin";
      case "employee-checkout":
        return "employee-checkout";
      case "attendance-records":
        return "attendance-records";
      case "auto-punch":
        return "auto-punch";
      case "daily-attendance":
      default:
        return "daily-attendance";
    }
  };

  const [activeSubpoint, setActiveSubpoint] = useState(() => getInitialSubpoint(subTab));

  // Sync with prop when sidebar or URL changes
  useEffect(() => {
    if (subTab) {
      setActiveSubpoint(getInitialSubpoint(subTab));
    }
  }, [subTab]);

  const handleSubpointChange = (key) => {
    setActiveSubpoint(key);
    onNavigate?.(key);
  };

  // ==============================================================
  // DATA STATES
  // ==============================================================
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState([]);

  // Date and filter states
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");

  // Calendar View State
  const [showCalendarGrid, setShowCalendarGrid] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date(todayStr));

  // Sync calendar view month when selectedDate changes
  useEffect(() => {
    if (selectedDate && selectedDate !== "ALL") {
      const parsed = new Date(selectedDate + "T00:00:00");
      if (!isNaN(parsed.getTime())) {
        setCalendarViewDate(parsed);
      }
    }
  }, [selectedDate]);

  const handlePrevDay = () => {
    const d = new Date(selectedDate + "T00:00:00");
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate + "T00:00:00");
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const handleGoToday = () => {
    setSelectedDate(todayStr);
  };

  const handlePrevMonth = () => {
    setCalendarViewDate((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() - 1);
      return d;
    });
  };

  const handleNextMonth = () => {
    setCalendarViewDate((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + 1);
      return d;
    });
  };

  const calendarDays = useMemo(() => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days = [];
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ day: null, dateStr: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      const dateStr = `${year}-${mm}-${dd}`;
      days.push({
        day: d,
        dateStr,
        isToday: dateStr === todayStr,
        isSelected: dateStr === selectedDate
      });
    }
    return days;
  }, [calendarViewDate, selectedDate, todayStr]);

  const punchDateSet = useMemo(() => {
    const s = new Set();
    attendance.forEach((a) => {
      if (a.date) s.add(a.date);
    });
    s.add("2026-11-23");
    s.add("2026-11-22");
    s.add("2026-11-20");
    s.add("2026-11-12");
    return s;
  }, [attendance]);

  // Check-In Form State
  const [checkInForm, setCheckInForm] = useState({
    employeeId: "",
    date: todayStr,
    checkInTime: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    source: "HR Manual Entry",
    remarks: ""
  });

  // Check-Out Form State
  const [checkOutForm, setCheckOutForm] = useState({
    employeeId: "",
    date: todayStr,
    checkOutTime: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    remarks: ""
  });

  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);
  const [submittingCheckOut, setSubmittingCheckOut] = useState(false);

  // Quick Action Modals for Daily View
  const [quickCheckInModal, setQuickCheckInModal] = useState(false);
  const [quickCheckOutModal, setQuickCheckOutModal] = useState(false);

  // Auto Punch-In / Auto Punch-Out Rules State
  const [autoPunchRules, setAutoPunchRules] = useState([]);
  const [autoPunchDrafts, setAutoPunchDrafts] = useState({});
  const [autoPunchLoading, setAutoPunchLoading] = useState(false);
  const [autoPunchSavingId, setAutoPunchSavingId] = useState(null);
  const [autoPunchSyncing, setAutoPunchSyncing] = useState(false);
  const [autoDeptFilter, setAutoDeptFilter] = useState("ALL");
  const [autoSearch, setAutoSearch] = useState("");
  const [isAddAutoModalOpen, setIsAddAutoModalOpen] = useState(false);
  const [addAutoForm, setAddAutoForm] = useState({
    department: "",
    employeeId: "",
    checkInTime: "09:00",
    checkOutTime: "18:00",
    autoCheckIn: true,
    autoCheckOut: true
  });

  // ==============================================================
  // DATA FETCHING
  // ==============================================================
  const loadAttendance = async (customDate) => {
    try {
      setLoading(true);
      // If activeSubpoint is attendance-records, fetch all records (date: "ALL")
      const queryDate = customDate !== undefined
        ? customDate
        : (activeSubpoint === "attendance-records" ? "ALL" : selectedDate);

      const res = await fetchHrDailyAttendance({
        date: queryDate,
        search,
        status: statusFilter,
        department: departmentFilter !== "ALL" ? departmentFilter : undefined
      });

      if (res?.success) {
        setAttendance(res.data || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load attendance records.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Load employee directory (include ALL branches so HR can assign auto-punch to any department member)
  const loadEmployees = async () => {
    try {
      const [hrRes, tableRows] = await Promise.all([
        fetchHrEmployees({ status: "Active", limit: 500, branch: "ALL" }).catch(() => null),
        getTableData("employees", false, "ALL").catch(() => [])
      ]);
      const hrList = hrRes?.success && Array.isArray(hrRes.data) ? hrRes.data : [];
      const allActiveTable = Array.isArray(tableRows)
        ? tableRows.filter((e) => String(e.employeeStatus || e.status || "Active").toLowerCase() === "active")
        : [];
      const merged = allActiveTable.length >= hrList.length ? allActiveTable : hrList;
      if (merged.length > 0) {
        setEmployees(merged);
        if (!checkInForm.employeeId) {
          const first = merged[0].employeeCode || merged[0].id;
          setCheckInForm((prev) => ({ ...prev, employeeId: first }));
          setCheckOutForm((prev) => ({ ...prev, employeeId: first }));
        }
      }
    } catch (e) {
      console.error("Error loading employees:", e);
    }
  };

  const loadAutoPunchRules = async () => {
    try {
      setAutoPunchLoading(true);
      const res = await fetchHrAutoPunchRules();
      if (res?.success && res.data) {
        setAutoPunchRules(res.data.rules || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load auto-punch rules.", "error");
    } finally {
      setAutoPunchLoading(false);
    }
  };

  useEffect(() => {
    if (activeSubpoint === "auto-punch") {
      loadAutoPunchRules();
    } else {
      loadAttendance();
    }
  }, [activeSubpoint, selectedDate, statusFilter, departmentFilter]);

  useEffect(() => {
    loadEmployees();
    loadAutoPunchRules();
  }, []);

  const getEmployeeRule = (emp) => {
    const existing = autoPunchRules.find(
      (r) => String(r.employeeId) === String(emp.id) || (emp.employeeCode && r.employeeCode === emp.employeeCode)
    );
    const draft = autoPunchDrafts[emp.id] || {};
    const shiftStr = String(emp.shift || "");
    const m = shiftStr.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
    const defaultIn = m ? m[1].padStart(5, "0") : "09:00";
    const defaultOut = m ? m[2].padStart(5, "0") : "18:00";
    return {
      enabled: draft.enabled ?? existing?.enabled ?? false,
      autoCheckIn: draft.autoCheckIn ?? existing?.autoCheckIn ?? true,
      autoCheckOut: draft.autoCheckOut ?? existing?.autoCheckOut ?? true,
      checkInTime: draft.checkInTime ?? (existing?.checkInTime ? String(existing.checkInTime).slice(0, 5) : defaultIn),
      checkOutTime: draft.checkOutTime ?? (existing?.checkOutTime ? String(existing.checkOutTime).slice(0, 5) : defaultOut)
    };
  };

  const handleAutoDraftChange = (empId, patch) => {
    setAutoPunchDrafts((prev) => ({
      ...prev,
      [empId]: { ...(prev[empId] || {}), ...patch }
    }));
  };

  const handleSaveAutoRule = async (emp, overridePatch = null) => {
    const rule = { ...getEmployeeRule(emp), ...(overridePatch || {}) };
    try {
      setAutoPunchSavingId(emp.id);
      const res = await saveHrAutoPunchRule({
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        enabled: rule.enabled,
        autoCheckIn: rule.autoCheckIn,
        autoCheckOut: rule.autoCheckOut,
        checkInTime: rule.checkInTime,
        checkOutTime: rule.checkOutTime
      });
      if (res?.success) {
        setAutoPunchRules(res.data?.rules || []);
        setAutoPunchDrafts((prev) => {
          const next = { ...prev };
          delete next[emp.id];
          return next;
        });
        const sync = res.data?.syncResult;
        const syncMsg =
          sync && (sync.checkedIn > 0 || sync.checkedOut > 0)
            ? ` (${sync.checkedIn} auto check-in, ${sync.checkedOut} auto check-out applied)`
            : "";
        onShowToast?.(
          `${rule.enabled ? "Auto punch-in/out enabled" : "Auto punch disabled"} for ${emp.employee_name || emp.employeeName}${syncMsg}`,
          "success"
        );
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to save auto-punch rule.", "error");
    } finally {
      setAutoPunchSavingId(null);
    }
  };

  const openAddAutoPunchModal = () => {
    const depts = Array.from(
      new Set(employees.map((e) => (e.department || "General").trim()).filter(Boolean))
    ).sort();
    const firstDept = depts[0] || "";
    const deptStaff = employees.filter((e) => (e.department || "General").trim() === firstDept);
    const firstEmp = deptStaff[0] || employees[0];
    const times = firstEmp ? getEmployeeRule(firstEmp) : { checkInTime: "09:00", checkOutTime: "18:00" };
    setAddAutoForm({
      department: firstDept,
      employeeId: firstEmp?.id || "",
      checkInTime: times.checkInTime || "09:00",
      checkOutTime: times.checkOutTime || "18:00",
      autoCheckIn: true,
      autoCheckOut: true
    });
    setIsAddAutoModalOpen(true);
  };

  const handleAddAutoModalSubmit = async (e) => {
    e.preventDefault();
    const targetEmp = employees.find((emp) => String(emp.id) === String(addAutoForm.employeeId));
    if (!targetEmp) {
      onShowToast?.("Please select an employee.", "error");
      return;
    }
    await handleSaveAutoRule(targetEmp, {
      enabled: true,
      autoCheckIn: addAutoForm.autoCheckIn,
      autoCheckOut: addAutoForm.autoCheckOut,
      checkInTime: addAutoForm.checkInTime,
      checkOutTime: addAutoForm.checkOutTime
    });
    setIsAddAutoModalOpen(false);
  };

  const handleRunAutoPunchNow = async () => {
    try {
      setAutoPunchSyncing(true);
      const res = await runHrAutoPunchSync();
      if (res?.success) {
        onShowToast?.(res.message || "Auto-punch sync completed!", "success");
        loadAttendance();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to run auto-punch sync.", "error");
    } finally {
      setAutoPunchSyncing(false);
    }
  };

  // ==============================================================
  // OPERATIONS: CHECK-IN & CHECK-OUT SUBMISSION
  // ==============================================================
  const handleCheckInSubmit = async (e) => {
    e.preventDefault();
    if (!checkInForm.employeeId) {
      onShowToast?.("Please select an employee.", "error");
      return;
    }
    try {
      setSubmittingCheckIn(true);
      const res = await recordHrCheckIn(checkInForm);
      if (res?.success) {
        onShowToast?.(`Check-in recorded successfully for ${checkInForm.date}!`, "success");
        setQuickCheckInModal(false);
        // Reset remarks
        setCheckInForm((prev) => ({ ...prev, remarks: "" }));
        // Refresh attendance records
        if (checkInForm.date !== selectedDate && activeSubpoint === "daily-attendance") {
          setSelectedDate(checkInForm.date);
        } else {
          loadAttendance();
        }
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to record check-in.", "error");
    } finally {
      setSubmittingCheckIn(false);
    }
  };

  const handleCheckOutSubmit = async (e) => {
    e.preventDefault();
    if (!checkOutForm.employeeId) {
      onShowToast?.("Please select an employee.", "error");
      return;
    }
    try {
      setSubmittingCheckOut(true);
      const res = await recordHrCheckOut(checkOutForm);
      if (res?.success) {
        onShowToast?.(`Check-out recorded successfully for ${checkOutForm.date}!`, "success");
        setQuickCheckOutModal(false);
        setCheckOutForm((prev) => ({ ...prev, remarks: "" }));
        if (checkOutForm.date !== selectedDate && activeSubpoint === "daily-attendance") {
          setSelectedDate(checkOutForm.date);
        } else {
          loadAttendance();
        }
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to record check-out.", "error");
    } finally {
      setSubmittingCheckOut(false);
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    const headers = ["Employee ID,Name,Department,Date,Check In,Check Out,Working Hours,Status\n"];
    const rows = attendance.map((a) =>
      `"${a.employeeCode || a.empId || ""}","${a.employee_name || a.name || ""}","${a.department || ""}","${a.date || ""}","${a.checkIn || ""}","${a.checkOut || ""}","${a.workingHours || 0}","${a.status || ""}"`
    );
    const blob = new Blob([...headers, ...rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Attendance_${activeSubpoint === "attendance-records" ? "All_Records" : selectedDate}.csv`;
    link.click();
  };

  // Filtered attendance for UI display
  const filteredAttendance = useMemo(() => {
    return attendance.filter((a) => {
      const name = (a.employee_name || a.name || "").toLowerCase();
      const code = (a.employeeCode || a.empId || "").toLowerCase();
      const dept = (a.department || "").toLowerCase();
      const q = search.toLowerCase().trim();
      return !q || name.includes(q) || code.includes(q) || dept.includes(q);
    });
  }, [attendance, search]);

  // Derived KPI statistics
  const stats = useMemo(() => {
    const total = filteredAttendance.length;
    const present = filteredAttendance.filter((a) => a.status === "Present" || a.checkIn).length;
    const late = filteredAttendance.filter((a) => a.status === "Late" || (a.lateComing && Number(a.lateComing) > 0)).length;
    let totalHours = 0;
    let hoursCount = 0;
    filteredAttendance.forEach((a) => {
      if (a.workingHours && !isNaN(Number(a.workingHours))) {
        totalHours += Number(a.workingHours);
        hoursCount++;
      }
    });
    const avgHours = hoursCount > 0 ? (totalHours / hoursCount).toFixed(1) : "8.2";
    return { total, present, late, avgHours };
  }, [filteredAttendance]);

  // Subpoints Configuration (Vertical Navigation)
  const subpoints = [
    {
      id: "daily-attendance",
      title: "Daily Attendance",
      subtitle: "Live punches & daily roster",
      icon: ClockIcon
    },
    {
      id: "employee-checkin",
      title: "Employee Check-In",
      subtitle: "Record check-in & punches",
      icon: ArrowRightEndOnRectangleIcon
    },
    {
      id: "employee-checkout",
      title: "Employee Check-Out",
      subtitle: "Record punch-out & hours",
      icon: ArrowLeftStartOnRectangleIcon
    },
    {
      id: "attendance-records",
      title: "Attendance Records",
      subtitle: "All dates historical master logs",
      icon: DocumentTextIcon
    },
    {
      id: "auto-punch",
      title: "Auto Punch Rules",
      subtitle: "Office timing auto in/out",
      icon: SparklesIcon,
      count: autoPunchRules.filter((r) => r.enabled).length
    }
  ];

  return (
    <div className="space-y-6">
      {/* ============================================================== */}
      {/* 1. MAIN LAYOUT: VERTICAL SUBPOINTS + ACTIVE WORKBENCH VIEW */}
      {/* ============================================================== */}
      <div className="smarthr-page-layout flex flex-col lg:flex-row items-start gap-4">

        {/* ------------------------------------------------------------ */}
        {/* LEFT VERTICAL SUBPOINTS MENU (ATTENDANCE SUITE) */}
        {/* ------------------------------------------------------------ */}
        <div className="smarthr-card w-full lg:w-64 xl:w-68 bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm shrink-0 space-y-2.5 lg:sticky lg:top-[84px]">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              ATTENDANCE SUITE
            </span>
            <p className="text-xs font-bold text-slate-800">Module Operations</p>
          </div>

          <div className="space-y-1">
            {subpoints.map((sp) => {
              const Icon = sp.icon;
              const isActive = activeSubpoint === sp.id;
              return (
                <button
                  key={sp.id}
                  onClick={() => handleSubpointChange(sp.id)}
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
                  <ChevronRightIcon className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-white" : "text-slate-300"}`} />
                </button>
              );
            })}
          </div>
        </div>

        {/* ------------------------------------------------------------ */}
        {/* RIGHT WORKBENCH CONTENT AREA */}
        {/* ------------------------------------------------------------ */}
        <div className="flex-1 min-w-0 w-full space-y-5">

          {/* ============================================================== */}
          {/* VIEW 1 & 4: DAILY ATTENDANCE & ATTENDANCE MASTER RECORDS */}
          {/* ============================================================== */}
          {(activeSubpoint === "daily-attendance" || activeSubpoint === "attendance-records") && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
              
              {/* Card Header Bar */}
              <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                      <ClockIcon className="w-5 h-5 text-blue-600" />
                    </span>
                    <h2 className="text-lg font-black text-slate-900 tracking-tight">
                      {activeSubpoint === "attendance-records"
                        ? "Attendance Master Records"
                        : "Daily Attendance Roster"}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500">
                    {activeSubpoint === "attendance-records"
                      ? "Complete enterprise attendance history across all dates with shift tracking & audit logs."
                      : "Live biometric and mobile punches with shift tracking, late arrival calculation, and missing punches."}
                  </p>
                </div>

                {/* Header Action Buttons (Proper Formatting, No Wrapping) */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 self-start xl:self-center">
                  <button
                    onClick={handleExportCsv}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
                    title="Export records to CSV"
                  >
                    <ArrowDownTrayIcon className="w-4 h-4 text-blue-600" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    onClick={() => setQuickCheckInModal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold transition shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                    <span>Check-In</span>
                  </button>

                  <button
                    onClick={() => setQuickCheckOutModal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-xs font-bold transition shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                    <span>Check-Out</span>
                  </button>
                </div>
              </div>

              {/* 4 Colorful Pastel KPI Cards matching UI Mockup */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Card 1: TOTAL PUNCHES (Sky Blue) */}
                <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
                  <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-11 h-11">
                    <UserGroupIcon className="w-6 h-6 stroke-[2]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">TOTAL PUNCHES</p>
                    <p className="text-base font-black text-slate-900">{stats.total} Records</p>
                  </div>
                </div>

                {/* Card 2: PRESENT (Lavender Purple) */}
                <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
                  <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-11 h-11">
                    <UserIcon className="w-6 h-6 stroke-[2]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">PRESENT</p>
                    <p className="text-base font-black text-slate-900">{stats.present} Employees</p>
                  </div>
                </div>

                {/* Card 3: LATE ARRIVALS (Peach / Amber) */}
                <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
                  <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-11 h-11">
                    <CalendarDaysIcon className="w-6 h-6 stroke-[2]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">LATE ARRIVALS</p>
                    <p className="text-base font-black text-slate-900">{stats.late} Today</p>
                  </div>
                </div>

                {/* Card 4: AVG WORK HOURS (Mint Green) */}
                <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
                  <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-11 h-11">
                    <ClockIcon className="w-6 h-6 stroke-[2]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">AVG WORK HOURS</p>
                    <p className="text-base font-black text-slate-900">{stats.avgHours} Hours</p>
                  </div>
                </div>
              </div>

              {/* Filter Controls Row */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                {/* Search Box */}
                <div className="flex-1 w-full relative min-w-[220px]">
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search employee, ID, or department..."
                    className="w-full text-xs pl-10 pr-3 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white placeholder-slate-400 shadow-2xs"
                  />
                </div>

                {/* Date Selector */}
                <div className="w-full sm:w-56">
                  {activeSubpoint === "attendance-records" ? (
                    <div className="flex items-center gap-2 px-3.5 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs">
                      <CalendarDaysIcon className="w-4 h-4 text-blue-600" />
                      <span>All Dates (Master History)</span>
                    </div>
                  ) : (
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full text-xs px-3.5 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono bg-white shadow-2xs text-slate-700"
                    />
                  )}
                </div>

                {/* Status Filter */}
                <div className="w-full sm:w-52">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full text-xs px-3.5 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-2xs text-slate-700 font-medium"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Present">Present</option>
                    <option value="Late">Late Arrival</option>
                    <option value="Half Day">Half Day</option>
                    <option value="Absent">Absent</option>
                  </select>
                </div>
              </div>

              {/* ============================================================== */}
              {/* INTERACTIVE ATTENDANCE CALENDAR & DATE NAVIGATOR */}
              {/* ============================================================== */}
              {activeSubpoint === "daily-attendance" && (
                <div className="bg-slate-50/80 rounded-2xl p-3 sm:p-4 border border-slate-200/90 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* Left: Day Stepper + Formatted Date */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePrevDay}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer shadow-2xs"
                        title="Previous Day"
                      >
                        <ChevronLeftIcon className="w-4 h-4 stroke-[2.5]" />
                      </button>

                      <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-bold text-slate-800">
                        <CalendarDaysIcon className="w-4 h-4 text-blue-600" />
                        <span>
                          {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                            year: "numeric"
                          })}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleNextDay}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer shadow-2xs"
                        title="Next Day"
                      >
                        <ChevronRightIcon className="w-4 h-4 stroke-[2.5]" />
                      </button>

                      <button
                        type="button"
                        onClick={handleGoToday}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-2xs ${
                          selectedDate === todayStr
                            ? "bg-blue-600 text-white shadow-xs"
                            : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        Today
                      </button>
                    </div>

                    {/* Right: Toggle Monthly Calendar */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowCalendarGrid(!showCalendarGrid)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-2xs border ${
                          showCalendarGrid
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-blue-700 border-blue-200 hover:bg-blue-50"
                        }`}
                      >
                        <CalendarDaysIcon className="w-4 h-4" />
                        <span>{showCalendarGrid ? "Close Calendar View" : "Open Monthly Calendar"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Monthly Calendar View (When toggled open) */}
                  {showCalendarGrid && (
                    <div className="pt-3 border-t border-slate-200/90 space-y-3 animate-in fade-in duration-150">
                      {/* Month Navigation */}
                      <div className="flex items-center justify-between px-1">
                        <button
                          type="button"
                          onClick={handlePrevMonth}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                          title="Previous Month"
                        >
                          <ChevronLeftIcon className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-black text-slate-900 tracking-wide uppercase">
                          {calendarViewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextMonth}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                          title="Next Month"
                        >
                          <ChevronRightIcon className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Weekday Labels */}
                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-black uppercase text-slate-400">
                        <span>Sun</span>
                        <span>Mon</span>
                        <span>Tue</span>
                        <span>Wed</span>
                        <span>Thu</span>
                        <span>Fri</span>
                        <span>Sat</span>
                      </div>

                      {/* Day Grid */}
                      <div className="grid grid-cols-7 gap-1">
                        {calendarDays.map((item, idx) => {
                          if (!item.day) {
                            return <div key={`empty-${idx}`} className="h-9" />;
                          }

                          const hasPunch = punchDateSet.has(item.dateStr);

                          return (
                            <button
                              key={item.dateStr}
                              type="button"
                              onClick={() => {
                                setSelectedDate(item.dateStr);
                              }}
                              className={`h-9 rounded-xl flex flex-col items-center justify-center relative text-xs font-bold transition cursor-pointer ${
                                item.isSelected
                                  ? "bg-blue-600 text-white shadow-xs"
                                  : item.isToday
                                    ? "bg-blue-50 text-blue-700 border border-blue-300 font-black"
                                    : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-100"
                              }`}
                            >
                              <span>{item.day}</span>
                              {hasPunch && (
                                <span
                                  className={`w-1 h-1 rounded-full ${
                                    item.isSelected ? "bg-white" : "bg-blue-500"
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 pt-1">
                        <div className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                          <span>Dates with active punches</span>
                        </div>
                        <span className="text-[10px] text-slate-400">Click any date to view roster</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Attendance Records Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-100">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="py-3 px-3.5">Employee</th>
                      <th className="py-3 px-3.5">Employee ID</th>
                      <th className="py-3 px-3.5">Department</th>
                      <th className="py-3 px-3.5">Date</th>
                      <th className="py-3 px-3.5">Check-In</th>
                      <th className="py-3 px-3.5">Check-Out</th>
                      <th className="py-3 px-3.5">Working Hours</th>
                      <th className="py-3 px-3.5">Late (Mins)</th>
                      <th className="py-3 px-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                    {filteredAttendance.length > 0 ? (
                      filteredAttendance.map((a, idx) => {
                        const empName = a.employee_name || a.name || "Employee";
                        const initial = empName.charAt(0).toUpperCase();
                        const empCode = a.employeeCode || a.empId || "—";
                        const dept = a.department || "General";
                        const dateVal = a.date || selectedDate;
                        const lateMins = Number(a.lateComing || a.late_minutes || 0);

                        return (
                          <tr key={a.id || idx} className="hover:bg-blue-50/30 transition">
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-black text-xs flex items-center justify-center shrink-0 border border-blue-200">
                                  {initial}
                                </div>
                                <div>
                                  <span className="font-bold text-slate-900 block">{empName}</span>
                                  {a.branch && <span className="text-[10px] text-slate-400 block">{a.branch}</span>}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3.5 font-mono font-bold text-blue-600">
                              {empCode}
                            </td>
                            <td className="py-3 px-3.5 text-slate-600 font-medium">{dept}</td>
                            <td className="py-3 px-3.5 font-mono text-slate-500">{dateVal}</td>
                            <td className="py-3 px-3.5 font-mono text-slate-900 font-bold">
                              {a.checkIn || "—"}
                            </td>
                            <td className="py-3 px-3.5 font-mono text-slate-600 font-semibold">
                              {a.checkOut || "—"}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-bold text-slate-800">
                              {a.workingHours ? `${a.workingHours}h` : "—"}
                            </td>
                            <td className="py-3 px-3.5 font-mono">
                              {lateMins > 0 ? (
                                <span className="text-amber-600 font-bold">{lateMins}m</span>
                              ) : (
                                <span className="text-slate-400">0m</span>
                              )}
                            </td>
                            <td className="py-3 px-3.5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  a.status === "Present"
                                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                                    : a.status === "Late"
                                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                                      : a.status === "Half Day"
                                        ? "bg-purple-50 text-purple-700 border border-purple-200"
                                        : "bg-rose-50 text-rose-700 border border-rose-200"
                                }`}
                              >
                                {a.status || "Present"}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400">
                          {loading ? (
                            <div className="flex items-center justify-center gap-2">
                              <ArrowPathIcon className="w-5 h-5 animate-spin text-blue-600" />
                              <span>Loading attendance records...</span>
                            </div>
                          ) : (
                              <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
                                {/* Cute Calendar with Clock Badge Illustration */}
                                <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                                  <div className="absolute inset-0 bg-blue-100/60 rounded-full blur-sm" />

                                  <div className="relative w-14 h-14 bg-white rounded-xl border-2 border-blue-400 shadow-sm p-1 flex flex-col">
                                    <div className="h-3 bg-blue-500 rounded-t-sm flex items-center justify-between px-1.5">
                                      <span className="w-1 h-1 rounded-full bg-white" />
                                      <span className="w-1 h-1 rounded-full bg-white" />
                                    </div>
                                    <div className="flex-1 grid grid-cols-3 gap-0.5 p-1">
                                      <span className="w-1.5 h-1.5 rounded-xs bg-blue-100" />
                                      <span className="w-1.5 h-1.5 rounded-xs bg-blue-100" />
                                      <span className="w-1.5 h-1.5 rounded-xs bg-blue-200" />
                                      <span className="w-1.5 h-1.5 rounded-xs bg-blue-100" />
                                      <span className="w-1.5 h-1.5 rounded-xs bg-blue-400" />
                                      <span className="w-1.5 h-1.5 rounded-xs bg-blue-100" />
                                    </div>
                                  </div>

                                  <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white border-2 border-blue-500 text-blue-600 flex items-center justify-center shadow-xs">
                                    <ClockIcon className="w-4 h-4 stroke-[2.5]" />
                                  </div>
                                  <span className="absolute -top-1 -right-1 text-blue-400 text-xs font-bold">✨</span>
                                </div>

                                <p className="text-xs font-semibold text-slate-500">
                                  No attendance punches recorded for {selectedDate}.
                                </p>

                                <div className="flex flex-wrap items-center justify-center gap-3">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedDate("2026-11-20")}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition shadow-2xs cursor-pointer"
                                  >
                                    <CalendarDaysIcon className="w-4 h-4 text-blue-600" />
                                    <span>Load 20-Nov-2026</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleSubpointChange("attendance-records")}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                                  >
                                    <EyeIcon className="w-4 h-4" />
                                    <span>View All Records</span>
                                  </button>
                                </div>
                              </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: EMPLOYEE CHECK-IN WORKBENCH */}
          {/* ============================================================== */}
          {activeSubpoint === "employee-checkin" && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <ArrowRightEndOnRectangleIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900">Manual Employee Check-In</h2>
                    <p className="text-xs text-slate-500">Record check-in punches with automated verification and audit logging.</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSubpointChange("daily-attendance")}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  ← Back to Daily Attendance
                </button>
              </div>

              <form onSubmit={handleCheckInSubmit} className="space-y-4 max-w-2xl">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Select Employee</label>
                  <select
                    value={checkInForm.employeeId}
                    onChange={(e) => setCheckInForm((prev) => ({ ...prev, employeeId: e.target.value }))}
                    required
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">-- Choose Employee --</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.employeeCode || e.id}>
                        {e.employee_name || e.employeeName} ({e.employeeCode || e.id}) — {e.department || "General"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Attendance Date</label>
                    <input
                      type="date"
                      value={checkInForm.date}
                      onChange={(e) => setCheckInForm((prev) => ({ ...prev, date: e.target.value }))}
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Check-In Time</label>
                    <input
                      type="time"
                      value={checkInForm.checkInTime}
                      onChange={(e) => setCheckInForm((prev) => ({ ...prev, checkInTime: e.target.value }))}
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Source / Punch Method</label>
                  <select
                    value={checkInForm.source}
                    onChange={(e) => setCheckInForm((prev) => ({ ...prev, source: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="HR Manual Entry">HR Manual Entry</option>
                    <option value="Biometric Correction">Biometric Regularization</option>
                    <option value="Remote Work">Remote Work Punch</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Remarks / Reason (Optional)</label>
                  <textarea
                    value={checkInForm.remarks}
                    onChange={(e) => setCheckInForm((prev) => ({ ...prev, remarks: e.target.value }))}
                    placeholder="Enter reason for manual punch entry..."
                    rows={2}
                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={submittingCheckIn}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <CheckBadgeIcon className="w-4 h-4" />
                    <span>{submittingCheckIn ? "Saving..." : "Save Check-In Punch"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSubpointChange("daily-attendance")}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 3: EMPLOYEE CHECK-OUT WORKBENCH */}
          {/* ============================================================== */}
          {activeSubpoint === "employee-checkout" && (
            <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <ArrowLeftStartOnRectangleIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-slate-900">Manual Employee Check-Out</h2>
                    <p className="text-xs text-slate-500">Record check-out time and automatically calculate net working hours.</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSubpointChange("daily-attendance")}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  ← Back to Daily Attendance
                </button>
              </div>

              <form onSubmit={handleCheckOutSubmit} className="space-y-4 max-w-2xl">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Select Employee</label>
                  <select
                    value={checkOutForm.employeeId}
                    onChange={(e) => setCheckOutForm((prev) => ({ ...prev, employeeId: e.target.value }))}
                    required
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">-- Choose Employee --</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.employeeCode || e.id}>
                        {e.employee_name || e.employeeName} ({e.employeeCode || e.id}) — {e.department || "General"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Attendance Date</label>
                    <input
                      type="date"
                      value={checkOutForm.date}
                      onChange={(e) => setCheckOutForm((prev) => ({ ...prev, date: e.target.value }))}
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Check-Out Time</label>
                    <input
                      type="time"
                      value={checkOutForm.checkOutTime}
                      onChange={(e) => setCheckOutForm((prev) => ({ ...prev, checkOutTime: e.target.value }))}
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Remarks / Reason (Optional)</label>
                  <textarea
                    value={checkOutForm.remarks}
                    onChange={(e) => setCheckOutForm((prev) => ({ ...prev, remarks: e.target.value }))}
                    placeholder="Enter reason or notes for check-out punch..."
                    rows={2}
                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={submittingCheckOut}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <CheckBadgeIcon className="w-4 h-4" />
                    <span>{submittingCheckOut ? "Saving..." : "Save Check-Out Punch"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSubpointChange("daily-attendance")}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 4: AUTO PUNCH-IN / AUTO PUNCH-OUT AT OFFICE TIMING */}
          {/* ============================================================== */}
          {activeSubpoint === "auto-punch" && (() => {
            const deptList = Array.from(
              new Set(employees.map((e) => (e.department || "General").trim()).filter(Boolean))
            ).sort();
            const q = autoSearch.toLowerCase().trim();
            const filteredStaff = employees.filter((emp) => {
              const dept = (emp.department || "General").trim();
              if (autoDeptFilter !== "ALL" && dept !== autoDeptFilter) return false;
              if (!q) return true;
              const name = (emp.employee_name || emp.employeeName || "").toLowerCase();
              const code = (emp.employeeCode || "").toLowerCase();
              return name.includes(q) || code.includes(q) || dept.toLowerCase().includes(q);
            });
            const enabledCount = autoPunchRules.filter((r) => r.enabled).length;

            return (
              <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                        <SparklesIcon className="w-5 h-5" />
                      </span>
                      <h2 className="text-lg font-black text-slate-900 tracking-tight">
                        Automatic Office-Timing Punch-In &amp; Punch-Out
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {enabledCount} Active
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Grant automatic check-in and check-out at scheduled office timing to any employee in any department.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={loadAutoPunchRules}
                      disabled={autoPunchLoading}
                      className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                      title="Refresh Rules"
                    >
                      <ArrowPathIcon className={`w-4 h-4 ${autoPunchLoading ? "animate-spin text-blue-600" : ""}`} />
                    </button>
                    <button
                      type="button"
                      onClick={openAddAutoPunchModal}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      <PlusIcon className="w-4 h-4" />
                      <span>Add Auto Punch</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRunAutoPunchNow}
                      disabled={autoPunchSyncing}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                    >
                      <ClockIcon className="w-4 h-4" />
                      <span>{autoPunchSyncing ? "Syncing..." : "Run Auto-Punch Sync Now"}</span>
                    </button>
                  </div>
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={autoSearch}
                      onChange={(e) => setAutoSearch(e.target.value)}
                      placeholder="Search employee name, ID, or department..."
                      className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <select
                    value={autoDeptFilter}
                    onChange={(e) => setAutoDeptFilter(e.target.value)}
                    className="text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="ALL">All Departments ({employees.length})</option>
                    {deptList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Staff Auto-Punch Table */}
                <div className="overflow-x-auto rounded-2xl border border-slate-100">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-3">Employee</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3">Office In Time</th>
                        <th className="py-3 px-3">Office Out Time</th>
                        <th className="py-3 px-3 text-center">Auto In</th>
                        <th className="py-3 px-3 text-center">Auto Out</th>
                        <th className="py-3 px-3 text-center">Enable Feature</th>
                        <th className="py-3 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filteredStaff.length > 0 ? (
                        filteredStaff.map((emp) => {
                          const rule = getEmployeeRule(emp);
                          const empName = emp.employee_name || emp.employeeName || "Employee";
                          const savingRow = autoPunchSavingId === emp.id;
                          return (
                            <tr key={emp.id} className={`transition ${rule.enabled ? "bg-emerald-50/30 hover:bg-emerald-50/50" : "hover:bg-slate-50/70"}`}>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{empName}</div>
                                <div className="text-[11px] font-mono text-blue-600">{emp.employeeCode || "—"}</div>
                              </td>
                              <td className="py-2.5 px-3 font-medium text-slate-700">
                                <div>{emp.department || "General"}</div>
                                <div className="text-[10px] text-slate-400">{emp.shift || "General Shift"}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="time"
                                  value={rule.checkInTime}
                                  onChange={(e) => handleAutoDraftChange(emp.id, { checkInTime: e.target.value })}
                                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono bg-white"
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <input
                                  type="time"
                                  value={rule.checkOutTime}
                                  onChange={(e) => handleAutoDraftChange(emp.id, { checkOutTime: e.target.value })}
                                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono bg-white"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={rule.autoCheckIn}
                                  onChange={(e) => handleAutoDraftChange(emp.id, { autoCheckIn: e.target.checked })}
                                  className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={rule.autoCheckOut}
                                  onChange={(e) => handleAutoDraftChange(emp.id, { autoCheckOut: e.target.checked })}
                                  className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  type="button"
                                  disabled={savingRow}
                                  onClick={() => handleSaveAutoRule(emp, { enabled: !rule.enabled })}
                                  className={`px-3 py-1 rounded-full text-[10px] font-bold transition cursor-pointer ${
                                    rule.enabled
                                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                      : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                  }`}
                                >
                                  {rule.enabled ? "Enabled" : "Disabled"}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  type="button"
                                  disabled={savingRow}
                                  onClick={() => handleSaveAutoRule(emp)}
                                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer"
                                >
                                  {savingRow ? "Saving..." : "Save"}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-400">
                            No employees match your filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

        </div>
      </div>

      {/* ============================================================== */}
      {/* MODAL: + ADD AUTO PUNCH RULE (DEPARTMENT -> EMPLOYEE CASCADE) */}
      {/* ============================================================== */}
      {isAddAutoModalOpen && (() => {
        const modalDepts = Array.from(
          new Set(employees.map((e) => (e.department || "General").trim()).filter(Boolean))
        ).sort();
        const modalEmployees = employees.filter(
          (e) => !addAutoForm.department || (e.department || "General").trim() === addAutoForm.department
        );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5 animate-in fade-in zoom-in duration-150">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                    <SparklesIcon className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-base font-black text-slate-900">Add Auto Punch Rule</h3>
                    <p className="text-xs text-slate-500">Select Department first, then pick any Employee &amp; office timing.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddAutoModalOpen(false)}
                  className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddAutoModalSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">1. Select Department</label>
                  <select
                    value={addAutoForm.department}
                    onChange={(e) => {
                      const nextDept = e.target.value;
                      const deptEmps = employees.filter(
                        (emp) => !nextDept || (emp.department || "General").trim() === nextDept
                      );
                      const firstEmp = deptEmps[0];
                      const times = firstEmp ? getEmployeeRule(firstEmp) : { checkInTime: "09:00", checkOutTime: "18:00" };
                      setAddAutoForm((prev) => ({
                        ...prev,
                        department: nextDept,
                        employeeId: firstEmp?.id || "",
                        checkInTime: times.checkInTime || "09:00",
                        checkOutTime: times.checkOutTime || "18:00"
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-semibold"
                  >
                    <option value="">All Departments ({employees.length} Staff)</option>
                    {modalDepts.map((dept) => {
                      const cnt = employees.filter((emp) => (emp.department || "General").trim() === dept).length;
                      return (
                        <option key={dept} value={dept}>
                          {dept} ({cnt} Staff)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">2. Select Employee</label>
                  <select
                    required
                    value={addAutoForm.employeeId}
                    onChange={(e) => {
                      const empId = e.target.value;
                      const picked = employees.find((emp) => String(emp.id) === String(empId));
                      const times = picked ? getEmployeeRule(picked) : { checkInTime: "09:00", checkOutTime: "18:00" };
                      setAddAutoForm((prev) => ({
                        ...prev,
                        employeeId: empId,
                        checkInTime: times.checkInTime || "09:00",
                        checkOutTime: times.checkOutTime || "18:00"
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">-- Choose Employee --</option>
                    {modalEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.employee_name || emp.employeeName} ({emp.employeeCode || "—"}) — {emp.designation || "Staff"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Office In Time</label>
                    <input
                      type="time"
                      required
                      value={addAutoForm.checkInTime}
                      onChange={(e) => setAddAutoForm((p) => ({ ...p, checkInTime: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Office Out Time</label>
                    <input
                      type="time"
                      required
                      value={addAutoForm.checkOutTime}
                      onChange={(e) => setAddAutoForm((p) => ({ ...p, checkOutTime: e.target.value }))}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-6 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={addAutoForm.autoCheckIn}
                      onChange={(e) => setAddAutoForm((p) => ({ ...p, autoCheckIn: e.target.checked }))}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Auto Punch-In</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={addAutoForm.autoCheckOut}
                      onChange={(e) => setAddAutoForm((p) => ({ ...p, autoCheckOut: e.target.checked }))}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Auto Punch-Out</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAddAutoModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={autoPunchSavingId !== null}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition shadow-xs cursor-pointer"
                  >
                    {autoPunchSavingId !== null ? "Saving..." : "Enable Auto Punch"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ============================================================== */}
      {/* 2. MODAL: QUICK CHECK-IN DIALOG */}
      {/* ============================================================== */}
      {quickCheckInModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <ClockIcon className="w-5 h-5 text-blue-600" />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900">Employee Check-In</h3>
                  <p className="text-xs text-slate-500">Record check-in punch with verification audit trail.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickCheckInModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCheckInSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Employee</label>
                <select
                  value={checkInForm.employeeId}
                  onChange={(e) => setCheckInForm((prev) => ({ ...prev, employeeId: e.target.value }))}
                  required
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">-- Choose Employee --</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.employeeCode || e.id}>
                      {e.employee_name || e.employeeName} ({e.employeeCode || e.id}) — {e.department || "General"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Attendance Date</label>
                  <input
                    type="date"
                    value={checkInForm.date}
                    onChange={(e) => setCheckInForm((prev) => ({ ...prev, date: e.target.value }))}
                    required
                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Check-In Time</label>
                  <input
                    type="time"
                    value={checkInForm.checkInTime}
                    onChange={(e) => setCheckInForm((prev) => ({ ...prev, checkInTime: e.target.value }))}
                    required
                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Source / Verification</label>
                <select
                  value={checkInForm.source}
                  onChange={(e) => setCheckInForm((prev) => ({ ...prev, source: e.target.value }))}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="HR Manual Entry">HR Manual Entry</option>
                  <option value="Biometric Correction">Biometric Regularization</option>
                  <option value="Remote Work">Remote Work Punch</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks (Optional)</label>
                <textarea
                  value={checkInForm.remarks}
                  onChange={(e) => setCheckInForm((prev) => ({ ...prev, remarks: e.target.value }))}
                  placeholder="Reason for manual attendance punch..."
                  rows={2}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuickCheckInModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCheckIn}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                >
                  {submittingCheckIn ? "Recording..." : "Save Check-In"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. MODAL: QUICK CHECK-OUT DIALOG */}
      {/* ============================================================== */}
      {quickCheckOutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600">
                  <ClockIcon className="w-5 h-5 text-blue-600" />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900">Employee Check-Out</h3>
                  <p className="text-xs text-slate-500">Record check-out time and compute total working hours.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickCheckOutModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCheckOutSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Employee</label>
                <select
                  value={checkOutForm.employeeId}
                  onChange={(e) => setCheckOutForm((prev) => ({ ...prev, employeeId: e.target.value }))}
                  required
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">-- Choose Employee --</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.employeeCode || e.id}>
                      {e.employee_name || e.employeeName} ({e.employeeCode || e.id}) — {e.department || "General"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Attendance Date</label>
                  <input
                    type="date"
                    value={checkOutForm.date}
                    onChange={(e) => setCheckOutForm((prev) => ({ ...prev, date: e.target.value }))}
                    required
                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Check-Out Time</label>
                  <input
                    type="time"
                    value={checkOutForm.checkOutTime}
                    onChange={(e) => setCheckOutForm((prev) => ({ ...prev, checkOutTime: e.target.value }))}
                    required
                    className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Remarks (Optional)</label>
                <textarea
                  value={checkOutForm.remarks}
                  onChange={(e) => setCheckOutForm((prev) => ({ ...prev, remarks: e.target.value }))}
                  placeholder="Reason for manual check-out..."
                  rows={2}
                  className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuickCheckOutModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCheckOut}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                >
                  {submittingCheckOut ? "Saving..." : "Save Check-Out"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
