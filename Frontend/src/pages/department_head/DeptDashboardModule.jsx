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
import { useAuth } from "../../auth/AuthProvider";

export default function DeptDashboardModule({ subTab, onNavigate, onShowToast, selectedDeptId, onSelectDept }) {
  const { user: authUser } = useAuth();
  const rawRole = typeof authUser?.role === "object" ? (authUser?.role?.name || authUser?.role?.roleName) : authUser?.role;
  const isGlobalAdmin = ["admin", "superadmin", "hr", "hradmin"].includes(String(rawRole || "").toLowerCase().trim());
  const userDeptId = String(authUser?.departmentId || authUser?.department_id || "").trim();
  const userDeptName = String(authUser?.departmentName || authUser?.department || "").trim();
  const userEmail = String(authUser?.email || "").toLowerCase().trim();
  const [currentView, setCurrentView] = useState(() => subTab || "overview");
  const [loading, setLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [activeDeptId, setActiveDeptId] = useState(selectedDeptId || "");
  const [rosterSearch, setRosterSearch] = useState("");

  const [overview, setOverview] = useState({
    activeTasks: 0,
    departmentGoals: 0,
    announcementsCount: 0,
    performanceScore: 0,
    budgetUtilization: 0,
    pendingApprovals: 0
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
        fetchDepartmentHeadEndpoint("employees").catch(() => null),
        getTableData("designation").catch(() => [])
      ]);

      const rawDeptList = Array.isArray(deptRes) ? deptRes : (deptRes?.data || []);
      const empList = Array.isArray(empRes?.data?.employees)
        ? empRes.data.employees
        : (Array.isArray(empRes?.data) ? empRes.data : (Array.isArray(empRes) ? empRes : []));
      const desigList = Array.isArray(desigRes) ? desigRes : (desigRes?.data || []);

      const matchedOwnDepts = !isGlobalAdmin
        ? rawDeptList.filter((d) => {
            const dId = String(d.id || "").trim();
            const dName = String(d.deptName || d.dept_name || d.name || "").toLowerCase().trim();
            const dHrEmail = String(d.hrEmail || d.hr_email || "").toLowerCase().trim();
            return (
              (userDeptId && dId === userDeptId) ||
              (userDeptName && dName === userDeptName.toLowerCase()) ||
              (userEmail && dHrEmail === userEmail)
            );
          })
        : rawDeptList;

      const deptList = matchedOwnDepts.length > 0 ? matchedOwnDepts : rawDeptList;

      setDepartments(deptList);
      setEmployees(empList);
      setDesignations(desigList);

      if (!activeDeptId && deptList.length > 0) {
        const preferred = deptList.find((d) => {
          const dId = String(d.id || "").trim();
          const dName = String(d.deptName || d.dept_name || d.name || "").toLowerCase().trim();
          return (userDeptId && dId === userDeptId) || (userDeptName && dName === userDeptName.toLowerCase());
        }) || deptList[0];
        setActiveDeptId(preferred.id || preferred.deptCode || preferred.dept_code);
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
    const headId = activeDept.headEmployeeId || activeDept.head_employee_id;
    const headEmp = headId ? employees.find(e => String(e.id) === String(headId)) : null;
    if (headEmp) {
      return headEmp.employee_name || headEmp.employeeName || `${headEmp.firstName || ''} ${headEmp.lastName || ''}`.trim() || headEmp.name;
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
    <div className="w-full space-y-4">
      {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-1">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <span>Dashboard</span>
              <span>›</span>
              <span className="text-blue-600 font-bold">{activeDeptName} Dashboard</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
              {activeDeptName} Dashboard
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Overview of your department operations, team strength, roles and tasks in real-time.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-700 shadow-2xs cursor-pointer flex items-center gap-2 text-xs font-bold transition"
              title="Sync Department Data"
            >
              <ArrowPathIcon className={`w-3.5 h-3.5 text-blue-600 ${loading ? "animate-spin" : ""}`} />
              <span>Last 30 Days</span>
            </button>
          </div>
        </div>

        {/* 4 Reference KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* Card 1: Total Employees */}
          <div className="bg-white p-4 rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#2685FF]/40 transition flex items-center justify-between">
            <div className="flex items-center gap-3 z-10 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#2685FF] text-white flex items-center justify-center shrink-0">
                <UserGroupIcon className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[#718096] block">Total Employees</span>
                <div className="text-xl font-bold text-[#172B4D] mt-0.5">{deptEmployees.length} Staff</div>
                <div className="text-[11px] text-[#00C875] font-semibold mt-0.5">↑ 100% active</div>
              </div>
            </div>
            <svg viewBox="0 0 80 32" className="w-16 h-8 text-[#2685FF]/70 shrink-0" fill="none">
              <path d="M2 28 C16 24, 22 14, 34 18 C46 22, 56 8, 78 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>

          {/* Card 2: Designations */}
          <div className="bg-white p-4 rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#A947C5]/40 transition flex items-center justify-between">
            <div className="flex items-center gap-3 z-10 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#A947C5] text-white flex items-center justify-center shrink-0">
                <BriefcaseIcon className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[#718096] block">Designations</span>
                <div className="text-xl font-bold text-[#172B4D] mt-0.5">{deptDesignations.length} Roles</div>
                <div className="text-[11px] text-[#718096] font-medium mt-0.5">Mapped in dept</div>
              </div>
            </div>
            <svg viewBox="0 0 80 32" className="w-16 h-8 text-[#A947C5]/70 shrink-0" fill="none">
              <path d="M2 24 C18 28, 28 16, 42 20 C56 24, 66 10, 78 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>

          {/* Card 3: Active Tasks */}
          <div className="bg-white p-4 rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#FF783E]/40 transition flex items-center justify-between">
            <div className="flex items-center gap-3 z-10 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#FF783E] text-white flex items-center justify-center shrink-0">
                <ClockIcon className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[#718096] block">Active Tasks</span>
                <div className="text-xl font-bold text-[#172B4D] mt-0.5">{overview.activeTasks || 0} Items</div>
                <div className="text-[11px] text-[#FF783E] font-semibold mt-0.5">{overview.departmentGoals || 0} Goals live</div>
              </div>
            </div>
            <svg viewBox="0 0 80 32" className="w-16 h-8 text-[#FF783E]/70 shrink-0" fill="none">
              <path d="M2 26 C18 18, 28 24, 44 12 C56 4, 66 14, 78 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>

          {/* Card 4: Department Status */}
          <div className="bg-white p-4 rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#00C875]/40 transition flex items-center justify-between">
            <div className="flex items-center gap-3 z-10 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#00C875] text-white flex items-center justify-center shrink-0">
                <CheckCircleIcon className="w-5 h-5 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[#718096] block">System Status</span>
                <div className="text-xl font-bold text-[#172B4D] mt-0.5">{activeDept?.status || "Active"}</div>
                <div className="text-[11px] text-[#0E5268] font-semibold mt-0.5 truncate" title={hodName}>HOD: {hodName}</div>
              </div>
            </div>
            <svg viewBox="0 0 80 32" className="w-16 h-8 text-[#00C875]/70 shrink-0" fill="none">
              <path d="M2 22 C16 26, 30 12, 46 16 C60 20, 68 8, 78 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* SUBVIEW 1: DEPARTMENT OVERVIEW */}
        {currentView === "overview" && (
          <div className="space-y-4">
            {/* Middle Bento Grid: Quick Insights & Registered Designations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
                <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <BuildingOffice2Icon className="w-4 h-4 text-blue-600" />
                  <span>Quick Insights</span>
                </h3>
                <div className="divide-y divide-slate-100 text-xs">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 font-semibold flex items-center gap-2">
                      <UserGroupIcon className="w-4 h-4 text-slate-400" />
                      Total Employees
                    </span>
                    <span className="font-black text-slate-900 text-sm">{deptEmployees.length}</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 font-semibold flex items-center gap-2">
                      <BriefcaseIcon className="w-4 h-4 text-slate-400" />
                      Registered Designations
                    </span>
                    <span className="font-black text-slate-900 text-sm">{deptDesignations.length}</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 font-semibold flex items-center gap-2">
                      <UserIcon className="w-4 h-4 text-slate-400" />
                      Head of Department (HOD)
                    </span>
                    <span className="font-bold text-slate-900">{hodName}</span>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-600 font-semibold flex items-center gap-2">
                      <ShieldCheckIcon className="w-4 h-4 text-slate-400" />
                      Department Code / Branch
                    </span>
                    <span className="font-bold text-blue-600">
                      {activeDept?.deptCode || activeDept?.dept_code || "DEP"} • {activeDept?.branch || activeDept?.branchName || "Main Headquarters"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Designations in this department */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <ChartBarIcon className="w-4 h-4 text-blue-600" />
                    <span>Designations &amp; Role Summary ({deptDesignations.length})</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSubChange("team-performance")}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    View Details →
                  </button>
                </div>

                {deptDesignations.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-8 text-center">No designations mapped to this department yet.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {deptDesignations.map(d => {
                      const assignedEmps = deptEmployees.filter(e =>
                        String(e.designationId || e.designation_id) === String(d.id) ||
                        String(e.designation || "").toLowerCase().trim() === String(d.desigName || d.desig_name || "").toLowerCase().trim()
                      ).length;
                      return (
                        <div key={d.id} className="p-2.5 bg-slate-50/80 border border-slate-200/70 rounded-xl flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-slate-900">{d.desigName || d.desig_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono ml-2">({d.desigCode || d.desig_code})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[10px] font-bold">
                              {d.jobLevel || d.job_level || "L1"}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-black">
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
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <UserGroupIcon className="w-4 h-4 text-blue-600" />
                  <span>Department Staff Roster ({deptEmployees.length} Members)</span>
                </h3>

                <div className="relative w-full sm:w-64">
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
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
                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="min-w-full divide-y divide-slate-100 text-left">
                    <thead className="bg-slate-50/80 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-2.5 w-10">#</th>
                        <th className="px-4 py-2.5">Employee</th>
                        <th className="px-4 py-2.5">Emp Code</th>
                        <th className="px-4 py-2.5">Designation</th>
                        <th className="px-4 py-2.5">Email</th>
                        <th className="px-4 py-2.5 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700 bg-white">
                      {filteredRoster.map((emp, idx) => {
                        const name = emp.employee_name || emp.employeeName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.name || "Employee";
                        const code = emp.employeeCode || emp.empCode || emp.emp_code || "--";
                        const desig = emp.designation || "Employee";
                        const email = emp.officialEmail || emp.email || "--";
                        const status = emp.status || emp.employeeStatus || "Active";

                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/70 transition">
                            <td className="px-4 py-2.5 text-slate-400 font-bold">{idx + 1}</td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                                <span className="font-bold text-slate-900">{name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-slate-600 font-bold">{code}</td>
                            <td className="px-4 py-2.5">
                              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-200/70">
                                {desig}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-slate-600">{email}</td>
                            <td className="px-4 py-2.5 text-center">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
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
  );
}
