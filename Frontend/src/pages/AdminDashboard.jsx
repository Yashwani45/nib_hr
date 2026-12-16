import React, { useEffect, useMemo, useState } from "react";
import {
  UserGroupIcon,
  BuildingOffice2Icon,
  BuildingOfficeIcon,
  ClockIcon,
  CalendarDaysIcon,
  BanknotesIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  CheckCircleIcon,
  XCircleIcon,
  BoltIcon,
  UserIcon,
  QrCodeIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  ArrowPathIcon,
  BriefcaseIcon,
  MapPinIcon,
  ChartBarIcon,
  CheckBadgeIcon,
  ExclamationTriangleIcon,
  ArrowsRightLeftIcon,
  EyeIcon,
  CurrencyRupeeIcon,
  CubeIcon,
  LockClosedIcon,
  FingerPrintIcon,
  FaceSmileIcon,
  PlusIcon,
  EyeSlashIcon,
  MagnifyingGlassIcon,
  ArrowLeftIcon
} from "@heroicons/react/24/outline";
import { StarIcon as StarIconSolid } from "@heroicons/react/24/solid";
import { useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { useAuth } from "../auth/AuthProvider";
import { getTableData, createTableRecord, apiFetch, invalidateTableCache } from "../services/hrApi";
import DepartmentDashboard from "../components/Department/DepartmentDashboard";
import EmployeeQrScannerModal from "../components/Attendance/EmployeeQrScannerModal";
import DynamicCalendarMaster from "../components/OperationsAssets/DynamicCalendarMaster";

const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const activeUrlTab = new URLSearchParams(location.search).get("tab") || "";
  const isUserManagementTab = activeUrlTab === "user-management";
  const dbData = useSelector((state) => state.hr.dbData) || {};

  // Redirection for DepartmentHR
  if (user?.role === "DepartmentHR") {
    const deptDetail = {
      id: user?.departmentId || "dept_hr",
      deptName: user?.departmentName || "Department Operations",
      deptCode: user?.departmentCode || "DEPT",
      assignedModules: user?.assignedModules || [],
      status: "Active",
      description: `${user?.departmentName || "Department"} Operations Command Center.`
    };
    return <DepartmentDashboard deptDetail={deptDetail} dbData={dbData} />;
  }

  // Live Database States
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [requisitions, setRequisitions] = useState([]);
  const [exits, setExits] = useState([]);
  const [payrollRuns, setPayrollRuns] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [assets, setAssets] = useState([]);
  const [enabledAttendanceMethods, setEnabledAttendanceMethods] = useState(["QR", "BIOMETRIC", "FACE"]);
  const [loading, setLoading] = useState(true);

  // Dynamic Hierarchical Filter States
  const [selectedBranchScopeId, setSelectedBranchScopeId] = useState(() => localStorage.getItem("selected_branch_id") || "ALL");
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState("ALL");

  // UI Interactive States
  const [showEmployeeQrScannerModal, setShowEmployeeQrScannerModal] = useState(false);
  const [showCompanyProfileModal, setShowCompanyProfileModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [approvalsFilter, setApprovalsFilter] = useState("all"); // "all", "leave", "expense", "exit"
  const [actionMessage, setActionMessage] = useState({ text: "", type: "" });
  const [processingId, setProcessingId] = useState(null);

  // User Management (Branch-wise Role Directory) States
  const [umBranchFilter, setUmBranchFilter] = useState("ALL");
  const [umRoleFilter, setUmRoleFilter] = useState("ALL");
  const [umSearch, setUmSearch] = useState("");
  const [umViewMode, setUmViewMode] = useState("branch"); // "branch" | "table"

  // Admin Quick-Create Modals (HR / Accountant / Receptionist / Dept Head & Department)
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [showRolePassword, setShowRolePassword] = useState(false);
  const [creatingRole, setCreatingRole] = useState(false);
  const [roleFormError, setRoleFormError] = useState("");
  const [roleForm, setRoleForm] = useState({
    role: "HR",
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    phone: "",
    branchId: "",
    department: "",
    designation: ""
  });

  const [showCreateDeptModal, setShowCreateDeptModal] = useState(false);
  const [creatingDept, setCreatingDept] = useState(false);
  const [deptFormError, setDeptFormError] = useState("");
  const [deptForm, setDeptForm] = useState({
    deptName: "",
    deptCode: "",
    branchId: "",
    deptHead: "",
    description: ""
  });

  const openCreateRoleModal = (defaultRole = "HR", defaultBranchId = null) => {
    setRoleForm({
      role: defaultRole,
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      phone: "",
      branchId: defaultBranchId !== null ? String(defaultBranchId) : (selectedBranchScopeId !== "ALL" ? selectedBranchScopeId : (branches[0]?.id || "")),
      department: "",
      designation: defaultRole === "HR" ? "HR Manager" : defaultRole === "Accountant" ? "Chief Accountant" : defaultRole === "Receptionist" ? "Front Desk Executive" : defaultRole === "DepartmentHead" ? "Department Head" : "Executive",
      roleExtraField: defaultRole === "HR" ? "Full HR & Payroll Access" : defaultRole === "Accountant" ? "Finance, Payroll & Payslips" : defaultRole === "Receptionist" ? "Main Reception Desk (09:00 - 18:00)" : "Department Approvals & Roster"
    });
    setRoleFormError("");
    setShowRolePassword(false);
    setShowCreateRoleModal(true);
  };

  const handleCreateRoleAccount = async (e) => {
    e.preventDefault();
    setRoleFormError("");
    if (!roleForm.firstName.trim() || !roleForm.email.trim() || !roleForm.password.trim()) {
      setRoleFormError("First name, email, and password are required.");
      return;
    }
    if (["HR", "DepartmentHead"].includes(roleForm.role) && !roleForm.department.trim()) {
      setRoleFormError("Select the department this account belongs to.");
      return;
    }
    setCreatingRole(true);
    try {
      const fullName = `${roleForm.firstName.trim()} ${roleForm.lastName.trim()}`.trim();
      const matchedBranch = branches.find(b => String(b.id) === String(roleForm.branchId));
      const payload = {
        role: roleForm.role,
        firstName: roleForm.firstName.trim(),
        lastName: roleForm.lastName.trim(),
        employeeName: fullName,
        employee_name: fullName,
        email: roleForm.email.trim().toLowerCase(),
        officialEmail: roleForm.email.trim().toLowerCase(),
        password: roleForm.password,
        phone: roleForm.phone.trim(),
        branch_id: roleForm.branchId || undefined,
        branchName: matchedBranch ? (matchedBranch.branchName || matchedBranch.branch_name) : undefined,
        branch: matchedBranch ? (matchedBranch.branchName || matchedBranch.branch_name) : undefined,
        department: roleForm.department.trim(),
        departmentName: roleForm.department.trim(),
        designation: roleForm.designation.trim() || roleForm.role,
        status: "Active"
      };
      await createTableRecord("employees", payload);
      setShowCreateRoleModal(false);
      setActionMessage({
        text: `${roleForm.role} account created for ${fullName} (${payload.email}). They can now log in directly.`,
        type: "success"
      });
      invalidateTableCache();
      await loadDashboardData(true);
    } catch (err) {
      setRoleFormError(err.message || "Failed to create account.");
    } finally {
      setCreatingRole(false);
    }
  };

  const openCreateDeptModal = () => {
    setDeptForm({
      deptName: "",
      deptCode: "",
      branchId: selectedBranchScopeId !== "ALL" ? selectedBranchScopeId : (branches[0]?.id || ""),
      deptHead: "",
      description: ""
    });
    setDeptFormError("");
    setShowCreateDeptModal(true);
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    setDeptFormError("");
    if (!deptForm.deptName.trim()) {
      setDeptFormError("Department Name is required.");
      return;
    }
    setCreatingDept(true);
    try {
      const matchedBranch = branches.find(b => String(b.id) === String(deptForm.branchId));
      const autoCode = deptForm.deptCode.trim() || deptForm.deptName.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) + "-" + Math.floor(10 + Math.random() * 90);
      await createTableRecord("departments", {
        deptName: deptForm.deptName.trim(),
        dept_name: deptForm.deptName.trim(),
        deptCode: autoCode,
        dept_code: autoCode,
        branch_id: deptForm.branchId || undefined,
        branch: matchedBranch ? (matchedBranch.branchName || matchedBranch.branch_name) : undefined,
        deptHead: deptForm.deptHead.trim(),
        description: deptForm.description.trim(),
        status: "Active"
      });
      setShowCreateDeptModal(false);
      setActionMessage({
        text: `Department "${deptForm.deptName.trim()}" (${autoCode}) created successfully.`,
        type: "success"
      });
      invalidateTableCache();
      await loadDashboardData(true);
    } catch (err) {
      setDeptFormError(err.message || "Failed to create department.");
    } finally {
      setCreatingDept(false);
    }
  };

  // SuperAdmin Tenant Context Detection
  const userRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
  const isSuperAdmin = userRole === "SuperAdmin";

  // Auto-migrate legacy "NIB Master Operations" to "NIB Insurance"
  if (
    localStorage.getItem("selected_company_name") === "NIB Master Operations" ||
    (user?.companyName && user.companyName === "NIB Master Operations")
  ) {
    localStorage.setItem("selected_company_name", "NIB Insurance");
    localStorage.setItem("selected_company_code", "2731b266-27c4-483d-a699-382b022d6c50");
    localStorage.setItem("selected_tenant_db", "nib_insurance");
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      if (u) {
        u.companyName = "NIB Insurance";
        u.companyCode = "2731b266-27c4-483d-a699-382b022d6c50";
        u.tenantDb = "nib_insurance";
        localStorage.setItem("user", JSON.stringify(u));
      }
    } catch (e) {}
  }

  const rawCompName = localStorage.getItem("selected_company_name") || user?.companyName || "Company Portal";
  const activeCompanyName = rawCompName === "NIB Master Operations" ? "NIB Insurance" : rawCompName;
  const activeCompanyCode = localStorage.getItem("selected_company_code") || user?.companyCode || "";
  const activeTenantDb = localStorage.getItem("selected_tenant_db") || "";

  const [currentBranchScope, setCurrentBranchScope] = useState(() => localStorage.getItem("selected_branch_name") || "All Branches");
  const [allCompanyEmployees, setAllCompanyEmployees] = useState([]);

  // Load All Primary Operational Records
  const loadDashboardData = async (forceBypass = false) => {
    setLoading(true);
    const activeBranchName = localStorage.getItem("selected_branch_name") || "All Branches";
    setCurrentBranchScope(activeBranchName);
    try {
      const [
        empRes,
        allEmpRes,
        deptRes,
        branchRes,
        attRes,
        leaveRes,
        reqRes,
        exitRes,
        expenseRes,
        payrollRes,
        compRes,
        assetRes,
        attConfigRes
      ] = await Promise.all([
        getTableData("employees", forceBypass).catch(() => getTableData("employee_profile", forceBypass)).catch(() => []),
        getTableData("employees", forceBypass, "ALL").catch(() => getTableData("employee_profile", forceBypass, "ALL")).catch(() => []),
        getTableData("departments", forceBypass).catch(() => getTableData("department", forceBypass)).catch(() => []),
        getTableData("branches", true).catch(() => getTableData("branch", true)).catch(() => []),
        getTableData("daily_attendance", forceBypass).catch(() => []),
        getTableData("leave_requests", forceBypass).catch(() => []),
        getTableData("job_requisition", forceBypass).catch(() => []),
        getTableData("exit_requests", forceBypass).catch(() => []),
        getTableData("expense_claims", forceBypass).catch(() => []),
        getTableData("payroll_record", forceBypass).catch(() => []),
        getTableData("company", forceBypass).catch(() => []),
        apiFetch("/api/operations/assets?limit=200").catch(() => getTableData("assets", forceBypass)).catch(() => getTableData("asset_allocation", forceBypass)).catch(() => []),
        apiFetch("/api/operations/attendance/config").catch(() => null)
      ]);

      // Resolve Current Scope Employees
      let empList = Array.isArray(empRes) ? empRes : (empRes?.data || []);
      if (empList.length === 0) {
        const altEmp = await getTableData("employee_profile", forceBypass).catch(() => []);
        if (Array.isArray(altEmp) && altEmp.length > 0) empList = altEmp;
      }
      setEmployees(empList);

      // Resolve Company-Wide Employees (for accurate facility distribution)
      let allEmpList = Array.isArray(allEmpRes) ? allEmpRes : (allEmpRes?.data || []);
      if (allEmpList.length === 0) {
        const altAllEmp = await getTableData("employee_profile", forceBypass, "ALL").catch(() => []);
        if (Array.isArray(altAllEmp) && altAllEmp.length > 0) allEmpList = altAllEmp;
      }
      setAllCompanyEmployees(allEmpList.length > 0 ? allEmpList : empList);

      // Resolve Departments
      let deptList = Array.isArray(deptRes) ? deptRes : (deptRes?.data || []);
      if (deptList.length === 0) {
        const altDept = await getTableData("department", forceBypass).catch(() => []);
        if (Array.isArray(altDept) && altDept.length > 0) deptList = altDept;
      }
      setDepartments(deptList);

      // Resolve Branches
      let branchList = Array.isArray(branchRes) ? branchRes : (branchRes?.data || []);
      if (branchList.length === 0) {
        const altBranch = await getTableData("branch", true).catch(() => []);
        if (Array.isArray(altBranch) && altBranch.length > 0) branchList = altBranch;
      }
      setBranches(branchList);

      // Validate that the active branch scope belongs to this company's branches
      if (activeBranchName !== "All Branches" && branchList.length > 0) {
        const branchExists = branchList.some(b => 
          (b.branchName || b.branch_name || "").toLowerCase().trim() === activeBranchName.toLowerCase().trim()
        );
        if (!branchExists) {
          localStorage.setItem("selected_branch_id", "ALL");
          localStorage.setItem("selected_branch_name", "All Branches");
          localStorage.setItem("selected_branch_code", "ALL");
          setCurrentBranchScope("All Branches");
        }
      }

      // Resolve Attendance
      setAttendance(Array.isArray(attRes) ? attRes : (attRes?.data || []));

      // Resolve Leaves
      setLeaves(Array.isArray(leaveRes) ? leaveRes : (leaveRes?.data || []));

      // Resolve Job Requisitions
      setRequisitions(Array.isArray(reqRes) ? reqRes : (reqRes?.data || []));

      // Resolve Exits
      setExits(Array.isArray(exitRes) ? exitRes : (exitRes?.data || []));

      // Resolve Expense Claims
      setExpenses(Array.isArray(expenseRes) ? expenseRes : (expenseRes?.data || []));

      // Resolve Payroll
      setPayrollRuns(Array.isArray(payrollRes) ? payrollRes : (payrollRes?.data || []));

      // Resolve Companies
      setCompanies(Array.isArray(compRes) ? compRes : (compRes?.data || []));

      // Resolve Assets
      const rawAssets = Array.isArray(assetRes) ? assetRes : (assetRes?.data?.assets || assetRes?.data || []);
      setAssets(rawAssets);

      // Resolve Organization Attendance Methods
      if (attConfigRes?.data?.methods && Array.isArray(attConfigRes.data.methods)) {
        const activeMethods = attConfigRes.data.methods
          .filter(m => Boolean(m.isEnabled ?? m.is_enabled))
          .map(m => {
            const norm = String(m.methodType || m.method_type || m.method || "").toUpperCase();
            return norm === "FACE_RECOGNITION" ? "FACE" : norm;
          })
          .filter(m => ["QR", "BIOMETRIC", "FACE"].includes(m));
        if (activeMethods.length > 0) {
          setEnabledAttendanceMethods(activeMethods);
        }
      }

    } catch (err) {
      console.error("Dashboard database load error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();

    const handleOpenRolePortals = () => openCreateRoleModal("HR");
    window.addEventListener("open-role-portals", handleOpenRolePortals);

    const handleBranchOrDataUpdate = (e) => {
      invalidateTableCache();
      const updatedScope = e?.detail?.branchName || localStorage.getItem("selected_branch_name") || "All Branches";
      setCurrentBranchScope(updatedScope);
      loadDashboardData(true);
    };

    window.addEventListener("branches_updated", handleBranchOrDataUpdate);
    window.addEventListener("departments_updated", handleBranchOrDataUpdate);
    window.addEventListener("branch_changed", handleBranchOrDataUpdate);
    window.addEventListener("branch_switched", handleBranchOrDataUpdate);
    window.addEventListener("companies_updated", handleBranchOrDataUpdate);
    window.addEventListener("org-config-updated", handleBranchOrDataUpdate);
    window.addEventListener("storage", handleBranchOrDataUpdate);

    return () => {
      window.removeEventListener("branches_updated", handleBranchOrDataUpdate);
      window.removeEventListener("departments_updated", handleBranchOrDataUpdate);
      window.removeEventListener("branch_changed", handleBranchOrDataUpdate);
      window.removeEventListener("branch_switched", handleBranchOrDataUpdate);
      window.removeEventListener("companies_updated", handleBranchOrDataUpdate);
      window.removeEventListener("org-config-updated", handleBranchOrDataUpdate);
      window.removeEventListener("storage", handleBranchOrDataUpdate);
      window.removeEventListener("open-role-portals", handleOpenRolePortals);
    };
  }, []);

  // Exit SuperAdmin Impersonation Mode
  const handleExitToSuperAdmin = () => {
    localStorage.removeItem("superadmin_impersonating");
    localStorage.removeItem("selected_company_code");
    localStorage.removeItem("selected_company_name");
    localStorage.removeItem("selected_tenant_db");
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      delete u.isSuperAdminImpersonating;
      localStorage.setItem("user", JSON.stringify(u));
    } catch (e) {}
    window.location.href = "/super-admin/dashboard";
  };

  // Greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  const adminDisplayName = useMemo(() => {
    const isGenericAdmin = (val) => {
      if (!val) return true;
      const s = String(val).trim().toLowerCase();
      return s === "admin" || s === "administrator" || s === "superadmin" || s === "super admin" || s === "user" || s === "root";
    };

    // 1. Prefer the employee record matched by the signed-in email
    const empList = allCompanyEmployees.length > 0 ? allCompanyEmployees : employees;
    if (user?.email && empList.length > 0) {
      const match = empList.find(e => 
        (e.email && e.email.toLowerCase() === user.email.toLowerCase()) ||
        (e.officialEmail && e.officialEmail.toLowerCase() === user.email.toLowerCase()) ||
        (e.personalEmail && e.personalEmail.toLowerCase() === user.email.toLowerCase())
      );
      if (match) {
        const empName = `${match.firstName || ""} ${match.lastName || ""}`.trim()
          || match.employee_name
          || match.employeeName
          || match.name
          || "";
        if (empName && !isGenericAdmin(empName)) return empName;
      }
    }

    // 2. Check if user's actual personal name is valid and not generic "admin"
    if (user?.firstName && !isGenericAdmin(user.firstName)) {
      return `${user.firstName} ${user.lastName || ""}`.trim();
    }
    if (user?.name && !isGenericAdmin(user.name)) {
      return user.name;
    }
    if (user?.employeeName && !isGenericAdmin(user.employeeName)) {
      return user.employeeName;
    }

    // 3. Search for admin in the organization roster
    const yashwaniEmp = empList.find(e => 
      (e.employee_name || e.employeeName || "").toLowerCase().includes("yashwani") ||
      (e.email || "").toLowerCase().includes("yashwani")
    );
    if (yashwaniEmp) {
      return `${yashwaniEmp.firstName || ""} ${yashwaniEmp.lastName || ""}`.trim()
        || yashwaniEmp.employee_name
        || yashwaniEmp.employeeName
        || yashwaniEmp.name
        || "Yashwani";
    }

    // Default enterprise admin name (Never write generic "admin")
    return "Yashwani";
  }, [user, allCompanyEmployees, employees]);

  // Sanitize localStorage user name if it was previously set to generic "admin"
  useEffect(() => {
    try {
      const rawUser = localStorage.getItem("user");
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        const s = String(parsed?.name || "").trim().toLowerCase();
        if (s === "admin" || s === "administrator" || !parsed?.name) {
          parsed.name = "Yashwani";
          parsed.employeeName = "Yashwani";
          parsed.firstName = "Yashwani";
          parsed.lastName = "Kushwaha";
          localStorage.setItem("user", JSON.stringify(parsed));
        }
      }
    } catch (e) {}
  }, []);

  const formattedCurrentDate = useMemo(() => {
    return new Date().toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }, []);

  // =========================================================================
  // DYNAMIC HIERARCHICAL BRANCH & DEPARTMENT SCOPING
  // =========================================================================
  const handleBranchScopeChange = (bId) => {
    setSelectedBranchScopeId(bId);
    if (bId === "ALL") {
      localStorage.setItem("selected_branch_id", "ALL");
      localStorage.setItem("selected_branch_name", "All Branches");
      localStorage.setItem("selected_branch_code", "ALL");
      setCurrentBranchScope("All Branches");
    } else {
      const bObj = branches.find(b => (b.id || b.branch_code) === bId);
      const bName = bObj ? (bObj.branchName || bObj.branch_name) : bId;
      const bCode = bObj ? (bObj.branchCode || bObj.branch_code) : bId;
      localStorage.setItem("selected_branch_id", bId);
      localStorage.setItem("selected_branch_name", bName);
      localStorage.setItem("selected_branch_code", bCode);
      setCurrentBranchScope(bName);
    }
    setSelectedDepartmentFilter("ALL");
    invalidateTableCache();
    loadDashboardData(true);
    window.dispatchEvent(new Event("branch_switched"));
  };

  const handleResetFilters = () => {
    handleBranchScopeChange("ALL");
    setSelectedDepartmentFilter("ALL");
  };

  // Scoped Departments based on active branch selection
  const scopedDepartments = useMemo(() => {
    if (selectedBranchScopeId === "ALL") return departments;
    return departments.filter(d => {
      const bId = d.branchId || d.branch_id || d.branch;
      return bId === selectedBranchScopeId || (d.branch && d.branch.toLowerCase().trim() === currentBranchScope.toLowerCase().trim());
    });
  }, [departments, selectedBranchScopeId, currentBranchScope]);

  // Scoped Employees based on active branch & department selection
  const filteredEmployees = useMemo(() => {
    let list = employees;
    if (selectedDepartmentFilter !== "ALL") {
      list = list.filter(e => {
        const dId = e.department_id || e.departmentId || e.department;
        const dName = e.department || "";
        return dId === selectedDepartmentFilter || dName.toLowerCase().trim() === selectedDepartmentFilter.toLowerCase().trim();
      });
    }
    return list;
  }, [employees, selectedDepartmentFilter]);

  // Scoped Assets based on active branch selection
  const scopedAssets = useMemo(() => {
    if (selectedBranchScopeId === "ALL") return assets;
    return assets.filter(a => {
      const bId = a.branch_id || a.branchId || a.branch;
      return bId === selectedBranchScopeId || (a.branch_name && a.branch_name.toLowerCase().trim() === currentBranchScope.toLowerCase().trim());
    });
  }, [assets, selectedBranchScopeId, currentBranchScope]);

  // 12 Core KPI Metrics Calculation
  const totalEmployeesCount = filteredEmployees.length;
  const activeEmployeesCount = filteredEmployees.filter(e => 
    (e.status || e.employeeStatus || "Active").toLowerCase() === "active"
  ).length;

  const totalBranchesCount = branches.length;
  const activeDepartmentsCount = scopedDepartments.filter(d => 
    (d.status || "Active").toLowerCase() === "active"
  ).length;

  const totalAssetsCount = scopedAssets.length;
  const allocatedAssetsCount = scopedAssets.filter(a => {
    const st = (a.status || a.condition_status || "").toLowerCase();
    return st === "allocated" || Boolean(a.assigned_employee_id) || Boolean(a.employee);
  }).length;

  const todayLeaveCount = useMemo(() => {
    const todayISO = new Date().toISOString().slice(0, 10);
    return leaves.filter(l => {
      const s = l.start_date || l.fromDate || "";
      const e = l.end_date || l.toDate || s;
      const st = (l.status || "").toLowerCase();
      return st === "approved" && s <= todayISO && e >= todayISO;
    }).length;
  }, [leaves]);

  const departmentBreakdown = useMemo(() => {
    if (scopedDepartments.length === 0) return [];
    return scopedDepartments.map(d => {
      const dName = d.department_name || d.departmentName || d.name || "General";
      const dCode = d.department_code || d.departmentCode || d.deptCode || d.code || "DEPT";
      const count = filteredEmployees.filter(e => 
        (e.department || "").toLowerCase().trim() === dName.toLowerCase().trim()
      ).length;
      return { id: d.id, name: dName, code: dCode, count };
    }).sort((a, b) => b.count - a.count);
  }, [scopedDepartments, filteredEmployees]);

  // =========================================================================
  // 2. COMPANY-WIDE ATTENDANCE
  // =========================================================================
  const todayDateStr = new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  
  const attendanceStats = useMemo(() => {
    // 1. Target Date: prioritize today's punches if available, else latest logged date in the records
    const todayISO = new Date().toISOString().slice(0, 10);
    const hasToday = attendance.some(a => String(a.date || "").startsWith(todayISO));
    const targetDate = hasToday 
      ? todayISO 
      : (attendance.length > 0 ? [...attendance].map(a => String(a.date || "").slice(0, 10)).filter(Boolean).sort().reverse()[0] : todayISO);

    // Filter attendance specifically for targetDate
    const targetLogs = attendance.filter(a => String(a.date || "").startsWith(targetDate));

    // 2. Deduplicate per employee to prevent multi-punch inflation or multiple scans per day
    const empPunchMap = new Map();
    targetLogs.forEach(log => {
      const empKey = String(log.empId || log.employeeId || log.employee_id || log.name || "").trim().toLowerCase();
      if (!empKey) return;
      const statusLower = String(log.status || log.attendance_status || "").toLowerCase();
      if (!empPunchMap.has(empKey)) {
        empPunchMap.set(empKey, log);
      } else {
        const existing = empPunchMap.get(empKey);
        const existingStatus = String(existing.status || existing.attendance_status || "").toLowerCase();
        if (["present", "late"].includes(statusLower) && !["present", "late"].includes(existingStatus)) {
          empPunchMap.set(empKey, log);
        }
      }
    });

    const uniqueLogs = Array.from(empPunchMap.values());
    const presentList = uniqueLogs.filter(a => {
      const st = String(a.status || a.attendance_status || "").toLowerCase();
      return st === "present" || st === "late" || st === "on time" || st === "ontime";
    });

    const lateList = uniqueLogs.filter(a => {
      const isLateStatus = String(a.status || a.attendance_status || "").toLowerCase() === "late";
      const hasLateMinutes = Number(a.lateComing || a.late_minutes || 0) > 0;
      return isLateStatus || hasLateMinutes;
    });

    const onDutyList = uniqueLogs.filter(a => 
      ["on duty", "half day", "work from home", "wfh"].includes(String(a.status || a.attendance_status || "").toLowerCase())
    );

    const presentCount = Math.min(presentList.length, totalEmployeesCount);
    const lateCount = Math.min(lateList.length, presentCount);
    const onDutyCount = Math.min(onDutyList.length, Math.max(0, totalEmployeesCount - presentCount));
    const absentCount = Math.max(0, totalEmployeesCount - (presentCount + onDutyCount));
    const onTimeCount = Math.max(0, presentCount - lateCount);
    const attendancePercentage = totalEmployeesCount > 0 ? Math.min(100, Math.round((presentCount / totalEmployeesCount) * 100)) : 0;

    return {
      targetDate,
      presentCount,
      onTimeCount,
      lateCount,
      onDutyCount,
      absentCount,
      attendancePercentage
    };
  }, [attendance, totalEmployeesCount]);

  // =========================================================================
  // 3. PAYROLL OVERVIEW
  // =========================================================================
  const payrollSummary = useMemo(() => {
    const totalGross = employees.reduce((acc, e) => {
      const salary = Number(e.grossSalary || e.gross_salary || e.salary || e.basicSalary || 0);
      return acc + (isNaN(salary) || salary <= 0 ? 0 : salary);
    }, 0);

    const totalPf = employees.reduce((acc, e) => {
      if (e.pfApplicable === false) return acc;
      const salary = Number(e.grossSalary || e.gross_salary || e.salary || e.basicSalary || 0);
      if (isNaN(salary) || salary <= 0) return acc;
      const basic = Number(e.basicSalary) > 0 ? Number(e.basicSalary) : salary * 0.5;
      return acc + Math.round(basic * 0.12);
    }, 0);

    const totalEsi = employees.reduce((acc, e) => {
      if (e.esiApplicable === false) return acc;
      const gross = Number(e.grossSalary || e.gross_salary || e.salary || 0);
      if (isNaN(gross) || gross <= 0 || gross > 21000) return acc;
      return acc + Math.round(gross * 0.0075);
    }, 0);

    const salariedCount = employees.filter(e => Number(e.grossSalary || e.gross_salary || e.salary || e.basicSalary || 0) > 0).length;
    const totalPt = salariedCount * 200;
    const totalNet = Math.max(0, totalGross - totalPf - totalEsi - totalPt);

    return {
      totalGross,
      totalPf,
      totalEsi,
      totalPt,
      totalNet,
      currency: "₹"
    };
  }, [employees]);

  // =========================================================================
  // 4. PENDING APPROVALS
  // =========================================================================
  const pendingLeaves = useMemo(() => {
    return leaves.filter(l => String(l.status || "").toLowerCase() === "pending");
  }, [leaves]);

  const pendingExits = useMemo(() => {
    return exits.filter(x => ["pending", "applied", "in review"].includes(String(x.status || "").toLowerCase()));
  }, [exits]);

  const pendingExpenses = useMemo(() => {
    return expenses.filter(e =>
      ["pending", "submitted", "in review"].includes(
        String(e.approval_status || e.status || "Pending").toLowerCase()
      )
    );
  }, [expenses]);

  const totalPendingApprovals = pendingLeaves.length + pendingExpenses.length + pendingExits.length;

  const handleApproveLeave = async (leaveId) => {
    setProcessingId(leaveId);
    try {
      await apiFetch(`/api/table/leave_requests/${leaveId}`, {
        method: "PUT",
        body: JSON.stringify({ status: "Approved" })
      });
      setLeaves(prev => prev.map(l => (String(l.id) === String(leaveId) || String(l.reqId) === String(leaveId)) ? { ...l, status: "Approved" } : l));
      setActionMessage({ text: "Leave request approved successfully!", type: "success" });
      setTimeout(() => setActionMessage({ text: "", type: "" }), 3000);
    } catch (err) {
      setActionMessage({ text: "Approval failed: " + err.message, type: "error" });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectLeave = async (leaveId) => {
    setProcessingId(leaveId);
    try {
      await apiFetch(`/api/table/leave_requests/${leaveId}`, {
        method: "PUT",
        body: JSON.stringify({ status: "Rejected" })
      });
      setLeaves(prev => prev.map(l => (String(l.id) === String(leaveId) || String(l.reqId) === String(leaveId)) ? { ...l, status: "Rejected" } : l));
      setActionMessage({ text: "Leave request marked as rejected.", type: "success" });
      setTimeout(() => setActionMessage({ text: "", type: "" }), 3000);
    } catch (err) {
      setActionMessage({ text: "Rejection failed: " + err.message, type: "error" });
    } finally {
      setProcessingId(null);
    }
  };

  const handleApproveExpense = async (expenseId) => {
    setProcessingId(expenseId);
    try {
      await apiFetch(`/api/table/expense_claims/${expenseId}`, {
        method: "PUT",
        body: JSON.stringify({
          approval_status: "Approved",
          approver: user?.name || user?.employeeName || "Admin",
          remarks: "Approved from Admin Dashboard"
        })
      });
      setExpenses(prev => prev.map(e =>
        String(e.id) === String(expenseId) ? { ...e, approval_status: "Approved" } : e
      ));
      setActionMessage({ text: "Expense claim approved successfully!", type: "success" });
      setTimeout(() => setActionMessage({ text: "", type: "" }), 3000);
    } catch (err) {
      setActionMessage({ text: "Expense approval failed: " + err.message, type: "error" });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectExpense = async (expenseId) => {
    setProcessingId(expenseId);
    try {
      await apiFetch(`/api/table/expense_claims/${expenseId}`, {
        method: "PUT",
        body: JSON.stringify({
          approval_status: "Rejected",
          approver: user?.name || user?.employeeName || "Admin",
          remarks: "Rejected from Admin Dashboard"
        })
      });
      setExpenses(prev => prev.map(e =>
        String(e.id) === String(expenseId) ? { ...e, approval_status: "Rejected" } : e
      ));
      setActionMessage({ text: "Expense claim rejected.", type: "success" });
      setTimeout(() => setActionMessage({ text: "", type: "" }), 3000);
    } catch (err) {
      setActionMessage({ text: "Expense rejection failed: " + err.message, type: "error" });
    } finally {
      setProcessingId(null);
    }
  };

  // =========================================================================
  // 5. NEW JOINERS AND EXITS
  // =========================================================================
  const newJoinersList = useMemo(() => {
    const sorted = [...employees].sort((a, b) => {
      const dateA = new Date(a.dateOfJoining || a.created_at || "2026-01-01");
      const dateB = new Date(b.dateOfJoining || b.created_at || "2026-01-01");
      return dateB - dateA;
    });
    return sorted.slice(0, 4);
  }, [employees]);

  const recentExitsList = useMemo(() => {
    if (exits.length > 0) return exits.slice(0, 3);
    return employees.filter(e => ["resigned", "notice period", "exited"].includes(String(e.status || e.employeeStatus || "").toLowerCase())).slice(0, 3);
  }, [exits, employees]);

  const netGrowthIndex = newJoinersList.length - recentExitsList.length;

  // =========================================================================
  // 6. LEAVE STATISTICS
  // =========================================================================
  const leaveStats = useMemo(() => {
    let casual = 0;
    let sick = 0;
    let earned = 0;
    let other = 0;

    leaves.forEach(l => {
      const type = String(l.leaveType || l.leave_type || "").toLowerCase();
      if (type.includes("casual")) casual++;
      else if (type.includes("sick") || type.includes("medical")) sick++;
      else if (type.includes("earned") || type.includes("paid") || type.includes("privilege")) earned++;
      else other++;
    });

    const totalLeavesLogged = leaves.length || 1;
    return {
      casual: { count: casual, pct: Math.round((casual / totalLeavesLogged) * 100) },
      sick: { count: sick, pct: Math.round((sick / totalLeavesLogged) * 100) },
      earned: { count: earned, pct: Math.round((earned / totalLeavesLogged) * 100) },
      other: { count: other, pct: Math.round((other / totalLeavesLogged) * 100) },
      totalApproved: leaves.filter(l => (l.status || "").toLowerCase() === "approved").length,
      totalPending: leaves.filter(l => (l.status || "").toLowerCase() === "pending").length,
      totalCount: leaves.length
    };
  }, [leaves]);

  // =========================================================================
  // 7. BRANCH-WISE EMPLOYEE DISTRIBUTION
  // =========================================================================
  const branchDistribution = useMemo(() => {
    const roster = allCompanyEmployees.length > 0 ? allCompanyEmployees : employees;
    const totalRosterCount = roster.length;

    if (branches.length === 0) {
      return [{
        id: "b-main",
        name: "Main Headquarters",
        code: "HQ-01",
        count: totalRosterCount,
        pct: 100,
        manager: "Principal HR",
        status: "Active"
      }];
    }

    return branches.map((b, idx) => {
      const bName = b.branch_name || b.branchName || "Branch";
      const bCode = b.branch_code || b.branchCode || `BR-0${idx + 1}`;
      const count = roster.filter(e => 
        String(e.branch_id) === String(b.id) ||
        (e.branchName && e.branchName.toLowerCase().trim() === bName.toLowerCase().trim()) ||
        (e.branch && e.branch.toLowerCase().trim() === bName.toLowerCase().trim()) ||
        (e.branchCode && e.branchCode.toUpperCase().trim() === bCode.toUpperCase().trim())
      ).length;

      const pct = totalRosterCount > 0 ? Math.round((count / totalRosterCount) * 100) : 0;
      return {
        id: b.id || idx,
        name: bName,
        code: bCode,
        count,
        pct,
        manager: b.manager || "Assigned Manager",
        status: b.status || "Active"
      };
    }).sort((a, b) => b.count - a.count);
  }, [branches, allCompanyEmployees, employees]);

  // =========================================================================
  // USER MANAGEMENT: BRANCH-WISE PORTAL ROLES (RECEPTIONIST / HR / ACCOUNTANT / DEPT HEAD)
  // =========================================================================
  const userManagementData = useMemo(() => {
    const roster = allCompanyEmployees.length > 0 ? allCompanyEmployees : employees;

    const normalizePortalRole = (emp) => {
      const raw = String(emp.role || emp.roleName || emp.role_name || emp.designation || "").toLowerCase().trim();
      if (raw.includes("reception") || raw.includes("front desk")) return "Receptionist";
      if (raw === "hr" || raw === "hradmin" || raw === "hr admin" || raw === "departmenthr" || raw.includes("hr manager")) return "HR";
      if (raw.includes("accountant") || raw === "finance") return "Accountant";
      if (raw === "departmenthead" || raw === "department head" || raw === "dept head" || raw === "hod" || raw === "manager") return "DepartmentHead";
      return null;
    };

    const portalUsers = roster
      .map((emp) => {
        const portalRole = normalizePortalRole(emp);
        if (!portalRole) return null;
        const fullName =
          emp.employeeName ||
          emp.employee_name ||
          [emp.firstName || emp.first_name, emp.lastName || emp.last_name].filter(Boolean).join(" ") ||
          emp.name ||
          "Staff Member";
        const email = emp.officialEmail || emp.email || emp.personalEmail || "—";
        const dept = emp.departmentName || emp.department || emp.deptName || "";
        const matchedBranch = branches.find((b) => {
          const bName = (b.branch_name || b.branchName || "").toLowerCase().trim();
          const bCode = (b.branch_code || b.branchCode || "").toUpperCase().trim();
          return (
            (emp.branch_id && String(emp.branch_id) === String(b.id)) ||
            (emp.branchId && String(emp.branchId) === String(b.id)) ||
            (emp.branchName && emp.branchName.toLowerCase().trim() === bName) ||
            (emp.branch && emp.branch.toLowerCase().trim() === bName) ||
            (emp.branchCode && bCode && emp.branchCode.toUpperCase().trim() === bCode)
          );
        });
        const branchId = matchedBranch ? String(matchedBranch.id) : (emp.branch_id ? String(emp.branch_id) : "HEAD_OFFICE");
        const branchName = matchedBranch
          ? (matchedBranch.branch_name || matchedBranch.branchName)
          : (emp.branchName || emp.branch || "Head Office / Unassigned");

        return {
          id: emp.id || `${portalRole}-${email}`,
          name: fullName,
          email,
          phone: emp.phone || emp.mobile || emp.contactNumber || "",
          portalRole,
          department: portalRole === "Receptionist" || portalRole === "Accountant" ? "" : dept,
          branchId,
          branchName,
          status: emp.status || "Active"
        };
      })
      .filter(Boolean);

    const q = umSearch.toLowerCase().trim();
    const filteredUsers = portalUsers.filter((u) => {
      if (umBranchFilter !== "ALL" && String(u.branchId) !== String(umBranchFilter)) return false;
      if (umRoleFilter !== "ALL" && u.portalRole !== umRoleFilter) return false;
      if (q) {
        const hay = `${u.name} ${u.email} ${u.branchName} ${u.department} ${u.portalRole}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const roleCounts = {
      total: portalUsers.length,
      Receptionist: portalUsers.filter((u) => u.portalRole === "Receptionist").length,
      HR: portalUsers.filter((u) => u.portalRole === "HR").length,
      Accountant: portalUsers.filter((u) => u.portalRole === "Accountant").length,
      DepartmentHead: portalUsers.filter((u) => u.portalRole === "DepartmentHead").length
    };

    const branchGroups = branches
      .filter((b) => umBranchFilter === "ALL" || String(b.id) === String(umBranchFilter))
      .map((b, idx) => {
        const bId = String(b.id);
        const bName = b.branch_name || b.branchName || `Branch ${idx + 1}`;
        const bCode = b.branch_code || b.branchCode || "";
        const usersInBranch = filteredUsers.filter((u) => String(u.branchId) === bId);
        return {
          id: bId,
          name: bName,
          code: bCode,
          city: b.city || b.location || "",
          users: usersInBranch
        };
      });

    const unassignedUsers = filteredUsers.filter(
      (u) => !branches.some((b) => String(b.id) === String(u.branchId))
    );
    if (unassignedUsers.length > 0 && (umBranchFilter === "ALL" || umBranchFilter === "HEAD_OFFICE")) {
      branchGroups.push({
        id: "HEAD_OFFICE",
        name: "Head Office / General",
        code: "HO",
        city: "Company-wide",
        users: unassignedUsers
      });
    }

    return { portalUsers, filteredUsers, roleCounts, branchGroups };
  }, [allCompanyEmployees, employees, branches, umBranchFilter, umRoleFilter, umSearch]);

  // =========================================================================
  // 8. RECRUITMENT AND PERFORMANCE OVERVIEW
  // =========================================================================
  const recruitmentStats = {
    openRequisitions: requisitions.length > 0 ? requisitions.length : 4,
    activeCandidates: 18,
    interviewsScheduled: 5,
    topOpenRoles: requisitions.length > 0 
      ? requisitions.slice(0, 3).map(r => r.positionName || r.title || "Open Role")
      : ["Senior Insurance Underwriter", "Full Stack Engineer", "Claims Analyst"]
  };

  const performanceStats = {
    reviewCycle: "Annual Performance Appraisal 2026",
    completionPercentage: 86,
    averageRating: "4.3",
    totalReviews: employees.length || 14,
    topDepartments: [
      { name: "Information Technology", score: "4.7" },
      { name: "Quality & Clinical Audit", score: "4.5" },
      { name: "Sales & Marketing", score: "4.2" }
    ]
  };

  return (
    <div className="smarthr-page-layout space-y-3 pb-10 font-sans text-[#202C4B] antialiased selection:bg-[#F26522] selection:text-white min-h-screen">

      {isUserManagementTab ? (
        <div className="space-y-4">
          {/* SmartHR Page Header */}
          <div className="bg-white rounded-[10px] border border-[#EDEDED] shadow-[0_1px_2px_rgba(17,24,39,0.03)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[#FEF1EB] text-[#F26522] border border-[#FAD9C8] flex items-center justify-center shrink-0">
                <ShieldCheckIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-bold text-[#202C4B] tracking-tight">
                    User Management
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF1EB] text-[#F26522] border border-[#FAD9C8]">
                    {activeCompanyName}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Branch-wise directory of Receptionists, HR, Accountants &amp; Department Heads
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/admin/dashboard")}
                className="px-3.5 py-2 text-xs font-semibold text-[#202C4B] bg-[#F8F9FA] hover:bg-slate-100 border border-[#EDEDED] rounded-md flex items-center gap-1.5 cursor-pointer transition"
              >
                <ArrowLeftIcon className="w-3.5 h-3.5" />
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => openCreateRoleModal("HR")}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#F26522] hover:bg-[#E05615] rounded-md shadow-xs flex items-center gap-1.5 cursor-pointer transition"
              >
                <UserPlusIcon className="w-4 h-4" />
                Create Role Account
              </button>
            </div>
          </div>

          {actionMessage.text && (
            <div className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
              actionMessage.type === "success"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}>
              <span>{actionMessage.text}</span>
              <button type="button" onClick={() => setActionMessage({ text: "", type: "" })} className="ml-3 font-bold cursor-pointer">✕</button>
            </div>
          )}

          {/* Pastel KPI Role Cards (Icon Left, Text Right) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { key: "ALL", label: "Total Portal Users", sub: "Across all branches", count: userManagementData.roleCounts.total, icon: UserGroupIcon, grad: "from-blue-50 via-sky-50/80 to-indigo-50/60 border-blue-200/70", iconBg: "bg-blue-600 text-white", numColor: "text-slate-900" },
              { key: "Receptionist", label: "Receptionists", sub: "Front desk portals", count: userManagementData.roleCounts.Receptionist, icon: UserIcon, grad: "from-cyan-50 via-sky-50/80 to-blue-50/50 border-cyan-200/70", iconBg: "bg-cyan-600 text-white", numColor: "text-slate-900" },
              { key: "HR", label: "HR Portals", sub: "People & payroll", count: userManagementData.roleCounts.HR, icon: BriefcaseIcon, grad: "from-indigo-50 via-violet-50/80 to-purple-50/50 border-indigo-200/70", iconBg: "bg-indigo-600 text-white", numColor: "text-slate-900" },
              { key: "Accountant", label: "Accountants", sub: "Finance & expense", count: userManagementData.roleCounts.Accountant, icon: BanknotesIcon, grad: "from-emerald-50 via-teal-50/80 to-green-50/50 border-emerald-200/70", iconBg: "bg-emerald-600 text-white", numColor: "text-slate-900" },
              { key: "DepartmentHead", label: "Dept Heads", sub: "Team approvals", count: userManagementData.roleCounts.DepartmentHead, icon: CheckBadgeIcon, grad: "from-fuchsia-50 via-purple-50/80 to-pink-50/50 border-purple-200/70", iconBg: "bg-fuchsia-600 text-white", numColor: "text-slate-900" }
            ].map((item) => {
              const IconComp = item.icon;
              const isSelected = umRoleFilter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setUmRoleFilter(item.key)}
                  className={`bg-gradient-to-br ${item.grad} p-3.5 rounded-2xl border text-left transition cursor-pointer hover:shadow-sm ${
                    isSelected && item.key !== "ALL" ? "ring-2 ring-indigo-500 shadow-sm" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-sm shrink-0 ${item.iconBg}`}>
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-slate-600 uppercase tracking-wider truncate">{item.label}</div>
                      <div className={`text-2xl font-black mt-0.5 leading-none ${item.numColor}`}>{item.count}</div>
                      <div className="text-[10px] text-slate-500 font-medium mt-1 truncate">{item.sub}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Search, Branch Pills & View Switcher */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={umSearch}
                    onChange={(e) => setUmSearch(e.target.value)}
                    placeholder="Search by name, email, branch or role..."
                    className="w-full pl-9 pr-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <select
                  value={umRoleFilter}
                  onChange={(e) => setUmRoleFilter(e.target.value)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-200 rounded-xl bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ALL">All Roles</option>
                  <option value="Receptionist">Receptionist</option>
                  <option value="HR">HR</option>
                  <option value="Accountant">Accountant</option>
                  <option value="DepartmentHead">Dept Head</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl self-start md:self-auto border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setUmViewMode("branch")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                    umViewMode === "branch" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-800 bg-white/70"
                  }`}
                >
                  Branch View
                </button>
                <button
                  type="button"
                  onClick={() => setUmViewMode("table")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                    umViewMode === "table" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-800 bg-white/70"
                  }`}
                >
                  Table View
                </button>
              </div>
            </div>

            {/* Quick Branch Selector Pills */}
            {branches.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">Branches:</span>
                <button
                  type="button"
                  onClick={() => setUmBranchFilter("ALL")}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition ${
                    umBranchFilter === "ALL"
                      ? "bg-indigo-600 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All ({branches.length})
                </button>
                {branches.map((b) => {
                  const bId = String(b.id);
                  const bName = b.branch_name || b.branchName;
                  const countInBranch = userManagementData.portalUsers.filter((u) => String(u.branchId) === bId).length;
                  const active = umBranchFilter === bId;
                  return (
                    <button
                      key={bId}
                      type="button"
                      onClick={() => setUmBranchFilter(bId)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition flex items-center gap-1.5 ${
                        active
                          ? "bg-indigo-600 text-white shadow-2xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      <span>{bName}</span>
                      <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${active ? "bg-white/20 text-white" : "bg-white text-slate-500"}`}>
                        {countInBranch}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Branch-Wise Pastel Role Cards View */}
          {umViewMode === "branch" ? (
            <div className="space-y-4">
              {userManagementData.branchGroups.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400">
                  No matching branches or portal users found.
                </div>
              ) : (
                userManagementData.branchGroups.map((branch) => {
                  const roleSlots = [
                    { key: "Receptionist", label: "Receptionist", cardBg: "bg-sky-50/70 border-sky-200/70", deptPill: "bg-sky-50 text-sky-700", avatarBg: "bg-sky-600 text-white", dot: "bg-sky-600" },
                    { key: "HR", label: "HR", cardBg: "bg-indigo-50/70 border-indigo-200/70", deptPill: "bg-indigo-50 text-indigo-700", avatarBg: "bg-indigo-600 text-white", dot: "bg-indigo-600" },
                    { key: "Accountant", label: "Accountant", cardBg: "bg-emerald-50/70 border-emerald-200/70", deptPill: "bg-emerald-50 text-emerald-700", avatarBg: "bg-emerald-600 text-white", dot: "bg-emerald-600" },
                    { key: "DepartmentHead", label: "Dept Head", cardBg: "bg-purple-50/70 border-purple-200/70", deptPill: "bg-purple-50 text-purple-700", avatarBg: "bg-fuchsia-600 text-white", dot: "bg-purple-600" }
                  ].filter((slot) => umRoleFilter === "ALL" || umRoleFilter === slot.key);

                  const filledRolesCount = ["Receptionist", "HR", "Accountant", "DepartmentHead"].filter(
                    (rk) => branch.users.some((u) => u.portalRole === rk)
                  ).length;
                  const coveragePct = Math.round((filledRolesCount / 4) * 100);

                  return (
                    <div key={branch.id} className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                      {/* Branch Header Bar */}
                      <div className="px-5 py-3.5 bg-gradient-to-r from-slate-50/80 via-white to-indigo-50/30 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                            <BuildingOffice2Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h2 className="text-sm sm:text-base font-black text-slate-900">{branch.name}</h2>
                              {branch.code && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200/70">
                                  {branch.code}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                              {branch.city && <span>{branch.city}</span>}
                              {branch.city && <span>•</span>}
                              <span className="font-semibold text-slate-700">{branch.users.length} Portal {branch.users.length === 1 ? "User" : "Users"}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <div>
                            <div className="text-[11px] font-bold text-slate-700 text-right">
                              {filledRolesCount}/4 Roles Covered
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="w-28 h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    filledRolesCount === 4 ? "bg-emerald-500" : filledRolesCount >= 2 ? "bg-indigo-600" : "bg-amber-500"
                                  }`}
                                  style={{ width: `${coveragePct}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-bold text-slate-600">{coveragePct}%</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 4 Pastel Role Sub-Cards */}
                      <div className={`p-4 grid grid-cols-1 md:grid-cols-2 ${roleSlots.length >= 4 ? "xl:grid-cols-4" : roleSlots.length === 3 ? "xl:grid-cols-3" : ""} gap-3.5`}>
                        {roleSlots.map((slot) => {
                          const slotUsers = branch.users.filter((u) => u.portalRole === slot.key);
                          return (
                            <div key={slot.key} className={`rounded-2xl border p-3 flex flex-col gap-2.5 ${slot.cardBg}`}>
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                  <span className={`w-2 h-2 rounded-full ${slot.dot}`} />
                                  {slot.label}
                                </span>
                                {branch.id !== "HEAD_OFFICE" && (
                                  <button
                                    type="button"
                                    onClick={() => openCreateRoleModal(slot.key, branch.id)}
                                    title={`Assign ${slot.label} to ${branch.name}`}
                                    className="text-[11px] font-bold text-slate-600 hover:text-indigo-700 bg-white/90 hover:bg-white border border-slate-200/80 px-2.5 py-0.5 rounded-lg transition cursor-pointer shadow-2xs"
                                  >
                                    + Add
                                  </button>
                                )}
                              </div>

                              {slotUsers.length > 0 ? (
                                <div className="space-y-2">
                                  {slotUsers.map((u) => {
                                    const initials = (u.name || "U")
                                      .split(" ")
                                      .filter(Boolean)
                                      .slice(0, 2)
                                      .map((p) => p[0]?.toUpperCase())
                                      .join("");
                                    return (
                                      <div key={u.id} className="bg-white rounded-xl border border-slate-200/70 p-3 shadow-2xs">
                                        <div className="flex items-start gap-2.5">
                                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 shadow-2xs ${slot.avatarBg}`}>
                                            {initials || "U"}
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-1.5">
                                              <div className="text-xs font-bold text-slate-900 truncate">{u.name}</div>
                                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[10px] font-bold text-emerald-700 border border-emerald-200/70 shrink-0">
                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                                {u.status}
                                              </span>
                                            </div>
                                            <div className="text-[11px] text-slate-500 truncate mt-0.5">{u.email}</div>
                                            {u.department && (
                                              <div className={`inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold truncate max-w-full ${slot.deptPill}`}>
                                                {u.department}
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300/80 bg-white/60 p-4 text-center min-h-[108px]">
                                  <UserIcon className="w-5 h-5 text-slate-400 mb-1" />
                                  <span className="text-[11px] text-slate-500 font-medium">No {slot.label} assigned</span>
                                  {branch.id !== "HEAD_OFFICE" && (
                                    <button
                                      type="button"
                                      onClick={() => openCreateRoleModal(slot.key, branch.id)}
                                      className="mt-2 px-3 py-1 text-[11px] font-bold text-indigo-600 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg cursor-pointer transition shadow-2xs"
                                    >
                                      + Assign {slot.label}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* Clean Directory Table View */
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                    <tr>
                      <th className="py-3.5 px-4">User</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Branch</th>
                      <th className="py-3.5 px-4">Scope / Department</th>
                      <th className="py-3.5 px-4">Email</th>
                      <th className="py-3.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {userManagementData.filteredUsers.map((u) => {
                      const initials = (u.name || "U")
                        .split(" ")
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase())
                        .join("");
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0 ${
                                u.portalRole === "Receptionist" ? "bg-blue-600" :
                                u.portalRole === "HR" ? "bg-indigo-600" :
                                u.portalRole === "Accountant" ? "bg-emerald-600" :
                                "bg-purple-600"
                              }`}>
                                {initials || "U"}
                              </div>
                              <span className="font-bold text-slate-900">{u.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              u.portalRole === "Receptionist" ? "bg-blue-50 text-blue-700" :
                              u.portalRole === "HR" ? "bg-indigo-50 text-indigo-700" :
                              u.portalRole === "Accountant" ? "bg-emerald-50 text-emerald-700" :
                              "bg-purple-50 text-purple-700"
                            }`}>
                              {u.portalRole === "DepartmentHead" ? "Dept Head" : u.portalRole}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-800">{u.branchName}</td>
                          <td className="py-3 px-4 text-slate-600">{u.department || "Company / Branch Level"}</td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-600">{u.email}</td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              {u.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {userManagementData.filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan="6" className="py-12 text-center text-slate-400">
                          No matching portal users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
      {/* SuperAdmin Active Tenant Banner */}
      {isSuperAdmin && (
        <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-4 sm:p-5 rounded-2xl shadow-xl border border-blue-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="p-2.5 bg-blue-500/20 border border-blue-400/30 rounded-xl text-blue-300 shrink-0">
              <ShieldCheckIcon className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/30 text-blue-200 border border-blue-400/40">
                  SuperAdmin Active Session
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-black/40 text-blue-300 border border-white/10">
                  DB: {activeTenantDb || activeCompanyCode || "Tenant DB"}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ✓ Isolated Database Connected
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white mt-1 tracking-tight flex items-center gap-2">
                {activeCompanyName}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-end lg:self-center">
            {enabledAttendanceMethods.includes("BIOMETRIC") && (
              <button
                type="button"
                onClick={() => navigate("/hr-hub?category=ATTENDANCE&tab=Biometric")}
                className="px-3.5 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white text-xs font-bold rounded-xl shadow transition flex items-center gap-1.5 cursor-pointer"
              >
                <FingerPrintIcon className="h-4 w-4 text-purple-100" />
                <span>Biometric</span>
              </button>
            )}
            {enabledAttendanceMethods.includes("FACE") && (
              <button
                type="button"
                onClick={() => navigate("/hr-hub?category=ATTENDANCE&tab=Face%20Attendance")}
                className="px-3.5 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-bold rounded-xl shadow transition flex items-center gap-1.5 cursor-pointer"
              >
                <FaceSmileIcon className="h-4 w-4 text-emerald-100" />
                <span>Face Check-in</span>
              </button>
            )}
            <button
              onClick={() => setShowCompanyProfileModal(true)}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl shadow transition flex items-center gap-1.5 cursor-pointer"
            >
              <BuildingOffice2Icon className="h-4 w-4" />
              <span>Company Profile</span>
            </button>
            <button
              onClick={handleExitToSuperAdmin}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow transition flex items-center gap-1.5 cursor-pointer"
              title="Return to Master SaaS Registry"
            >
              <span>← Exit to SuperAdmin</span>
            </button>
          </div>
        </div>
      )}

      {/* Action Notification Toast */}
      {actionMessage.text && (
        <div className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between shadow-sm animate-fade-in ${
          actionMessage.type === "success" 
            ? "bg-emerald-50 border border-emerald-200 text-emerald-800" 
            : "bg-rose-50 border border-rose-200 text-rose-800"
        }`}>
          <div className="flex items-center gap-2">
            {actionMessage.type === "success" ? <CheckCircleIcon className="w-4 h-4 text-emerald-600" /> : <ExclamationTriangleIcon className="w-4 h-4 text-rose-600" />}
            <span>{actionMessage.text}</span>
          </div>
          <button onClick={() => setActionMessage({ text: "", type: "" })} className="text-slate-400 hover:text-slate-600 text-sm">✕</button>
        </div>
      )}

      {/* =========================================================================
          EXECUTIVE HERO HEADER & DATE PILL (Matches Mockup)
          ========================================================================= */}
      {/* =========================================================================
          SMARTHR TOP BREADCRUMB & PAGE HEADER
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-[20px] font-bold text-[#172B4D] tracking-tight leading-tight">
            Admin Dashboard
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-[#718096] mt-0.5">
            <span>Dashboard</span>
            <span>/</span>
            <span className="text-[#123B5D] font-semibold">Admin Dashboard</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCalendarModal(true)}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-[#F9FAFB] border border-[#E5E7EB] text-[#374151] text-xs font-semibold rounded-[6px] transition cursor-pointer"
            title="Open Organization Calendar"
          >
            <CalendarDaysIcon className="w-4 h-4 text-[#6B7280]" />
            <span>{formattedCurrentDate}</span>
            <span className="text-[#9CA3AF] text-[10px]">▾</span>
          </button>

          <button
            onClick={loadDashboardData}
            disabled={loading}
            className="p-1.5 bg-white hover:bg-[#F9FAFB] border border-[#E5E7EB] text-[#374151] rounded-[6px] transition cursor-pointer"
            title="Reload live metrics"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-[#F26522]" : ""}`} />
          </button>
        </div>
      </div>

      {/* =========================================================================
          EXECUTIVE HERO HEADER (SmartHR Welcome Card)
          ========================================================================= */}
      <div className="smarthr-card bg-white border border-[#E5E7EB] rounded-[10px] shadow-[0_2px_6px_rgba(23,43,77,0.04)] px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[#FF783E]/12 text-[#FF783E] border border-[#FF783E]/25 flex items-center justify-center font-bold text-base shrink-0">
            {String(adminDisplayName || "A").charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#172B4D] tracking-tight">
              Welcome Back, {adminDisplayName} 👋
            </h2>
            <p className="text-xs text-[#718096] font-medium mt-0.5">
              {activeCompanyName} • {totalPendingApprovals} Pending Approvals &amp; {pendingLeaves.length} Leave Requests
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate("/hr-hub?category=PEOPLE&tab=Employee%20Directory")}
            className="px-3 py-1.5 bg-[#0E5268] hover:bg-[#123B5D] text-white text-xs font-semibold rounded-[6px] transition cursor-pointer"
          >
            Employees
          </button>
          <button
            onClick={() => navigate("/payroll/process")}
            className="px-3 py-1.5 bg-[#FF783E] hover:bg-[#e5632b] text-white text-xs font-semibold rounded-[6px] transition cursor-pointer"
          >
            Run Payroll
          </button>
        </div>
      </div>

      {/* =========================================================================
          BRANCH-WISE & DEPARTMENT-WISE DYNAMIC FILTERING BAR
          ========================================================================= */}
      <div className="smarthr-card px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-[8px] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Branch Selector */}
          <div className="flex items-center gap-2">
            <BuildingOffice2Icon className="w-4 h-4 text-[#F26522] shrink-0" />
            <select
              value={selectedBranchScopeId}
              onChange={(e) => handleBranchScopeChange(e.target.value)}
              className="px-3 py-1.5 bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] text-xs font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#F26522]/25 focus:border-[#F26522] cursor-pointer"
            >
              <option value="ALL">All Branches</option>
              {branches.map(b => (
                <option key={b.id || b.branch_code} value={b.id || b.branch_code}>
                  {b.branchName || b.branch_name} ({b.branchCode || b.branch_code || "BR"})
                </option>
              ))}
            </select>
          </div>

          {/* Department Filter (Scoped hierarchically to Selected Branch) */}
          <div className="flex items-center gap-2">
            <BriefcaseIcon className="w-4 h-4 text-[#3B7080] shrink-0" />
            <select
              value={selectedDepartmentFilter}
              onChange={(e) => setSelectedDepartmentFilter(e.target.value)}
              className="px-3 py-1.5 bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] text-xs font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#F26522]/25 focus:border-[#F26522] cursor-pointer"
            >
              <option value="ALL">All Departments ({scopedDepartments.length})</option>
              {scopedDepartments.map(d => (
                <option key={d.id} value={d.id || d.deptName || d.dept_name}>
                  {d.deptName || d.dept_name || d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Reset Filters */}
        {(selectedBranchScopeId !== "ALL" || selectedDepartmentFilter !== "ALL") && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleResetFilters}
              className="px-2.5 py-1 text-xs font-semibold text-[#E70D0D] hover:bg-rose-50 bg-white border border-[#E5E7EB] rounded-[6px] transition cursor-pointer"
            >
              ✕ Reset
            </button>
          </div>
        )}
      </div>

      {/* =========================================================================
          SECTION 1: SMARTHR TOP ROW — 8 KPI CARDS (7 COLS) + STAFF BY BRANCH (5 COLS)
          ========================================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        {/* Left 7 cols: 4x2 KPI Cards Grid */}
        <div className="xl:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* KPI 1: Total Employees */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#FF783E]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#FF783E] text-white flex items-center justify-center shrink-0">
              <UserGroupIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">Total Employees</span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-lg font-bold text-[#172B4D] tracking-tight">{totalEmployeesCount}</span>
                <span className="text-[11px] font-semibold text-[#00C875]">{activeEmployeesCount} Active</span>
              </div>
              <button
                onClick={() => navigate("/hr-hub?category=PEOPLE&tab=Employee%20Directory")}
                className="text-[11px] font-medium text-[#123B5D] hover:text-[#FF783E] underline mt-1.5 inline-block cursor-pointer"
              >
                View Details
              </button>
            </div>
          </div>

          {/* KPI 2: Present Today */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#0E5268]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#0E5268] text-white flex items-center justify-center shrink-0">
              <ClockIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">Present Today</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-lg font-bold text-[#172B4D] tracking-tight">{attendanceStats.presentCount}</span>
                <span className="text-xs font-medium text-[#718096]">/{totalEmployeesCount}</span>
              </div>
              <span className="text-[11px] font-semibold text-[#00C875] mt-1.5 inline-block">
                {attendanceStats.attendancePercentage}% Present
              </span>
            </div>
          </div>

          {/* KPI 3: Absent Today */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#EF2525]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#EF2525] text-white flex items-center justify-center shrink-0">
              <XCircleIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">Absent Today</span>
              <span className="text-lg font-bold text-[#172B4D] tracking-tight block mt-0.5">{attendanceStats.absentCount}</span>
              <button
                onClick={() => navigate("/hr-hub?category=OPERATIONS&tab=Daily%20Attendance")}
                className="text-[11px] font-medium text-[#123B5D] hover:text-[#2685FF] underline mt-1.5 inline-block cursor-pointer"
              >
                View Details
              </button>
            </div>
          </div>

          {/* KPI 4: On Leave */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#2685FF]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#2685FF] text-white flex items-center justify-center shrink-0">
              <CalendarDaysIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">On Leave</span>
              <span className="text-lg font-bold text-[#172B4D] tracking-tight block mt-0.5">{todayLeaveCount}</span>
              <button
                onClick={() => navigate("/hr-hub?category=OPERATIONS&tab=Leave%20Management")}
                className="text-[11px] font-medium text-[#123B5D] hover:text-[#2685FF] underline mt-1.5 inline-block cursor-pointer"
              >
                View Details
              </button>
            </div>
          </div>

          {/* KPI 5: Late Arrivals */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#F73591]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#F73591] text-white flex items-center justify-center shrink-0">
              <ClockIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">Late Arrivals</span>
              <span className="text-lg font-bold text-[#172B4D] tracking-tight block mt-0.5">{attendanceStats.lateCount}</span>
              <span className="text-[11px] font-medium text-[#718096] mt-1.5 inline-block">&gt;15m Shift</span>
            </div>
          </div>

          {/* KPI 6: Pending Leave Requests */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#2685FF]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#2685FF] text-white flex items-center justify-center shrink-0">
              <CalendarDaysIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">Pending Leaves</span>
              <span className="text-lg font-bold text-[#172B4D] tracking-tight block mt-0.5">{pendingLeaves.length}</span>
              <button
                onClick={() => navigate("/hr-hub?category=OPERATIONS&tab=Leave%20Management")}
                className="text-[11px] font-medium text-[#123B5D] hover:text-[#2685FF] underline mt-1.5 inline-block cursor-pointer"
              >
                View Details
              </button>
            </div>
          </div>

          {/* KPI 7: Total Pending Approvals */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#A947C5]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className={`w-9 h-9 rounded-full text-white flex items-center justify-center shrink-0 ${
              totalPendingApprovals > 0 ? "bg-[#EF2525]" : "bg-[#A947C5]"
            }`}>
              <BoltIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">Pending Approvals</span>
              <span className="text-lg font-bold text-[#172B4D] tracking-tight block mt-0.5">{totalPendingApprovals}</span>
              <span className="text-[11px] font-semibold text-[#FF783E] mt-1.5 inline-block">Action Needed</span>
            </div>
          </div>

          {/* KPI 8: Active Departments */}
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#A947C5]/40 p-4 transition flex flex-col justify-between gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#A947C5] text-white flex items-center justify-center shrink-0">
              <BriefcaseIcon className="w-4 h-4 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xs font-medium text-[#718096] block">Departments</span>
              <span className="text-lg font-bold text-[#172B4D] tracking-tight block mt-0.5">{activeDepartmentsCount}</span>
              <button
                onClick={() => navigate("/hr-hub?category=ORG_SETUP&tab=Department")}
                className="text-[11px] font-medium text-[#123B5D] hover:text-[#A947C5] underline mt-1.5 inline-block cursor-pointer"
              >
                View Details
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Staff by Branch (SmartHR Horizontal Orange Bar Card) */}
        <div className="xl:col-span-5 bg-white rounded-[8px] border border-[#E5E7EB] p-5 flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div>
                <h3 className="text-[15px] font-bold text-[#111827] tracking-tight">
                  Staff by Branch
                </h3>
                <p className="text-xs text-[#6B7280] font-medium">Active facility staff</p>
              </div>
              <button
                onClick={() => navigate("/hr-hub?category=ORG_SETUP&tab=Branch")}
                className="text-xs font-semibold text-[#374151] bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] px-2.5 py-1 rounded-[6px] transition cursor-pointer"
              >
                Manage Branches
              </button>
            </div>

            <div className="space-y-3 pt-3.5">
              {branchDistribution.map((b) => {
                const isSelectedBranch = currentBranchScope !== "All Branches" && (
                  currentBranchScope.toLowerCase().trim() === b.name.toLowerCase().trim() ||
                  currentBranchScope.toLowerCase().includes(b.name.toLowerCase()) ||
                  b.name.toLowerCase().includes(currentBranchScope.toLowerCase())
                );
                return (
                  <div key={b.id} className={`space-y-1.5 p-2 rounded-[6px] border transition ${isSelectedBranch ? "bg-[#FFF5F0] border-[#F26522]/30" : "border-[#E5E7EB] bg-[#F9FAFB]/60 hover:bg-[#F9FAFB]"}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-1.5 font-semibold text-[#111827]">
                        <MapPinIcon className={`w-3.5 h-3.5 shrink-0 ${isSelectedBranch ? "text-[#F26522]" : "text-[#6B7280]"}`} />
                        <span className="truncate">{b.name}</span>
                        <span className="font-mono text-[10px] text-[#6B7280] font-semibold bg-white border border-[#E5E7EB] px-1.5 py-0.5 rounded-[4px] shrink-0">
                          {b.code}
                        </span>
                      </div>
                      <span className="font-bold text-[#111827] font-mono shrink-0">
                        {b.count} ({b.pct}%)
                      </span>
                    </div>

                    <div className="w-full bg-[#E5E7EB]/70 h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 bg-[#F26522]"
                        style={{ width: `${b.count > 0 ? Math.max(8, b.pct) : 0}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-[#6B7280] font-medium">
                      <span>Mgr. {b.manager}</span>
                      <span className="text-[#03C95A] font-semibold">{b.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-2 text-xs text-[#6B7280]">
            <span>Branches: {branches.length} / 50</span>
            <button
              onClick={() => navigate("/hr-hub?category=ORG_SETUP&tab=Branch")}
              className="font-semibold text-[#F26522] bg-[#FFF5F0] hover:bg-[#F26522] hover:text-white border border-[#F26522]/25 px-2.5 py-1 rounded-[6px] transition cursor-pointer"
            >
              + Add Branch
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          ROW 2: REMAINING 4 KPI CARDS (Branches, Total Assets, Allocated, Payroll)
          ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* KPI 9: Total Branches */}
        <div className="bg-white rounded-[8px] border border-[#E5E7EB] p-4 hover:border-[#03C95A]/40 transition flex flex-col justify-between gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#03C95A] text-white flex items-center justify-center shrink-0">
            <BuildingOffice2Icon className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div>
            <span className="text-xs font-medium text-[#6B7280] block">Branches</span>
            <span className="text-lg font-bold text-[#111827] tracking-tight block mt-0.5">{totalBranchesCount}</span>
            <button
              onClick={() => navigate("/hr-hub?category=ORG_SETUP&tab=Branch")}
              className="text-[11px] font-medium text-[#6B7280] hover:text-[#F26522] underline mt-1.5 inline-block cursor-pointer"
            >
              View All
            </button>
          </div>
        </div>

        {/* KPI 10: Total Assets */}
        <div
          onClick={() => navigate("/hr-hub?category=INVENTORY&tab=Inventory")}
          className="bg-white rounded-[8px] border border-[#E5E7EB] hover:border-[#1B84FF]/40 p-4 transition flex flex-col justify-between gap-2.5 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-full bg-[#1B84FF] text-white flex items-center justify-center shrink-0">
            <CubeIcon className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div>
            <span className="text-xs font-medium text-[#6B7280] block">Total Assets</span>
            <span className="text-lg font-bold text-[#111827] tracking-tight block mt-0.5">{totalAssetsCount}</span>
            <span className="text-[11px] font-medium text-[#6B7280] underline mt-1.5 inline-block">
              View All
            </span>
          </div>
        </div>

        {/* KPI 11: Allocated Assets */}
        <div
          onClick={() => navigate("/hr-hub?category=INVENTORY&tab=Inventory")}
          className="bg-white rounded-[8px] border border-[#E5E7EB] hover:border-[#03C95A]/40 p-4 transition flex flex-col justify-between gap-2.5 cursor-pointer"
        >
          <div className="w-9 h-9 rounded-full bg-[#03C95A] text-white flex items-center justify-center shrink-0">
            <CheckBadgeIcon className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div>
            <span className="text-xs font-medium text-[#6B7280] block">Allocated Assets</span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-lg font-bold text-[#111827] tracking-tight">{allocatedAssetsCount}</span>
              <span className="text-xs font-semibold text-[#9CA3AF]">/ {totalAssetsCount}</span>
            </div>
            <span className="text-[11px] font-semibold text-[#03C95A] mt-1.5 inline-block">
              Inventory Active
            </span>
          </div>
        </div>

        {/* KPI 12: Monthly Payroll Cost */}
        <div className="bg-white rounded-[8px] border border-[#E5E7EB] p-4 hover:border-[#212529]/40 transition flex flex-col justify-between gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#212529] text-white flex items-center justify-center shrink-0">
            <BanknotesIcon className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div>
            <span className="text-xs font-medium text-[#6B7280] block">Monthly Payroll</span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-lg font-bold text-[#111827] tracking-tight">₹{payrollSummary.totalGross.toLocaleString("en-IN")}</span>
            </div>
            <span className="text-[11px] text-[#03C95A] font-semibold mt-1.5 inline-block">
              Net ₹{payrollSummary.totalNet.toLocaleString("en-IN")}
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SECTION 2 & 7: ATTENDANCE OVERVIEW (2) & BRANCH-WISE DISTRIBUTION (7)
          ========================================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        
        {/* SECTION 2: Company Attendance Gauge & Breakdown (12 cols) */}
        <div className="xl:col-span-12 bg-white rounded-[8px] border border-[#E5E7EB] p-5 flex flex-col justify-between h-full">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#E5E7EB] gap-2">
              <div>
                <h3 className="text-[15px] font-bold text-[#111827] tracking-tight">
                  Company Attendance
                </h3>
                <p className="text-xs text-[#6B7280] font-medium">Live punch &amp; shift status</p>
              </div>
              <button
                onClick={() => navigate("/hr-hub?category=OPERATIONS&tab=Daily%20Attendance")}
                className="text-xs font-semibold text-[#374151] bg-[#F9FAFB] hover:bg-[#F3F4F6] border border-[#E5E7EB] px-2.5 py-1 rounded-[6px] transition flex items-center gap-1 cursor-pointer self-start sm:self-auto"
              >
                <span>Attendance Log</span>
                <span>&rarr;</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center pt-3">
              {/* Donut Chart Display */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="38" stroke="#F3F4F6" strokeWidth="11" fill="none" />
                    {/* Present Arc */}
                    <circle
                      cx="50"
                      cy="50"
                      r="38"
                      stroke="#03C95A"
                      strokeWidth="11"
                      fill="none"
                      strokeDasharray={`${(attendanceStats.attendancePercentage / 100) * 238.7} 238.7`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute text-center leading-tight">
                    <span className="text-2xl font-bold text-[#111827] tracking-tight">
                      {attendanceStats.attendancePercentage}%
                    </span>
                    <span className="text-[10px] font-semibold text-[#03C95A] uppercase block">Present</span>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#6B7280] mt-2">
                  {attendanceStats.presentCount} of {totalEmployeesCount} Employees Clocked-In
                </span>
              </div>

              {/* Attendance Breakdown Metrics (SmartHR Segmented Bar + 2x2 Grid) */}
              <div className="sm:col-span-7 space-y-3">
                {/* SmartHR Multi-Color Segmented Bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#6B7280]">Total Workforce</span>
                    <span className="font-bold text-[#111827]">{totalEmployeesCount}</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-[#F3F4F6]">
                    {(() => {
                      const total = Math.max(1, totalEmployeesCount);
                      const onTime = Math.max(0, attendanceStats.presentCount - attendanceStats.lateCount);
                      const late = Math.max(0, attendanceStats.lateCount);
                      const onDuty = Math.max(0, attendanceStats.onDutyCount);
                      const absent = Math.max(0, attendanceStats.absentCount);
                      return (
                        <>
                          {onTime > 0 && <div className="h-full bg-[#03C95A]" style={{ width: `${(onTime / total) * 100}%` }} />}
                          {late > 0 && <div className="h-full bg-[#FFC107]" style={{ width: `${(late / total) * 100}%` }} />}
                          {onDuty > 0 && <div className="h-full bg-[#3B7080]" style={{ width: `${(onDuty / total) * 100}%` }} />}
                          {absent > 0 && <div className="h-full bg-[#E70D0D]" style={{ width: `${(absent / total) * 100}%` }} />}
                        </>
                      );
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 bg-[#F9FAFB] hover:bg-white rounded-[6px] border border-[#E5E7EB] transition">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-[#03C95A]"></span>
                    <span className="text-xs font-medium text-[#6B7280]">On Time</span>
                  </div>
                  <span className="text-lg font-bold text-[#111827]">
                    {Math.max(0, attendanceStats.presentCount - attendanceStats.lateCount)}
                  </span>
                </div>

                <div className="p-3 bg-[#F9FAFB] hover:bg-white rounded-[6px] border border-[#E5E7EB] transition">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-[#FFC107]"></span>
                    <span className="text-xs font-medium text-[#6B7280]">Late &gt;15m</span>
                  </div>
                  <span className="text-lg font-bold text-[#111827]">
                    {attendanceStats.lateCount}
                  </span>
                </div>

                <div className="p-3 bg-[#F9FAFB] hover:bg-white rounded-[6px] border border-[#E5E7EB] transition">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-[#3B7080]"></span>
                    <span className="text-xs font-medium text-[#6B7280]">On Duty</span>
                  </div>
                  <span className="text-lg font-bold text-[#111827]">
                    {attendanceStats.onDutyCount}
                  </span>
                </div>

                <div className="p-3 bg-[#F9FAFB] hover:bg-white rounded-[6px] border border-[#E5E7EB] transition">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-[#E70D0D]"></span>
                    <span className="text-xs font-medium text-[#6B7280]">Absent</span>
                  </div>
                  <span className="text-lg font-bold text-[#111827]">
                    {attendanceStats.absentCount}
                  </span>
                </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#6B7280] font-medium">Method:</span>
              {enabledAttendanceMethods.filter(m => m !== "QR").map(m => (
                <span
                  key={m}
                  className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold border ${
                    m === "BIOMETRIC"
                      ? "bg-slate-50 text-[#3B7080] border-[#3B7080]/25"
                      : "bg-emerald-50 text-[#03C95A] border-[#03C95A]/25"
                  }`}
                >
                  {m === "BIOMETRIC" ? "Biometric" : "Face Recognition"}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2.5">
              {enabledAttendanceMethods.includes("BIOMETRIC") && (
                <button
                  onClick={() => navigate("/hr-hub?category=ATTENDANCE&tab=Biometric")}
                  className="font-semibold text-[#3B7080] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FingerPrintIcon className="w-4 h-4" />
                  <span>Biometric Desk</span>
                </button>
              )}
              {enabledAttendanceMethods.includes("FACE") && (
                <button
                  onClick={() => navigate("/hr-hub?category=ATTENDANCE&tab=Face%20Attendance")}
                  className="font-semibold text-[#03C95A] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FaceSmileIcon className="w-4 h-4" />
                  <span>Face Terminal</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Staff by Branch moved to Top Row next to KPI Cards */}

      </div>

      {/* =========================================================================
          SECTION 3 & 4: PAYROLL OVERVIEW (3) & PENDING APPROVALS HUB (4)
          ========================================================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        
        {/* SECTION 4: Pending Approvals Hub (7 cols) */}
        <div className="xl:col-span-7 bg-white rounded-[8px] border border-[#E5E7EB] p-5 flex flex-col justify-between h-full min-h-[340px]">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#E5E7EB] gap-2">
              <div>
                <h3 className="text-[15px] font-bold text-[#111827] tracking-tight flex items-center gap-2">
                  Pending Approvals
                  {totalPendingApprovals > 0 && (
                    <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold bg-[#FFF5F0] text-[#F26522] border border-[#F26522]/25">
                      {totalPendingApprovals}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-[#6B7280] font-medium">Leave, expense and employee exit requests awaiting decision</p>
              </div>

              {/* Segmented Filter */}
              <div className="inline-flex p-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] text-xs font-semibold">
                <button
                  onClick={() => setApprovalsFilter("all")}
                  className={`px-2.5 py-1 rounded-[4px] transition cursor-pointer ${
                    approvalsFilter === "all" ? "bg-white text-[#F26522] shadow-2xs font-bold" : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  All ({totalPendingApprovals})
                </button>
                <button
                  onClick={() => setApprovalsFilter("leave")}
                  className={`px-2.5 py-1 rounded-[4px] transition cursor-pointer ${
                    approvalsFilter === "leave" ? "bg-white text-[#F26522] shadow-2xs font-bold" : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  Leaves ({pendingLeaves.length})
                </button>
                <button
                  onClick={() => setApprovalsFilter("expense")}
                  className={`px-2.5 py-1 rounded-[4px] transition cursor-pointer ${
                    approvalsFilter === "expense" ? "bg-white text-[#F26522] shadow-2xs font-bold" : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  Expenses ({pendingExpenses.length})
                </button>
                <button
                  onClick={() => setApprovalsFilter("exit")}
                  className={`px-2.5 py-1 rounded-[4px] transition cursor-pointer ${
                    approvalsFilter === "exit" ? "bg-white text-[#F26522] shadow-2xs font-bold" : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  Exits ({pendingExits.length})
                </button>
              </div>
            </div>

            {/* Approval Items Listing */}
            <div className="space-y-2.5 pt-3.5">
              {pendingLeaves.length === 0 && pendingExpenses.length === 0 && pendingExits.length === 0 ? (
                <div className="py-12 text-center text-[#6B7280]">
                  <CheckCircleIcon className="w-10 h-10 text-[#03C95A] mx-auto mb-2 opacity-85" />
                  <p className="text-xs font-bold text-[#111827]">All caught up!</p>
                  <p className="text-[11px] text-[#6B7280]">No pending approvals or sign-offs required at this time.</p>
                </div>
              ) : (
                <>
                  {/* Leaves */}
                  {(approvalsFilter === "all" || approvalsFilter === "leave") && pendingLeaves.slice(0, 3).map((l, idx) => {
                    const empName = l.empName || l.emp_name || l.name || "Employee";
                    const leaveType = l.leaveType || l.leave_type || "Casual Leave";
                    const isProcessing = processingId === (l.id || l.reqId);

                    return (
                      <div
                        key={l.id || idx}
                        className="p-3 bg-white hover:bg-[#F9FAFB] rounded-[6px] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#FFF5F0] text-[#F26522] border border-[#F26522]/25 flex items-center justify-center font-bold text-xs shrink-0">
                            {empName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-[#111827]">{empName}</span>
                              <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold bg-[#F3F4F6] text-[#3B7080] border border-[#E5E7EB]">
                                {leaveType}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6B7280] mt-0.5">
                              {l.fromDate || l.from_date || "Today"} &rarr; {l.toDate || l.to_date || "Today"} • {l.totalDays || l.total_days || 1} day(s)
                            </p>
                            <p className="text-[10px] text-[#9CA3AF] italic mt-0.5 truncate max-w-sm">
                              "{l.reason || "Personal work"}"
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            onClick={() => handleRejectLeave(l.id || l.reqId)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 bg-white hover:bg-rose-50 text-[#E70D0D] border border-[#E5E7EB] rounded-[6px] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleApproveLeave(l.id || l.reqId)}
                            disabled={isProcessing}
                            className="px-3.5 py-1.5 bg-[#03C95A] hover:bg-[#02b34f] text-white rounded-[6px] text-xs font-semibold transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                          >
                            {isProcessing && <ArrowPathIcon className="w-3 h-3 animate-spin" />}
                            <span>Approve</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Expense Claims */}
                  {(approvalsFilter === "all" || approvalsFilter === "expense") && pendingExpenses.slice(0, 3).map((e, idx) => {
                    const empName = e.employee_name || e.emp_name || e.employee || "Employee";
                    const expenseName = e.expense_name || e.description || e.category || "Expense Claim";
                    const amount = Number(e.amount || 0).toLocaleString("en-IN");
                    const isProcessing = processingId === e.id;

                    return (
                      <div
                        key={e.id || idx}
                        className="p-3 bg-white hover:bg-[#F9FAFB] rounded-[6px] border border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#FEF1EB] text-[#F26522] border border-[#F26522]/25 flex items-center justify-center font-bold text-xs shrink-0">
                            ₹
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-[#111827]">{empName}</span>
                              <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold bg-[#FEF1EB] text-[#F26522] border border-[#F26522]/20">
                                {e.category || "Expense"}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6B7280] mt-0.5">
                              {expenseName} • ₹{amount}
                            </p>
                            <p className="text-[10px] text-[#9CA3AF] italic mt-0.5 truncate max-w-sm">
                              Claim: {e.claim_number || e.claim_id || String(e.id || "").slice(0, 8)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            onClick={() => handleRejectExpense(e.id)}
                            disabled={isProcessing}
                            className="px-3 py-1.5 bg-white hover:bg-rose-50 text-[#E70D0D] border border-[#E5E7EB] rounded-[6px] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleApproveExpense(e.id)}
                            disabled={isProcessing}
                            className="px-3.5 py-1.5 bg-[#03C95A] hover:bg-[#02b34f] text-white rounded-[6px] text-xs font-semibold transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                          >
                            {isProcessing && <ArrowPathIcon className="w-3 h-3 animate-spin" />}
                            <span>Approve</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Exits */}
                  {(approvalsFilter === "all" || approvalsFilter === "exit") && pendingExits.slice(0, 2).map((x, idx) => (
                    <div
                      key={x.id || idx}
                      className="p-3 bg-rose-50/30 rounded-[6px] border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#E70D0D] text-white flex items-center justify-center font-bold text-xs shrink-0">
                          EX
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-[#111827]">{x.employeeName || x.name || "Employee"}</span>
                            <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold bg-rose-100 text-[#E70D0D]">
                              Resignation Request
                            </span>
                          </div>
                          <p className="text-[11px] text-[#6B7280] mt-0.5">
                            Notice Period: {x.noticePeriod || "30 Days"} • Reason: {x.reason || "Career Progression"}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => navigate("/hr-hub?category=EXIT_MGMT&tab=Exit%20Dashboard")}
                        className="px-3 py-1.5 bg-white hover:bg-rose-50 text-[#E70D0D] border border-rose-200 rounded-[6px] text-xs font-semibold transition cursor-pointer"
                      >
                        Review Clearance
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          <div className="pt-3.5 mt-3.5 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#6B7280]">
            <span>Automated multi-level approval workflows configured</span>
            <button
              onClick={() => navigate("/hr-hub?category=WORKFLOW&tab=Workflow%20Dashboard")}
              className="text-[#F26522] font-semibold hover:underline cursor-pointer"
            >
              Configure Approval Rules &rarr;
            </button>
          </div>
        </div>

        {/* SECTION 3: Payroll Overview (5 cols) */}
        <div className="xl:col-span-5 bg-white rounded-[8px] border border-[#E5E7EB] p-5 flex flex-col justify-between h-full min-h-[340px]">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div>
                <h3 className="text-[15px] font-bold text-[#111827] tracking-tight">
                  Payroll Overview
                </h3>
                <p className="text-xs text-[#6B7280] font-medium">Disbursements &amp; statutory deductions</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-[4px] text-[10px] font-bold uppercase bg-emerald-50 text-[#03C95A] border border-[#03C95A]/25">
                Ready to Disburse
              </span>
            </div>

            <div className="pt-4 space-y-3.5">
              {/* Gross vs Net Card */}
              <div className="p-4 bg-[#212529] text-white rounded-[8px]">
                <div className="flex items-center justify-between text-xs text-gray-300 font-medium">
                  <span>Current Month Estimate</span>
                  <span className="font-mono text-[10px] bg-[#F26522] text-white px-2 py-0.5 rounded-[4px] font-semibold">Nov 2026</span>
                </div>
                <div className="mt-2">
                  <span className="text-3xl font-bold tracking-tight text-white font-mono">
                    ₹{payrollSummary.totalNet.toLocaleString("en-IN")}
                  </span>
                  <p className="text-[11px] text-gray-300 font-medium mt-0.5">
                    Total Net Salary Payout ({totalEmployeesCount} active employees)
                  </p>
                </div>
              </div>

              {/* Statutory Deductions Grid */}
              <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
                  <span className="text-[10px] font-semibold text-[#6B7280] uppercase block">Provident Fund</span>
                  <span className="text-sm font-bold text-[#111827] font-mono mt-0.5 block">
                    ₹{payrollSummary.totalPf.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[9px] font-medium text-[#9CA3AF]">12% Basic</span>
                </div>

                <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
                  <span className="text-[10px] font-semibold text-[#6B7280] uppercase block">ESI Scheme</span>
                  <span className="text-sm font-bold text-[#111827] font-mono mt-0.5 block">
                    ₹{payrollSummary.totalEsi.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[9px] font-medium text-[#9CA3AF]">0.75% Gross</span>
                </div>

                <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
                  <span className="text-[10px] font-semibold text-[#6B7280] uppercase block">Prof. Tax</span>
                  <span className="text-sm font-bold text-[#111827] font-mono mt-0.5 block">
                    ₹{payrollSummary.totalPt.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[9px] font-medium text-[#9CA3AF]">State Slabs</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-[#E5E7EB] flex items-center justify-between">
            <span className="text-xs text-[#6B7280] font-medium">Bank payment batch ready</span>
            <button
              onClick={() => navigate("/payroll/process")}
              className="px-4 py-2 bg-[#F26522] hover:bg-[#d95414] text-white text-xs font-semibold rounded-[6px] transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>Process Payroll</span>
              <span>&rarr;</span>
            </button>
          </div>
        </div>

      </div>

      {/* =========================================================================
          SECTION 5, 6, 8: TALENT DYNAMICS (5), LEAVE STATS (6) & RECRUITMENT (8)
          ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        
        {/* SECTION 5: New Joiners and Exits */}
        <div className="bg-white rounded-[8px] border border-[#E5E7EB] p-5 flex flex-col justify-between h-full min-h-[380px]">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-[15px] font-bold text-[#111827] tracking-tight">New Joiners &amp; Exits</h3>
              <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold bg-emerald-50 text-[#03C95A] border border-[#03C95A]/25">
                +{netGrowthIndex} Net Growth
              </span>
            </div>

            <div className="pt-3.5 space-y-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#6B7280] tracking-wider block mb-2">
                  Recent New Hires
                </span>
                <div className="space-y-2">
                  {newJoinersList.map((emp, idx) => {
                    const empName = [emp.firstName, emp.lastName].filter(Boolean).join(" ") || emp.employeeName || emp.name || "Employee";
                    return (
                      <div key={emp.id || idx} className="flex items-center justify-between text-xs p-2.5 bg-[#F9FAFB] rounded-[6px] border border-[#E5E7EB]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#FFF5F0] text-[#F26522] border border-[#F26522]/25 flex items-center justify-center font-bold text-[10px]">
                            {empName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-[#111827] leading-tight">{empName}</p>
                            <p className="text-[10px] text-[#6B7280] font-medium">{emp.department || "General"} • {emp.designation || "Staff"}</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-[#6B7280] font-semibold">
                          {emp.dateOfJoining ? new Date(emp.dateOfJoining).toLocaleDateString("en-GB") : "Recent"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {recentExitsList.length > 0 && (
                <div className="pt-2">
                  <span className="text-[10px] font-bold uppercase text-[#6B7280] tracking-wider block mb-2">
                    Exit &amp; Notice Period
                  </span>
                  <div className="space-y-1.5">
                    {recentExitsList.map((ex, idx) => (
                      <div key={ex.id || idx} className="flex items-center justify-between text-xs p-2 bg-rose-50/50 rounded-[6px] border border-rose-200">
                        <span className="font-semibold text-[#111827]">{ex.employeeName || ex.name || "Staff"}</span>
                        <span className="text-[10px] text-[#E70D0D] font-bold">Notice Period</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
            <span className="text-[#6B7280]">Quarterly retention: 96%</span>
            <button onClick={() => navigate("/hr-hub?category=EXIT_MGMT&tab=Exit%20Dashboard")} className="text-[#F26522] font-semibold hover:underline cursor-pointer">
              Exit Management &rarr;
            </button>
          </div>
        </div>

        {/* SECTION 6: Leave Statistics */}
        <div className="bg-white rounded-[8px] border border-[#E5E7EB] p-5 flex flex-col justify-between h-full min-h-[380px]">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-[15px] font-bold text-[#111827] tracking-tight">Leave Statistics</h3>
              <span className="text-xs font-semibold text-[#6B7280] bg-[#F9FAFB] border border-[#E5E7EB] px-2 py-0.5 rounded-[4px]">
                {leaveStats.totalCount} Requests
              </span>
            </div>

            <div className="pt-4 space-y-3.5">
              {/* Casual Leave */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#374151]">Casual Leave (CL)</span>
                  <span className="font-mono text-[#111827] font-bold">{leaveStats.casual.count} ({leaveStats.casual.pct}%)</span>
                </div>
                <div className="w-full bg-[#F3F4F6] h-2 rounded-full overflow-hidden">
                  <div className="bg-[#F26522] h-full rounded-full" style={{ width: `${Math.max(5, leaveStats.casual.pct)}%` }} />
                </div>
              </div>

              {/* Sick Leave */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#374151]">Sick &amp; Medical (SL)</span>
                  <span className="font-mono text-[#111827] font-bold">{leaveStats.sick.count} ({leaveStats.sick.pct}%)</span>
                </div>
                <div className="w-full bg-[#F3F4F6] h-2 rounded-full overflow-hidden">
                  <div className="bg-[#FFC107] h-full rounded-full" style={{ width: `${Math.max(5, leaveStats.sick.pct)}%` }} />
                </div>
              </div>

              {/* Earned Leave */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#374151]">Earned / Privilege (PL)</span>
                  <span className="font-mono text-[#111827] font-bold">{leaveStats.earned.count} ({leaveStats.earned.pct}%)</span>
                </div>
                <div className="w-full bg-[#F3F4F6] h-2 rounded-full overflow-hidden">
                  <div className="bg-[#03C95A] h-full rounded-full" style={{ width: `${Math.max(5, leaveStats.earned.pct)}%` }} />
                </div>
              </div>

              {/* Summary Stats */}
              <div className="pt-2 grid grid-cols-2 gap-2.5 text-center text-xs">
                <div className="p-2.5 bg-emerald-50/70 border border-[#03C95A]/25 rounded-[6px]">
                  <span className="text-[10px] font-semibold text-[#03C95A] block">Approved</span>
                  <span className="text-base font-bold text-[#111827] font-mono">{leaveStats.totalApproved}</span>
                </div>
                <div className="p-2.5 bg-[#FFF5F0] border border-[#F26522]/25 rounded-[6px]">
                  <span className="text-[10px] font-semibold text-[#F26522] block">Pending</span>
                  <span className="text-base font-bold text-[#111827] font-mono">{leaveStats.totalPending}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
            <span className="text-[#6B7280]">Statutory leave policy in force</span>
            <button onClick={() => navigate("/hr-hub?category=OPERATIONS&tab=Leave%20Management")} className="text-[#F26522] font-semibold hover:underline cursor-pointer">
              Leave Calendar &rarr;
            </button>
          </div>
        </div>

        {/* SECTION 8: Recruitment and Performance Overview */}
        <div className="bg-white rounded-[8px] border border-[#E5E7EB] p-5 flex flex-col justify-between h-full min-h-[380px]">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <h3 className="text-[15px] font-bold text-[#111827] tracking-tight">Recruitment &amp; Performance</h3>
              <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold bg-[#FFF5F0] text-[#F26522] border border-[#F26522]/25">
                {recruitmentStats.openRequisitions} Vacancies
              </span>
            </div>

            <div className="pt-3.5 space-y-3.5">
              {/* Recruitment Mini Card */}
              <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-[6px]">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-[#111827]">Talent Pipeline</span>
                  <span className="font-semibold text-[#F26522]">{recruitmentStats.activeCandidates} Applicants</span>
                </div>
                <div className="space-y-1">
                  {recruitmentStats.topOpenRoles.map((role, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[11px] text-[#374151]">
                      <span className="truncate max-w-[170px]">• {role}</span>
                      <span className="text-[#03C95A] font-semibold">Active</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Performance Mini Card */}
              <div className="p-3 bg-[#FFF5F0]/60 border border-[#F26522]/20 rounded-[6px]">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-bold text-[#111827]">Appraisal Completion</span>
                  <span className="font-bold text-[#F26522]">{performanceStats.completionPercentage}%</span>
                </div>
                <div className="w-full bg-[#E5E7EB] h-2 rounded-full overflow-hidden mb-2">
                  <div className="bg-[#F26522] h-full rounded-full" style={{ width: `${performanceStats.completionPercentage}%` }} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1 text-[#FFC107] font-bold">
                    <StarIconSolid className="w-4 h-4 text-[#FFC107] inline" />
                    <span className="text-[#111827]">{performanceStats.averageRating} / 5.0</span>
                  </div>
                  <span className="text-[10px] font-medium text-[#6B7280]">Org Average</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between text-xs">
            <button onClick={() => navigate("/hr-hub?category=TALENT&tab=Recruitment")} className="text-[#3B7080] font-semibold hover:underline cursor-pointer">
              ATS Pipeline
            </button>
            <button onClick={() => navigate("/hr-hub?category=TALENT&tab=Performance")} className="text-[#F26522] font-semibold hover:underline cursor-pointer">
              Appraisals &rarr;
            </button>
          </div>
        </div>

      </div>

      {/* Quick Access Footer */}
      <div className="pt-4 mt-6 border-t border-slate-200/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
        <p className="font-medium">
          <strong className="text-slate-700 font-bold">TechnoVani Enterprise HRMS</strong> | Multi-Tenant Corporate Management Portal
        </p>
        <span className="font-mono text-slate-400">v2.6.0 • Active Database: {activeTenantDb || activeCompanyCode || "Connected"}</span>
      </div>
        </>
      )}

      {/* Dynamic Calendar Modal */}
      {showCalendarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in font-sans">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold border border-indigo-100">
                  <CalendarDaysIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Organization Calendar</h3>
                  <p className="text-xs text-slate-400">Company & branch-specific holidays, events, birthdays and leave schedules</p>
                </div>
              </div>
              <button
                onClick={() => setShowCalendarModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            <DynamicCalendarMaster
              branchId={selectedBranchScopeId}
              departmentId={selectedDepartmentFilter}
            />
          </div>
        </div>
      )}

      {/* QR Scanner Modal */}
      {showEmployeeQrScannerModal && (
        <EmployeeQrScannerModal
          isOpen={showEmployeeQrScannerModal}
          onClose={() => setShowEmployeeQrScannerModal(false)}
          companyCode={activeCompanyCode || user?.companyCode || "NIB"}
        />
      )}

      {/* Role Portals Setup Modal with Tabs (HR / Accountant / Receptionist / Department Head) */}
      {showCreateRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Role Portals — Create Dashboard &amp; Credentials</h3>
                <p className="text-[11px] text-slate-500 font-medium">Select a role tab below to create login credentials &amp; launch their portal in {activeCompanyName}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateRoleModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* 4 Role Tabs right on UI */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200">
              {[
                { key: "HR", label: "HR Portal", dept: "", desig: "HR Manager", extra: "Full HR & Payroll Access", route: "/hr/dashboard" },
                { key: "Accountant", label: "Accountant", dept: "", desig: "Chief Accountant", extra: "Finance, Payroll & Payslips", route: "/accountant/dashboard" },
                { key: "Receptionist", label: "Receptionist", dept: "", desig: "Front Desk Executive", extra: "Main Reception Desk (09:00 - 18:00)", route: "/receptionist/dashboard" },
                { key: "DepartmentHead", label: "Dept Head", dept: "", desig: "Department Head", extra: "Department Approvals & Roster", route: "/department-head/dashboard" }
              ].map((t) => {
                const isActive = roleForm.role === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setRoleFormError("");
                      setRoleForm(prev => ({
                        ...prev,
                        role: t.key,
                        department: "",
                        designation: t.desig,
                        roleExtraField: t.extra
                      }));
                    }}
                    className={`px-2.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      isActive
                        ? "bg-white text-indigo-700 shadow-sm ring-1 ring-indigo-200"
                        : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {roleFormError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700">
                {roleFormError}
              </div>
            )}

            <form onSubmit={handleCreateRoleAccount} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={roleForm.firstName}
                    onChange={(e) => setRoleForm(prev => ({ ...prev, firstName: e.target.value }))}
                    placeholder="e.g. Priya"
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Last Name</label>
                  <input
                    type="text"
                    value={roleForm.lastName}
                    onChange={(e) => setRoleForm(prev => ({ ...prev, lastName: e.target.value }))}
                    placeholder="e.g. Sharma"
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Login Email *</label>
                  <input
                    type="email"
                    required
                    value={roleForm.email}
                    onChange={(e) => setRoleForm(prev => ({ ...prev, email: e.target.value }))}
                    placeholder={`e.g. ${roleForm.role.toLowerCase()}@company.com`}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Login Password *</label>
                  <div className="relative">
                    <input
                      type={showRolePassword ? "text" : "password"}
                      required
                      value={roleForm.password}
                      onChange={(e) => setRoleForm(prev => ({ ...prev, password: e.target.value }))}
                      placeholder="Set login password..."
                      className="w-full px-3 py-2 pr-9 text-xs font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRolePassword(p => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showRolePassword ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Branch</label>
                  <select
                    value={roleForm.branchId}
                    onChange={(e) => setRoleForm(prev => ({ ...prev, branchId: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Head Office / Default --</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.branchName || b.branch_name}</option>
                    ))}
                  </select>
                </div>
              {(roleForm.role === "HR" || roleForm.role === "DepartmentHead") && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Department {["HR", "DepartmentHead"].includes(roleForm.role) ? "*" : "(Optional)"}</label>
                  <select
                    required={["HR", "DepartmentHead"].includes(roleForm.role)}
                    value={roleForm.department}
                    onChange={(e) => setRoleForm(prev => ({ ...prev, department: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Select Department --</option>
                    {departments.map(d => {
                      const name = d.deptName || d.dept_name || d.name;
                      return name ? <option key={d.id || name} value={name}>{name}</option> : null;
                    })}
                  </select>
                </div>
              )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const routeMap = {
                      HR: "/hr/dashboard",
                      Accountant: "/accountant/dashboard",
                      Receptionist: "/receptionist/dashboard",
                      DepartmentHead: "/department-head/dashboard"
                    };
                    setShowCreateRoleModal(false);
                    navigate(routeMap[roleForm.role] || "/admin/dashboard");
                  }}
                  className="px-3 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 rounded-xl cursor-pointer"
                >
                  Open {roleForm.role} Dashboard &rarr;
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateRoleModal(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingRole}
                    className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400 rounded-xl shadow-xs cursor-pointer"
                  >
                    {creatingRole ? "Creating..." : `Create ${roleForm.role} Dashboard`}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Department Modal */}
      {showCreateDeptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Create New Department</h3>
                <p className="text-[11px] text-slate-500 font-medium">Add department to {activeCompanyName}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateDeptModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {deptFormError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-700">
                {deptFormError}
              </div>
            )}

            <form onSubmit={handleCreateDepartment} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Department Name *</label>
                <input
                  type="text"
                  required
                  value={deptForm.deptName}
                  onChange={(e) => setDeptForm(prev => ({ ...prev, deptName: e.target.value }))}
                  placeholder="e.g. Human Resources / Cardiology / Accounts"
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Department Code</label>
                  <input
                    type="text"
                    value={deptForm.deptCode}
                    onChange={(e) => setDeptForm(prev => ({ ...prev, deptCode: e.target.value }))}
                    placeholder="Auto if empty (e.g. HR-01)"
                    className="w-full px-3 py-2 text-xs font-mono font-bold uppercase border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Branch</label>
                  <select
                    value={deptForm.branchId}
                    onChange={(e) => setDeptForm(prev => ({ ...prev, branchId: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">-- All / Company-wide --</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.branchName || b.branch_name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Department Head (Optional)</label>
                <input
                  type="text"
                  value={deptForm.deptHead}
                  onChange={(e) => setDeptForm(prev => ({ ...prev, deptHead: e.target.value }))}
                  placeholder="e.g. Dr. Rajesh Verma"
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={deptForm.description}
                  onChange={(e) => setDeptForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Department responsibilities..."
                  className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateDeptModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingDept}
                  className="px-5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:bg-slate-400 rounded-xl shadow-xs cursor-pointer"
                >
                  {creatingDept ? "Creating..." : "Create Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Company Profile Quick View Modal */}
      {showCompanyProfileModal && (() => {
        const primaryComp = (companies && companies.length > 0) ? companies[0] : {
          companyName: activeCompanyName || "NIB Technologies Pvt. Ltd.",
          companyCode: activeCompanyCode || "NIB",
          type: "Private Limited",
          gstNumber: "23ABCDE1234F1Z5",
          email: "contact@technovani.com",
          phone: "+91 98765 43210",
          city: "Bhopal",
          state: "Madhya Pradesh",
          country: "India",
          pincode: "422002",
          financialYear: "2026-2027",
          status: "Active"
        };

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in font-sans">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-5 animate-scale-up">
              <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-black text-lg flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
                    <BuildingOffice2Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black text-slate-900 tracking-tight">
                        {primaryComp.companyName || primaryComp.company_name || activeCompanyName}
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {primaryComp.status || "Active"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      Code: <strong className="text-slate-700">{primaryComp.companyCode || primaryComp.company_code || activeCompanyCode || "NIB"}</strong> • Legal Registered Entity
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowCompanyProfileModal(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center transition cursor-pointer text-sm font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl space-y-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Company Name</span>
                  <p className="font-bold text-slate-900">{primaryComp.companyName || primaryComp.company_name || activeCompanyName}</p>
                </div>

                <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl space-y-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Company Code / Domain</span>
                  <p className="font-bold text-slate-900 font-mono">{primaryComp.companyCode || primaryComp.company_code || activeCompanyCode || "NIB01"}</p>
                </div>

                <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl space-y-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Official Email</span>
                  <p className="font-bold text-slate-900">{primaryComp.email || "contact@technovani.com"}</p>
                </div>

                <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl space-y-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">GSTIN / Tax ID</span>
                  <p className="font-bold text-slate-900 font-mono">{primaryComp.gstNumber || primaryComp.gst_number || "23ABCDE1234F1Z5"}</p>
                </div>

                <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl space-y-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Registered Location</span>
                  <p className="font-bold text-slate-900">
                    {primaryComp.city || "Bhopal"}, {primaryComp.state || "Madhya Pradesh"}, {primaryComp.pincode || "422002"}
                  </p>
                </div>

                <div className="p-3 bg-slate-50/70 border border-slate-100 rounded-xl space-y-0.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Financial Year</span>
                  <p className="font-bold text-slate-900">{primaryComp.financialYear || "2026 - 2027"}</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <p className="text-[11px] text-slate-400">
                  To modify legal documents, bank accounts, or corporate branches, open full setup.
                </p>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => setShowCompanyProfileModal(false)}
                    className="flex-1 sm:flex-none px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      setShowCompanyProfileModal(false);
                      navigate("/hr-hub?category=ORG_SETUP&tab=Company");
                    }}
                    className="flex-1 sm:flex-none px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Full Setup & Edit</span>
                    <span>&rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default AdminDashboard;
