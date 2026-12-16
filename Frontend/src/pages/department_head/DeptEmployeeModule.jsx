import React, { useState, useEffect, useMemo } from "react";
import {
  UserGroupIcon,
  IdentificationIcon,
  BriefcaseIcon,
  SparklesIcon,
  ComputerDesktopIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  BuildingOffice2Icon,
  CpuChipIcon,
  CheckCircleIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, postDepartmentHeadEndpoint } from "../../services/hrApi";
import { useAuth } from "../../auth/AuthProvider";

export default function DeptEmployeeModule({ subTab, onNavigate, onShowToast }) {
  const { user: authUser } = useAuth();
  const rawRole = typeof authUser?.role === "object" ? (authUser?.role?.name || authUser?.role?.roleName) : authUser?.role;
  const isGlobalAdmin = ["admin", "superadmin", "hr", "hradmin"].includes(String(rawRole || "").toLowerCase().trim());
  const userOwnDept = authUser?.department || authUser?.departmentName || "";

  const [currentView, setCurrentView] = useState(() => subTab || "directory");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState(() => (isGlobalAdmin ? "All" : (userOwnDept || "MY_DEPT")));
  const [departmentList, setDepartmentList] = useState([]);
  const [isDepartmentLocked, setIsDepartmentLocked] = useState(!isGlobalAdmin);

  // Data collections
  const [employees, setEmployees] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [assets, setAssets] = useState([]);
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  // Modals
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [showAssetModal, setShowAssetModal] = useState(false);

  // Assignment Form State
  const [assignForm, setAssignForm] = useState({
    employee_name: "",
    emp_id: "",
    project_name: "",
    role_in_project: "Contributor",
    start_date: new Date().toISOString().split("T")[0],
    end_date: ""
  });

  // Employee Form State
  const [empForm, setEmpForm] = useState({
    employeeName: "",
    employeeCode: "",
    designation: "",
    department: "",
    officialEmail: "",
    mobileNumber: "",
    dateOfJoining: new Date().toISOString().split("T")[0],
    status: "Active"
  });

  // Asset Form State
  const [assetForm, setAssetForm] = useState({
    asset_name: "",
    asset_code: "",
    category: "Laptop",
    model: "",
    serial_no: "",
    allocated_to: "",
    emp_id: "",
    department: "",
    processor: "Intel Core i7 / Apple M3",
    memory: "16 GB Unified",
    storage: "512 GB NVMe SSD",
    status: "Assigned"
  });

  useEffect(() => {
    if (subTab) setCurrentView(subTab);
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async (dept = selectedDept) => {
    try {
      setLoading(true);
      const queryParams = dept && dept !== "All" && dept !== "MY_DEPT" ? { department: dept } : {};

      // Load employees and assignments
      const empRes = await fetchDepartmentHeadEndpoint("employees", queryParams);
      if (empRes?.success && empRes?.data) {
        setEmployees(empRes.data.employees || []);
        setAssignments(empRes.data.assignments || []);
        if (typeof empRes.data.isDepartmentLocked === "boolean") {
          setIsDepartmentLocked(empRes.data.isDepartmentLocked);
        }
        const resolvedDept = empRes.data.currentDepartment;
        if (resolvedDept && resolvedDept !== "All Departments" && (!isGlobalAdmin || selectedDept === "MY_DEPT")) {
          setSelectedDept(resolvedDept);
        }
        if (Array.isArray(empRes.data.departments) && empRes.data.departments.length > 0) {
          const normalized = empRes.data.departments
            .map((d) => (typeof d === "object" && d !== null ? d.department : d))
            .filter(Boolean);
          setDepartmentList(normalized);
          const defaultDept = (resolvedDept && resolvedDept !== "All Departments") ? resolvedDept : normalized[0];
          if (defaultDept) {
            setEmpForm((prev) => ({ ...prev, department: prev.department || defaultDept }));
            setAssetForm((prev) => ({ ...prev, department: prev.department || defaultDept }));
          }
        }
      }

      // Load assets
      const assetRes = await fetchDepartmentHeadEndpoint("assets", queryParams);
      if (assetRes?.success && Array.isArray(assetRes?.data)) {
        setAssets(assetRes.data);
      }
    } catch (e) {
      console.error("Employee/Asset fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedDept);
  }, [selectedDept]);

  const handleDeptFilterChange = (e) => {
    const val = e.target.value;
    setSelectedDept(val);
  };

  // Submit Handlers
  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    try {
      if (!empForm.employeeName.trim()) {
        onShowToast?.("Employee name is required.", "error");
        return;
      }
      const deptToUse = empForm.department || (selectedDept !== "All" ? selectedDept : "Information Technology");
      const payload = {
        ...empForm,
        department: deptToUse,
        employeeCode: empForm.employeeCode.trim() || `EMP-${Date.now().toString().slice(-5)}`
      };

      await postDepartmentHeadEndpoint("employees", payload);
      onShowToast?.("New employee saved to database successfully!", "success");
      setShowEmpModal(false);
      setEmpForm({
        employeeName: "",
        employeeCode: "",
        designation: "",
        department: deptToUse,
        officialEmail: "",
        mobileNumber: "",
        dateOfJoining: new Date().toISOString().split("T")[0],
        status: "Active"
      });
      loadData(selectedDept);
    } catch (err) {
      onShowToast?.(err.message || "Failed to add employee.", "error");
    }
  };

  const handleSaveAsset = async (e) => {
    e.preventDefault();
    try {
      if (!assetForm.asset_name.trim()) {
        onShowToast?.("Asset name is required.", "error");
        return;
      }
      const deptToUse = assetForm.department || (selectedDept !== "All" ? selectedDept : "Information Technology");
      const payload = {
        ...assetForm,
        department: deptToUse,
        asset_code: assetForm.asset_code.trim() || `AST-${Date.now().toString().slice(-5)}`
      };

      await postDepartmentHeadEndpoint("assets", payload);
      onShowToast?.("Asset allocated and saved to database successfully!", "success");
      setShowAssetModal(false);
      setAssetForm({
        asset_name: "",
        asset_code: "",
        category: "Laptop",
        model: "",
        serial_no: "",
        allocated_to: "",
        emp_id: "",
        department: deptToUse,
        processor: "Intel Core i7 / Apple M3",
        memory: "16 GB Unified",
        storage: "512 GB NVMe SSD",
        status: "Assigned"
      });
      loadData(selectedDept);
    } catch (err) {
      onShowToast?.(err.message || "Failed to register asset.", "error");
    }
  };

  const handleSaveAssignment = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("assignments", assignForm);
      onShowToast?.("Project assignment saved to database successfully!", "success");
      setShowAssignModal(false);
      setAssignForm({
        employee_name: "",
        emp_id: "",
        project_name: "",
        role_in_project: "Contributor",
        start_date: new Date().toISOString().split("T")[0],
        end_date: ""
      });
      loadData(selectedDept);
    } catch (err) {
      onShowToast?.(err.message || "Failed to create assignment.", "error");
    }
  };

  // Filtered lists
  const filteredEmployees = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return employees;
    return employees.filter(e =>
      String(e.first_name || "").toLowerCase().includes(q) ||
      String(e.last_name || "").toLowerCase().includes(q) ||
      String(e.name || "").toLowerCase().includes(q) ||
      String(e.designation || "").toLowerCase().includes(q) ||
      String(e.employee_code || "").toLowerCase().includes(q) ||
      String(e.department || "").toLowerCase().includes(q)
    );
  }, [employees, search]);

  const filteredAssets = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return assets;
    return assets.filter(a =>
      String(a.asset_name || "").toLowerCase().includes(q) ||
      String(a.asset_code || "").toLowerCase().includes(q) ||
      String(a.category || "").toLowerCase().includes(q) ||
      String(a.allocated_to || "").toLowerCase().includes(q) ||
      String(a.serial_no || "").toLowerCase().includes(q) ||
      String(a.department || "").toLowerCase().includes(q)
    );
  }, [assets, search]);

  const subpoints = [
    {
      id: "directory",
      title: "Directory",
      subtitle: "Department team roster",
      icon: UserGroupIcon,
      count: employees.length
    },
    {
      id: "employee-details",
      title: "Employee Details",
      subtitle: "Staff profile dossiers",
      icon: IdentificationIcon
    },
    {
      id: "assignments",
      title: "Assignments",
      subtitle: "Project & sprint allocation",
      icon: BriefcaseIcon,
      count: assignments.length
    },
    {
      id: "assets",
      title: "Department Assets",
      subtitle: "Hardware & equipment registry",
      icon: ComputerDesktopIcon,
      count: assets.length
    },
    {
      id: "performance",
      title: "Performance",
      subtitle: "Ratings & growth metrics",
      icon: SparklesIcon
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              STAFF SUITE
            </span>
            <p className="text-xs font-bold text-slate-800">Module Operations</p>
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
        {/* Top Header with Department Selector & Quick Actions */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
                Department Team Management
              </span>
              {selectedDept && selectedDept !== "All" && (
                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-extrabold rounded-full border border-blue-200">
                  {selectedDept}
                </span>
              )}
            </div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize mt-0.5">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live department employee roster, detailed dossiers, project assignments, and allocated assets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Department Scope (Locked to logged-in HOD department unless Admin/HR) */}
            {isDepartmentLocked || departmentList.length <= 1 ? (
              <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-2xl px-3 py-1.5 text-xs font-bold text-blue-800">
                <BuildingOffice2Icon className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{selectedDept && selectedDept !== "All" && selectedDept !== "MY_DEPT" ? selectedDept : (departmentList[0] || userOwnDept || "My Department")}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/90 rounded-2xl px-2.5 py-1.5 text-xs">
                <BuildingOffice2Icon className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-[11px] font-bold text-slate-500 shrink-0">Dept:</span>
                <select
                  value={selectedDept}
                  onChange={handleDeptFilterChange}
                  className="bg-transparent font-bold text-slate-800 text-xs focus:outline-hidden cursor-pointer"
                >
                  <option value="All">All Departments</option>
                  {departmentList.map((d) => {
                    const name = typeof d === "object" && d !== null ? d.department : String(d);
                    return (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* View-specific Action Buttons */}
            {currentView === "directory" && (
              <button
                onClick={() => setShowEmpModal(true)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer transition"
              >
                <PlusIcon className="w-4 h-4" />
                Add Employee
              </button>
            )}

            {currentView === "assignments" && (
              <button
                onClick={() => setShowAssignModal(true)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer transition"
              >
                <PlusIcon className="w-4 h-4" />
                Assign to Project
              </button>
            )}

            {currentView === "assets" && (
              <button
                onClick={() => setShowAssetModal(true)}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer transition"
              >
                <PlusIcon className="w-4 h-4" />
                Allocate Asset
              </button>
            )}

            <button
              onClick={() => loadData(selectedDept)}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer transition"
              title="Refresh Data"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Team Roster</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{employees.length}</div>
            <div className="text-[11px] text-blue-600 font-bold mt-1">
              {selectedDept === "All" ? "Across all teams" : `${selectedDept} staff`}
            </div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Project Assignments</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">{assignments.length}</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">Active client deliverables</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Allocated Assets</span>
            <div className="text-2xl font-black text-purple-600 mt-1">{assets.length}</div>
            <div className="text-[11px] text-purple-600 font-semibold mt-1">Hardware & IT equipment</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Avg Rating</span>
            <div className="text-2xl font-black text-amber-600 mt-1">4.6 ★</div>
            <div className="text-[11px] text-amber-600 font-semibold mt-1">Quarterly appraisal avg</div>
          </div>
        </div>

        {/* SUBVIEW 1: DIRECTORY */}
        {currentView === "directory" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search staff by name, code, designation..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-semibold">
                  Showing <span className="font-bold text-slate-800">{filteredEmployees.length}</span> staff members
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Staff Name</th>
                    <th className="p-3.5">Designation</th>
                    <th className="p-3.5">Department</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Phone</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="p-8 text-center text-slate-400">
                        {loading ? "Loading staff members..." : "No employees found matching criteria."}
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-mono font-bold text-blue-700">
                          {emp.employee_code || `EMP-${String(emp.id).slice(0, 5)}`}
                        </td>
                        <td className="p-3.5 font-bold text-slate-900">
                          {emp.name || `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || "Staff Member"}
                        </td>
                        <td className="p-3.5 text-slate-600 font-medium">{emp.designation || "Associate"}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            {emp.department || "General"}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-500">{emp.email || "—"}</td>
                        <td className="p-3.5 text-slate-600">{emp.phone || "—"}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {emp.status || "Active"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedEmployee(emp);
                              setCurrentView("employee-details");
                            }}
                            className="px-2.5 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg font-bold text-[11px] cursor-pointer transition"
                          >
                            Dossier
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUBVIEW 2: EMPLOYEE DETAILS */}
        {currentView === "employee-details" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedEmployee
                    ? `${selectedEmployee.name || `${selectedEmployee.first_name || ""} ${selectedEmployee.last_name || ""}`.trim()}`
                    : "Executive Staff Dossier"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Detailed personnel files, hardware custody, and assignments.</p>
              </div>
              <button
                onClick={() => setCurrentView("directory")}
                className="text-blue-600 font-bold text-xs hover:underline cursor-pointer"
              >
                ← Back to Directory
              </button>
            </div>
            {selectedEmployee ? (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedEmployee(null)}
                    className="text-xs font-bold text-slate-600 hover:text-blue-600 bg-slate-100 hover:bg-blue-50 px-3 py-1.5 rounded-xl cursor-pointer transition"
                  >
                    ← View Department-Wise Employees
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Employee Code</span>
                    <span className="font-mono font-bold text-blue-600 text-sm mt-0.5 block">
                      {selectedEmployee.employee_code || "EMP-001"}
                    </span>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Designation</span>
                    <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                      {selectedEmployee.designation || "Associate"}
                    </span>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Department</span>
                    <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                      {selectedEmployee.department || "General"}
                    </span>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Employment Status</span>
                    <span className="font-bold text-emerald-600 text-sm mt-0.5 block">
                      {selectedEmployee.status || "Active"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Official Email</span>
                    <span className="font-bold text-slate-900 text-xs mt-0.5 block">{selectedEmployee.email || "—"}</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Contact Phone</span>
                    <span className="font-bold text-slate-900 text-xs mt-0.5 block">{selectedEmployee.phone || "—"}</span>
                  </div>
                </div>

                {/* Allocated Assets for this employee */}
                <div className="pt-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                    Allocated Hardware & Assets
                  </h4>
                  {assets.filter(a =>
                    (selectedEmployee.name && a.allocated_to?.toLowerCase().includes(selectedEmployee.name.toLowerCase())) ||
                    (selectedEmployee.employee_code && a.emp_code === selectedEmployee.employee_code)
                  ).length === 0 ? (
                    <div className="p-4 bg-slate-50 rounded-2xl text-center text-xs text-slate-400">
                      No assets currently allocated to this employee.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {assets.filter(a =>
                        (selectedEmployee.name && a.allocated_to?.toLowerCase().includes(selectedEmployee.name.toLowerCase())) ||
                        (selectedEmployee.employee_code && a.emp_code === selectedEmployee.employee_code)
                      ).map(ast => (
                        <div key={ast.id} className="p-3 bg-blue-50/50 rounded-2xl border border-blue-100 flex items-center justify-between">
                          <div>
                            <span className="font-mono text-[10px] font-bold text-blue-700">{ast.asset_code}</span>
                            <div className="font-bold text-xs text-slate-900">{ast.asset_name}</div>
                            <div className="text-[10px] text-slate-500">{ast.model} • SN: {ast.serial_no}</div>
                          </div>
                          <span className="px-2 py-0.5 bg-blue-600 text-white font-bold rounded-lg text-[10px]">
                            {ast.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (() => {
              const groupedByDept = filteredEmployees.reduce((acc, emp) => {
                const dept = emp.department || "General";
                if (!acc[dept]) acc[dept] = [];
                acc[dept].push(emp);
                return acc;
              }, {});
              const deptEntries = Object.entries(groupedByDept).sort(([a], [b]) => a.localeCompare(b));

              return deptEntries.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  No employees found for the selected department/filter.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3.5 py-2.5 rounded-2xl border border-slate-200/80 text-xs">
                    <span className="font-bold text-slate-700">
                      Department-Wise Employee Breakdown ({filteredEmployees.length} Staff across {deptEntries.length} {deptEntries.length === 1 ? "Department" : "Departments"})
                    </span>
                    <span className="text-[11px] text-slate-500">Click any employee to view full personnel dossier & assets</span>
                  </div>

                  {deptEntries.map(([deptName, members]) => (
                    <div key={deptName} className="border border-slate-200 rounded-2xl overflow-hidden">
                      <div className="bg-slate-50/90 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <BuildingOffice2Icon className="w-4 h-4 text-blue-600" />
                          <span className="text-xs font-extrabold text-slate-900">{deptName}</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                          {members.length} {members.length === 1 ? "Employee" : "Employees"}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3">
                        {members.map((emp) => (
                          <button
                            key={emp.id}
                            type="button"
                            onClick={() => setSelectedEmployee(emp)}
                            className="text-left p-3 rounded-xl border border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/40 transition cursor-pointer flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {emp.name || `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || "Staff Member"}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {emp.designation || "Associate"}
                              </div>
                              <div className="text-[10px] font-mono font-bold text-blue-600 mt-1">
                                {emp.employee_code || `EMP-${String(emp.id).slice(0, 5)}`}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                              {emp.status || "Active"}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* SUBVIEW 3: ASSIGNMENTS */}
        {currentView === "assignments" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Project & Deliverable Assignments</h3>
              <button
                onClick={() => setShowAssignModal(true)}
                className="px-3.5 py-1.5 bg-blue-600 text-white font-bold rounded-xl text-xs cursor-pointer hover:bg-blue-700 shadow-md shadow-blue-500/20"
              >
                + New Assignment
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Assigned Employee</th>
                    <th className="p-3.5">Project / Task</th>
                    <th className="p-3.5">Project Role</th>
                    <th className="p-3.5">Start Date</th>
                    <th className="p-3.5">End Date</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {assignments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">
                        No project assignments active for this department.
                      </td>
                    </tr>
                  ) : (
                    assignments.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{a.employee_name}</td>
                        <td className="p-3.5 font-semibold text-blue-600">{a.project_name}</td>
                        <td className="p-3.5 text-slate-600">{a.role_in_project}</td>
                        <td className="p-3.5 text-slate-500">{a.start_date || "—"}</td>
                        <td className="p-3.5 text-slate-500">{a.end_date || "Ongoing"}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {a.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUBVIEW 4: DEPARTMENT ASSETS */}
        {currentView === "assets" && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Search assets by code, name, staff, model..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowAssetModal(true)}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer transition"
                  >
                    <PlusIcon className="w-4 h-4" />
                    Allocate Asset
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                    <tr>
                      <th className="p-3.5">Asset Code</th>
                      <th className="p-3.5">Asset Name & Model</th>
                      <th className="p-3.5">Category</th>
                      <th className="p-3.5">Allocated Staff</th>
                      <th className="p-3.5">Department</th>
                      <th className="p-3.5">Serial No.</th>
                      <th className="p-3.5">Specs</th>
                      <th className="p-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredAssets.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="p-8 text-center text-slate-400">
                          {loading ? "Loading assets..." : "No department assets found."}
                        </td>
                      </tr>
                    ) : (
                      filteredAssets.map((ast) => (
                        <tr key={ast.id} className="hover:bg-slate-50/60 transition">
                          <td className="p-3.5 font-mono font-bold text-blue-700">
                            {ast.asset_code}
                          </td>
                          <td className="p-3.5">
                            <div className="font-bold text-slate-900">{ast.asset_name}</div>
                            <div className="text-[10px] text-slate-400">{ast.model}</div>
                          </td>
                          <td className="p-3.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              {ast.category || "Hardware"}
                            </span>
                          </td>
                          <td className="p-3.5 font-bold text-slate-800">
                            {ast.allocated_to || "Unassigned"}
                            {ast.emp_code && (
                              <span className="block font-mono text-[10px] font-normal text-slate-400">
                                {ast.emp_code}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-600 font-medium">{ast.department}</td>
                          <td className="p-3.5 font-mono text-[11px] text-slate-500">{ast.serial_no || "—"}</td>
                          <td className="p-3.5 text-[11px] text-slate-500 max-w-[150px] truncate">
                            {[ast.processor, ast.memory, ast.storage].filter(Boolean).join(" • ") || "Standard"}
                          </td>
                          <td className="p-3.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              ast.status?.toLowerCase().includes("assign")
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : ast.status?.toLowerCase().includes("stock") || ast.status?.toLowerCase().includes("avail")
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}>
                              {ast.status || "Assigned"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 5: PERFORMANCE */}
        {currentView === "performance" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Department Performance Overview</h3>
            <p className="text-xs text-slate-500">Quarterly velocity, sprint completions, and staff appraisal distributions.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              <div className="p-4 bg-slate-50 rounded-2xl text-center">
                <span className="text-2xl font-black text-blue-600">92%</span>
                <p className="text-xs font-semibold text-slate-700 mt-1">High Performers</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl text-center">
                <span className="text-2xl font-black text-emerald-600">8%</span>
                <p className="text-xs font-semibold text-slate-700 mt-1">Satisfactory</p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl text-center">
                <span className="text-2xl font-black text-slate-400">0%</span>
                <p className="text-xs font-semibold text-slate-700 mt-1">Needs Improvement</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: ADD EMPLOYEE MODAL */}
      {showEmpModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Add New Department Staff</h3>
                <p className="text-xs text-slate-400 mt-0.5">Directly stores into the personnel database.</p>
              </div>
              <button
                onClick={() => setShowEmpModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vikram Malhotra"
                    value={empForm.employeeName}
                    onChange={(e) => setEmpForm({ ...empForm, employeeName: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Code</label>
                  <input
                    type="text"
                    placeholder="e.g. NIB-EMP-1090"
                    value={empForm.employeeCode}
                    onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Software Engineer"
                    value={empForm.designation}
                    onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    value={empForm.department || selectedDept}
                    onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-hidden focus:border-blue-500"
                  >
                    {departmentList.map((d) => {
                      const name = typeof d === "object" && d !== null ? d.department : String(d);
                      return (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      );
                    })}
                    {selectedDept !== "All" && !departmentList.some(d => (typeof d === "object" ? d.department : d) === selectedDept) && (
                      <option value={selectedDept}>{selectedDept}</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="vikram.malhotra@nib.com"
                    value={empForm.officialEmail}
                    onChange={(e) => setEmpForm({ ...empForm, officialEmail: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Phone</label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={empForm.mobileNumber}
                    onChange={(e) => setEmpForm({ ...empForm, mobileNumber: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date of Joining</label>
                  <input
                    type="date"
                    value={empForm.dateOfJoining}
                    onChange={(e) => setEmpForm({ ...empForm, dateOfJoining: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={empForm.status}
                    onChange={(e) => setEmpForm({ ...empForm, status: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Probation">Probation</option>
                    <option value="Notice Period">Notice Period</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEmpModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer transition shadow-md shadow-blue-500/20"
                >
                  Save Employee to Database
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ALLOCATE ASSET MODAL */}
      {showAssetModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-slate-200 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Allocate Department Asset</h3>
                <p className="text-xs text-slate-400 mt-0.5">Records hardware custody directly into database registry.</p>
              </div>
              <button
                onClick={() => setShowAssetModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAsset} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asset Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. MacBook Pro M3"
                    value={assetForm.asset_name}
                    onChange={(e) => setAssetForm({ ...assetForm, asset_name: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asset Code</label>
                  <input
                    type="text"
                    placeholder="e.g. AST-IT-105"
                    value={assetForm.asset_code}
                    onChange={(e) => setAssetForm({ ...assetForm, asset_code: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={assetForm.category}
                    onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="Laptop">Laptop</option>
                    <option value="Desktop">Desktop</option>
                    <option value="Mobile">Mobile</option>
                    <option value="Monitor">Monitor / Display</option>
                    <option value="Tablet">Tablet</option>
                    <option value="Peripheral">Peripheral / Gear</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Brand & Model</label>
                  <input
                    type="text"
                    placeholder="e.g. Dell Latitude 7440"
                    value={assetForm.model}
                    onChange={(e) => setAssetForm({ ...assetForm, model: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Serial Number</label>
                  <input
                    type="text"
                    placeholder="e.g. SN-88392188"
                    value={assetForm.serial_no}
                    onChange={(e) => setAssetForm({ ...assetForm, serial_no: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Allocate to Staff</label>
                  <select
                    value={assetForm.allocated_to}
                    onChange={(e) => {
                      const empName = e.target.value;
                      const found = employees.find(em => em.name === empName || `${em.first_name} ${em.last_name}` === empName);
                      setAssetForm({
                        ...assetForm,
                        allocated_to: empName,
                        emp_id: found?.employee_code || ""
                      });
                    }}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="">-- Choose Employee --</option>
                    {employees.map((em) => {
                      const name = em.name || `${em.first_name || ""} ${em.last_name || ""}`.trim();
                      return (
                        <option key={em.id} value={name}>
                          {name} ({em.employee_code || "Staff"})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Processor</label>
                  <input
                    type="text"
                    placeholder="Intel i7 / M3"
                    value={assetForm.processor}
                    onChange={(e) => setAssetForm({ ...assetForm, processor: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Memory / RAM</label>
                  <input
                    type="text"
                    placeholder="16 GB"
                    value={assetForm.memory}
                    onChange={(e) => setAssetForm({ ...assetForm, memory: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Storage</label>
                  <input
                    type="text"
                    placeholder="512 GB SSD"
                    value={assetForm.storage}
                    onChange={(e) => setAssetForm({ ...assetForm, storage: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    value={assetForm.department || selectedDept}
                    onChange={(e) => setAssetForm({ ...assetForm, department: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-hidden focus:border-blue-500"
                  >
                    {departmentList.map((d) => {
                      const name = typeof d === "object" && d !== null ? d.department : String(d);
                      return (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      );
                    })}
                    {selectedDept !== "All" && !departmentList.some(d => (typeof d === "object" ? d.department : d) === selectedDept) && (
                      <option value={selectedDept}>{selectedDept}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asset Status</label>
                  <select
                    value={assetForm.status}
                    onChange={(e) => setAssetForm({ ...assetForm, status: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="Assigned">Assigned</option>
                    <option value="In Stock">In Stock / Available</option>
                    <option value="Under Maintenance">Under Maintenance</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssetModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer transition shadow-md shadow-blue-500/20"
                >
                  Allocate & Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ASSIGNMENT MODAL */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assign Staff to Project</h3>
                <p className="text-xs text-slate-400 mt-0.5">Saves to department project deliverables registry.</p>
              </div>
              <button
                onClick={() => setShowAssignModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveAssignment} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Employee *</label>
                <select
                  required
                  value={assignForm.employee_name}
                  onChange={(e) => {
                    const empName = e.target.value;
                    const found = employees.find(em => (em.name || `${em.first_name || ""} ${em.last_name || ""}`.trim()) === empName);
                    setAssignForm({
                      ...assignForm,
                      employee_name: empName,
                      emp_id: found?.employee_code || ""
                    });
                  }}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:outline-hidden focus:border-blue-500"
                >
                  <option value="">-- Choose Employee --</option>
                  {employees.map((em) => {
                    const name = em.name || `${em.first_name || ""} ${em.last_name || ""}`.trim();
                    return (
                      <option key={em.id} value={name}>
                        {name} ({em.employee_code || em.designation || "Staff"})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Project Name / Deliverable *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Core Policy Management Engine"
                  value={assignForm.project_name}
                  onChange={(e) => setAssignForm({ ...assignForm, project_name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role in Project</label>
                  <select
                    value={assignForm.role_in_project}
                    onChange={(e) => setAssignForm({ ...assignForm, role_in_project: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  >
                    <option value="Lead Architect">Lead Architect</option>
                    <option value="Senior Developer">Senior Developer</option>
                    <option value="Contributor">Contributor</option>
                    <option value="QA Engineer">QA Engineer</option>
                    <option value="Project Lead">Project Lead</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={assignForm.start_date}
                    onChange={(e) => setAssignForm({ ...assignForm, start_date: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Estimated End Date (Optional)</label>
                <input
                  type="date"
                  value={assignForm.end_date}
                  onChange={(e) => setAssignForm({ ...assignForm, end_date: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer transition shadow-md shadow-blue-500/20"
                >
                  Confirm Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
