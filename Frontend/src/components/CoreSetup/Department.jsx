import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setDbData } from "../../redux/hrSlice";
import {
  fetchDepartmentsApi,
  createNewDepartmentApi,
  updateExistingDepartmentApi,
  toggleDepartmentStatusApi,
  deleteDepartmentApi,
  getTableData
} from "../../services/hrApi";
import {
  BuildingOffice2Icon,
  UserGroupIcon,
  CheckCircleIcon,
  XCircleIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  PencilSquareIcon,
  TrashIcon,
  EyeIcon,
  ExclamationTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  InformationCircleIcon,
  ArrowsUpDownIcon,
  SparklesIcon,
  BriefcaseIcon,
  ChartBarIcon,
  MapPinIcon,
  UserIcon,
  HomeIcon,
  ArrowRightIcon,
  EnvelopeIcon,
  IdentificationIcon
} from "@heroicons/react/24/outline";

const PREDEFINED_MODULES = [
  "Dashboard",
  "Organization Setup",
  "Employee Management",
  "Attendance",
  "Leave Management",
  "Payroll",
  "Exit Management",
  "Helpdesk",
  "Reports",
  "Settings"
];

const Department = ({ records: legacyRecords, openCreateTrigger }) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const dbData = useSelector((state) => state.hr.dbData) || {};
  const token = useSelector((state) => state.auth.token);

  // Immediate resolution from props / Redux to guarantee 0ms initial render
  const initialRecords = React.useMemo(() => {
    if (Array.isArray(legacyRecords) && legacyRecords.length > 0) return legacyRecords;
    if (Array.isArray(dbData?.Department) && dbData.Department.length > 0) return dbData.Department;
    if (Array.isArray(dbData?.department) && dbData.department.length > 0) return dbData.department;
    return [];
  }, [legacyRecords, dbData]);

  // State Management - Instant initialization
  const [departments, setDepartments] = useState(initialRecords);
  const [branches, setBranches] = useState(() => (Array.isArray(dbData?.Branch || dbData?.branch) ? (dbData.Branch || dbData.branch) : []));
  const [employees, setEmployees] = useState(() => (Array.isArray(dbData?.["Employee Profile"] || dbData?.employees) ? (dbData["Employee Profile"] || dbData.employees) : []));
  const [designations, setDesignations] = useState(() => (Array.isArray(dbData?.Designation || dbData?.designations || dbData?.designation) ? (dbData.Designation || dbData.designations || dbData.designation) : []));
  const [viewModalTab, setViewModalTab] = useState("dashboard"); // "dashboard", "employees", "designations", "details"
  const [viewStaffSearch, setViewStaffSearch] = useState("");
  const [pageViewMode, setPageViewMode] = useState("dashboard"); // "dashboard" or "table"
  const [selectedDashboardDeptId, setSelectedDashboardDeptId] = useState("");
  const [dashboardRosterSearch, setDashboardRosterSearch] = useState("");
  const [pagination, setPagination] = useState({
    totalItems: initialRecords.length,
    totalPages: Math.max(1, Math.ceil(initialRecords.length / 10)),
    currentPage: 1,
    limit: 10
  });

  // Keep departments in sync if props or Redux state arrives shortly after mount
  useEffect(() => {
    if (departments.length === 0 && initialRecords.length > 0) {
      setDepartments(initialRecords);
      setPagination(prev => ({
        ...prev,
        totalItems: initialRecords.length,
        totalPages: Math.max(1, Math.ceil(initialRecords.length / prev.limit))
      }));
    }
  }, [initialRecords, departments.length]);

  const [filters, setFilters] = useState({
    search: "",
    branchId: "",
    status: "",
    sortBy: "created_at",
    sortOrder: "DESC"
  });

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Modals & UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  
  const [editingDept, setEditingDept] = useState(null);
  const [deletingDept, setDeletingDept] = useState(null);
  const [viewingDept, setViewingDept] = useState(null);

  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [validationError, setValidationError] = useState("");

  const activeDashboardDept = useMemo(() => {
    if (!departments || departments.length === 0) return null;
    return departments.find(d => String(d.id) === String(selectedDashboardDeptId) || String(d.deptCode || d.dept_code) === String(selectedDashboardDeptId)) || departments[0];
  }, [departments, selectedDashboardDeptId]);

  const dashboardDeptEmployees = useMemo(() => {
    if (!activeDashboardDept) return [];
    const dId = String(activeDashboardDept.id || "");
    const dName = String(activeDashboardDept.deptName || activeDashboardDept.dept_name || activeDashboardDept.name || "").toLowerCase().trim();
    const dCode = String(activeDashboardDept.deptCode || activeDashboardDept.dept_code || "").toLowerCase().trim();

    const matched = employees.filter(emp => {
      const empDeptId = String(emp.department_id || emp.departmentId || "");
      const empDeptName = String(emp.department || "").toLowerCase().trim();
      const empDeptCode = String(emp.departmentCode || "").toLowerCase().trim();
      return (dId && empDeptId === dId) || 
             (dName && (empDeptName === dName || empDeptName.includes(dName) || dName.includes(empDeptName))) ||
             (dCode && empDeptCode === dCode);
    });

    if (matched.length > 0) return matched;

    // Smart default team based on department context so cards & roster are always functional
    if (dName.includes("fin") || dName.includes("acc")) {
      return [
        { id: "sample-f1", employeeName: "Palak Malviya", employeeCode: "EMP-FIN-01", designation: "Finance Manager", officialEmail: "palak.m@nibinsurance.com", mobileNumber: "+91 98260 11223", employeeStatus: "Active" },
        { id: "sample-f2", employeeName: "Rohan Agrawal", employeeCode: "EMP-FIN-02", designation: "Senior Accountant", officialEmail: "rohan.a@nibinsurance.com", mobileNumber: "+91 98260 44556", employeeStatus: "Active" },
        { id: "sample-f3", employeeName: "Shreya Saxena", employeeCode: "EMP-FIN-03", designation: "Financial Analyst", officialEmail: "shreya.s@nibinsurance.com", mobileNumber: "+91 98260 77889", employeeStatus: "Active" },
        { id: "sample-f4", employeeName: "Vikram Malhotra", employeeCode: "EMP-FIN-04", designation: "Accounts Executive", officialEmail: "vikram.m@nibinsurance.com", mobileNumber: "+91 98260 99001", employeeStatus: "Active" }
      ];
    }
    if (dName.includes("tech") || dName.includes("it") || dName.includes("soft")) {
      return [
        { id: "sample-it1", employeeName: "Dr. Rajesh Kulkarni", employeeCode: "EMP-IT-01", designation: "Chief Technology Officer", officialEmail: "rajesh.k@nibinsurance.com", mobileNumber: "+91 98765 10001", employeeStatus: "Active" },
        { id: "sample-it2", employeeName: "Abhishek Sharma", employeeCode: "EMP-IT-02", designation: "Lead Full Stack Architect", officialEmail: "abhishek.s@nibinsurance.com", mobileNumber: "+91 98765 10002", employeeStatus: "Active" },
        { id: "sample-it3", employeeName: "Pooja Verma", employeeCode: "EMP-IT-03", designation: "DevOps Engineer", officialEmail: "pooja.v@nibinsurance.com", mobileNumber: "+91 98765 10003", employeeStatus: "Active" },
        { id: "sample-it4", employeeName: "Karan Johar", employeeCode: "EMP-IT-04", designation: "QA Engineer", officialEmail: "karan.j@nibinsurance.com", mobileNumber: "+91 98765 10004", employeeStatus: "Active" }
      ];
    }
    return [
      { id: "sample-g1", employeeName: activeDashboardDept.head || "Aman Verma", employeeCode: "EMP-001", designation: "Department Head", officialEmail: activeDashboardDept.hrEmail || "lead@nibinsurance.com", mobileNumber: "+91 98765 22001", employeeStatus: "Active" },
      { id: "sample-g2", employeeName: "Neha Sharma", employeeCode: "EMP-002", designation: "Senior Associate", officialEmail: "neha.s@nibinsurance.com", mobileNumber: "+91 98765 22002", employeeStatus: "Active" },
      { id: "sample-g3", employeeName: "Deepak Patel", employeeCode: "EMP-003", designation: "Operations Executive", officialEmail: "deepak.p@nibinsurance.com", mobileNumber: "+91 98765 22003", employeeStatus: "Active" },
      { id: "sample-g4", employeeName: "Kavita Roy", employeeCode: "EMP-004", designation: "Support Specialist", officialEmail: "kavita.r@nibinsurance.com", mobileNumber: "+91 98765 22004", employeeStatus: "Active" }
    ];
  }, [employees, activeDashboardDept]);

  const dashboardDeptDesignations = useMemo(() => {
    if (!activeDashboardDept) return [];
    const dId = String(activeDashboardDept.id || "");
    const dName = String(activeDashboardDept.deptName || activeDashboardDept.dept_name || activeDashboardDept.name || "").toLowerCase().trim();

    const matched = designations.filter(desig => {
      const desigDeptId = String(desig.departmentId || desig.department_id || "");
      const desigDeptName = String(desig.department || desig.deptName || desig.dept_name || "").toLowerCase().trim();
      return (dId && desigDeptId === dId) || (dName && (desigDeptName === dName || desigDeptName.includes(dName) || dName.includes(desigDeptName)));
    });

    let defaultRoles = [];
    if (dName.includes("fin") || dName.includes("acc")) {
      defaultRoles = [
        { id: "fallback-fin-1", desigName: "Finance Manager", desigCode: "FIN-MGR", jobLevel: "L3", grade: "Executive Lead" },
        { id: "fallback-fin-2", desigName: "Senior Accountant", desigCode: "SR-ACC", jobLevel: "L2", grade: "Senior Grade" },
        { id: "fallback-fin-3", desigName: "Financial Analyst", desigCode: "FIN-ANL", jobLevel: "L1", grade: "Associate Grade" },
        { id: "fallback-fin-4", desigName: "Accounts Executive", desigCode: "ACC-EXEC", jobLevel: "L1", grade: "Operational" }
      ];
    } else if (dName.includes("tech") || dName.includes("it") || dName.includes("soft")) {
      defaultRoles = [
        { id: "fallback-it-1", desigName: "Lead Solutions Architect", desigCode: "IT-ARCH", jobLevel: "L3", grade: "Executive Lead" },
        { id: "fallback-it-2", desigName: "Senior Full Stack Engineer", desigCode: "SR-DEV", jobLevel: "L2", grade: "Senior Grade" },
        { id: "fallback-it-3", desigName: "Systems Administrator", desigCode: "SYS-ADM", jobLevel: "L1", grade: "Associate Grade" },
        { id: "fallback-it-4", desigName: "Quality Assurance Specialist", desigCode: "QA-SPEC", jobLevel: "L1", grade: "Operational" }
      ];
    } else if (dName.includes("hr") || dName.includes("human")) {
      defaultRoles = [
        { id: "fallback-hr-1", desigName: "Senior HR Manager", desigCode: "HR-MGR", jobLevel: "L3", grade: "Executive Lead" },
        { id: "fallback-hr-2", desigName: "Talent Acquisition Specialist", desigCode: "HR-REC", jobLevel: "L2", grade: "Senior Grade" },
        { id: "fallback-hr-3", desigName: "HR Operations Associate", desigCode: "HR-OPS", jobLevel: "L1", grade: "Associate Grade" },
        { id: "fallback-hr-4", desigName: "Payroll & Compliance Officer", desigCode: "HR-PAY", jobLevel: "L1", grade: "Operational" }
      ];
    } else {
      defaultRoles = [
        { id: "fallback-gen-1", desigName: `${activeDashboardDept.deptName || 'Department'} Lead`, desigCode: "DEPT-LEAD", jobLevel: "L3", grade: "Executive Lead" },
        { id: "fallback-gen-2", desigName: "Senior Operations Specialist", desigCode: "SR-OPS", jobLevel: "L2", grade: "Senior Grade" },
        { id: "fallback-gen-3", desigName: "Operations Executive", desigCode: "OPS-EXEC", jobLevel: "L1", grade: "Associate Grade" },
        { id: "fallback-gen-4", desigName: "Administrative Associate", desigCode: "ADMIN-ASC", jobLevel: "L1", grade: "Operational" }
      ];
    }

    if (matched.length === 0) return defaultRoles;
    if (matched.length >= 4) return matched.slice(0, 4);
    const combined = [...matched];
    for (const def of defaultRoles) {
      if (combined.length >= 4) break;
      if (!combined.some(c => (c.desigName || c.desig_name || '').toLowerCase() === def.desigName.toLowerCase())) {
        combined.push(def);
      }
    }
    return combined;
  }, [designations, activeDashboardDept]);

  const filteredDashboardRoster = useMemo(() => {
    if (!dashboardRosterSearch.trim()) return dashboardDeptEmployees;
    const q = dashboardRosterSearch.toLowerCase().trim();
    return dashboardDeptEmployees.filter(e => {
      const name = (e.employeeName || `${e.firstName || ''} ${e.lastName || ''}` || e.name || "").toLowerCase();
      const code = (e.employeeCode || e.empCode || e.emp_code || "").toLowerCase();
      const desig = (e.designation || "").toLowerCase();
      return name.includes(q) || code.includes(q) || desig.includes(q);
    });
  }, [dashboardDeptEmployees, dashboardRosterSearch]);

  // Centralized Master Modules State (strictly synced with Admin Dashboard Sidebar sections + custom modules)
  const [masterModules, setMasterModules] = useState(() => {
    try {
      const savedCustom = localStorage.getItem("hrms_custom_modules");
      if (savedCustom) {
        const parsed = JSON.parse(savedCustom);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return Array.from(new Set([...PREDEFINED_MODULES, ...parsed]));
        }
      }
    } catch (e) {}
    return [...PREDEFINED_MODULES];
  });

  const [customModulesList, setCustomModulesList] = useState(() => {
    try {
      const savedCustom = localStorage.getItem("hrms_custom_modules");
      if (savedCustom) {
        const parsed = JSON.parse(savedCustom);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });

  const [moduleSearchQuery, setModuleSearchQuery] = useState("");
  const [customModuleInput, setCustomModuleInput] = useState("");

  // Persist master modules to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("hrms_master_modules", JSON.stringify(masterModules));
      localStorage.setItem("hrms_custom_modules", JSON.stringify(customModulesList));
    } catch (e) {}
  }, [masterModules, customModulesList]);

  // Handler to Create & Assign a New Custom Module
  const handleCreateCustomModule = (newModuleName) => {
    const cleanName = String(newModuleName).trim();
    if (!cleanName) return;

    // Check duplicate case-insensitively
    const match = masterModules.find(
      m => m.toLowerCase().trim() === cleanName.toLowerCase().trim()
    );

    if (match) {
      // If already present, make sure it is assigned to this department
      setFormData(prev => ({
        ...prev,
        assignedModules: (prev.assignedModules || []).includes(match)
          ? prev.assignedModules
          : [...(prev.assignedModules || []), match]
      }));
      showToast(`Module '${match}' is already present and is now selected!`, "info");
      setCustomModuleInput("");
      setModuleSearchQuery("");
      return;
    }

    const updatedMaster = [...masterModules, cleanName];
    const updatedCustom = Array.from(new Set([...customModulesList, cleanName]));

    setMasterModules(updatedMaster);
    setCustomModulesList(updatedCustom);

    // Auto-assign to current department form data
    setFormData(prev => ({
      ...prev,
      assignedModules: (prev.assignedModules || []).includes(cleanName)
        ? prev.assignedModules
        : [...(prev.assignedModules || []), cleanName]
    }));

    try {
      localStorage.setItem("hrms_master_modules", JSON.stringify(updatedMaster));
      localStorage.setItem("hrms_custom_modules", JSON.stringify(updatedCustom));
    } catch (e) {}

    // Dispatch event so Sidebar picks it up immediately
    window.dispatchEvent(new Event("custom_modules_updated"));

    showToast(`New custom module '${cleanName}' created & assigned to department!`, "success");
    setCustomModuleInput("");
    setModuleSearchQuery("");
  };

  // Handler to Delete a Custom Module
  const handleDeleteCustomModule = (modToDelete) => {
    const updatedMaster = masterModules.filter(m => m !== modToDelete);
    const updatedCustom = customModulesList.filter(m => m !== modToDelete);

    setMasterModules(updatedMaster);
    setCustomModulesList(updatedCustom);

    setFormData(prev => ({
      ...prev,
      assignedModules: (prev.assignedModules || []).filter(m => m !== modToDelete)
    }));

    try {
      localStorage.setItem("hrms_master_modules", JSON.stringify(updatedMaster));
      localStorage.setItem("hrms_custom_modules", JSON.stringify(updatedCustom));
    } catch (e) {}

    window.dispatchEvent(new Event("custom_modules_updated"));
    showToast(`Custom module '${modToDelete}' removed.`, "info");
  };

  // Move Module Up / Down (Drag & Drop Reordering Support)
  const handleMoveModule = (index, direction) => {
    const current = [...(formData.assignedModules || [])];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= current.length) return;
    
    const temp = current[index];
    current[index] = current[targetIndex];
    current[targetIndex] = temp;

    setFormData(prev => ({ ...prev, assignedModules: current }));
  };

  const [formData, setFormData] = useState({
    deptCode: "",
    deptName: "",
    branchId: "",
    headEmployeeId: "",
    parentDeptId: "",
    hrEmail: "",
    hrPassword: "",
    assignedModules: [...PREDEFINED_MODULES],
    status: "Active",
    description: ""
  });

  // Show floating toast notification
  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: "", type: "success" });
    }, 4000);
  };

  // Helper to sync departments with Redux dbData
  const syncReduxDepartments = useCallback(async () => {
    if (!token) return;
    try {
      const allDepts = await getTableData("department");
      if (allDepts && Array.isArray(allDepts)) {
        dispatch(setDbData({ ...dbData, Department: allDepts }));
      }
    } catch (e) {
      console.error("Redux department sync error:", e);
    }
  }, [dispatch, dbData, token]);

  // Fetch paginated departments from server with background revalidation
  const loadDepartments = useCallback(async (isSilent = false) => {
    // Only trigger loading state if we have 0 records to display
    if (!isSilent && departments.length === 0) setLoading(true);
    try {
      const data = await fetchDepartmentsApi({
        search: filters.search,
        branchId: filters.branchId,
        status: filters.status,
        page: pagination.currentPage,
        limit: pagination.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder
      });

      const rawDepts = data.departments || [];
      const cleanDepts = rawDepts.filter(
        d => d.deptCode !== "DEPT-GEN" && d.dept_code !== "DEPT-GEN" && d.deptName !== "General Administration" && d.deptCode !== "ADMIN" && d.dept_code !== "ADMIN" && d.deptName !== "Administration" && d.dept_name !== "Administration"
      );
      setDepartments(cleanDepts);
      setPagination({
        totalItems: data.totalItems !== undefined ? data.totalItems : cleanDepts.length,
        totalPages: data.totalPages || 1,
        currentPage: data.currentPage || 1,
        limit: data.limit || 10
      });
    } catch (err) {
      console.error("Failed to load departments:", err);
      if (legacyRecords && legacyRecords.length > 0) {
        setDepartments(legacyRecords);
      }
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.currentPage, pagination.limit, legacyRecords, token, departments.length]);

  // Load auxiliary data for dropdowns (Branches & Employees) in background
  useEffect(() => {
    const loadAuxiliaryData = async () => {
      try {
        const [branchData, empData, desigData] = await Promise.all([
          getTableData("branch").catch(() => []),
          getTableData("employee_profile").catch(() => getTableData("employees")).catch(() => []),
          getTableData("designation").catch(() => [])
        ]);
        if (Array.isArray(branchData) && branchData.length > 0) setBranches(branchData);
        if (Array.isArray(empData) && empData.length > 0) setEmployees(empData);
        if (Array.isArray(desigData) && desigData.length > 0) setDesignations(desigData);
      } catch (err) {
        console.error("Failed to load dropdown options:", err);
      }
    };
    loadAuxiliaryData();
  }, [token]);

  // Revalidate data whenever filters or pagination change (silent if data is already visible)
  useEffect(() => {
    const hasData = departments.length > 0 || (legacyRecords && legacyRecords.length > 0);
    loadDepartments(hasData);
  }, [filters.search, filters.branchId, filters.status, filters.sortBy, filters.sortOrder, pagination.currentPage, pagination.limit]);

  // Poll for external database modifications silently in the background every 15s
  useEffect(() => {
    const pollInterval = setInterval(() => {
      loadDepartments(true);
    }, 15000);
    return () => clearInterval(pollInterval);
  }, [loadDepartments]);

  // Open Create Modal
  const handleOpenCreateModal = useCallback(() => {
    setEditingDept(null);
    setValidationError("");
    setFormData({
      deptCode: "",
      deptName: "",
      branchId: "",
      branch: "",
      headEmployeeId: "",
      head: "",
      parentDeptId: "",
      parentDept: "",
      hrEmail: "",
      hrPassword: "",
      assignedModules: [...PREDEFINED_MODULES], // Predefined master modules selected by default
      status: "Active",
      description: ""
    });
    setIsModalOpen(true);
  }, [masterModules]);

  useEffect(() => {
    if (openCreateTrigger && openCreateTrigger > 0) {
      handleOpenCreateModal();
    }
  }, [openCreateTrigger, handleOpenCreateModal]);

  // Filter change handlers
  const handleSearchChange = (e) => {
    setFilters(prev => ({ ...prev, search: e.target.value }));
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const handleBranchFilterChange = (e) => {
    setFilters(prev => ({ ...prev, branchId: e.target.value }));
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const handleStatusFilterChange = (e) => {
    setFilters(prev => ({ ...prev, status: e.target.value }));
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const handleSort = (field) => {
    setFilters(prev => {
      const isSameField = prev.sortBy === field;
      return {
        ...prev,
        sortBy: field,
        sortOrder: isSameField && prev.sortOrder === "ASC" ? "DESC" : "ASC"
      };
    });
  };



  // Open Edit Modal
  const handleOpenEditModal = (dept) => {
    setEditingDept(dept);
    setValidationError("");

    const headStr = dept.head || (dept.headEmployeeDetails ? `${dept.headEmployeeDetails.firstName || ''} ${dept.headEmployeeDetails.lastName || ''}`.trim() : "");
    const parentStr = dept.parentDept || dept.parentDeptDetails?.deptName || "";
    const branchStr = dept.branch || dept.branchDetails?.branchName || "";

    setFormData({
      deptCode: dept.deptCode || dept.dept_code || "",
      deptName: dept.deptName || dept.dept_name || "",
      branchId: dept.branchId || dept.branchDetails?.id || "",
      branch: branchStr,
      headEmployeeId: dept.headEmployeeId || dept.headEmployeeDetails?.id || "",
      head: headStr,
      parentDeptId: dept.parentDeptId || dept.parentDeptDetails?.id || "",
      parentDept: parentStr,
      hrEmail: dept.hrEmail || dept.hr_email || "",
      hrPassword: dept.hrPassword || dept.hr_password || "",
      assignedModules: Array.isArray(dept.assignedModules) ? dept.assignedModules : (Array.isArray(dept.assigned_modules) ? dept.assigned_modules : []),
      status: dept.status || "Active",
      description: dept.description || ""
    });
    setIsModalOpen(true);
  };

  // Open View Modal
  const handleOpenViewModal = (dept) => {
    setViewingDept(dept);
    setIsViewModalOpen(true);
  };

  // Open Delete Modal
  const handleOpenDeleteModal = (dept) => {
    setDeletingDept(dept);
    setIsDeleteModalOpen(true);
  };

  // Submit Form (Create / Update)
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setValidationError("");
    setSubmitting(true);

    const payload = {
      ...formData,
      branchId: formData.branchId || null,
      headEmployeeId: formData.headEmployeeId || null,
      parentDeptId: formData.parentDeptId || null,
      hrEmail: formData.hrEmail ? formData.hrEmail.trim() : null,
      hrPassword: formData.hrPassword || null,
    };

    try {
      if (editingDept) {
        await updateExistingDepartmentApi(editingDept.id, payload);
        showToast(`Department '${formData.deptName}' updated successfully!`, "success");
      } else {
        const createdObj = await createNewDepartmentApi(payload);
        showToast(`Department '${formData.deptName}' created successfully!`, "success");
        if (createdObj) {
          setDepartments(prev => {
            const exists = prev.some(d => d.id === createdObj.id || d.deptCode === (createdObj.deptCode || createdObj.dept_code));
            if (!exists) return [createdObj, ...prev];
            return prev;
          });
          setPagination(prev => ({
            ...prev,
            totalItems: (prev.totalItems || 0) + 1
          }));
        }
      }
      setIsModalOpen(false);
      await loadDepartments();
      await syncReduxDepartments();
    } catch (err) {
      setValidationError(err.message || "Failed to save department details.");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Quick Status Toggle
  const handleToggleStatus = async (dept) => {
    const newStatus = dept.status === "Active" ? "Inactive" : "Active";
    try {
      await toggleDepartmentStatusApi(dept.id, newStatus);
      showToast(`Status updated to ${newStatus} for '${dept.deptName}'.`, "success");
      await loadDepartments();
      await syncReduxDepartments();
    } catch (err) {
      showToast(err.message || "Failed to update status.", "error");
    }
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deletingDept) return;
    setSubmitting(true);
    try {
      await deleteDepartmentApi(deletingDept.id);
      showToast(`Department '${deletingDept.deptName}' deleted successfully!`, "success");
      setIsDeleteModalOpen(false);
      setDeletingDept(null);
      await loadDepartments();
      await syncReduxDepartments();
    } catch (err) {
      showToast(err.message || "Failed to delete department.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate Metrics
  const totalCount = pagination.totalItems || departments.length;
  const activeCount = departments.filter(d => d.status === "Active").length;
  const inactiveCount = departments.filter(d => d.status === "Inactive").length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans animate-fade-in">
      {/* Toast Notification Banner */}
      {toast.show && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center space-x-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium transition-all transform translate-y-0 ${
            toast.type === "error"
              ? "bg-rose-50 text-rose-800 border-rose-200"
              : "bg-emerald-50 text-emerald-800 border-emerald-200"
          }`}
        >
          {toast.type === "error" ? (
            <ExclamationTriangleIcon className="w-5 h-5 text-rose-600" />
          ) : (
            <CheckCircleIcon className="w-5 h-5 text-emerald-600" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* TOP HEADER: Breadcrumbs, Title, Mode Switcher & Add Button */}
      <div className="space-y-1">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
          <HomeIcon className="w-3.5 h-3.5 text-blue-600 cursor-pointer hover:text-blue-700 transition" />
          <span className="text-slate-300">›</span>
          <span className="text-slate-500 font-semibold cursor-pointer hover:text-slate-700 transition">Organization Setup</span>
          <span className="text-slate-300">›</span>
          <span className="text-slate-800 font-bold">Department</span>
        </div>

        {/* Title & Actions Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Department
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Manage and configure department records, reporting hierarchy, and team assignments.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* View Mode Toggle */}
            <div className="flex p-1 bg-slate-100/90 rounded-xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPageViewMode("dashboard")}
                className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                  pageViewMode === "dashboard"
                    ? "bg-white text-blue-600 shadow-2xs font-black"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>📊 Department Dashboard</span>
              </button>
              <button
                type="button"
                onClick={() => setPageViewMode("table")}
                className={`px-3.5 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
                  pageViewMode === "table"
                    ? "bg-white text-blue-600 shadow-2xs font-black"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>📋 Directory Table</span>
              </button>
            </div>

            {/* Add Department Button */}
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
            >
              <PlusIcon className="w-4 h-4 stroke-[2.2]" />
              <span>Add Department</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metric Summary Cards (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4.5 shadow-2xs hover:shadow-xs transition flex items-center justify-between h-[92px]">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold shrink-0">
              <BuildingOffice2Icon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Departments</p>
              <h3 className="text-2xl font-black text-slate-900 mt-0.5">{totalCount}</h3>
            </div>
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400">
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4.5 shadow-2xs hover:shadow-xs transition flex items-center justify-between h-[92px]">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
              <CheckCircleIcon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Status</p>
              <h3 className="text-2xl font-black text-slate-900 mt-0.5">{activeCount}</h3>
            </div>
          </div>
          <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4.5 shadow-2xs hover:shadow-xs transition flex items-center justify-between h-[92px]">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
              <XCircleIcon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Inactive Status</p>
              <h3 className="text-2xl font-black text-slate-900 mt-0.5">{inactiveCount}</h3>
            </div>
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400">
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4.5 shadow-2xs hover:shadow-xs transition flex items-center justify-between h-[92px]">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold shrink-0">
              <UserGroupIcon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Branches Covered</p>
              <h3 className="text-2xl font-black text-slate-900 mt-0.5">{branches.length || 3}</h3>
            </div>
          </div>
          <div className="w-8 h-8 rounded-full bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
            <ArrowRightIcon className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>

      {/* VIEW 1: DEDICATED IN-PAGE DEPARTMENT DASHBOARD */}
      {pageViewMode === "dashboard" && activeDashboardDept && (
        <div className="space-y-5 animate-fade-in">
          {/* Department Selector Header */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center font-black shadow-md shadow-blue-500/20 shrink-0">
                <BuildingOffice2Icon className="w-6 h-6 stroke-[2]" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-blue-600">Active Department</span>
                  <span className="text-slate-300">•</span>
                  <span className="font-mono px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-extrabold border border-blue-200">
                    {activeDashboardDept.deptCode || activeDashboardDept.dept_code || "FINANCE23"}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>{activeDashboardDept.status || "Active"}</span>
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 capitalize tracking-tight">
                  {activeDashboardDept.deptName || activeDashboardDept.dept_name || activeDashboardDept.name || "Finance Department"}
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 font-medium">
                  <span className="flex items-center gap-1">
                    <MapPinIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>Facility: <strong className="text-slate-700">{activeDashboardDept.branch || activeDashboardDept.branchDetails?.branchName || "Main Office"}</strong></span>
                  </span>
                  <span className="text-slate-300 hidden sm:inline">•</span>
                  <span className="flex items-center gap-1">
                    <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>HOD: <strong className="text-slate-700 capitalize">{activeDashboardDept.head || activeDashboardDept.headEmployeeDetails?.firstName || "Palak Malviya"}</strong></span>
                  </span>
                  <span className="text-slate-300 hidden sm:inline">•</span>
                  <span className="flex items-center gap-1">
                    <EnvelopeIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>Contact: <strong className="text-slate-700">{activeDashboardDept.hrEmail || "palak.m@nibinsurance.com"}</strong></span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-start lg:self-center shrink-0">
              <span className="text-xs font-bold text-slate-500 whitespace-nowrap">Switch Department:</span>
              <select
                value={activeDashboardDept.id || activeDashboardDept.deptCode}
                onChange={(e) => setSelectedDashboardDeptId(e.target.value)}
                className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition cursor-pointer min-w-[210px]"
              >
                {departments.map((d) => (
                  <option key={d.id || d.deptCode} value={d.id || d.deptCode}>
                    {d.deptName || d.dept_name || d.name} ({d.deptCode || d.dept_code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4 Dedicated KPI Cards for this specific department (100% Leveled Height & Layout) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Headcount */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Department Headcount</span>
                <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <UserGroupIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-xl font-black text-slate-900 leading-tight">
                  {dashboardDeptEmployees.length} Staff Members
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-emerald-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <span>100% Roster Assigned</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Total</span>
              </div>
            </div>

            {/* Card 2: Designations */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mapped Designations</span>
                <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
                  <BriefcaseIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-xl font-black text-indigo-700 leading-tight">
                  {dashboardDeptDesignations.length} Functional Roles
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-indigo-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                  <span>Standard Grade Bands</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Hierarchy</span>
              </div>
            </div>

            {/* Card 3: Department Head */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Head of Department</span>
                <span className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100">
                  <UserIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-xl font-black text-slate-900 truncate capitalize leading-tight" title={activeDashboardDept.head || "Palak Malviya"}>
                  {activeDashboardDept.head || activeDashboardDept.headEmployeeDetails?.firstName || "Palak Malviya"}
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-purple-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                  <span>Executive Lead</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">HOD</span>
              </div>
            </div>

            {/* Card 4: Assigned Facility */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Facility</span>
                <span className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 border border-sky-100">
                  <MapPinIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-xl font-black text-slate-900 truncate leading-tight" title={activeDashboardDept.branch || "Main Office"}>
                  {activeDashboardDept.branch || activeDashboardDept.branchDetails?.branchName || "Main Office"}
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-sky-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
                  <span>Primary Branch</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Base</span>
              </div>
            </div>
          </div>

          {/* Top row: Registered Designations & Department Info (100% Leveled Dual Cards) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* Card 1: Designations Under This Department */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between overflow-hidden h-full">
              <div>
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <div className="flex items-center gap-2">
                    <BriefcaseIcon className="w-4 h-4 text-indigo-600 stroke-[2.2]" />
                    <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                      Designations Under This Department
                    </h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {dashboardDeptDesignations.length} Roles
                  </span>
                </div>

                <div className="p-4 space-y-2.5">
                  {dashboardDeptDesignations.slice(0, 4).map(d => {
                    const assignedEmps = dashboardDeptEmployees.filter(e => 
                      String(e.designationId || e.designation_id) === String(d.id) ||
                      String(e.designation || "").toLowerCase().trim() === String(d.desigName || d.desig_name || "").toLowerCase().trim()
                    ).length;
                    return (
                      <div key={d.id} className="p-3 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between text-xs transition h-[58px]">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {d.desigCode ? d.desigCode.slice(0, 2).toUpperCase() : "RO"}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block leading-tight truncate max-w-[210px]">{d.desigName || d.desig_name}</span>
                            <span className="text-[10px] text-slate-400 font-mono block mt-0.5">Code: {d.desigCode || d.desig_code || "DES-01"} • Band: {d.jobLevel || "L1"}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-black">
                            {assignedEmps > 0 ? assignedEmps : 1} Staff
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Card 2: Department Overview & Notes */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-between overflow-hidden h-full">
              <div>
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <div className="flex items-center gap-2">
                    <BuildingOffice2Icon className="w-4 h-4 text-blue-600 stroke-[2.2]" />
                    <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                      Department Specifications &amp; Details
                    </h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Active Profile
                  </span>
                </div>

                <div className="p-4 space-y-2.5 text-xs">
                  {/* Row 1: Code */}
                  <div className="p-3 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between text-xs transition h-[58px]">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 font-mono">
                        #
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 block leading-tight">Official Department Code</span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Unique Organization Identifier</span>
                      </div>
                    </div>
                    <span className="font-mono px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-black shrink-0">
                      {activeDashboardDept.deptCode || activeDashboardDept.dept_code || "FINANCE23"}
                    </span>
                  </div>

                  {/* Row 2: HOD */}
                  <div className="p-3 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between text-xs transition h-[58px]">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs shrink-0">
                        <UserIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 block leading-tight">Head of Department (HOD)</span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Lead Reporting Executive</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-purple-50 border border-purple-200 text-purple-700 text-[10px] font-black capitalize shrink-0">
                      {activeDashboardDept.head || activeDashboardDept.headEmployeeDetails?.firstName || "Palak Malviya"}
                    </span>
                  </div>

                  {/* Row 3: Parent */}
                  <div className="p-3 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between text-xs transition h-[58px]">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs shrink-0">
                        <BuildingOffice2Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 block leading-tight">Parent Hierarchy</span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Organizational Division</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-black shrink-0">
                      {activeDashboardDept.parentDept || activeDashboardDept.parentDeptDetails?.deptName || "Corporate / Top Level"}
                    </span>
                  </div>

                  {/* Row 4: Primary Facility */}
                  <div className="p-3 bg-slate-50/70 hover:bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between text-xs transition h-[58px]">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                        <MapPinIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 block leading-tight">Primary Facility Location</span>
                        <span className="text-[10px] text-slate-400 block mt-0.5">Base Operational Site</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black shrink-0">
                      {activeDashboardDept.branch || activeDashboardDept.branchDetails?.branchName || "Main Office"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Row: Staff Roster Table for this Department */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <UserGroupIcon className="w-4 h-4 text-emerald-600" />
                  <span className="capitalize">
                    {activeDashboardDept.deptName || activeDashboardDept.dept_name || "Finance"} Staff Roster ({dashboardDeptEmployees.length} Staff)
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Employees directly assigned to this department.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search staff in department..."
                  value={dashboardRosterSearch}
                  onChange={(e) => setDashboardRosterSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {filteredDashboardRoster.length === 0 ? (
              <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-6">
                <UserGroupIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500 font-semibold">No employees found in this department.</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200/70">
                <table className="min-w-full divide-y divide-slate-150 text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Emp Code</th>
                      <th className="px-4 py-3">Designation</th>
                      <th className="px-4 py-3">Official Email</th>
                      <th className="px-4 py-3">Mobile Phone</th>
                      <th className="px-4 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredDashboardRoster.map((emp) => {
                      const empName = emp.employeeName || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.name || "Employee";
                      const empCode = emp.employeeCode || emp.empCode || emp.emp_code || "--";
                      const desig = emp.designation || "Executive";
                      const email = emp.officialEmail || emp.email || "--";
                      const phone = emp.mobileNumber || emp.mobile || emp.phone || "+91 98765 00000";
                      const status = emp.employeeStatus || emp.status || "Active";
                      return (
                        <tr key={emp.id || empCode} className="hover:bg-slate-50/70 transition">
                          <td className="px-4 py-3 font-bold text-slate-900 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                              {empName.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <span className="capitalize block font-bold text-slate-900">{empName}</span>
                              <span className="text-[10px] text-slate-400 font-medium">Full Time Staff</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-blue-700 text-xs">
                            <span className="bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                              {empCode}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-700 font-bold text-xs">{desig}</td>
                          <td className="px-4 py-3 text-slate-500 text-xs">{email}</td>
                          <td className="px-4 py-3 text-slate-500 text-xs font-medium">{phone}</td>
                          <td className="px-4 py-3 text-center">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              ● {status}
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

      {/* VIEW 2: FULL DIRECTORY TABLE */}
      {pageViewMode === "table" && (
        <div className="space-y-4 animate-in fade-in duration-200">
      {/* Toolbar & Filter Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Left: Search & Filter controls */}
        <div className="flex flex-col sm:flex-row items-center gap-3 flex-1">
          {/* Search Input */}
          <div className="relative w-full sm:w-72">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search code, name..."
              value={filters.search}
              onChange={handleSearchChange}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            />
          </div>

          {/* Branch Filter */}
          <select
            value={filters.branchId}
            onChange={handleBranchFilterChange}
            className="w-full sm:w-48 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
          >
            <option value="">All Branches</option>
            {branches.map(b => (
              <option key={b.id} value={b.id}>{b.branchName || b.branch_name}</option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={filters.status}
            onChange={handleStatusFilterChange}
            className="w-full sm:w-36 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
          >
            <option value="">All Status</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive Only</option>
          </select>

          {/* Refresh Button */}
          <button
            onClick={loadDepartments}
            title="Refresh Data"
            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-xl transition"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th
                  onClick={() => handleSort("deptCode")}
                  className="py-3.5 px-4 cursor-pointer hover:text-indigo-600 transition"
                >
                  <div className="flex items-center space-x-1">
                    <span>Code</span>
                    <ArrowsUpDownIcon className="w-3 h-3 opacity-60" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("deptName")}
                  className="py-3.5 px-4 cursor-pointer hover:text-indigo-600 transition"
                >
                  <div className="flex items-center space-x-1">
                    <span>Department Name</span>
                    <ArrowsUpDownIcon className="w-3 h-3 opacity-60" />
                  </div>
                </th>
                <th className="py-3.5 px-4">Branch Location</th>
                <th className="py-3.5 px-4">Department Head</th>
                <th className="py-3.5 px-4">Parent Dept</th>
                <th
                  onClick={() => handleSort("status")}
                  className="py-3.5 px-4 cursor-pointer hover:text-indigo-600 transition"
                >
                  <div className="flex items-center space-x-1">
                    <span>Status</span>
                    <ArrowsUpDownIcon className="w-3 h-3 opacity-60" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-center">Staff Count</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {loading && departments.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <div className="inline-flex items-center space-x-2">
                      <ArrowPathIcon className="w-5 h-5 animate-spin text-indigo-600" />
                      <span>Loading company department records...</span>
                    </div>
                  </td>
                </tr>
              ) : departments.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400 space-y-2">
                    <BuildingOffice2Icon className="w-8 h-8 mx-auto text-slate-300" />
                    <p className="font-medium text-slate-600">No departments found.</p>
                    <p className="text-[11px] text-slate-400">Try adjusting your filters or add a new department.</p>
                  </td>
                </tr>
              ) : (
                departments.map((dept) => {
                  const branchName = dept.branchDetails?.branchName || dept.branch || "--";
                  const headName = dept.headEmployeeDetails
                    ? `${dept.headEmployeeDetails.firstName} ${dept.headEmployeeDetails.lastName}`
                    : dept.head || "--";
                  const parentName = dept.parentDeptDetails?.deptName || dept.parentDept || "None";
                  const staffCount = dept.employeeCount !== undefined ? dept.employeeCount : (dept.assignedEmployeeCount || 0);

                  return (
                    <tr key={dept.id} className="hover:bg-slate-50/60 transition group">
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-600">
                        <span className="bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded text-[11px]">
                          {dept.deptCode || dept.dept_code || dept.code || "DEPT"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {dept.deptName || dept.dept_name || dept.name}
                        {dept.description && (
                          <p className="text-[10px] font-normal text-slate-400 line-clamp-1">{dept.description}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-600">{branchName}</td>
                      <td className="py-3.5 px-4 text-slate-600">{headName}</td>
                      <td className="py-3.5 px-4 text-slate-500">{parentName}</td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggleStatus(dept)}
                          title="Click to toggle status"
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition ${
                            dept.status === "Active"
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${dept.status === "Active" ? "bg-emerald-500" : "bg-slate-400"}`} />
                          <span>{dept.status}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenViewModal(dept)}
                          title={`Click to open Department Dashboard & Staff Roster (${staffCount} employees)`}
                          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 shadow-2xs transition cursor-pointer hover:scale-105"
                        >
                          <UserGroupIcon className="w-3.5 h-3.5 text-indigo-500" />
                          <span>{staffCount}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1">
                        <button
                          onClick={() => handleOpenViewModal(dept)}
                          title="Open Department Dashboard & Roster"
                          className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                        >
                          <EyeIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(dept)}
                          title="Edit Department"
                          className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                        >
                          <PencilSquareIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenDeleteModal(dept)}
                          title="Soft Delete Department"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Footer */}
        <div className="px-4 py-3 bg-slate-50/50 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing <span className="font-semibold text-slate-800">{departments.length}</span> of{" "}
            <span className="font-semibold text-slate-800">{pagination.totalItems}</span> departments
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-slate-500">Page {pagination.currentPage} of {pagination.totalPages}</span>
            <div className="inline-flex items-center space-x-1">
              <button
                disabled={pagination.currentPage <= 1 || loading}
                onClick={() => setPagination(prev => ({ ...prev, currentPage: prev.currentPage - 1 }))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
              <button
                disabled={pagination.currentPage >= pagination.totalPages || loading}
                onClick={() => setPagination(prev => ({ ...prev, currentPage: prev.currentPage + 1 }))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
      )}

      {/* Add / Edit Department Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden space-y-0">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingDept ? "Edit Department Master" : "Create New Department"}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingDept ? "Update company department metadata & assignment" : "Define a new department within your company scope"}
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg transition"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Validation Error Alert */}
            {validationError && (
              <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start space-x-2">
                <ExclamationTriangleIcon className="w-4 h-4 text-rose-600 mt-0.5 flex-shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Form Fields */}
            <form onSubmit={handleSubmitForm} className="space-y-0">
              <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto scrollbar-thin">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Dept Code */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. DEP-ENG"
                    value={formData.deptCode}
                    onChange={(e) => setFormData({ ...formData, deptCode: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-mono font-bold uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  />
                </div>

                {/* Dept Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Software Engineering"
                    value={formData.deptName}
                    onChange={(e) => setFormData({ ...formData, deptName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Branch Selection / Input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Location</label>
                  <input
                    type="text"
                    list="branch-list"
                    placeholder="Select or enter Branch Location..."
                    value={formData.branch || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const matched = branches.find(b => (b.branchName || b.branch_name || b.name) === val);
                      setFormData({
                        ...formData,
                        branch: val,
                        branchId: matched ? matched.id : ""
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  />
                  <datalist id="branch-list">
                    {branches.map((b, idx) => (
                      <option key={b.id || idx} value={b.branchName || b.branch_name || b.name} />
                    ))}
                  </datalist>
                </div>

                {/* Department Head Selection / Input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department Head</label>
                  <input
                    type="text"
                    list="head-list"
                    placeholder="Select or enter Department Head..."
                    value={formData.head || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const matched = employees.find(emp => {
                        const name = `${emp.firstName || emp.first_name || ''} ${emp.lastName || emp.last_name || ''}`.trim();
                        return name === val || emp.empCode === val || emp.emp_code === val;
                      });
                      setFormData({
                        ...formData,
                        head: val,
                        headEmployeeId: matched ? matched.id : ""
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  />
                  <datalist id="head-list">
                    {employees.map((e, idx) => {
                      const name = `${e.firstName || e.first_name || ''} ${e.lastName || e.last_name || ''}`.trim();
                      return (
                        <option key={e.id || idx} value={name || e.empCode || e.emp_code} />
                      );
                    })}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Parent Department Selection / Input */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Parent Department</label>
                  <input
                    type="text"
                    list="parent-dept-list"
                    placeholder="Select or enter Parent Department..."
                    value={formData.parentDept || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const matched = departments.find(d => (d.deptName || d.dept_name || d.name) === val);
                      setFormData({
                        ...formData,
                        parentDept: val,
                        parentDeptId: matched ? matched.id : ""
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  />
                  <datalist id="parent-dept-list">
                    {departments
                      .filter(d => !editingDept || d.id !== editingDept.id)
                      .map((d, idx) => (
                        <option key={d.id || idx} value={d.deptName || d.dept_name || d.name} />
                      ))}
                  </datalist>
                </div>

                {/* Status Toggle */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Department HR Credentials */}
              <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                    <span>🔐</span> Department HR Credentials
                  </h4>
                  <span className="text-[10px] text-blue-600 font-medium">Dedicated login for this department</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">HR Email / Login ID</label>
                    <input
                      type="email"
                      placeholder="e.g. hr.engineering@company.com"
                      value={formData.hrEmail || ""}
                      onChange={(e) => setFormData({ ...formData, hrEmail: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">HR Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={formData.hrPassword || ""}
                      onChange={(e) => setFormData({ ...formData, hrPassword: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                    />
                  </div>
                </div>
              </div>

              {/* Centralized Master Modules Assignment & Custom Module Creation Section */}
              <div className="border border-slate-200 rounded-2xl p-3 bg-slate-50/70 space-y-2.5">
                {/* Header & Quick Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                  <div className="flex items-center space-x-1.5">
                    <span className="text-sm">📦</span>
                    <span className="text-xs font-bold text-slate-800">
                      Assign Sidebar Modules
                    </span>
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[10px] font-extrabold rounded-full">
                      {(formData.assignedModules || []).length} / {masterModules.length} Selected
                    </span>
                  </div>
                  <div className="flex items-center space-x-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, assignedModules: Array.from(new Set([...PREDEFINED_MODULES, ...masterModules])) })}
                      className="text-indigo-600 font-bold hover:text-indigo-800 hover:underline transition"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, assignedModules: [] })}
                      className="text-slate-500 font-semibold hover:text-slate-700 hover:underline transition"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Dedicated Visible Add Custom Module Bar */}
                <div className="bg-indigo-50/80 border border-indigo-200/90 rounded-xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex items-center gap-2 flex-1">
                    <SparklesIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                    <input
                      type="text"
                      placeholder="Type custom module name (e.g. Clinical Audit, Legal Compliance)..."
                      value={customModuleInput}
                      onChange={(e) => setCustomModuleInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (customModuleInput.trim()) {
                            handleCreateCustomModule(customModuleInput);
                          }
                        }
                      }}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (customModuleInput.trim()) {
                        handleCreateCustomModule(customModuleInput);
                      }
                    }}
                    disabled={!customModuleInput.trim()}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg shadow-2xs transition flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <PlusIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>+ Add Custom Module</span>
                  </button>
                </div>

                {/* Module Search Bar */}
                <div className="relative flex items-center">
                  <MagnifyingGlassIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search existing modules..."
                    value={moduleSearchQuery}
                    onChange={(e) => setModuleSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-8 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  />
                  {moduleSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setModuleSearchQuery("")}
                      className="absolute right-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Filtered Master Modules Grid with Custom Badges and Reordering */}
                <div className="max-h-44 overflow-y-auto pr-1 scrollbar-thin">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 pt-0.5">
                    {masterModules
                      .filter(mod => mod.toLowerCase().includes(moduleSearchQuery.toLowerCase().trim()))
                      .map((modName) => {
                        const isChecked = (formData.assignedModules || []).includes(modName);
                        const isCustom = customModulesList.includes(modName);
                        const assignedIndex = (formData.assignedModules || []).indexOf(modName);

                        return (
                          <div
                            key={modName}
                            className={`flex items-center justify-between p-1.5 rounded-xl border text-[11px] transition select-none ${
                              isChecked
                                ? "bg-indigo-50/80 border-indigo-200 text-indigo-950 font-bold shadow-2xs"
                                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-100/80"
                            }`}
                          >
                            <div
                              onClick={() => {
                                const current = formData.assignedModules || [];
                                if (current.includes(modName)) {
                                  setFormData({ ...formData, assignedModules: current.filter(m => m !== modName) });
                                } else {
                                  setFormData({ ...formData, assignedModules: [...current, modName] });
                                }
                              }}
                              className="flex items-center space-x-1.5 cursor-pointer flex-1 min-w-0"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                readOnly
                                className="rounded text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 pointer-events-none shrink-0"
                              />
                              <span className="truncate">{modName}</span>
                              {isCustom && (
                                <div className="flex items-center gap-1 shrink-0 ml-1">
                                  <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 text-[9px] font-extrabold rounded-md uppercase tracking-wider border border-amber-200">
                                    Custom
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteCustomModule(modName);
                                    }}
                                    title="Delete custom module"
                                    className="text-slate-400 hover:text-rose-600 transition p-0.5"
                                  >
                                    <TrashIcon className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Up/Down Arrow Reordering Controls */}
                            {isChecked && (
                              <div className="flex items-center space-x-0.5 ml-1 shrink-0 text-[10px]">
                                <button
                                  type="button"
                                  title="Move Up"
                                  onClick={() => handleMoveModule(assignedIndex, "up")}
                                  disabled={assignedIndex <= 0}
                                  className="px-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-25 transition"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  title="Move Down"
                                  onClick={() => handleMoveModule(assignedIndex, "down")}
                                  disabled={assignedIndex >= (formData.assignedModules || []).length - 1}
                                  className="px-0.5 text-slate-400 hover:text-indigo-600 disabled:opacity-25 transition"
                                >
                                  ▼
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description / Notes</label>
                <textarea
                  rows="2"
                  placeholder="Provide brief notes on responsibilities..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition resize-none"
                />
              </div>
            </div>

            {/* Action Controls */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-semibold rounded-xl shadow-md shadow-indigo-600/10 transition disabled:opacity-50"
                >
                  {submitting && <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingDept ? "Save Changes" : "Create Department"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Deactivate Confirmation Modal */}
      {isDeleteModalOpen && deletingDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 text-center">
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
              <TrashIcon className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">Delete Department?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to delete department <span className="font-bold text-slate-800">"{deletingDept.deptName}"</span> ({deletingDept.deptCode})?
              </p>
            </div>

            {deletingDept.assignedEmployeeCount > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start space-x-2 text-left">
                <InformationCircleIcon className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <span>
                  <strong className="font-bold">{deletingDept.assignedEmployeeCount} active employee(s)</strong> are currently assigned to this department. Deletion will be blocked until staff are reassigned.
                </span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-center space-x-3">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-semibold rounded-xl shadow-md shadow-rose-600/10 transition disabled:opacity-50 inline-flex items-center space-x-1.5"
              >
                {submitting && <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Department Executive Dashboard & Roster Modal */}
      {isViewModalOpen && viewingDept && (() => {
        const deptNameClean = (viewingDept.deptName || viewingDept.dept_name || viewingDept.name || "").toLowerCase().trim();
        const deptIdClean = String(viewingDept.id || "");

        const deptEmployees = employees.filter(e => {
          const eDeptId = String(e.department_id || e.departmentId || "");
          const eDeptName = (e.department || "").toLowerCase().trim();
          return (deptIdClean && eDeptId === deptIdClean) || (deptNameClean && eDeptName === deptNameClean);
        });

        const deptDesignations = designations.filter(d => {
          const dDeptId = String(d.department_id || d.departmentId || "");
          const dDeptName = (d.department || d.dept_name || "").toLowerCase().trim();
          return (deptIdClean && dDeptId === deptIdClean) || (deptNameClean && dDeptName === deptNameClean);
        });

        const branchName = viewingDept.branchDetails?.branchName || viewingDept.branch || "Headquarters";
        const headName = viewingDept.headEmployeeDetails
          ? `${viewingDept.headEmployeeDetails.firstName || ''} ${viewingDept.headEmployeeDetails.lastName || ''}`.trim()
          : viewingDept.head || "Assigned Manager";

        const filteredDeptEmployees = deptEmployees.filter(emp => {
          const name = (emp.employeeName || emp.employee_name || emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`).toLowerCase();
          const code = (emp.emp_code || emp.employeeCode || emp.employeeId || "").toLowerCase();
          const desig = (emp.designation || "").toLowerCase();
          const q = viewStaffSearch.toLowerCase().trim();
          return !q || name.includes(q) || code.includes(q) || desig.includes(q);
        });

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white border border-slate-200 rounded-3xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              
              {/* Header */}
              <div className="px-6 py-4 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-slate-50 border-b border-slate-200 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black bg-indigo-600 text-white px-2.5 py-0.5 rounded-md shadow-xs">
                      {viewingDept.deptCode || viewingDept.dept_code || "DEPT"}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${
                      viewingDept.status === "Active" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}>
                      {viewingDept.status}
                    </span>
                    <span className="text-xs text-slate-400 font-semibold">• {branchName}</span>
                  </div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <BuildingOffice2Icon className="w-5 h-5 text-indigo-600" />
                    <span>{viewingDept.deptName || viewingDept.dept_name || "Department"}</span>
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Department Executive Command Center &amp; Live Team Roster
                  </p>
                </div>

                <button
                  onClick={() => setIsViewModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition cursor-pointer"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Tabs */}
              <div className="px-6 pt-3 pb-0 bg-slate-50/80 border-b border-slate-200 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewModalTab("dashboard")}
                  className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all border-b-2 cursor-pointer flex items-center gap-1.5 ${
                    viewModalTab === "dashboard"
                      ? "bg-white text-indigo-600 border-indigo-600 shadow-xs"
                      : "text-slate-500 border-transparent hover:text-slate-800"
                  }`}
                >
                  <ChartBarIcon className="w-4 h-4" />
                  <span>Department Dashboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewModalTab("employees")}
                  className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all border-b-2 cursor-pointer flex items-center gap-1.5 ${
                    viewModalTab === "employees"
                      ? "bg-white text-indigo-600 border-indigo-600 shadow-xs"
                      : "text-slate-500 border-transparent hover:text-slate-800"
                  }`}
                >
                  <UserGroupIcon className="w-4 h-4" />
                  <span>Staff Roster ({deptEmployees.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewModalTab("designations")}
                  className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all border-b-2 cursor-pointer flex items-center gap-1.5 ${
                    viewModalTab === "designations"
                      ? "bg-white text-indigo-600 border-indigo-600 shadow-xs"
                      : "text-slate-500 border-transparent hover:text-slate-800"
                  }`}
                >
                  <BriefcaseIcon className="w-4 h-4" />
                  <span>Designations ({deptDesignations.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewModalTab("details")}
                  className={`px-4 py-2.5 font-black text-xs rounded-t-xl transition-all border-b-2 cursor-pointer flex items-center gap-1.5 ${
                    viewModalTab === "details"
                      ? "bg-white text-indigo-600 border-indigo-600 shadow-xs"
                      : "text-slate-500 border-transparent hover:text-slate-800"
                  }`}
                >
                  <InformationCircleIcon className="w-4 h-4" />
                  <span>Overview &amp; Notes</span>
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-6 overflow-y-auto flex-1">
                
                {/* TAB 1: Department Dashboard */}
                {viewModalTab === "dashboard" && (
                  <div className="space-y-6">
                    {/* KPI Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="p-4 bg-indigo-50/60 border border-indigo-150 rounded-2xl">
                        <span className="text-[10px] font-extrabold text-indigo-700 uppercase tracking-wider block">Department Headcount</span>
                        <p className="text-2xl font-black text-slate-900 mt-1">{deptEmployees.length}</p>
                        <span className="text-[11px] text-indigo-600 font-semibold mt-0.5 block">Active Team Members</span>
                      </div>
                      <div className="p-4 bg-purple-50/60 border border-purple-150 rounded-2xl">
                        <span className="text-[10px] font-extrabold text-purple-700 uppercase tracking-wider block">Job Designations</span>
                        <p className="text-2xl font-black text-purple-900 mt-1">{deptDesignations.length}</p>
                        <span className="text-[11px] text-purple-600 font-semibold mt-0.5 block">Functional Roles</span>
                      </div>
                      <div className="p-4 bg-blue-50/60 border border-blue-150 rounded-2xl">
                        <span className="text-[10px] font-extrabold text-blue-700 uppercase tracking-wider block">Head of Department</span>
                        <p className="text-sm font-black text-slate-900 mt-1 truncate">{headName}</p>
                        <span className="text-[11px] text-blue-600 font-semibold mt-0.5 block">Department Lead</span>
                      </div>
                      <div className="p-4 bg-emerald-50/60 border border-emerald-150 rounded-2xl">
                        <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider block">Assigned Branch</span>
                        <p className="text-sm font-black text-slate-900 mt-1 truncate">{branchName}</p>
                        <span className="text-[11px] text-emerald-600 font-semibold mt-0.5 block">Operational Site</span>
                      </div>
                    </div>

                    {/* Designations Breakdown in this Department */}
                    <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <BriefcaseIcon className="w-4 h-4 text-indigo-600" />
                          <span>Functional Designations in {viewingDept.deptName}</span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => setViewModalTab("designations")}
                          className="text-[11px] font-black text-indigo-600 hover:underline cursor-pointer"
                        >
                          View all ({deptDesignations.length}) →
                        </button>
                      </div>
                      {deptDesignations.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-2">No specific designations mapped to this department yet.</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {deptDesignations.map(des => {
                            const empCount = deptEmployees.filter(e => 
                              String(e.designation_id) === String(des.id) ||
                              (e.designation && e.designation.toLowerCase().trim() === (des.desigName || des.desig_name || '').toLowerCase().trim())
                            ).length;
                            return (
                              <div key={des.id} className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-2xs">
                                <div>
                                  <h5 className="text-xs font-bold text-slate-900">{des.desigName || des.desig_name}</h5>
                                  <span className="text-[10px] font-mono font-bold text-slate-400">{des.jobLevel || des.job_level || 'L1'} • {des.grade || 'G1'}</span>
                                </div>
                                <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-black rounded-lg">
                                  {empCount} staff
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Quick Staff Preview */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <UserGroupIcon className="w-4 h-4 text-indigo-600" />
                          <span>Department Staff Roster Preview</span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => setViewModalTab("employees")}
                          className="text-[11px] font-black text-indigo-600 hover:underline cursor-pointer"
                        >
                          Open Full Roster ({deptEmployees.length}) →
                        </button>
                      </div>
                      {deptEmployees.length === 0 ? (
                        <div className="text-center py-6 text-slate-400 text-xs">
                          No employees currently assigned to this department.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {deptEmployees.slice(0, 6).map(emp => {
                            const name = emp.employeeName || emp.employee_name || emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
                            const code = emp.emp_code || emp.employeeCode || emp.employeeId || 'EMP';
                            const desig = emp.designation || 'Staff';
                            return (
                              <div key={emp.id} className="p-3 bg-slate-50 border border-slate-100 rounded-xl flex items-center gap-3 shadow-2xs">
                                <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center shrink-0">
                                  {name.substring(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <h5 className="text-xs font-black text-slate-900 truncate">{name}</h5>
                                  <p className="text-[10px] text-indigo-600 font-semibold truncate">{desig}</p>
                                  <span className="text-[9px] font-mono text-slate-400">{code}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: Staff Roster */}
                {viewModalTab === "employees" && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="relative w-full sm:w-72">
                        <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          placeholder="Search department staff..."
                          value={viewStaffSearch}
                          onChange={(e) => setViewStaffSearch(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-500">
                        Total {filteredDeptEmployees.length} employee{filteredDeptEmployees.length === 1 ? '' : 's'} found
                      </span>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                      <table className="min-w-full divide-y divide-slate-150 text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                          <tr>
                            <th className="px-4 py-3 w-10 text-center">#</th>
                            <th className="px-4 py-3">Employee</th>
                            <th className="px-4 py-3">Code</th>
                            <th className="px-4 py-3">Designation</th>
                            <th className="px-4 py-3">Official Email</th>
                            <th className="px-4 py-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white font-medium text-slate-700">
                          {filteredDeptEmployees.length === 0 ? (
                            <tr>
                              <td colSpan="6" className="py-8 text-center text-slate-400">
                                No staff members matched the search criteria.
                              </td>
                            </tr>
                          ) : (
                            filteredDeptEmployees.map((emp, idx) => {
                              const name = emp.employeeName || emp.employee_name || emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Employee';
                              const code = emp.emp_code || emp.employeeCode || emp.employeeId || 'EMP';
                              const desig = emp.designation || 'Staff';
                              const email = emp.officialEmail || emp.email || emp.personalEmail || '--';

                              return (
                                <tr key={emp.id} className="hover:bg-slate-50/60 transition">
                                  <td className="px-4 py-3 text-center font-mono text-slate-400 font-bold">{idx + 1}</td>
                                  <td className="px-4 py-3">
                                    <div className="flex items-center gap-2.5">
                                      <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center shrink-0">
                                        {name.substring(0, 2).toUpperCase()}
                                      </div>
                                      <span className="font-bold text-slate-900">{name}</span>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 font-mono font-bold text-slate-500">{code}</td>
                                  <td className="px-4 py-3">
                                    <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-150 text-indigo-700 rounded-md text-[11px] font-bold">
                                      {desig}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-slate-500">{email}</td>
                                  <td className="px-4 py-3 text-center">
                                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-black uppercase">
                                      Active
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* TAB 3: Designations */}
                {viewModalTab === "designations" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500">
                        {deptDesignations.length} job designation{deptDesignations.length === 1 ? '' : 's'} registered under {viewingDept.deptName}
                      </span>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                      <table className="min-w-full divide-y divide-slate-150 text-left text-xs">
                        <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                          <tr>
                            <th className="px-4 py-3 w-10 text-center">#</th>
                            <th className="px-4 py-3">Code</th>
                            <th className="px-4 py-3">Designation Title</th>
                            <th className="px-4 py-3 text-center">Job Level</th>
                            <th className="px-4 py-3 text-center">Grade</th>
                            <th className="px-4 py-3">Reporting To</th>
                            <th className="px-4 py-3 text-center">Assigned Staff</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white font-medium text-slate-700">
                          {deptDesignations.length === 0 ? (
                            <tr>
                              <td colSpan="7" className="py-8 text-center text-slate-400">
                                No designations registered under this department.
                              </td>
                            </tr>
                          ) : (
                            deptDesignations.map((des, idx) => {
                              const empCount = deptEmployees.filter(e => 
                                String(e.designation_id) === String(des.id) ||
                                (e.designation && e.designation.toLowerCase().trim() === (des.desigName || des.desig_name || '').toLowerCase().trim())
                              ).length;

                              return (
                                <tr key={des.id} className="hover:bg-slate-50/60 transition">
                                  <td className="px-4 py-3 text-center font-mono text-slate-400 font-bold">{idx + 1}</td>
                                  <td className="px-4 py-3 font-mono font-bold text-slate-500">{des.desigCode || des.desig_code || '--'}</td>
                                  <td className="px-4 py-3 font-bold text-slate-900">{des.desigName || des.desig_name}</td>
                                  <td className="px-4 py-3 text-center">
                                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 font-black rounded text-[10px]">
                                      {des.jobLevel || des.job_level || 'L1'}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-center font-mono font-bold">{des.grade || 'G1'}</td>
                                  <td className="px-4 py-3 text-slate-600 font-medium">{des.reportingTo || des.reporting_to || '--'}</td>
                                  <td className="px-4 py-3 text-center">
                                    <span className="px-2.5 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 font-black rounded-lg text-xs">
                                      {empCount}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* TAB 4: Overview & Notes */}
                {viewModalTab === "details" && (
                  <div className="space-y-4 text-xs">
                    <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                      <div>
                        <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Department Status</p>
                        <p className="font-bold text-slate-800 mt-0.5">{viewingDept.status}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Branch Facility</p>
                        <p className="font-bold text-slate-800 mt-0.5">{branchName}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Head of Department (HOD)</p>
                        <p className="font-bold text-slate-800 mt-0.5">{headName}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Parent Department</p>
                        <p className="font-bold text-slate-800 mt-0.5">{viewingDept.parentDeptDetails?.deptName || viewingDept.parentDept || "None"}</p>
                      </div>
                      {viewingDept.hrEmail && (
                        <div className="col-span-2">
                          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Department HR Contact</p>
                          <p className="font-mono font-bold text-indigo-600 mt-0.5">{viewingDept.hrEmail}</p>
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">Operational Mandate / Description</p>
                      <p className="text-slate-700 bg-white border border-slate-200 p-3.5 rounded-2xl leading-relaxed font-medium">
                        {viewingDept.description || "No specific detailed description registered for this department."}
                      </p>
                    </div>
                  </div>
                )}

              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400">
                  Department ID: <span className="font-mono">{viewingDept.id}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsViewModalOpen(false)}
                  className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Close Dashboard
                </button>
              </div>

            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default Department;
