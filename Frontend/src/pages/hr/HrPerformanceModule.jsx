import React, { useState, useEffect, useMemo } from "react";
import {
  AcademicCapIcon,
  SparklesIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ClockIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  StarIcon,
  UserGroupIcon,
  BuildingOffice2Icon,
  Squares2X2Icon
} from "@heroicons/react/24/outline";
import {
  fetchHrPerformance,
  saveHrPerformance,
  fetchHrEmployees
} from "../../services/hrApi";

export default function HrPerformanceModule({ subTab, onNavigate, onShowToast }) {
  // Normalize subTab
  const getInitialView = (tab) => {
    switch (tab) {
      case "performance-update":
        return "performance-update";
      case "performance-history":
        return "performance-history";
      case "employee-performance":
      default:
        return "employee-performance";
    }
  };

  const [currentView, setCurrentView] = useState(() => getInitialView(subTab));

  useEffect(() => {
    if (subTab) {
      setCurrentView(getInitialView(subTab));
    }
  }, [subTab]);

  const handleViewChange = (newView) => {
    setCurrentView(newView);
    onNavigate?.(newView);
  };

  const [reviews, setReviews] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [groupByDept, setGroupByDept] = useState(true);

  // Review Form State
  const [form, setForm] = useState({
    employeeId: "",
    reviewPeriod: "Q4 2026",
    hrRating: 4.5,
    finalRating: 4.5,
    strengths: "",
    improvementAreas: "",
    hrComments: ""
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [perfRes, empRes] = await Promise.all([
        fetchHrPerformance({ search }),
        fetchHrEmployees({ status: "Active" })
      ]);
      if (perfRes?.success) setReviews(perfRes.data || []);
      if (empRes?.success) {
        const empList = empRes.data || [];
        setEmployees(empList);
        if (empList.length > 0 && !form.employeeId) {
          setForm((p) => ({ ...p, employeeId: empList[0].employeeCode || empList[0].id }));
        }
      }
    } catch (e) {
      onShowToast?.(e.message || "Failed to load performance appraisals.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [currentView]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.employeeId) {
      onShowToast?.("Employee selection is required.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await saveHrPerformance(form);
      if (res?.success) {
        onShowToast?.("Performance appraisal recorded successfully!", "success");
        await loadData();
        handleViewChange("employee-performance");
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to save appraisal.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Filter out empty cycle-only records that are not tied to an employee
  const validReviews = useMemo(() => {
    return (Array.isArray(reviews) ? reviews : []).filter(
      (r) => Boolean(r?.employee_id || r?.employeeCode)
    );
  }, [reviews]);

  // Department-wise summary & breakdown
  const deptSummary = useMemo(() => {
    const map = {};
    validReviews.forEach((r) => {
      const dept = r.department || "General";
      if (!map[dept]) map[dept] = { department: dept, count: 0, totalScore: 0 };
      map[dept].count += 1;
      map[dept].totalScore += parseFloat(r.final_rating || r.hr_rating) || 0;
    });
    return Object.values(map)
      .map((d) => ({
        ...d,
        avgRating: d.count > 0 ? (d.totalScore / d.count).toFixed(1) : "0.0"
      }))
      .sort((a, b) => b.count - a.count || a.department.localeCompare(b.department));
  }, [validReviews]);

  const filteredReviews = useMemo(() => {
    return validReviews.filter((r) => {
      const dept = r.department || "General";
      if (deptFilter !== "ALL" && dept !== deptFilter) return false;
      const name = String(r?.employee_name || "").toLowerCase();
      const code = String(r?.employeeCode || r?.employee_id || r?.id || "").toLowerCase();
      const deptLower = dept.toLowerCase();
      const q = String(search || "").toLowerCase().trim();
      return !q || name.includes(q) || code.includes(q) || deptLower.includes(q);
    });
  }, [validReviews, search, deptFilter]);

  const groupedByDepartment = useMemo(() => {
    const groups = {};
    filteredReviews.forEach((r) => {
      const dept = r.department || "General";
      if (!groups[dept]) groups[dept] = [];
      groups[dept].push(r);
    });
    return Object.entries(groups).map(([department, items]) => {
      const sum = items.reduce((acc, r) => acc + (parseFloat(r.final_rating || r.hr_rating) || 0), 0);
      return {
        department,
        items,
        avgRating: items.length > 0 ? (sum / items.length).toFixed(1) : "0.0"
      };
    }).sort((a, b) => b.items.length - a.items.length || a.department.localeCompare(b.department));
  }, [filteredReviews]);

  // Performance metrics
  const performanceMetrics = useMemo(() => {
    const total = validReviews.length;
    if (total === 0) return { total: 0, avgRating: "0.0", topPerformers: 0 };
    const sumRatings = validReviews.reduce((acc, r) => acc + (parseFloat(r.final_rating || r.hr_rating) || 0), 0);
    const avg = (sumRatings / total).toFixed(1);
    const top = validReviews.filter((r) => (parseFloat(r.final_rating || r.hr_rating) || 0) >= 4.5).length;
    return { total, avgRating: avg, topPerformers: top };
  }, [validReviews]);

  // Subcomponents navigation items
  const subComponents = [
    {
      id: "employee-performance",
      title: "Appraisal Records",
      subtitle: "Quarterly evaluations & ratings",
      icon: AcademicCapIcon,
      badge: validReviews.length
    },
    {
      id: "performance-update",
      title: "New Appraisal",
      subtitle: "Score ratings, KPIs & goals",
      icon: PlusIcon
    },
    {
      id: "performance-history",
      title: "Evaluation History",
      subtitle: "Past review records & trends",
      icon: ClockIcon
    }
  ];

  return (
    <div className="smarthr-page-layout flex flex-col lg:flex-row items-start gap-4">
      {/* ============================================================== */}
      {/* LEFT COLUMN: PERFORMANCE SUITE - Module Operations Card */}
      {/* ============================================================== */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-3 lg:sticky lg:top-[84px]">
        <div className="smarthr-card bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              PERFORMANCE SUITE
            </span>
            <h2 className="text-xs font-bold text-slate-800">Module Operations</h2>
          </div>

          <div className="space-y-1">
            {subComponents.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleViewChange(item.id)}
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
                      <div className={`text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div
                        className={`text-[10px] truncate leading-tight mt-0.5 ${
                          isActive ? "text-blue-100" : "text-slate-400"
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                    {item.badge !== undefined && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center ${
                          isActive
                            ? "bg-white text-[#F26522] font-black shadow-2xs"
                            : "bg-slate-100 text-slate-600 border border-slate-200/80"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                    <ChevronRightIcon
                      className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-300"}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* RIGHT COLUMN: MAIN CONTENT & SUBCOMPONENTS */}
      {/* ============================================================== */}
      <div className="flex-1 min-w-0 w-full space-y-6">
        {/* Top Header Row with Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Performance & Appraisal Suite
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <AcademicCapIcon className="w-6 h-6 text-blue-600" />
              {currentView === "employee-performance" && "Employee Performance & Appraisals"}
              {currentView === "performance-update" && "Record New Appraisal Review"}
              {currentView === "performance-history" && "Appraisal History & Performance Trends"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Quarterly evaluations, KPI achievements, and core competency reviews.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleViewChange("performance-update")}
              className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-md shadow-blue-500/20 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              Add Appraisal Review
            </button>
          </div>
        </div>

        {/* 4 Pastel KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-11 h-11">
              <AcademicCapIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">TOTAL APPRAISALS</div>
              <div className="text-xl font-black text-blue-950 font-mono">
                {performanceMetrics.total} Records
              </div>
            </div>
          </div>

          <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-11 h-11">
              <SparklesIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-700">AVERAGE RATING</div>
              <div className="text-xl font-black text-purple-950 font-mono">
                {performanceMetrics.avgRating} / 5.0
              </div>
            </div>
          </div>

          <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-11 h-11">
              <CheckCircleIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">TOP PERFORMERS</div>
              <div className="text-xl font-black text-emerald-950 font-mono">
                {performanceMetrics.topPerformers} Staff (★ ≥ 4.5)
              </div>
            </div>
          </div>

          <div className="smarthr-kpi-card p-4 flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-11 h-11">
              <ClockIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">CURRENT CYCLE</div>
              <div className="text-xl font-black text-amber-950 font-mono">
                Q4 2026 Active
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* SUBCOMPONENT 1 & 3: APPRAISAL RECORDS & HISTORY (DEPARTMENT-WISE) */}
        {/* ============================================================== */}
        {(currentView === "employee-performance" || currentView === "performance-history") && (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm space-y-4">
            {/* Department-Wise Filter Pills */}
            {deptSummary.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100">
                <button
                  type="button"
                  onClick={() => setDeptFilter("ALL")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border ${
                    deptFilter === "ALL"
                      ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span>All Departments</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${deptFilter === "ALL" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"}`}>
                    {validReviews.length}
                  </span>
                </button>
                {deptSummary.map((d) => {
                  const isActive = deptFilter === d.department;
                  return (
                    <button
                      key={d.department}
                      type="button"
                      onClick={() => setDeptFilter(isActive ? "ALL" : d.department)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border ${
                        isActive
                          ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                          : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/50"
                      }`}
                    >
                      <BuildingOffice2Icon className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-blue-600"}`} />
                      <span>{d.department}</span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"}`}>
                        {d.count} • ★{d.avgRating}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search Bar, Department Select, View Mode & Refresh */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                <div className="relative flex-1 max-w-sm">
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search staff, code, or department..."
                    className="w-full text-xs pl-9 pr-3 py-2 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="text-xs px-3 py-2 rounded-2xl border border-slate-200 font-bold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="ALL">All Departments</option>
                  {deptSummary.map((d) => (
                    <option key={d.department} value={d.department}>
                      {d.department} ({d.count})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGroupByDept((v) => !v)}
                  className={`px-3 py-2 rounded-2xl border text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    groupByDept
                      ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Squares2X2Icon className="w-4 h-4" />
                  <span>{groupByDept ? "Department-Wise" : "Flat List"}</span>
                </button>
                <button
                  onClick={loadData}
                  className="p-2 px-3 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                  title="Refresh Appraisals"
                >
                  <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>

            {/* Appraisals View: Department-Wise Grouped OR Flat Table */}
            {groupByDept ? (
              groupedByDepartment.length > 0 ? (
                <div className="space-y-4">
                  {groupedByDepartment.map((group) => (
                    <div key={group.department} className="rounded-2xl border border-slate-200/90 overflow-hidden bg-white">
                      <div className="px-4 py-3 bg-gradient-to-r from-slate-50 to-blue-50/40 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                            <BuildingOffice2Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-black text-slate-900">{group.department}</h3>
                            <p className="text-[11px] font-semibold text-slate-500">
                              {group.items.length} Employee Appraisal{group.items.length === 1 ? "" : "s"}
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-black font-mono">
                          Dept Avg: ★ {group.avgRating} / 5.0
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50/70 text-slate-500 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                            <tr>
                              <th className="py-2.5 px-3">Employee</th>
                              <th className="py-2.5 px-3">Designation</th>
                              <th className="py-2.5 px-3">Cycle / Period</th>
                              <th className="py-2.5 px-3">Self Rating</th>
                              <th className="py-2.5 px-3">Manager Rating</th>
                              <th className="py-2.5 px-3">HR Rating</th>
                              <th className="py-2.5 px-3">Final Score</th>
                              <th className="py-2.5 px-3">HR Comments</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {group.items.map((r) => (
                              <tr key={r.id} className="hover:bg-slate-50/60 transition">
                                <td className="py-2.5 px-3">
                                  <div className="font-bold text-slate-900">{r.employee_name || "Employee"}</div>
                                  <div className="text-[10px] font-mono text-blue-600">{r.employeeCode || r.employee_id}</div>
                                </td>
                                <td className="py-2.5 px-3 text-slate-600">{r.designation || "—"}</td>
                                <td className="py-2.5 px-3 font-semibold text-slate-800">{r.review_period || r.cycle_name || "Q4 2026"}</td>
                                <td className="py-2.5 px-3 font-mono">{r.self_rating ?? "—"}</td>
                                <td className="py-2.5 px-3 font-mono">{r.manager_rating ?? "—"}</td>
                                <td className="py-2.5 px-3 font-mono text-blue-700 font-bold">
                                  {r.hr_rating ? `${r.hr_rating} ★` : "—"}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-black text-emerald-600 text-sm">
                                  {(r.final_rating || r.hr_rating) ? `${r.final_rating || r.hr_rating} / 5.0` : "—"}
                                </td>
                                <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate" title={r.hr_comments || ""}>
                                  {r.hr_comments || "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-400 rounded-2xl border border-slate-200/90">
                  {loading ? "Loading department-wise appraisals..." : "No performance reviews found."}
                </div>
              )
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200/90">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-3">Employee</th>
                      <th className="py-3 px-3">Department</th>
                      <th className="py-3 px-3">Cycle / Period</th>
                      <th className="py-3 px-3">Self Rating</th>
                      <th className="py-3 px-3">Manager Rating</th>
                      <th className="py-3 px-3">HR Rating</th>
                      <th className="py-3 px-3">Final Score</th>
                      <th className="py-3 px-3">HR Comments</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredReviews.length > 0 ? (
                      filteredReviews.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{r.employee_name || "Employee"}</div>
                            <div className="text-[10px] font-mono text-blue-600">{r.employeeCode || r.employee_id}</div>
                          </td>
                          <td className="py-2.5 px-3">{r.department || "General"}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">{r.review_period || r.cycle_name || "Q4 2026"}</td>
                          <td className="py-2.5 px-3 font-mono">{r.self_rating ?? "—"}</td>
                          <td className="py-2.5 px-3 font-mono">{r.manager_rating ?? "—"}</td>
                          <td className="py-2.5 px-3 font-mono text-blue-700 font-bold">
                            {r.hr_rating ? `${r.hr_rating} ★` : "—"}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-black text-emerald-600 text-sm">
                            {(r.final_rating || r.hr_rating) ? `${r.final_rating || r.hr_rating} / 5.0` : "—"}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 max-w-xs truncate" title={r.hr_comments || ""}>
                            {r.hr_comments || "—"}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400">
                          {loading ? "Loading appraisals..." : "No performance reviews found."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBCOMPONENT 2: NEW APPRAISAL FORM */}
        {/* ============================================================== */}
        {currentView === "performance-update" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm space-y-5 max-w-2xl">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <SparklesIcon className="w-5 h-5 text-blue-600" />
                Add Employee Appraisal Evaluation
              </h2>
              <p className="text-xs text-slate-500">Record quarterly rating score and career development recommendations.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Select Employee</label>
                <select
                  value={form.employeeId}
                  onChange={(e) => setForm((p) => ({ ...p, employeeId: e.target.value }))}
                  required
                  className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold cursor-pointer"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.employeeCode || e.id}>
                      {e.employee_name || e.employeeName} ({e.employeeCode}) — {e.department}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Review Period</label>
                  <input
                    type="text"
                    value={form.reviewPeriod}
                    onChange={(e) => setForm((p) => ({ ...p, reviewPeriod: e.target.value }))}
                    placeholder="e.g. Q4 2026 / Annual"
                    required
                    className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">HR Rating (1.0 to 5.0)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={form.hrRating}
                    onChange={(e) => setForm((p) => ({ ...p, hrRating: Number(e.target.value), finalRating: Number(e.target.value) }))}
                    required
                    className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Key Strengths & Achievements</label>
                <textarea
                  value={form.strengths}
                  onChange={(e) => setForm((p) => ({ ...p, strengths: e.target.value }))}
                  placeholder="High project delivery rate, punctuality, teamwork..."
                  rows={2}
                  className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Areas for Development</label>
                <textarea
                  value={form.improvementAreas}
                  onChange={(e) => setForm((p) => ({ ...p, improvementAreas: e.target.value }))}
                  placeholder="Technical training, certification goals..."
                  rows={2}
                  className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">HR Remarks & Recommendations</label>
                <textarea
                  value={form.hrComments}
                  onChange={(e) => setForm((p) => ({ ...p, hrComments: e.target.value }))}
                  placeholder="Overall summary remarks..."
                  rows={2}
                  className="w-full text-xs px-3 py-2 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleViewChange("employee-performance")}
                  className="px-4 py-2 rounded-2xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-md shadow-blue-500/20 cursor-pointer"
                >
                  {submitting ? "Saving..." : "Save Appraisal Review"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
