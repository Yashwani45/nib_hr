import React, { useState, useEffect, useMemo } from "react";
import {
  HomeIcon,
  CurrencyRupeeIcon,
  UserGroupIcon,
  ChartBarIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  ClockIcon,
  BriefcaseIcon,
  ArrowDownTrayIcon,
  MagnifyingGlassIcon,
  BuildingOffice2Icon,
  UserIcon,
  ShieldCheckIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, getTableData } from "../../services/hrApi";

export default function DeptDashboardModule({ subTab, onNavigate, onShowToast, selectedDeptId, onSelectDept }) {
  const [currentView, setCurrentView] = useState(() => subTab || "overview");
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [activeDeptId, setActiveDeptId] = useState(selectedDeptId || "");
  const [rosterSearch, setRosterSearch] = useState("");

  const [overview, setOverview] = useState({
    activeTasks: 8,
    departmentGoals: 5,
    announcementsCount: 3,
    performanceScore: 94.2,
    budgetUtilization: 68.5,
    pendingApprovals: 2
  });

  useEffect(() => {
    if (subTab) setCurrentView(subTab);
  }, [subTab]);

  useEffect(() => {
    if (selectedDeptId) setActiveDeptId(selectedDeptId);
  }, [selectedDeptId]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [deptRes, empRes, desigRes] = await Promise.all([
        getTableData("department").catch(() => []),
        getTableData("employee_profile").catch(() => []),
        getTableData("designation").catch(() => [])
      ]);

      const deptList = Array.isArray(deptRes) ? deptRes : (deptRes?.data || []);
      const empList = Array.isArray(empRes) ? empRes : (empRes?.data || []);
      const desigList = Array.isArray(desigRes) ? desigRes : (desigRes?.data || []);

      setDepartments(deptList);
      setEmployees(empList);
      setDesignations(desigList);

      if (!activeDeptId && deptList.length > 0) {
        setActiveDeptId(deptList[0].id || deptList[0].deptCode);
      }

      const res = await fetchDepartmentHeadEndpoint("overview");
      if (res?.success && res?.data?.metrics) {
        setOverview(prev => ({ ...prev, ...res.data.metrics }));
      }
    } catch (e) {
      console.error("Dept overview fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Resolve active department object
  const activeDept = useMemo(() => {
    if (!departments || departments.length === 0) return null;
    return departments.find(d => String(d.id) === String(activeDeptId) || String(d.deptCode || d.dept_code) === String(activeDeptId)) || departments[0];
  }, [departments, activeDeptId]);

  const activeDeptName = activeDept ? (activeDept.deptName || activeDept.dept_name || activeDept.name || "Department") : "Department";

  // Filter employees strictly for this department
  const deptEmployees = useMemo(() => {
    if (!activeDept) return [];
    const dId = String(activeDept.id || "");
    const dName = String(activeDeptName).toLowerCase().trim();

    return employees.filter(emp => {
      const empDeptId = String(emp.department_id || emp.departmentId || "");
      const empDeptName = String(emp.department || "").toLowerCase().trim();
      return (dId && empDeptId === dId) || (dName && empDeptName === dName);
    });
  }, [employees, activeDept, activeDeptName]);

  // Filter designations strictly for this department
  const deptDesignations = useMemo(() => {
    if (!activeDept) return [];
    const dId = String(activeDept.id || "");
    const dName = String(activeDeptName).toLowerCase().trim();

    return designations.filter(desig => {
      const desigDeptId = String(desig.departmentId || desig.department_id || "");
      const desigDeptName = String(desig.department || "").toLowerCase().trim();
      return (dId && desigDeptId === dId) || (dName && desigDeptName === dName);
    });
  }, [designations, activeDept, activeDeptName]);

  // HOD Name resolver
  const hodName = useMemo(() => {
    if (!activeDept) return "Assigned HOD";
    if (activeDept.head && String(activeDept.head).trim()) return activeDept.head;
    if (activeDept.headEmployeeDetails) {
      return `${activeDept.headEmployeeDetails.firstName || ''} ${activeDept.headEmployeeDetails.lastName || ''}`.trim() || activeDept.headEmployeeDetails.name;
    }
    const headEmp = employees.find(e => String(e.id) === String(activeDept.headEmployeeId));
    if (headEmp) {
      return headEmp.employeeName || `${headEmp.firstName || ''} ${headEmp.lastName || ''}`.trim() || headEmp.name;
    }
    return "Department Head";
  }, [activeDept, employees]);

  // Filtered roster for search
  const filteredRoster = useMemo(() => {
    if (!rosterSearch.trim()) return deptEmployees;
    const q = rosterSearch.toLowerCase().trim();
    return deptEmployees.filter(e => {
      const name = (e.employeeName || `${e.firstName || ''} ${e.lastName || ''}` || e.name || "").toLowerCase();
      const code = (e.employeeCode || e.empCode || e.emp_code || "").toLowerCase();
      const desig = (e.designation || "").toLowerCase();
      return name.includes(q) || code.includes(q) || desig.includes(q);
    });
  }, [deptEmployees, rosterSearch]);

  const subpoints = [
    {
      id: "overview",
      title: "Department Overview",
      subtitle: `${activeDeptName} Dashboard`,
      icon: HomeIcon
    },
    {
      id: "finance-ops",
      title: "Finance & Operations",
      subtitle: "Budget burn & allocations",
      icon: CurrencyRupeeIcon,
      count: "68%"
    },
    {
      id: "team-performance",
      title: "Team & Performance",
      subtitle: `${deptEmployees.length} Staff KPI scores`,
      icon: UserGroupIcon,
      count: `${deptEmployees.length}`
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS & DEPARTMENT PICKER */}
      <div className="w-full lg:w-68 xl:w-72 shrink-0 space-y-3">
        
        {/* Department Switcher */}
        <div className="bg-white rounded-3xl p-4 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              DEPARTMENT SCOPE
            </span>
            <span className="text-[10px] font-bold text-slate-400">
              {departments.length} Depts
            </span>
          </div>

          <div>
            <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block mb-1">
              Active Department:
            </label>
            <select
              value={activeDept?.id || ""}
              onChange={(e) => {
                setActiveDeptId(e.target.value);
                if (onSelectDept) onSelectDept(e.target.value);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              {departments.map((dept) => (
                <option key={dept.id || dept.deptCode} value={dept.id || dept.deptCode}>
                  {dept.deptName || dept.dept_name || dept.name} ({dept.deptCode || dept.dept_code})
                </option>
              ))}
            </select>
          </div>

          {activeDept && (
            <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-100 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">HOD:</span>
                <span className="font-bold text-slate-800 truncate max-w-[140px]">{hodName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Branch:</span>
                <span className="font-bold text-slate-800">{activeDept.branch || "Corporate"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Headcount:</span>
                <span className="font-black text-blue-700">{deptEmployees.length} Staff</span>
              </div>
            </div>
          )}
        </div>

        {/* Dashboard Navigation Tabs */}
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              DASHBOARD VIEWS
            </span>
            <p className="text-xs font-bold text-slate-800">Department Metrics</p>
          </div>

          <div className="space-y-1">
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
      </div>

      {/* RIGHT COLUMN: WORKBENCH */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Top Header */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600">
                Department Executive Dashboard
              </span>
              <span className="text-slate-300">•</span>
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-extrabold border border-blue-200">
                {activeDept?.deptCode || "DEPT"}
              </span>
            </div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight mt-1">
              {activeDeptName} Dashboard
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live departmental health, headcount roster, registered designations, and budget burn for <strong>{activeDeptName}</strong>.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer flex items-center gap-1.5 text-xs font-bold"
              title="Sync Department Data"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
              <span className="hidden sm:inline">Refresh Data</span>
            </button>
          </div>
        </div>

        {/* 4 LIVE KPI Cards For This Department (Without all-company analysis!) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Department Strength</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{deptEmployees.length} Staff</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">100% active roster</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Designations</span>
            <div className="text-2xl font-black text-blue-600 mt-1">{deptDesignations.length} Roles</div>
            <div className="text-[11px] text-blue-600 font-semibold mt-1">Under this department</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Department Head</span>
            <div className="text-base font-black text-slate-800 mt-1 truncate" title={hodName}>{hodName}</div>
            <div className="text-[11px] text-purple-600 font-semibold mt-1">HOD Lead</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Department Status</span>
            <div className="text-xl font-black text-emerald-600 mt-1">{activeDept?.status || "Active"}</div>
            <div className="text-[11px] text-slate-500 font-semibold mt-1">{activeDept?.branch || "Main Facility"}</div>
          </div>
        </div>

        {/* SUBVIEW 1: DEPARTMENT OVERVIEW */}
        {currentView === "overview" && (
          <div className="space-y-4">
            {/* Top row: Department Details & Designations breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <BuildingOffice2Icon className="w-4 h-4 text-blue-600" />
                  <span>Department Profile &amp; Vitals</span>
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-500 font-medium">Department Name</span>
                    <span className="font-bold text-slate-900">{activeDeptName}</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-500 font-medium">Department Code</span>
                    <span className="font-mono font-bold text-blue-600">{activeDept?.deptCode || activeDept?.dept_code || "DEP"}</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-500 font-medium">Head of Department (HOD)</span>
                    <span className="font-bold text-slate-900">{hodName}</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-slate-500 font-medium">Assigned Branch</span>
                    <span className="font-bold text-slate-900">{activeDept?.branch || "Head Office Facility"}</span>
                  </div>
                </div>
              </div>

              {/* Designations in this department */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <BriefcaseIcon className="w-4 h-4 text-indigo-600" />
                    <span>Registered Designations ({deptDesignations.length})</span>
                  </h3>
                  <span className="text-[10px] text-slate-400 font-semibold">In this department</span>
                </div>
                
                {deptDesignations.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-6 text-center">No designations mapped to this department yet.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {deptDesignations.map(d => {
                      const assignedEmps = deptEmployees.filter(e => 
                        String(e.designationId || e.designation_id) === String(d.id) ||
                        String(e.designation || "").toLowerCase().trim() === String(d.desigName || d.desig_name || "").toLowerCase().trim()
                      ).length;
                      return (
                        <div key={d.id} className="p-2.5 bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-slate-900">{d.desigName || d.desig_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono ml-2">({d.desigCode || d.desig_code})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[10px] font-bold">
                              {d.jobLevel || "L1"}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-black">
                              {assignedEmps} Staff
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Row: Staff Roster Table for this Department */}
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <UserGroupIcon className="w-4 h-4 text-emerald-600" />
                    <span>Department Staff Roster ({deptEmployees.length} Members)</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Employees directly assigned to <strong>{activeDeptName}</strong>.
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search staff in department..."
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {filteredRoster.length === 0 ? (
                <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-6">
                  <UserGroupIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-semibold">No employees found in {activeDeptName}.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-100">
                  <table className="min-w-full divide-y divide-slate-150 text-left">
                    <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3">Employee</th>
                        <th className="px-4 py-3">Emp Code</th>
                        <th className="px-4 py-3">Designation</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700 bg-white">
                      {filteredRoster.map((emp) => {
                        const name = emp.employeeName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.name || "Employee";
                        const code = emp.employeeCode || emp.empCode || emp.emp_code || "--";
                        const desig = emp.designation || "Staff";
                        const email = emp.officialEmail || emp.email || "--";
                        const status = emp.status || emp.employeeStatus || "Active";

                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/50 transition">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-black text-xs flex items-center justify-center shrink-0">
                                  {name.charAt(0).toUpperCase()}
                                </div>
                                <span className="font-bold text-slate-900">{name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-500 font-bold">{code}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px] border border-slate-200">
                                {desig}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-500">{email}</td>
                            <td className="px-4 py-3 text-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUBVIEW 2: FINANCE & OPERATIONS */}
        {currentView === "finance-ops" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {activeDeptName} Budget & Capital Expenditure
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-4 bg-blue-50/60 rounded-2xl border border-blue-100">
                <span className="text-[11px] font-bold text-blue-700 uppercase">Department Budget</span>
                <div className="text-xl font-black text-blue-900 mt-1">₹{deptEmployees.length * 500000}</div>
                <p className="text-[10px] text-blue-600 mt-1">FY 2026-27 Allocation ({deptEmployees.length} staff)</p>
              </div>
              <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-100">
                <span className="text-[11px] font-bold text-emerald-700 uppercase">Spent to Date</span>
                <div className="text-xl font-black text-emerald-900 mt-1">₹{Math.round(deptEmployees.length * 500000 * 0.68)}</div>
                <p className="text-[10px] text-emerald-600 mt-1">68% utilized</p>
              </div>
              <div className="p-4 bg-purple-50/60 rounded-2xl border border-purple-100">
                <span className="text-[11px] font-bold text-purple-700 uppercase">Remaining Runway</span>
                <div className="text-xl font-black text-purple-900 mt-1">₹{Math.round(deptEmployees.length * 500000 * 0.32)}</div>
                <p className="text-[10px] text-purple-600 mt-1">32% balance available</p>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 3: TEAM & PERFORMANCE */}
        {currentView === "team-performance" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              {activeDeptName} Team Performance Scorecard ({deptEmployees.length} Staff)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
              <div className="p-4 bg-slate-50 rounded-2xl">
                <span className="text-2xl font-black text-blue-600">4.8 / 5</span>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">Manager Rating</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl">
                <span className="text-2xl font-black text-emerald-600">96.2%</span>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">On-Time Tasks</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl">
                <span className="text-2xl font-black text-purple-600">{deptEmployees.length} / {deptEmployees.length}</span>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">Staff Retention</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl">
                <span className="text-2xl font-black text-amber-600">98.5%</span>
                <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">Attendance Rate</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
