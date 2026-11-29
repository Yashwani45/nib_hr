// Frontend/src/components/Exit/ExitDashboard.jsx
import React, { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { apiFetch } from "../../services/hrApi";
import {
  InboxStackIcon,
  ArrowRightOnRectangleIcon,
  ClockIcon,
  CheckCircleIcon,
  ComputerDesktopIcon,
  DocumentTextIcon,
  BanknotesIcon,
  FaceFrownIcon,
  ChatBubbleLeftRightIcon,
  DocumentCheckIcon,
  AcademicCapIcon,
  ArchiveBoxIcon,
  PlusIcon,
  ArrowDownTrayIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  EyeIcon,
  CheckBadgeIcon,
  ArrowPathIcon
} from "@heroicons/react/24/outline";

import { PIPELINE_STAGES, getStatusBadgeClass, matchesDepartment, SAMPLE_RESIGNATIONS, SAMPLE_NOTICES, SAMPLE_NO_DUES, SAMPLE_FNF, SAMPLE_DOCUMENTS, SAMPLE_TERMINATIONS } from "./exitData";
import Resignation from "./Resignation";
import NoticePeriod from "./NoticePeriod";
import NoDues from "./NoDues";
import FnfSettlement from "./FnfSettlement";
import ExperienceLetter from "./ExperienceLetter";
import TerminationLetter from "./TerminationLetter";
import EmployeeExitDetailDrawer from "./EmployeeExitDetailDrawer";
import InitiateExitModal from "./InitiateExitModal";
import { useAuth } from "../../auth/AuthProvider";

const MODULE_TABS = [
  { id: "Overview", label: "Overview", icon: ArrowRightOnRectangleIcon },
  { id: "Resignations", label: "Resignations", icon: InboxStackIcon },
  { id: "Notice Period", label: "Notice Period", icon: ClockIcon },
  { id: "No Dues", label: "No Dues", icon: DocumentCheckIcon },
  { id: "F&F Settlement", label: "F&F Settlement", icon: BanknotesIcon },
  { id: "Experience Letter", label: "Experience Letter", icon: AcademicCapIcon },
  { id: "Termination Letter", label: "Termination Letter", icon: DocumentTextIcon }
];

const ExitDashboard = ({ selectedTab, activeTab: propActiveTab, user, onRefreshData, isHR: propIsHR, readOnly: propReadOnly, departmentFilter, isDeptHead: propIsDeptHead }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const authContext = useAuth();
  const effectiveUser = user || authContext?.user || {};

  const userRole = String(
    (typeof effectiveUser?.role === "object" ? effectiveUser?.role?.name : effectiveUser?.role) || ""
  ).toLowerCase().trim();

  // Permissions: Admin, SuperAdmin, and HR have full Action Permissions (Initiate, Approve, Settle, Issue)
  const isElevatedAdmin = userRole === "admin" || userRole === "superadmin" || userRole === "system_admin";
  const isDeptHead = !isElevatedAdmin && (
    propIsDeptHead !== undefined
      ? propIsDeptHead
      : (userRole.includes("head") || userRole === "hod" || userRole === "departmenthead" || (userRole.includes("manager") && !userRole.includes("hr")))
  );
  const isActualHR = userRole === "hr" || userRole === "hradmin" || userRole === "human resources" || userRole.includes("hr manager") || userRole.includes("hr executive");

  // Admin and HR have full action rights to perform all operations
  const hasFullAccess = isElevatedAdmin || isActualHR;
  const isHR = propReadOnly ? false : (propIsHR !== undefined ? propIsHR : (hasFullAccess && !isDeptHead));
  const isEmployee = !hasFullAccess && !isDeptHead;
  const readOnly = propReadOnly !== undefined ? propReadOnly : !hasFullAccess;

  // Resolve Department Head's bound department
  const resolvedDeptHeadDept = departmentFilter || effectiveUser?.department || effectiveUser?.departmentName || localStorage.getItem("selected_dept_name") || localStorage.getItem("user_department") || "Engineering & IT Operations";

  // Resolve incoming tab to valid tab id
  const resolveTab = (target) => {
    if (!target) return "Overview";
    const cleaned = String(target).trim().toLowerCase().replace(/[-_]/g, " ");
    if (cleaned === "exit dashboard" || cleaned === "dashboard" || cleaned === "overview" || cleaned === "exit management" || cleaned === "exit") return "Overview";
    if (cleaned === "resignation" || cleaned === "resignations") return "Resignations";
    if (cleaned === "notice period" || cleaned === "notice") return "Notice Period";
    if (cleaned === "no dues" || cleaned === "dues") return "No Dues";
    if (cleaned === "f&f settlement" || cleaned === "fnf" || cleaned === "settlement" || cleaned === "f&f" || cleaned === "fnf settlement") return "F&F Settlement";
    if (cleaned === "experience letter" || cleaned === "experience" || cleaned === "exit documents" || cleaned === "documents" || cleaned === "experience letters") return "Experience Letter";
    if (cleaned === "termination letter" || cleaned === "termination" || cleaned === "terminations" || cleaned === "termination letters") return "Termination Letter";
    if (cleaned === "exit clearance" || cleaned === "exit interview" || cleaned === "exit history" || cleaned === "asset return") return "Overview";
    const found = MODULE_TABS.find(t => t.id.toLowerCase() === cleaned || t.label.toLowerCase() === cleaned);
    if (found) return found.id;
    return "Overview";
  };

  const initialTab = resolveTab(selectedTab || propActiveTab || searchParams.get("tab"));
  const [activeTab, setActiveTab] = useState(initialTab);

  // Search & Global Filter State
  const [globalSearch, setGlobalSearch] = useState("");
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState(isDeptHead ? resolvedDeptHeadDept : (departmentFilter || "All Departments"));
  const [selectedExitType, setSelectedExitType] = useState("All Exit Types");
  const [selectedStatus, setSelectedStatus] = useState("All Statuses");

  // Modals state
  const [isInitiateModalOpen, setIsInitiateModalOpen] = useState(false);
  const [detailDrawerEmployee, setDetailDrawerEmployee] = useState(null);

  // Real backend metrics & records
  const [statsData, setStatsData] = useState(null);
  const [liveResignations, setLiveResignations] = useState(SAMPLE_RESIGNATIONS);

  const handlePopulateSampleData = () => {
    try {
      localStorage.setItem("hrms_exit_resignations", JSON.stringify(SAMPLE_RESIGNATIONS));
      localStorage.setItem("hrms_exit_notices", JSON.stringify(SAMPLE_NOTICES));
      localStorage.setItem("hrms_exit_nodues", JSON.stringify(SAMPLE_NO_DUES));
      localStorage.setItem("hrms_exit_fnf", JSON.stringify(SAMPLE_FNF));
      localStorage.setItem("hrms_exit_exp_letters", JSON.stringify(SAMPLE_DOCUMENTS));
      localStorage.setItem("hrms_exit_term_letters", JSON.stringify(SAMPLE_TERMINATIONS));
      setLiveResignations(SAMPLE_RESIGNATIONS);
      window.dispatchEvent(new Event("hrms_exit_data_updated"));
    } catch (err) {
      console.warn("Could not save sample data:", err);
    }
  };

  // Auto-seed rich sample data if local storage cache is empty, sparse, or lacks updated department names
  useEffect(() => {
    try {
      const stored = localStorage.getItem("hrms_exit_resignations");
      const hasEngIt = stored && stored.includes("Engineering & IT Operations");
      if (!stored || JSON.parse(stored).length < 10 || !hasEngIt) {
        localStorage.setItem("hrms_exit_resignations", JSON.stringify(SAMPLE_RESIGNATIONS));
        localStorage.setItem("hrms_exit_notices", JSON.stringify(SAMPLE_NOTICES));
        localStorage.setItem("hrms_exit_nodues", JSON.stringify(SAMPLE_NO_DUES));
        localStorage.setItem("hrms_exit_fnf", JSON.stringify(SAMPLE_FNF));
        localStorage.setItem("hrms_exit_exp_letters", JSON.stringify(SAMPLE_DOCUMENTS));
        localStorage.setItem("hrms_exit_term_letters", JSON.stringify(SAMPLE_TERMINATIONS));
        setLiveResignations(SAMPLE_RESIGNATIONS);
        window.dispatchEvent(new Event("hrms_exit_data_updated"));
      }
    } catch (e) {}
  }, []);

  // Auto pre-filter if logged in as a specific Department Head
  useEffect(() => {
    if (isDeptHead) {
      setSelectedDepartment(resolvedDeptHeadDept);
    }
  }, [isDeptHead, resolvedDeptHeadDept]);

  const availableDepartments = useMemo(() => {
    if (isDeptHead) {
      return [resolvedDeptHeadDept];
    }
    const set = new Set(["All Departments"]);
    liveResignations.forEach(r => {
      if (r.department) set.add(r.department.trim());
    });
    ["Engineering & IT Operations", "Information Technology", "Human Resources", "Finance & Accounts", "Sales & Marketing", "Underwriting & Operations", "Front Desk & Administration"].forEach(d => set.add(d));
    return Array.from(set);
  }, [liveResignations, isDeptHead, resolvedDeptHeadDept]);

  const fetchDashboardData = async () => {
    // Check localStorage cache first
    try {
      const stored = localStorage.getItem("hrms_exit_resignations");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map(r => ({
            ...r,
            department: (String(r.department || "").trim().toLowerCase() === "information technology" || String(r.department || "").trim().toLowerCase() === "engineering") ? "Engineering & IT Operations" : r.department
          }));
          setLiveResignations(normalized);
        }
      }
    } catch (e) {
      console.warn("Could not read hrms_exit_resignations from localStorage:", e);
    }

    try {
      const statsRes = await apiFetch("/api/exit/dashboard");
      if (statsRes && statsRes.success && statsRes.data) {
        setStatsData(statsRes.data);
      }
    } catch (e) {
      console.warn("Failed to load exit dashboard stats:", e);
    }

    try {
      const resRes = await apiFetch("/api/exit/resignations");
      if (resRes && resRes.success && Array.isArray(resRes.data) && resRes.data.length > 0) {
        const mapped = resRes.data.map((r, idx) => {
          const empName = String(r.employeeName || r.employee_name || r.name || r.employee_id || "Employee").trim();
          const empId = String(r.employee_id || r.employeeId || `EMP-${idx + 100}`).trim();
          const initials = empName.split(/\s+/).map(w => w[0] || "").join("").toUpperCase().slice(0, 2) || "EM";
          return {
            id: r.id || `RES-${idx}`,
            employee: empName,
            employeeId: empId,
            department: (String(r.department || "").trim().toLowerCase() === "information technology" || String(r.department || "").trim().toLowerCase() === "engineering") ? "Engineering & IT Operations" : String(r.department || "General"),
            designation: String(r.designation || "Staff Executive"),
            email: `${empId.toLowerCase().replace(/[^a-z0-9]/g, "")}@nibhr.com`,
            avatar: initials,
            resignationDate: r.resignation_date || r.resignationDate || "2026-10-15",
            lastWorkingDay: r.approved_lwd || r.proposed_lwd || "2026-11-15",
            exitType: r.exit_type || r.separation_type || "Voluntary",
            reason: r.reason || "Better Opportunity",
            currentStage: r.stage || "Resignation",
            status: r.status || "Submitted",
            progress: Number(r.progress_percent || 20)
          };
        });
        setLiveResignations(mapped);
      } else {
        const stored = localStorage.getItem("hrms_exit_resignations");
        if (!stored) {
          setLiveResignations(SAMPLE_RESIGNATIONS);
        }
      }
    } catch (e) {
      console.warn("Failed to load live resignations:", e);
      const stored = localStorage.getItem("hrms_exit_resignations");
      if (!stored) {
        setLiveResignations(SAMPLE_RESIGNATIONS);
      }
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Listen for real-time exit updates across dashboards
  useEffect(() => {
    const handleSync = () => {
      fetchDashboardData();
    };
    window.addEventListener("hrms_exit_data_updated", handleSync);
    return () => window.removeEventListener("hrms_exit_data_updated", handleSync);
  }, []);

  // Sync state if selectedTab or URL param changes
  useEffect(() => {
    const target = selectedTab || propActiveTab || searchParams.get("tab");
    if (target) {
      setActiveTab(resolveTab(target));
    }
  }, [selectedTab, propActiveTab, searchParams]);

  // Handle Tab Navigation
  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    const slug = String(tabId).toLowerCase().replace(/\s+/g, "-");
    const newParams = new URLSearchParams(searchParams);
    if (!newParams.get("category")) newParams.set("category", "EXIT_MGMT");
    newParams.set("tab", slug);
    setSearchParams(newParams, { replace: true });
  };

  // Safe Filtered Resignations matching globalSearch, selectedDepartment, exitType, status
  const filteredResignations = useMemo(() => {
    const q = String(globalSearch || "").trim().toLowerCase();
    const targetDept = isDeptHead 
      ? resolvedDeptHeadDept.toLowerCase().trim() 
      : String(selectedDepartment || "").trim().toLowerCase();
    const isAllDept = !isDeptHead && (!targetDept || targetDept === "all departments" || targetDept === "all");

    let list = liveResignations;

    // Strict Employee Isolation: Employees only view their own separation data
    if (isEmployee) {
      const empId = String(effectiveUser?.employeeId || effectiveUser?.empId || effectiveUser?.id || "").toLowerCase().trim();
      const empName = String(effectiveUser?.name || effectiveUser?.employeeName || "").toLowerCase().trim();
      const empEmail = String(effectiveUser?.email || "").toLowerCase().trim();

      const myRecords = list.filter(r => {
        const rEmpId = String(r.employeeId || "").toLowerCase().trim();
        const rName = String(r.employee || "").toLowerCase().trim();
        const rEmail = String(r.email || "").toLowerCase().trim();
        return (empId && rEmpId === empId) || (empName && (rName.includes(empName) || empName.includes(rName))) || (empEmail && rEmail === empEmail);
      });

      if (myRecords.length > 0) {
        list = myRecords;
      } else {
        // Fallback: Show a customized active record for the employee so the view is never empty
        list = [{
          id: `RES-${empId || 'ME'}`,
          employee: effectiveUser?.name || "Current Employee",
          employeeId: effectiveUser?.employeeId || effectiveUser?.empId || "EMP-MYSELF",
          department: effectiveUser?.department || "Information Technology",
          designation: effectiveUser?.designation || "Staff Specialist",
          email: effectiveUser?.email || "employee@nibhr.com",
          avatar: (effectiveUser?.name || "ME").split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2),
          resignationDate: "2026-10-15",
          lastWorkingDay: "2026-11-15",
          exitType: "Voluntary",
          reason: "Career Advancement",
          currentStage: "Notice Period",
          status: "Submitted",
          progress: 35
        }];
      }
    }

    return list.filter(r => {
      const empName = String(r.employee || "").toLowerCase();
      const empId = String(r.employeeId || "").toLowerCase();
      const dept = String(r.department || "").toLowerCase();
      const desig = String(r.designation || "").toLowerCase();

      const matchSearch = !q || empName.includes(q) || empId.includes(q) || dept.includes(q) || desig.includes(q);
      const matchDept = isAllDept || matchesDepartment(r.department, targetDept);

      const matchExitType = selectedExitType === "All Exit Types" || !selectedExitType || String(r.exitType || "").toLowerCase() === selectedExitType.toLowerCase();
      const matchStatus = selectedStatus === "All Statuses" || !selectedStatus || String(r.status || "").toLowerCase() === selectedStatus.toLowerCase();

      return matchSearch && matchDept && matchExitType && matchStatus;
    });
  }, [liveResignations, globalSearch, selectedDepartment, selectedExitType, selectedStatus, isDeptHead, resolvedDeptHeadDept, isEmployee, effectiveUser]);

  // Dynamic Summary Metrics Cards derived from filtered data
  const summaryCards = useMemo(() => {
    const total = filteredResignations.length;
    const pending = filteredResignations.filter(r => r.status === "Submitted" || r.status === "Pending").length;
    const notice = filteredResignations.filter(r => r.currentStage === "Notice Period" || r.status === "Notice Period").length;
    const clearance = filteredResignations.filter(r => r.currentStage === "No Dues" || r.currentStage === "Clearance" || r.currentStage === "Exit Clearance").length;
    const fnf = filteredResignations.filter(r => r.currentStage === "F&F Settlement" || r.currentStage === "F&F Pending").length;
    const completed = filteredResignations.filter(r => r.status === "Completed" || r.status === "Approved").length;

    return [
      {
        label: "Total Exits",
        value: total,
        color: "text-slate-900 bg-slate-100 border-slate-200"
      },
      {
        label: "Pending Approval",
        value: pending,
        color: "text-amber-700 bg-amber-50 border-amber-200"
      },
      {
        label: "Notice Period",
        value: notice,
        color: "text-blue-700 bg-blue-50 border-blue-200"
      },
      {
        label: "Clearance Pending",
        value: clearance,
        color: "text-indigo-700 bg-indigo-50 border-indigo-200"
      },
      {
        label: "F&F Pending",
        value: fnf,
        color: "text-purple-700 bg-purple-50 border-purple-200"
      },
      {
        label: "Completed",
        value: completed,
        color: "text-emerald-700 bg-emerald-50 border-emerald-200"
      }
    ];
  }, [filteredResignations]);

  const exportOverviewCSV = () => {
    const headers = ["Employee", "EMP ID", "Department", "Designation", "Resignation Date", "Last Working Day", "Exit Type", "Current Stage", "Status"];
    const rows = liveResignations.map(r => [
      r.employee, r.employeeId, r.department, r.designation, r.resignationDate, r.lastWorkingDay, r.exitType, r.currentStage, r.status
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "Exit_Management_Overview.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Header & Global Actions */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                TechnoVani HRMS
              </span>
              <span className="text-[10px] font-bold text-slate-400">• Complete Separation Lifecycle</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Exit Management</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Orchestrate employee resignations, multi-department clearances, asset handovers, F&F payroll calculations, and service documentation.
            </p>
          </div>

          {/* Top-right actions: Department Filter, Search Employee, Filter, Export, + Initiate Exit */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Department Filter: Locked for Department Head, Select for Admin/HR */}
            {isDeptHead ? (
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 text-xs font-bold text-indigo-700 flex items-center gap-1.5 shadow-2xs">
                <span>🏢 {resolvedDeptHeadDept}</span>
              </div>
            ) : (
              <div className="relative">
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="bg-slate-50 border border-slate-200 hover:border-indigo-400 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-indigo-500 shadow-sm cursor-pointer transition"
                  title="Filter records by Department"
                >
                  {availableDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept === "All Departments" ? "🏢 All Departments" : dept}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Search Employee input */}
            <div className="relative w-48 sm:w-60">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search employee..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold focus:outline-indigo-500"
              />
            </div>

            {/* Filter button */}
            <button
              onClick={() => setShowFilterBar(!showFilterBar)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 shadow-sm ${
                showFilterBar || selectedDepartment !== "All Departments" || selectedExitType !== "All Exit Types" || selectedStatus !== "All Statuses"
                  ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <FunnelIcon className="w-4 h-4" />
              <span>Filter</span>
            </button>

            {/* Export button */}
            <button
              onClick={exportOverviewCSV}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5 shadow-sm"
            >
              <ArrowDownTrayIcon className="w-4 h-4 text-slate-500" />
              <span>Export</span>
            </button>

            {/* + Initiate Exit Button (Accessible for Admin and HR) */}
            {hasFullAccess && !readOnly ? (
              <button
                onClick={() => setIsInitiateModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                <span>Initiate Exit</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Collapsible Filter Bar */}
        {showFilterBar && (
          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs animate-fade-in">
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Department</label>
              {isDeptHead ? (
                <div className="flex items-center gap-2 p-2 bg-indigo-50 border border-indigo-200 rounded-xl text-xs font-bold text-indigo-700">
                  <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0"></span>
                  <span className="truncate">{resolvedDeptHeadDept}</span>
                </div>
              ) : (
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 font-semibold"
                >
                  {availableDepartments.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Exit Type</label>
              <select
                value={selectedExitType}
                onChange={(e) => setSelectedExitType(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 font-semibold"
              >
                <option value="All Exit Types">All Exit Types</option>
                <option value="Voluntary">Voluntary</option>
                <option value="Involuntary">Involuntary</option>
                <option value="Retirement">Retirement</option>
                <option value="Contract End">Contract End</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 block mb-1">Status</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 font-semibold"
              >
                <option value="All Statuses">All Statuses</option>
                <option value="Completed">Completed</option>
                <option value="Submitted">Submitted / Pending</option>
                <option value="In Progress">In Progress</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => {
                  setSelectedDepartment(isDeptHead ? resolvedDeptHeadDept : "All Departments");
                  setSelectedExitType("All Exit Types");
                  setSelectedStatus("All Statuses");
                  setGlobalSearch("");
                }}
                className="w-full bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl p-2 font-bold transition text-center"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Horizontal Nav Sub-Tabs */}
      <div className="bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-wrap gap-1.5">
        {MODULE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
                isActive
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25 ring-1 ring-indigo-600"
                  : "bg-white/80 hover:bg-white text-slate-600 hover:text-slate-900 border border-transparent hover:border-slate-200 shadow-2xs"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-500"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 1. EXIT MANAGEMENT OVERVIEW PAGE */}
      {/* ========================================================================= */}
      {activeTab === "Overview" && (
        <div className="space-y-6">
          {/* Employee Separation Status Banner for Logged-In Employee */}
          {isEmployee && (
            <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-3xl p-6 shadow-md border border-indigo-800/40 space-y-3 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                    Employee Separation Portal
                  </span>
                  <h2 className="text-lg font-black mt-1 tracking-tight">
                    Separation Status & Clearance Tracker: {effectiveUser?.name || "Employee"}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Live tracking of your resignation request, notice countdown, department-wise dues clearances, and formal service certificates.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleTabChange("Resignations")}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
                  >
                    My Resignation Status
                  </button>
                  <button
                    onClick={() => handleTabChange("Experience Letter")}
                    className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    My Certificates
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {summaryCards.map((c) => (
              <div key={c.label} className={`rounded-2xl p-4 border shadow-sm transition hover:shadow-md ${c.color}`}>
                <span className="text-[10px] font-black uppercase tracking-wider block opacity-70">
                  {c.label}
                </span>
                <p className="text-2xl font-black mt-1 tracking-tight">{c.value}</p>
              </div>
            ))}
          </div>

          {/* Quick Module Navigation Hub */}
          <div className="bg-gradient-to-br from-slate-50 via-indigo-50/20 to-white border border-slate-200/90 rounded-3xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-black uppercase text-slate-900 tracking-wider flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-600"></span>
                  Separation & Exit Modules
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Directly access resignation requests, notice trackers, department clearances, settlement calculations, and service letters.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              {MODULE_TABS.filter(t => t.id !== "Overview").map((tab) => {
                const Icon = tab.icon;
                const descMap = {
                  "Resignations": "View, submit, and review employee resignation applications & reasons.",
                  "Notice Period": "Track notice period days remaining, buyout calculations & waiver approvals.",
                  "No Dues": "Monitor department clearances: IT, Admin, Finance, HR, and assets.",
                  "F&F Settlement": "Compute Full & Final payables, gratuity, leave encashment & deductions.",
                  "Experience Letter": "Preview, generate, and officially issue formal experience certificates.",
                  "Termination Letter": "Process formal involuntary separation notices & termination letters."
                };
                return (
                  <div
                    key={tab.id}
                    onClick={() => handleTabChange(tab.id)}
                    className="group bg-white p-4 rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition shadow-2xs">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold text-indigo-600 group-hover:translate-x-0.5 transition flex items-center gap-1">
                          Open ➔
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition">
                        {tab.label}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {descMap[tab.id] || "Manage separation lifecycle operations."}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Visual Exit Pipeline */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-3">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-xs font-black uppercase text-slate-900 tracking-wider">
                  Complete Employee Exit Lifecycle Pipeline
                </h3>
                <p className="text-[11px] text-slate-400">Step-by-step progress flow through clearance, handover, financial settlement, and certificate issuance.</p>
              </div>
              <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                8 Automated Stages
              </span>
            </div>

            {/* Stepper Steps */}
            <div className="overflow-x-auto pt-2 pb-2">
              <div className="flex items-center min-w-[750px] justify-between">
                {PIPELINE_STAGES.map((st, i) => (
                  <React.Fragment key={st.id}>
                    <div className="flex flex-col items-center group cursor-pointer" onClick={() => {
                      if (st.id === "resignation" || st.id === "approval") handleTabChange("Resignations");
                      else if (st.id === "notice") handleTabChange("Notice Period");
                      else if (st.id === "assets") {
                        window.location.href = "/hr?category=EMPLOYEE_MGMT&tab=Asset+Allocation&subTab=return";
                      }
                      else if (st.id === "nodues") handleTabChange("No Dues");
                      else if (st.id === "fnf") handleTabChange("F&F Settlement");
                      else if (st.id === "letters") handleTabChange("Exit Documents");
                    }}>
                      <div className="w-9 h-9 rounded-2xl bg-indigo-50 border-2 border-indigo-200 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center font-black text-xs transition shadow-sm">
                        {st.step}
                      </div>
                      <span className="text-[11px] font-bold text-slate-700 mt-2 text-center group-hover:text-indigo-600 whitespace-nowrap">
                        {st.label}
                      </span>
                    </div>
                    {i < PIPELINE_STAGES.length - 1 && (
                      <div className="flex-1 h-0.5 mx-2 bg-slate-200" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {/* Active Separation Pipeline Table */}
          <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Active Employee Separation Pipelines
                </h3>
                <p className="text-[11px] text-slate-400">Live separation records progressing through lifecycle stages.</p>
              </div>
              <button
                onClick={() => handleTabChange("Resignations")}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
              >
                View All Resignations →
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-4">Employee</th>
                    <th className="px-4 py-4">EMP ID</th>
                    <th className="px-4 py-4">Department</th>
                    <th className="px-4 py-4">Designation</th>
                    <th className="px-4 py-4">Resignation Date</th>
                    <th className="px-4 py-4">Last Working Day</th>
                    <th className="px-4 py-4">Current Stage</th>
                    <th className="px-4 py-4 text-center">Status</th>
                    <th className="px-5 py-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-semibold">
                  {filteredResignations.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-5 py-4 font-bold text-slate-900">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xs shrink-0">
                            {r.avatar}
                          </div>
                          <div>
                            <span className="block font-black text-slate-900">{r.employee}</span>
                            <span className="text-[10px] text-slate-400">{r.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 font-mono font-bold text-indigo-600">{r.employeeId}</td>
                      <td className="px-4 py-4 text-slate-600">{r.department}</td>
                      <td className="px-4 py-4 text-slate-600">{r.designation}</td>
                      <td className="px-4 py-4 text-slate-500">{r.resignationDate}</td>
                      <td className="px-4 py-4 font-bold text-slate-900">{r.lastWorkingDay}</td>
                      <td className="px-4 py-4">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold">
                          {r.currentStage}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${getStatusBadgeClass(r.status)}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <button
                          onClick={() => setDetailDrawerEmployee(r)}
                          className="px-2.5 py-1 text-slate-700 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg text-xs font-bold transition flex items-center gap-1 border border-slate-200 mx-auto"
                        >
                          <EyeIcon className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredResignations.length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center py-12 text-slate-400 font-bold">
                        No separation records found matching the criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. RESIGNATIONS PAGE */}
      {/* ========================================================================= */}
      {activeTab === "Resignations" && (
        <Resignation
          user={effectiveUser}
          isHR={isHR}
          isDeptHead={isDeptHead}
          isEmployee={isEmployee}
          readOnly={readOnly}
          departmentFilter={isDeptHead ? resolvedDeptHeadDept : selectedDepartment}
          onViewEmployee={(emp) => setDetailDrawerEmployee(emp)}
        />
      )}

      {/* ========================================================================= */}
      {/* 3. NOTICE PERIOD TRACKER */}
      {/* ========================================================================= */}
      {activeTab === "Notice Period" && (
        <NoticePeriod
          user={effectiveUser}
          isHR={isHR}
          isDeptHead={isDeptHead}
          isEmployee={isEmployee}
          readOnly={readOnly}
          departmentFilter={isDeptHead ? resolvedDeptHeadDept : selectedDepartment}
        />
      )}

      {/* ========================================================================= */}
      {/* 4. NO DUES PAGE */}
      {/* ========================================================================= */}
      {activeTab === "No Dues" && (
        <NoDues
          user={effectiveUser}
          isHR={isHR}
          isDeptHead={isDeptHead}
          isEmployee={isEmployee}
          readOnly={readOnly}
          departmentFilter={isDeptHead ? resolvedDeptHeadDept : selectedDepartment}
          onViewEmployee={(emp) => setDetailDrawerEmployee(emp)}
        />
      )}

      {/* ========================================================================= */}
      {/* 5. FULL & FINAL SETTLEMENT PAGE */}
      {/* ========================================================================= */}
      {activeTab === "F&F Settlement" && (
        <FnfSettlement
          user={effectiveUser}
          isHR={isHR}
          isDeptHead={isDeptHead}
          isEmployee={isEmployee}
          readOnly={readOnly}
          departmentFilter={isDeptHead ? resolvedDeptHeadDept : selectedDepartment}
          onViewEmployee={(emp) => setDetailDrawerEmployee(emp)}
        />
      )}

      {/* ========================================================================= */}
      {/* 6. EXPERIENCE LETTER & SERVICE CERTIFICATES */}
      {/* ========================================================================= */}
      {(activeTab === "Experience Letter" || activeTab === "Exit Documents") && (
        <ExperienceLetter
          user={effectiveUser}
          isHR={isHR}
          isDeptHead={isDeptHead}
          isEmployee={isEmployee}
          readOnly={readOnly}
          departmentFilter={isDeptHead ? resolvedDeptHeadDept : selectedDepartment}
          onViewEmployee={(emp) => setDetailDrawerEmployee(emp)}
        />
      )}

      {/* ========================================================================= */}
      {/* 7. TERMINATION LETTER MANAGEMENT */}
      {/* ========================================================================= */}
      {activeTab === "Termination Letter" && (
        <TerminationLetter
          user={effectiveUser}
          isHR={isHR}
          isDeptHead={isDeptHead}
          isEmployee={isEmployee}
          readOnly={readOnly}
          departmentFilter={isDeptHead ? resolvedDeptHeadDept : selectedDepartment}
        />
      )}

      {/* ========================================================================= */}
      {/* 7. EMPLOYEE EXIT DETAIL DRAWER */}
      {/* ========================================================================= */}
      <EmployeeExitDetailDrawer
        isOpen={!!detailDrawerEmployee}
        employee={detailDrawerEmployee}
        isHR={isHR}
        onClose={() => setDetailDrawerEmployee(null)}
      />

      {/* INITIATE EXIT MODAL (Only for HR) */}
      {isHR && (
        <InitiateExitModal
          isOpen={isInitiateModalOpen}
          onClose={() => setIsInitiateModalOpen(false)}
          onCreated={(newExit) => {
            const rawStoredRes = localStorage.getItem("hrms_exit_resignations");
            let currRes = rawStoredRes ? JSON.parse(rawStoredRes) : SAMPLE_RESIGNATIONS;
            const newResignation = {
              id: Date.now(),
              employee: newExit.employee,
              employeeId: newExit.employeeId,
              department: newExit.department,
              designation: newExit.designation,
              resignationDate: newExit.resignationDate,
              lastWorkingDay: newExit.proposedLastWorkingDate,
              exitType: newExit.exitType,
              reason: newExit.reason,
              noticePeriod: `${newExit.noticePeriod} Days`,
              status: "Pending",
              avatar: (newExit.employee || "EM").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase(),
              email: `${(newExit.employeeId || "emp").toLowerCase()}@nibhr.com`,
              manager: "Anjali Mehta",
              remarks: newExit.remarks || "Exit initiated via HR console",
              currentStage: "Approval",
              stageIndex: 2
            };
            const updatedRes = [newResignation, ...currRes];
            localStorage.setItem("hrms_exit_resignations", JSON.stringify(updatedRes));
            setLiveResignations(updatedRes);

            // Also create notice tracker
            try {
              const rawStoredNotices = localStorage.getItem("hrms_exit_notices");
              let currNotices = rawStoredNotices ? JSON.parse(rawStoredNotices) : SAMPLE_NOTICES;
              const newNotice = {
                id: Date.now() + 1,
                employeeName: newExit.employee,
                employee_id: newExit.employeeId,
                department: newExit.department,
                designation: newExit.designation,
                email: `${(newExit.employeeId || "emp").toLowerCase()}@nibhr.com`,
                startDate: newExit.resignationDate,
                originalLwd: newExit.proposedLastWorkingDate,
                revisedLwd: newExit.proposedLastWorkingDate,
                noticePeriodDays: parseInt(newExit.noticePeriod) || 30,
                completedDays: 0,
                remainingDays: parseInt(newExit.noticePeriod) || 30,
                earlyRelease: false,
                noticeBuyout: false,
                noticeBuyoutAmount: 0,
                extensionDays: 0,
                status: "Active"
              };
              localStorage.setItem("hrms_exit_notices", JSON.stringify([newNotice, ...currNotices]));
            } catch (err) {}

            // Also create no dues entry
            try {
              const rawStoredDues = localStorage.getItem("hrms_exit_nodues");
              let currDues = rawStoredDues ? JSON.parse(rawStoredDues) : SAMPLE_NO_DUES;
              const newDues = {
                id: Date.now() + 2,
                employee: newExit.employee,
                employeeId: newExit.employeeId,
                department: newExit.department,
                finance: "Pending",
                it: "Pending",
                admin: "Pending",
                hr: "Pending",
                totalDues: 0,
                recoveryAmount: 0,
                remainingAmount: 0,
                status: "Pending",
                remarks: "Initiated separation clearance checklist."
              };
              localStorage.setItem("hrms_exit_nodues", JSON.stringify([newDues, ...currDues]));
            } catch (err) {}

            window.dispatchEvent(new Event("hrms_exit_data_updated"));
            handleTabChange("Resignations");
          }}
        />
      )}
    </div>
  );
};

export default ExitDashboard;
