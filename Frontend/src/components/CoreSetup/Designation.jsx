import React, { useState, useMemo, useEffect } from "react";
import {
  BriefcaseIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  TrashIcon,
  PencilSquareIcon,
  EyeIcon,
  CheckCircleIcon,
  XMarkIcon,
  ArrowPathIcon,
  DocumentDuplicateIcon,
  ExclamationTriangleIcon,
  UserGroupIcon,
  UserIcon,
  CheckIcon,
  SparklesIcon,
  BuildingOfficeIcon,
  UserPlusIcon,
  ArrowsRightLeftIcon,
  ShieldCheckIcon,
  FolderIcon
} from "@heroicons/react/24/outline";
import { createTableRecord, updateTableRecord, deleteTableRecord, getTableData } from "../../services/hrApi";
import { useAuth } from "../../auth/AuthProvider";

// Job Level configuration mapping
const JOB_LEVELS = [
  { id: "L1", label: "L1 – Entry Level", rank: 1 },
  { id: "L2", label: "L2 – Junior", rank: 2 },
  { id: "L3", label: "L3 – Mid Level", rank: 3 },
  { id: "L4", label: "L4 – Senior", rank: 4 },
  { id: "L5", label: "L5 – Lead", rank: 5 },
  { id: "L6", label: "L6 – Manager", rank: 6 },
  { id: "L7", label: "L7 – Director", rank: 7 }
];

const GRADES = ["G1", "G2", "G3", "G4", "G5", "G6", "G7"];
const EMPLOYMENT_TYPES = ["Full Time", "Part Time", "Contract", "Internship"];
const JOB_CATEGORIES = ["Technical", "Administrative", "Executive", "Management", "Operations", "Sales"];

const Designation = ({ records = [], dbData = {}, onRefreshData }) => {
  const { user } = useAuth();
  const [liveDepartments, setLiveDepartments] = useState([]);
  const [liveEmployees, setLiveEmployees] = useState([]);

  useEffect(() => {
    let isMounted = true;
    const fetchDepartmentsAndEmployees = async () => {
      try {
        const res = await getTableData("department");
        const list = Array.isArray(res) ? res : (res?.data && Array.isArray(res.data) ? res.data : []);
        if (isMounted && list.length > 0) {
          setLiveDepartments(list);
        }
      } catch (err) {
        console.warn("[Designation] Error fetching departments:", err);
      }

      try {
        const resEmp = await getTableData("employee_profile");
        const listEmp = Array.isArray(resEmp) ? resEmp : (resEmp?.data && Array.isArray(resEmp.data) ? resEmp.data : []);
        if (isMounted && listEmp.length > 0) {
          setLiveEmployees(listEmp);
        }
      } catch (err) {
        console.warn("[Designation] Error fetching employees:", err);
      }
    };
    fetchDepartmentsAndEmployees();
    return () => { isMounted = false; };
  }, []);

  // Lists extracted from liveDepartments or dbData
  const departmentsList = useMemo(() => {
    if (liveDepartments.length > 0) return liveDepartments;
    const fromDb = dbData["Department"] || dbData["departments"] || dbData["department"] || [];
    return Array.isArray(fromDb) ? fromDb : [];
  }, [liveDepartments, dbData]);

  const employeesList = useMemo(() => {
    if (liveEmployees.length > 0) return liveEmployees;
    const fromDb = dbData["Employee Profile"] || dbData["employee_profile"] || dbData["employees"] || [];
    return Array.isArray(fromDb) ? fromDb : [];
  }, [liveEmployees, dbData]);

  // Employee parsing helper utilities
  const getEmployeeName = (emp) => {
    if (!emp) return "Unknown";
    if (emp.employeeName && String(emp.employeeName).trim()) return String(emp.employeeName).trim();
    if (emp.employee_name && String(emp.employee_name).trim()) return String(emp.employee_name).trim();
    if (emp.firstName || emp.lastName) return `${emp.firstName || ""} ${emp.lastName || ""}`.trim();
    try {
      if (emp.profile_data) {
        const parsed = typeof emp.profile_data === "string" ? JSON.parse(emp.profile_data) : emp.profile_data;
        if (parsed.employeeName && String(parsed.employeeName).trim()) return String(parsed.employeeName).trim();
        if (parsed.firstName || parsed.lastName) return `${parsed.firstName || ""} ${parsed.lastName || ""}`.trim();
      }
    } catch (e) {}
    return emp.name || "Employee";
  };

  const getEmployeeCode = (emp) => {
    if (!emp) return "";
    return emp.employeeCode || emp.empCode || emp.emp_code || emp.employeeId || "";
  };

  const getEmployeeReportingManager = (emp) => {
    if (!emp) return "";
    if (emp.reportingManager && String(emp.reportingManager).trim()) return String(emp.reportingManager).trim();
    if (emp.reporting_manager && String(emp.reporting_manager).trim()) return String(emp.reporting_manager).trim();
    try {
      if (emp.profile_data) {
        const parsed = typeof emp.profile_data === "string" ? JSON.parse(emp.profile_data) : emp.profile_data;
        if (parsed.reportingManager && String(parsed.reportingManager).trim()) return String(parsed.reportingManager).trim();
        if (parsed.reporting_manager && String(parsed.reporting_manager).trim()) return String(parsed.reporting_manager).trim();
      }
    } catch (e) {}
    return "";
  };

  const getEmployeeDepartment = (emp) => {
    if (!emp) return "";
    if (emp.department && String(emp.department).trim()) return String(emp.department).trim();
    try {
      if (emp.profile_data) {
        const parsed = typeof emp.profile_data === "string" ? JSON.parse(emp.profile_data) : emp.profile_data;
        if (parsed.department && String(parsed.department).trim()) return String(parsed.department).trim();
      }
    } catch (e) {}
    return "";
  };

  const getMappedEmployees = (desigRecord) => {
    if (!desigRecord) return [];
    return employeesList.filter(emp => 
      String(emp.designationId || emp.designation_id || "") === String(desigRecord.id) ||
      (emp.designation && desigRecord.desigName && String(emp.designation).toLowerCase().trim() === String(desigRecord.desigName).toLowerCase().trim()) ||
      (emp.designation && desigRecord.desig_name && String(emp.designation).toLowerCase().trim() === String(desigRecord.desig_name).toLowerCase().trim())
    );
  };

  const getAvailableManagers = (currentEmp, desigRecord) => {
    const reportingDesigTitle = desigRecord?.reportingTo ? String(desigRecord.reportingTo).toLowerCase().trim() : "";
    return employeesList
      .filter(e => String(e.id) !== String(currentEmp?.id))
      .map(e => {
        const desig = String(e.designation || "").toLowerCase().trim();
        const isRecommended = reportingDesigTitle ? desig === reportingDesigTitle : false;
        return {
          id: e.id,
          name: getEmployeeName(e),
          code: getEmployeeCode(e),
          designation: e.designation || "",
          department: getEmployeeDepartment(e),
          isRecommended
        };
      })
      .sort((a, b) => {
        if (a.isRecommended && !b.isRecommended) return -1;
        if (!a.isRecommended && b.isRecommended) return 1;
        return a.name.localeCompare(b.name);
      });
  };

  // Sync state with records from backend
  const dataList = useMemo(() => {
    return records.map((r) => {
      // Find department name if missing
      const deptObj = departmentsList.find(d => 
        String(d.id) === String(r.departmentId || r.department_id) ||
        (d.deptName && String(d.deptName).toLowerCase().trim() === String(r.department || "").toLowerCase().trim()) ||
        (d.dept_name && String(d.dept_name).toLowerCase().trim() === String(r.department || "").toLowerCase().trim()) ||
        (d.name && String(d.name).toLowerCase().trim() === String(r.department || "").toLowerCase().trim())
      );
      const deptName = deptObj ? (deptObj.deptName || deptObj.dept_name || deptObj.name || deptObj.departmentName) : (r.department || "General");
      const deptId = r.departmentId || r.department_id || (deptObj ? deptObj.id : "");

      // Count assigned employees
      const assignedCount = employeesList.filter(emp => 
        String(emp.designationId || emp.designation_id) === String(r.id) ||
        String(emp.designation || "").toLowerCase().trim() === String(r.desigName || r.desig_name || "").toLowerCase().trim()
      ).length;

      return {
        id: r.id,
        desigCode: r.desigCode || r.desig_code || "",
        desigName: r.desigName || r.desig_name || r.title || "",
        departmentId: deptId,
        department: deptName,
        grade: r.grade || "G1",
        jobLevel: r.jobLevel || r.job_level || "L1",
        reportingTo: r.reportingTo || r.reporting_to || "",
        minExperience: r.minExperience || r.min_experience || "",
        maxExperience: r.maxExperience || r.max_experience || "",
        jobCategory: r.jobCategory || r.job_category || "",
        employmentType: r.employmentType || r.employment_type || "",
        description: r.description || "",
        status: r.status || "Active",
        assignedEmployeesCount: assignedCount
      };
    });
  }, [records, departmentsList, employeesList]);

  // Filters State
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDept, setFilterDept] = useState("ALL");
  const [filterLevel, setFilterLevel] = useState("ALL");
  const [filterGrade, setFilterGrade] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  // Modal / Drawer state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [statusConfirmRecord, setStatusConfirmRecord] = useState(null);

  // Dedicated Reporting Manager Management State
  const [managingEmployeesRecord, setManagingEmployeesRecord] = useState(null);
  const [updatingEmpId, setUpdatingEmpId] = useState(null);
  const [empManagerSelections, setEmpManagerSelections] = useState({});
  const [bulkManagerSelection, setBulkManagerSelection] = useState("");
  const [successToast, setSuccessToast] = useState("");

  // Dedicated Dashboard View State
  const [pageViewMode, setPageViewMode] = useState("dashboard"); // "dashboard" or "table"
  const [selectedDashboardDesigId, setSelectedDashboardDesigId] = useState("");
  const [dashboardDesigRosterSearch, setDashboardDesigRosterSearch] = useState("");

  // Form State
  const initialForm = {
    desigCode: "",
    desigName: "",
    departmentId: "",
    jobLevel: "L1",
    grade: "G1",
    reportingTo: "",
    minExperience: "",
    maxExperience: "",
    jobCategory: "Technical",
    employmentType: "Full Time",
    description: "",
    status: "Active",
    employeeManagers: {}
  };
  const [formData, setFormData] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});

  // Filtered List
  const filteredRecords = useMemo(() => {
    return dataList.filter(item => {
      const matchSearch =
        (item.desigName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.desigCode || "").toLowerCase().includes(searchTerm.toLowerCase());

      const matchDept = filterDept === "ALL" || 
        String(item.departmentId) === String(filterDept) ||
        (departmentsList.find(d => String(d.id) === String(filterDept))?.deptName === item.department);
      const matchLevel = filterLevel === "ALL" || item.jobLevel === filterLevel;
      const matchGrade = filterGrade === "ALL" || item.grade === filterGrade;
      const matchStatus = filterStatus === "ALL" || item.status === filterStatus;

      return matchSearch && matchDept && matchLevel && matchGrade && matchStatus;
    });
  }, [dataList, searchTerm, filterDept, filterLevel, filterGrade, filterStatus, departmentsList]);

  // Pagination Logic
  const itemsPerPage = 10;
  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRecords.slice(start, start + itemsPerPage);
  }, [filteredRecords, currentPage]);

  // Stats calculation
  const stats = useMemo(() => {
    const total = dataList.length;
    const active = dataList.filter(d => d.status === "Active").length;
    const mapped = employeesList.length;
    const deptsCount = new Set(dataList.map(d => d.departmentId || d.department).filter(Boolean)).size;
    return { total, active, mapped, deptsCount };
  }, [dataList, employeesList]);

  // Dedicated Dashboard Memos for active designation
  const activeDashboardDesig = useMemo(() => {
    if (!dataList || dataList.length === 0) return null;
    return dataList.find(d => String(d.id) === String(selectedDashboardDesigId) || String(d.desigCode) === String(selectedDashboardDesigId)) || dataList[0];
  }, [dataList, selectedDashboardDesigId]);

  const dashboardDesigEmployees = useMemo(() => {
    if (!activeDashboardDesig) return [];
    return getMappedEmployees(activeDashboardDesig);
  }, [activeDashboardDesig, employeesList]);

  const filteredDashboardDesigRoster = useMemo(() => {
    if (!dashboardDesigRosterSearch.trim()) return dashboardDesigEmployees;
    const q = dashboardDesigRosterSearch.toLowerCase().trim();
    return dashboardDesigEmployees.filter(e => {
      const name = getEmployeeName(e).toLowerCase();
      const code = getEmployeeCode(e).toLowerCase();
      return name.includes(q) || code.includes(q);
    });
  }, [dashboardDesigEmployees, dashboardDesigRosterSearch]);

  // Reporting To list calculation: Valid higher levels only
  const validReportingOptions = useMemo(() => {
    const selectedLevel = JOB_LEVELS.find(l => l.id === formData.jobLevel);
    if (!selectedLevel) return [];

    return dataList.filter(d => {
      // Cannot report to self
      if (editingRecord && d.id === editingRecord.id) return false;

      // Active designations only
      if (d.status !== "Active") return false;

      // Reporting level rank must be higher than current level rank
      const optLevel = JOB_LEVELS.find(l => l.id === d.jobLevel);
      return optLevel && optLevel.rank > selectedLevel.rank;
    });
  }, [dataList, formData.jobLevel, editingRecord]);

  // Open Manage Reporting Manager Modal
  const handleOpenManageEmployees = (item) => {
    setManagingEmployeesRecord(item);
    setBulkManagerSelection("");
    const mapped = getMappedEmployees(item);
    const initialSelections = {};
    mapped.forEach(e => {
      initialSelections[e.id] = getEmployeeReportingManager(e);
    });
    setEmpManagerSelections(initialSelections);
  };

  // Update employee's reporting manager in DB
  const handleUpdateEmployeeReportingManager = async (employeeId, managerName, managerId = null, silent = false) => {
    if (!silent) setUpdatingEmpId(employeeId);
    try {
      const emp = employeesList.find(e => String(e.id) === String(employeeId));
      let existingProfile = {};
      try {
        if (emp?.profile_data) {
          existingProfile = typeof emp.profile_data === "string" ? JSON.parse(emp.profile_data) : emp.profile_data;
        }
      } catch (e) {}

      // Find manager ID if not provided
      let effectiveManagerId = managerId;
      if (!effectiveManagerId && managerName) {
        const mgrObj = employeesList.find(e => getEmployeeName(e).toLowerCase().trim() === managerName.toLowerCase().trim());
        if (mgrObj) effectiveManagerId = mgrObj.id;
      }

      const updatedProfile = {
        ...existingProfile,
        ...(emp || {}),
        reportingManager: managerName || "",
        reporting_manager: managerName || "",
        managerId: effectiveManagerId || null,
        manager_id: effectiveManagerId || null
      };

      const payload = {
        reportingManager: managerName || "",
        reporting_manager: managerName || "",
        manager_id: effectiveManagerId || null,
        managerId: effectiveManagerId || null,
        profile_data: JSON.stringify(updatedProfile)
      };

      await updateTableRecord("employees", employeeId, payload);

      // Update local state immediately for instant responsive feedback
      setLiveEmployees(prev => prev.map(e => {
        if (String(e.id) === String(employeeId)) {
          return {
            ...e,
            reportingManager: managerName || "",
            reporting_manager: managerName || "",
            manager_id: effectiveManagerId || null,
            managerId: effectiveManagerId || null,
            profile_data: JSON.stringify(updatedProfile)
          };
        }
        return e;
      }));

      setEmpManagerSelections(prev => ({
        ...prev,
        [employeeId]: managerName || ""
      }));

      if (!silent) {
        const empDisplayName = getEmployeeName(emp);
        setSuccessToast(`Reporting manager for ${empDisplayName} set to "${managerName || 'None'}" successfully!`);
        setTimeout(() => setSuccessToast(""), 4000);
      }

      if (onRefreshData) onRefreshData();
    } catch (err) {
      console.error("Failed to update reporting manager:", err);
      if (!silent) alert("Failed to update reporting manager: " + (err.message || "Unknown error"));
    } finally {
      if (!silent) setUpdatingEmpId(null);
    }
  };

  // Bulk apply reporting manager to all mapped employees
  const handleBulkApplyReportingManager = async (managerName) => {
    if (!managingEmployeesRecord) return;
    const mapped = getMappedEmployees(managingEmployeesRecord);
    if (mapped.length === 0) return;

    setUpdatingEmpId("bulk");
    try {
      for (const emp of mapped) {
        await handleUpdateEmployeeReportingManager(emp.id, managerName, null, true);
      }
      setSuccessToast(`Applied reporting manager "${managerName || 'None'}" to all ${mapped.length} employee(s)!`);
      setTimeout(() => setSuccessToast(""), 4000);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      alert("Error applying manager to all employees: " + (err.message || "Unknown error"));
    } finally {
      setUpdatingEmpId(null);
    }
  };

  // Open Form Handlers
  const handleOpenAdd = () => {
    setEditingRecord(null);
    setFormErrors({});

    let defaultDeptId = "";
    const userDeptId = user?.departmentId || user?.deptId;
    const userDeptName = user?.departmentName || user?.department || "";

    if (userDeptId) {
      const match = departmentsList.find(d => String(d.id) === String(userDeptId));
      defaultDeptId = match ? match.id : userDeptId;
    } else if (userDeptName) {
      const match = departmentsList.find(d => {
        const name = (d.deptName || d.dept_name || d.name || d.departmentName || "").toLowerCase().trim();
        return name === userDeptName.toLowerCase().trim();
      });
      if (match) defaultDeptId = match.id;
    }

    setFormData({
      ...initialForm,
      departmentId: defaultDeptId,
      desigCode: `DES-${Math.floor(100 + Math.random() * 900)}`,
      employeeManagers: {}
    });
    setShowAddModal(true);
  };

  useEffect(() => {
    if (showAddModal && !editingRecord && !formData.departmentId && departmentsList.length > 0) {
      const userDeptId = user?.departmentId || user?.deptId;
      const userDeptName = user?.departmentName || user?.department || "";
      if (userDeptId) {
        const match = departmentsList.find(d => String(d.id) === String(userDeptId));
        if (match) setFormData(prev => ({ ...prev, departmentId: match.id }));
      } else if (userDeptName) {
        const match = departmentsList.find(d => {
          const name = (d.deptName || d.dept_name || d.name || d.departmentName || "").toLowerCase().trim();
          return name === userDeptName.toLowerCase().trim();
        });
        if (match) setFormData(prev => ({ ...prev, departmentId: match.id }));
      }
    }
  }, [showAddModal, editingRecord, formData.departmentId, departmentsList, user]);

  const handleOpenEdit = (item) => {
    setEditingRecord(item);
    setFormErrors({});

    let itemDeptId = item.departmentId || "";
    if (!itemDeptId && item.department) {
      const match = departmentsList.find(d => {
        const name = (d.deptName || d.dept_name || d.name || d.departmentName || "").toLowerCase().trim();
        return name === String(item.department).toLowerCase().trim();
      });
      if (match) itemDeptId = match.id;
    }

    const mapped = getMappedEmployees(item);
    const initialEmpMgrs = {};
    mapped.forEach(e => {
      initialEmpMgrs[e.id] = getEmployeeReportingManager(e);
    });

    setFormData({
      desigCode: item.desigCode,
      desigName: item.desigName,
      departmentId: itemDeptId,
      jobLevel: item.jobLevel,
      grade: item.grade,
      reportingTo: item.reportingTo,
      minExperience: item.minExperience,
      maxExperience: item.maxExperience,
      jobCategory: item.jobCategory || "Technical",
      employmentType: item.employmentType || "Full Time",
      description: item.description,
      status: item.status,
      employeeManagers: initialEmpMgrs
    });
    setShowAddModal(true);
  };

  // Form Submissions
  const validateForm = () => {
    const errors = {};
    if (!formData.desigCode || !formData.desigCode.trim()) {
      errors.desigCode = "Designation Code is required.";
    } else {
      // Unique check
      const duplicate = dataList.find(d => 
        d.desigCode.toLowerCase().trim() === formData.desigCode.toLowerCase().trim() &&
        (!editingRecord || d.id !== editingRecord.id)
      );
      if (duplicate) errors.desigCode = "Designation Code must be unique.";
    }

    if (!formData.desigName || !formData.desigName.trim()) {
      errors.desigName = "Designation Name is required.";
    }

    if (!formData.departmentId) {
      errors.departmentId = "Department is required.";
    }

    if (!formData.jobLevel) {
      errors.jobLevel = "Job Level is required.";
    }

    // Reporting To Validation
    if (formData.reportingTo) {
      const selectedLevel = JOB_LEVELS.find(l => l.id === formData.jobLevel);
      const repObj = dataList.find(d => d.desigName === formData.reportingTo || d.desigCode === formData.reportingTo);
      if (repObj) {
        const repLevel = JOB_LEVELS.find(l => l.id === repObj.jobLevel);
        if (selectedLevel && repLevel && repLevel.rank <= selectedLevel.rank) {
          errors.reportingTo = `Invalid Reporting Relationship: Target designation (${repObj.desigName}) must be at a higher level than ${selectedLevel.id}.`;
        }
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    // Find dept Name to store
    const deptObj = departmentsList.find(d => String(d.id) === String(formData.departmentId));
    const deptName = deptObj ? (deptObj.deptName || deptObj.dept_name || deptObj.name) : "";

    const payload = {
      desigCode: formData.desigCode,
      desigName: formData.desigName,
      departmentId: formData.departmentId,
      department: deptName,
      jobLevel: formData.jobLevel,
      grade: formData.grade,
      reportingTo: formData.reportingTo,
      minExperience: formData.minExperience,
      maxExperience: formData.maxExperience,
      jobCategory: formData.jobCategory,
      employmentType: formData.employmentType,
      description: formData.description,
      status: formData.status
    };

    try {
      if (editingRecord) {
        await updateTableRecord("designation", editingRecord.id, payload);
      } else {
        await createTableRecord("designation", payload);
      }

      // If any employee reporting manager was updated directly in the form, persist it
      if (formData.employeeManagers && Object.keys(formData.employeeManagers).length > 0) {
        for (const [empId, mgrName] of Object.entries(formData.employeeManagers)) {
          const emp = employeesList.find(e => String(e.id) === String(empId));
          const currentMgr = getEmployeeReportingManager(emp);
          if (emp && mgrName !== currentMgr) {
            await handleUpdateEmployeeReportingManager(empId, mgrName, null, true);
          }
        }
      }

      setShowAddModal(false);
      setSuccessToast(`Designation "${formData.desigName}" saved successfully!`);
      setTimeout(() => setSuccessToast(""), 4000);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      setFormErrors({ submit: err.message || "Failed to save designation record." });
    }
  };

  const handleToggleStatusConfirm = async () => {
    if (!statusConfirmRecord) return;
    const newStatus = statusConfirmRecord.status === "Active" ? "Inactive" : "Active";
    
    try {
      await updateTableRecord("designation", statusConfirmRecord.id, {
        ...statusConfirmRecord,
        status: newStatus
      });
      setStatusConfirmRecord(null);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      alert("Error toggling status: " + err.message);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingRecord) return;
    try {
      await deleteTableRecord("designation", deletingRecord.id);
      setDeletingRecord(null);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      alert("Error deleting record: " + err.message);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Header banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-5 rounded-2xl border border-slate-200/60 shadow-xs gap-4 font-sans">
        <div>
          <span className="text-[10px] text-indigo-600 block font-bold uppercase tracking-wider">Organization Setup &gt; Designation Master</span>
          <h2 className="text-lg font-black text-slate-900 mt-1">Designation Master</h2>
          <p className="text-xs text-slate-400 mt-0.5 font-medium">Manage organizational designations, job levels, grades, departments, and reporting relationships.</p>
        </div>
      </div>

      {/* 2. KPI Metrics cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Total Designations</span>
            <p className="text-2xl font-black text-slate-900 mt-1">{stats.total}</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <BriefcaseIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Active Designations</span>
            <p className="text-2xl font-black text-emerald-600 mt-1">{stats.active}</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircleIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Mapped Employees</span>
            <p className="text-2xl font-black text-indigo-600 mt-1">{stats.mapped}</p>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <UserGroupIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Covered Depts</span>
            <p className="text-2xl font-black text-purple-600 mt-1">{stats.deptsCount}</p>
          </div>
          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
            <UserGroupIcon className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2.5 View Mode Toggle Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <span className="text-[10px] text-indigo-600 block font-bold uppercase tracking-wider">Designation Workspace</span>
          <h2 className="text-base font-black text-slate-900 mt-0.5">
            {pageViewMode === "dashboard" ? "Designation Live Dashboard & Team Roster" : "Designation Master Directory"}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 font-medium">
            {pageViewMode === "dashboard"
              ? "Live designation-specific dashboard showing mapped employees, reporting lines, and job levels."
              : "Complete directory of organizational job titles, reporting hierarchies, and grades."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setPageViewMode("dashboard")}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                pageViewMode === "dashboard"
                  ? "bg-white text-indigo-600 shadow-2xs font-black"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              📊 Designation Dashboard
            </button>
            <button
              onClick={() => setPageViewMode("table")}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                pageViewMode === "table"
                  ? "bg-white text-indigo-600 shadow-2xs font-black"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              📋 Directory Table
            </button>
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md transition shrink-0 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Designation</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: DEDICATED IN-PAGE DESIGNATION DASHBOARD */}
      {pageViewMode === "dashboard" && activeDashboardDesig && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Designation Selector Header */}
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Active Designation</span>
                <span className="text-slate-300">•</span>
                <span className="font-mono px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-extrabold border border-indigo-200">
                  {activeDashboardDesig.desigCode}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold border border-slate-200">
                  {activeDashboardDesig.jobLevel}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {activeDashboardDesig.status}
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 mt-1">
                {activeDashboardDesig.desigName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Department: <strong>{activeDashboardDesig.department || "General"}</strong> • Reporting Line: <strong>{activeDashboardDesig.reportingTo || "Top Level Executive"}</strong>
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <label className="text-xs font-bold text-slate-600 shrink-0">Select Designation:</label>
              <select
                value={activeDashboardDesig.id || activeDashboardDesig.desigCode}
                onChange={(e) => setSelectedDashboardDesigId(e.target.value)}
                className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition cursor-pointer max-w-xs truncate"
              >
                {dataList.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.desigName} ({d.department || "General"})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4 Dedicated KPI Cards for this specific designation (100% Leveled Height & Layout) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Assigned Employees */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Employees</span>
                <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                  <UserGroupIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-2xl font-black text-indigo-600 leading-tight">
                  {dashboardDesigEmployees.length} Staff
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-emerald-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  <span>Holding this job title</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Roster</span>
              </div>
            </div>

            {/* Card 2: Job Level & Grade */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Job Level &amp; Grade</span>
                <span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
                  <ShieldCheckIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-2xl font-black text-slate-900 leading-tight">
                  {activeDashboardDesig.jobLevel || "L1"} • {activeDashboardDesig.grade || "G1"}
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-indigo-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                  <span>Hierarchical rank</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Band</span>
              </div>
            </div>

            {/* Card 3: Reporting Target */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Reporting Target</span>
                <span className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100">
                  <ArrowsRightLeftIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-base font-black text-slate-900 leading-tight truncate" title={activeDashboardDesig.reportingTo || "Top Level Executive"}>
                  {activeDashboardDesig.reportingTo || "Top Level Executive"}
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-purple-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                  <span>Supervising role</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Manager</span>
              </div>
            </div>

            {/* Card 4: Assigned Department */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[134px]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Assigned Department</span>
                <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                  <BuildingOfficeIcon className="w-4 h-4 stroke-[2]" />
                </span>
              </div>
              <div className="my-1">
                <div className="text-base font-black text-slate-900 leading-tight truncate" title={activeDashboardDesig.department || "General"}>
                  {activeDashboardDesig.department || "General"}
                </div>
              </div>
              <div className="text-[11px] font-semibold flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-blue-600 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                  <span>Functional domain</span>
                </span>
                <span className="text-[10px] font-bold text-slate-400">Unit</span>
              </div>
            </div>
          </div>

          {/* Top row: Reporting Hierarchy & Job Specification */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            {/* Reporting Hierarchy Callout */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3 flex flex-col justify-between h-full">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <ArrowsRightLeftIcon className="w-4 h-4 text-indigo-600" />
                  <span>Reporting Relationships &amp; Managers</span>
                </h3>
                <button
                  onClick={() => handleOpenManageEmployees(activeDashboardDesig)}
                  className="text-[11px] text-indigo-600 hover:text-indigo-800 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <PencilSquareIcon className="w-3.5 h-3.5" />
                  <span>Configure Managers</span>
                </button>
              </div>

              <div className="p-3 bg-indigo-50/70 border border-indigo-150 rounded-2xl space-y-2 text-xs">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 block">
                    Designation Reports To:
                  </span>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {activeDashboardDesig.reportingTo ? (
                      <span className="text-indigo-950 font-black">{activeDashboardDesig.reportingTo}</span>
                    ) : (
                      <span className="text-slate-500 italic">No parent designation (Executive Level)</span>
                    )}
                  </p>
                </div>
                {activeDashboardDesig.reportingTo && (
                  <p className="text-[11px] text-indigo-700 font-semibold">
                    ⭐ Recommended managers hold the <strong>"{activeDashboardDesig.reportingTo}"</strong> title.
                  </p>
                )}
              </div>

              {/* Quick status of employees holding this title */}
              <div className="text-xs space-y-2">
                <span className="font-bold text-slate-700 block">Manager Assignment Status:</span>
                {dashboardDesigEmployees.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No employees assigned to this designation yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {dashboardDesigEmployees.map(emp => {
                      const mgr = getEmployeeReportingManager(emp);
                      return (
                        <div key={emp.id} className="flex items-center justify-between p-2 bg-slate-50 rounded-xl border border-slate-200/60 text-xs">
                          <span className="font-bold text-slate-900">{getEmployeeName(emp)}</span>
                          {mgr ? (
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold">
                              ✓ Mgr: {mgr}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[10px] font-bold">
                              ⚠️ No Manager
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Job Specification & Requirements */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3 flex flex-col justify-between h-full">
              <div className="border-b border-slate-100 pb-2.5">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <BriefcaseIcon className="w-4 h-4 text-blue-600" />
                  <span>Role Specifications &amp; Requirements</span>
                </h3>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-medium">Job Category</span>
                  <span className="font-bold text-slate-900">{activeDashboardDesig.jobCategory || "Technical"}</span>
                </div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-medium">Employment Type</span>
                  <span className="font-bold text-slate-900">{activeDashboardDesig.employmentType || "Full Time"}</span>
                </div>
                <div className="flex justify-between p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-medium">Experience Expectation</span>
                  <span className="font-bold text-slate-900">{activeDashboardDesig.minExperience || "0"} - {activeDashboardDesig.maxExperience || "Any"} Years</span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl">
                  <span className="text-slate-500 font-medium block mb-0.5">Role Description:</span>
                  <p className="text-slate-700 italic">
                    {activeDashboardDesig.description || "Core organizational job title with operational and team responsibilities."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Row: Staff Roster Table for this Designation */}
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <UserGroupIcon className="w-4 h-4 text-emerald-600" />
                  <span>
                    Staff Holding "{activeDashboardDesig.desigName}" ({dashboardDesigEmployees.length} Staff)
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Employees directly mapped to this designation.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search staff by name / code..."
                  value={dashboardDesigRosterSearch}
                  onChange={(e) => setDashboardDesigRosterSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {filteredDashboardDesigRoster.length === 0 ? (
              <div className="text-center py-10 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-6">
                <UserGroupIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500 font-semibold">No employees currently hold "{activeDashboardDesig.desigName}".</p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-100">
                <table className="min-w-full divide-y divide-slate-150 text-left">
                  <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Emp Code</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Reporting Manager</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700 bg-white">
                    {filteredDashboardDesigRoster.map((emp) => {
                      const name = getEmployeeName(emp);
                      const code = getEmployeeCode(emp);
                      const mgr = getEmployeeReportingManager(emp);
                      const dept = getEmployeeDepartment(emp) || activeDashboardDesig.department || "General";
                      const status = emp.status || emp.employeeStatus || "Active";

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/50 transition">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center shrink-0">
                                {name.charAt(0).toUpperCase()}
                              </div>
                              <span className="font-bold text-slate-900">{name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-500 font-bold">{code}</td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px] border border-slate-200">
                              {dept}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {mgr ? (
                              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold">
                                ✓ {mgr}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[10px] font-bold">
                                ⚠️ No Manager
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => handleOpenManageEmployees(activeDashboardDesig)}
                              className="px-2.5 py-1 rounded-lg border border-indigo-200 text-indigo-600 hover:bg-indigo-50 text-[10px] font-bold transition cursor-pointer"
                            >
                              Assign Manager
                            </button>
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
      {/* 3. Search & Filter Bar Console */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
        <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
          <FunnelIcon className="h-4 w-4 text-slate-400" />
          Filter Configuration
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pt-1">
          {/* Text Search */}
          <div className="space-y-1.5 md:col-span-1">
            <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wider">Search Designation</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MagnifyingGlassIcon className="h-4 w-4 text-slate-400" />
              </span>
              <input 
                type="text"
                placeholder="Search by code / title..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Filter Department */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wider">Department</label>
            <select
              value={filterDept}
              onChange={(e) => {
                setFilterDept(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {departmentsList.map(d => (
                <option key={d.id} value={d.id}>{d.deptName || d.dept_name || d.name || d.departmentName || d.department}</option>
              ))}
            </select>
          </div>

          {/* Filter Job Level */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wider">Job Level</label>
            <select
              value={filterLevel}
              onChange={(e) => {
                setFilterLevel(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Job Levels</option>
              {JOB_LEVELS.map(l => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>
          </div>

          {/* Filter Grade */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wider">Grade</label>
            <select
              value={filterGrade}
              onChange={(e) => {
                setFilterGrade(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Grades</option>
              {GRADES.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          {/* Filter Status */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wider">Status</label>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Designation Table Board */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs space-y-4">
        
        {/* Table Title */}
        <div className="flex border-b pb-4 items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <span>📋</span> Designation Master Table
          </h3>
          <span className="text-[11px] font-bold text-slate-400">Total matched: {filteredRecords.length} records</span>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto rounded-2xl border border-slate-100">
          <table className="min-w-full divide-y divide-slate-150 text-left">
            <thead className="bg-slate-50 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-6 py-4 w-12 text-center">S.No</th>
                <th scope="col" className="px-6 py-4">Designation Code</th>
                <th scope="col" className="px-6 py-4">Designation Name</th>
                <th scope="col" className="px-6 py-4">Department</th>
                <th scope="col" className="px-6 py-4 text-center">Job Level</th>
                <th scope="col" className="px-6 py-4 text-center">Grade</th>
                <th scope="col" className="px-6 py-4">Reporting To</th>
                <th scope="col" className="px-6 py-4 text-center">Employees</th>
                <th scope="col" className="px-6 py-4 text-center">Status</th>
                <th scope="col" className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-semibold text-slate-700 bg-white">
              {paginatedRecords.map((item, index) => (
                <tr key={item.id} className="hover:bg-slate-50/40 transition">
                  <td className="px-6 py-4 text-center font-mono font-bold text-slate-400">
                    {(currentPage - 1) * itemsPerPage + index + 1}
                  </td>
                  <td className="px-6 py-4 font-mono font-bold text-slate-500">{item.desigCode}</td>
                  <td className="px-6 py-4 font-bold text-slate-900">{item.desigName}</td>
                  <td className="px-6 py-4">{item.department}</td>
                  <td className="px-6 py-4 text-center">
                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 font-extrabold rounded-md text-[10px]">
                      {item.jobLevel}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center font-mono">{item.grade}</td>
                  <td className="px-6 py-4">
                    <div className="text-slate-850 font-bold">{item.reportingTo || "--"}</div>
                    {(() => {
                      const mapped = getMappedEmployees(item);
                      const managers = Array.from(new Set(mapped.map(e => getEmployeeReportingManager(e)).filter(Boolean)));
                      if (managers.length > 0) {
                        return (
                          <div className="text-[10px] text-indigo-600 font-semibold mt-0.5 flex items-center gap-1" title={`Assigned Reporting Manager: ${managers.join(", ")}`}>
                            <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">Mgr:</span>
                            <span className="truncate max-w-[130px]">{managers.join(", ")}</span>
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <button
                      onClick={() => handleOpenManageEmployees(item)}
                      className="group inline-flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black rounded-lg border border-indigo-200 shadow-2xs transition-all hover:scale-105 cursor-pointer text-xs"
                      title={`Click to view employees & assign reporting manager for ${item.desigName}`}
                    >
                      <UserGroupIcon className="w-3.5 h-3.5 text-indigo-500 group-hover:text-indigo-700" />
                      <span>{item.assignedEmployeesCount}</span>
                    </button>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <button
                      onClick={() => setStatusConfirmRecord(item)}
                      className={`px-2.5 py-1 rounded-full text-[9px] font-black border uppercase tracking-wider transition ${
                        item.status === "Active"
                          ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100"
                          : "bg-slate-100 text-slate-650 border-slate-300 hover:bg-slate-200"
                      }`}
                    >
                      {item.status}
                    </button>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleOpenManageEmployees(item)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition"
                        title="Manage Employees & Reporting Manager"
                      >
                        <UserGroupIcon className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setViewingRecord(item)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 transition"
                        title="View Details"
                      >
                        <EyeIcon className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleOpenEdit(item)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition"
                        title="Edit Designation"
                      >
                        <PencilSquareIcon className="h-4 w-4" />
                      </button>
                      {item.assignedEmployeesCount === 0 && (
                        <button
                          onClick={() => setDeletingRecord(item)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                          title="Delete Designation"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-slate-400 font-medium">
                    No designation records matched the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Pagination */}
        {filteredRecords.length > 0 && (
          <div className="flex flex-col sm:flex-row justify-between items-center bg-white py-3 gap-4 border-t border-slate-100">
            <span className="text-xs text-slate-500 font-semibold">
              Showing <strong className="text-slate-800">{(currentPage - 1) * itemsPerPage + 1}</strong> to{" "}
              <strong className="text-slate-800">
                {Math.min(currentPage * itemsPerPage, filteredRecords.length)}
              </strong>{" "}
              of <strong className="text-slate-800">{filteredRecords.length}</strong> entries
            </span>
            <div className="flex gap-1.5">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-650 hover:bg-slate-50 disabled:opacity-50 disabled:hover:bg-transparent transition"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentPage(idx + 1)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-black border transition ${
                    currentPage === idx + 1
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                      : "border-slate-200 text-slate-650 hover:bg-slate-50"
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-[11px] font-bold text-slate-650 hover:bg-slate-50 disabled:opacity-50 disabled:hover:bg-transparent transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      </div>
      )}

      {/* 5. Add / Edit Modal Drawer */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200 overflow-y-auto max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {editingRecord ? "Edit Designation Record" : "Add New Designation Master"}
                </h3>
                <p className="text-[10px] text-slate-400 font-extrabold uppercase mt-0.5 tracking-wider">Configure job structure parameters</p>
              </div>
              <button onClick={() => setShowAddModal(false)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Error Message banner */}
            {formErrors.submit && (
              <div className="bg-rose-50 border border-rose-100 text-rose-700 text-xs p-3.5 rounded-xl font-bold">
                ⚠️ {formErrors.submit}
              </div>
            )}

            {/* Form Fields */}
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Code */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Designation Code <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    value={formData.desigCode}
                    onChange={(e) => setFormData({ ...formData, desigCode: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                  />
                  {formErrors.desigCode && <p className="text-[10px] text-rose-500 mt-1 font-bold">{formErrors.desigCode}</p>}
                </div>
                {/* Name */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Designation Name <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Senior Software Engineer"
                    value={formData.desigName}
                    onChange={(e) => setFormData({ ...formData, desigName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                  />
                  {formErrors.desigName && <p className="text-[10px] text-rose-500 mt-1 font-bold">{formErrors.desigName}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Department Dropdown */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Department <span className="text-rose-500">*</span></label>
                  <select
                    required
                    value={formData.departmentId}
                    onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="">Select Department</option>
                    {departmentsList.map(d => (
                      <option key={d.id} value={d.id}>{d.deptName || d.dept_name || d.name || d.departmentName || d.department}</option>
                    ))}
                  </select>
                  {formErrors.departmentId && <p className="text-[10px] text-rose-500 mt-1 font-bold">{formErrors.departmentId}</p>}
                </div>
                {/* Job Level */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Job Level <span className="text-rose-500">*</span></label>
                  <select
                    required
                    value={formData.jobLevel}
                    onChange={(e) => setFormData({ ...formData, jobLevel: e.target.value, reportingTo: "" })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                  >
                    {JOB_LEVELS.map(l => (
                      <option key={l.id} value={l.id}>{l.label}</option>
                    ))}
                  </select>
                  {formErrors.jobLevel && <p className="text-[10px] text-rose-500 mt-1 font-bold">{formErrors.jobLevel}</p>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Grade */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Grade</label>
                  <select
                    value={formData.grade}
                    onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                  >
                    {GRADES.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                {/* Reporting To */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Reporting To</label>
                  <select
                    value={formData.reportingTo}
                    onChange={(e) => setFormData({ ...formData, reportingTo: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="">None (Reporting Manager / Executive)</option>
                    {validReportingOptions.map(o => (
                      <option key={o.id} value={o.desigName}>{o.desigName} ({o.desigCode} - {o.jobLevel})</option>
                    ))}
                  </select>
                  {formErrors.reportingTo && <p className="text-[10px] text-rose-550 mt-1 font-semibold">{formErrors.reportingTo}</p>}
                </div>
              </div>

              {/* Mapped Employee(s) Reporting Manager Section in Form */}
              {editingRecord && (() => {
                const mapped = getMappedEmployees(editingRecord);
                if (mapped.length === 0) return null;
                const managers = getAvailableManagers(null, { ...editingRecord, reportingTo: formData.reportingTo });
                return (
                  <div className="bg-indigo-50/70 border border-indigo-150 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <UserGroupIcon className="w-4 h-4 text-indigo-600" />
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                          Mapped Employee(s) Reporting Manager
                        </h4>
                      </div>
                      <span className="text-[10px] font-black text-indigo-700 bg-white px-2 py-0.5 rounded-full border border-indigo-200">
                        {mapped.length} Employee{mapped.length > 1 ? "s" : ""}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Configure or update the reporting manager for particular employees under this designation:
                    </p>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {mapped.map(emp => {
                        const currentVal = formData.employeeManagers?.[emp.id] ?? getEmployeeReportingManager(emp);
                        return (
                          <div key={emp.id} className="bg-white p-3 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
                            <div>
                              <div className="text-xs font-extrabold text-slate-900">{getEmployeeName(emp)}</div>
                              <div className="text-[10px] text-slate-450 font-mono">{getEmployeeCode(emp)} • {getEmployeeDepartment(emp) || "General"}</div>
                            </div>
                            <div className="w-full sm:w-60">
                              <select
                                value={currentVal}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setFormData(prev => ({
                                    ...prev,
                                    employeeManagers: {
                                      ...prev.employeeManagers,
                                      [emp.id]: val
                                    }
                                  }));
                                }}
                                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                              >
                                <option value="">-- No Reporting Manager --</option>
                                {managers.some(m => m.isRecommended) && (
                                  <optgroup label={`⭐ Recommended (${formData.reportingTo}):`}>
                                    {managers.filter(m => m.isRecommended).map(m => (
                                      <option key={m.id} value={m.name}>
                                        {m.name} ({m.designation || m.code})
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                <optgroup label="All Active Employees &amp; Managers:">
                                  {managers.filter(m => !m.isRecommended).map(m => (
                                    <option key={m.id} value={m.name}>
                                      {m.name} {m.designation ? `(${m.designation})` : ""}
                                    </option>
                                  ))}
                                </optgroup>
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-4">
                {/* Min Experience */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Minimum Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={formData.minExperience}
                    onChange={(e) => setFormData({ ...formData, minExperience: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                  />
                </div>
                {/* Max Experience */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Maximum Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="15"
                    value={formData.maxExperience}
                    onChange={(e) => setFormData({ ...formData, maxExperience: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Job Category */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Job Category</label>
                  <select
                    value={formData.jobCategory}
                    onChange={(e) => setFormData({ ...formData, jobCategory: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                  >
                    {JOB_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                {/* Employment Type */}
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Employment Type</label>
                  <select
                    value={formData.employmentType}
                    onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                  >
                    {EMPLOYMENT_TYPES.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Description / Key Responsibilities</label>
                <textarea
                  rows="3"
                  placeholder="Describe the job roles, activities, and operational key responsibilities..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white leading-relaxed"
                ></textarea>
              </div>

              {/* Status */}
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Status</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 bg-slate-50 focus:ring-1 focus:ring-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              {/* Form Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-black border rounded-xl hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 shadow-md transition rounded-xl"
                >
                  {editingRecord ? "Save Changes" : "Create Designation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. View Details Modal Popup */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-150 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col transform transition-all animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-150 flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] font-black text-slate-400 uppercase tracking-wider">Designation Master Ledger</span>
                <h4 className="text-sm font-black text-slate-900 mt-0.5">{viewingRecord.desigName} ({viewingRecord.desigCode})</h4>
              </div>
              <button 
                onClick={() => setViewingRecord(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-750 transition"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
              <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Designation Code</span>
                  <p className="font-mono font-bold text-slate-800 text-sm">{viewingRecord.desigCode}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Designation Name</span>
                  <p className="font-black text-slate-800 text-sm">{viewingRecord.desigName}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Department</span>
                  <p className="text-slate-700 font-bold">{viewingRecord.department}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Job Level</span>
                  <p className="text-slate-750 font-bold">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded border border-slate-200 text-[10px] font-extrabold">
                      {viewingRecord.jobLevel} - {JOB_LEVELS.find(l => l.id === viewingRecord.jobLevel)?.label?.split(" – ")?.[1] || ""}
                    </span>
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Grade Level</span>
                  <p className="text-slate-700 font-bold font-mono">{viewingRecord.grade}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Reporting To</span>
                  <p className="text-slate-700 font-bold">{viewingRecord.reportingTo || "--"}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Experience Range</span>
                  <p className="text-slate-700 font-bold">
                    {viewingRecord.minExperience || "0"} - {viewingRecord.maxExperience || "Any"} Years
                  </p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Job Category</span>
                  <p className="text-slate-700 font-bold">{viewingRecord.jobCategory || "--"}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Employment Type</span>
                  <p className="text-slate-700 font-bold">{viewingRecord.employmentType || "--"}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Mapped Staff Count</span>
                  <p className="text-indigo-600 font-black text-sm">{viewingRecord.assignedEmployeesCount} Employees</p>
                </div>

                <div className="col-span-2 space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 tracking-widest uppercase">Job Description / Responsibilities</span>
                  <p className="font-medium text-slate-650 bg-slate-50 border border-slate-100 p-3 rounded-xl mt-1 leading-relaxed">
                    {viewingRecord.description || "No description provided."}
                  </p>
                </div>

                <div className="col-span-2 space-y-0.5">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Status</span>
                  <div className="mt-1">
                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black border uppercase tracking-wider ${
                      viewingRecord.status === "Active"
                        ? "bg-green-50 text-green-700 border-green-200"
                        : "bg-slate-50 text-slate-650 border-slate-200"
                    }`}>
                      {viewingRecord.status}
                    </span>
                  </div>
                </div>

                {/* Mapped Employees & Reporting Structure in View Details */}
                <div className="col-span-2 space-y-2 pt-3 border-t border-slate-150">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                      <UserGroupIcon className="w-3.5 h-3.5 text-indigo-600" />
                      Mapped Employees &amp; Reporting Structure
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const target = viewingRecord;
                        setViewingRecord(null);
                        handleOpenManageEmployees(target);
                      }}
                      className="text-[11px] font-black text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-150"
                    >
                      <PencilSquareIcon className="w-3.5 h-3.5" />
                      <span>Manage Managers</span>
                    </button>
                  </div>
                  {(() => {
                    const mapped = getMappedEmployees(viewingRecord);
                    if (mapped.length === 0) {
                      return <p className="text-xs text-slate-400 italic py-1">No employees assigned to this designation.</p>;
                    }
                    return (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {mapped.map(emp => {
                          const mgr = getEmployeeReportingManager(emp);
                          return (
                            <div key={emp.id} className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between shadow-2xs">
                              <div>
                                <span className="font-extrabold text-slate-900 text-xs">{getEmployeeName(emp)}</span>
                                <span className="text-[10px] text-slate-450 font-mono ml-2">({getEmployeeCode(emp)})</span>
                              </div>
                              <div>
                                {mgr ? (
                                  <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-black flex items-center gap-1">
                                    <CheckIcon className="w-3 h-3 text-emerald-600" />
                                    <span>Mgr: {mgr}</span>
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-md text-[10px] font-black">
                                    ⚠️ No Manager
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-150 flex justify-end">
              <button
                onClick={() => setViewingRecord(null)}
                className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-black transition cursor-pointer"
              >
                Close details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6.5 Dedicated Mapped Employees & Reporting Manager Modal */}
      {managingEmployeesRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200 overflow-y-auto max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-150 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-md text-[10px] font-black border border-indigo-200">
                    {managingEmployeesRecord.desigCode}
                  </span>
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[10px] font-extrabold border border-slate-200">
                    {managingEmployeesRecord.jobLevel}
                  </span>
                  {managingEmployeesRecord.department && (
                    <span className="text-[11px] font-bold text-slate-400">
                      • {managingEmployeesRecord.department}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <UserGroupIcon className="w-5 h-5 text-indigo-600" />
                  <span>Mapped Employees &amp; Reporting Manager</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Configure reporting managers for particular employees holding{" "}
                  <strong className="text-slate-800">{managingEmployeesRecord.desigName}</strong>
                </p>
              </div>
              <button
                onClick={() => setManagingEmployeesRecord(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Reporting Context Callout */}
            <div className="bg-indigo-50/70 border border-indigo-150 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 block">
                  Designation Reporting Target
                </span>
                <p className="text-xs font-bold text-slate-800 mt-0.5">
                  {managingEmployeesRecord.reportingTo ? (
                    <>
                      Reports to Designation: <strong className="text-indigo-900 font-black">{managingEmployeesRecord.reportingTo}</strong>
                    </>
                  ) : (
                    <span className="text-slate-500 italic">No parent designation (Top Level Executive)</span>
                  )}
                </p>
              </div>
              {managingEmployeesRecord.reportingTo && (
                <div className="text-[11px] text-indigo-700 bg-white px-3 py-1.5 rounded-xl border border-indigo-200 font-bold shadow-2xs">
                  ⭐ Recommended: Employees holding "{managingEmployeesRecord.reportingTo}"
                </div>
              )}
            </div>

            {/* Mapped Employees List */}
            {(() => {
              const mapped = getMappedEmployees(managingEmployeesRecord);
              if (mapped.length === 0) {
                return (
                  <div className="py-12 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-6">
                    <UserGroupIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <h4 className="text-xs font-bold text-slate-800">No Employees Currently Mapped</h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      There are no active employees assigned to "{managingEmployeesRecord.desigName}". Once employees are assigned to this designation in Employee Profile, you can configure their reporting manager here.
                    </p>
                  </div>
                );
              }

              const allManagers = getAvailableManagers(null, managingEmployeesRecord);

              return (
                <div className="space-y-4">
                  {/* Bulk toolbar if > 1 employees */}
                  {mapped.length > 1 && (
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs font-bold text-slate-700">
                        ⚡ Quick Apply to All {mapped.length} Employees:
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={bulkManagerSelection}
                          onChange={(e) => setBulkManagerSelection(e.target.value)}
                          className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold bg-white text-slate-800 focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="">-- Choose Manager --</option>
                          <option value="">None / Unassigned</option>
                          {allManagers.some(m => m.isRecommended) && (
                            <optgroup label={`⭐ Recommended (${managingEmployeesRecord.reportingTo}):`}>
                              {allManagers.filter(m => m.isRecommended).map(m => (
                                <option key={m.id} value={m.name}>{m.name} ({m.designation || m.code})</option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="All Available Employees:">
                            {allManagers.filter(m => !m.isRecommended).map(m => (
                              <option key={m.id} value={m.name}>{m.name} {m.designation ? `(${m.designation})` : ""}</option>
                            ))}
                          </optgroup>
                        </select>
                        <button
                          disabled={!bulkManagerSelection || updatingEmpId === "bulk"}
                          onClick={() => handleBulkApplyReportingManager(bulkManagerSelection)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-black shadow-xs transition cursor-pointer"
                        >
                          {updatingEmpId === "bulk" ? "Applying..." : "Apply to All"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* List of Particular Employees */}
                  <div className="space-y-3">
                    {mapped.map(emp => {
                      const empMgr = empManagerSelections[emp.id] ?? getEmployeeReportingManager(emp);
                      const isSaving = updatingEmpId === emp.id;
                      const hasChanged = empMgr !== getEmployeeReportingManager(emp);
                      const currentMgr = getEmployeeReportingManager(emp);

                      return (
                        <div
                          key={emp.id}
                          className="bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-4 shadow-2xs transition-all space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            {/* Employee Identity */}
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-sm shrink-0">
                                {getEmployeeName(emp).substring(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <h4 className="text-xs font-black text-slate-900">{getEmployeeName(emp)}</h4>
                                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-450 font-medium">
                                  <span className="font-mono font-bold text-slate-500">{getEmployeeCode(emp)}</span>
                                  <span>•</span>
                                  <span>{getEmployeeDepartment(emp) || managingEmployeesRecord.department || "General"}</span>
                                </div>
                              </div>
                            </div>

                            {/* Current Manager Badge */}
                            <div>
                              {currentMgr ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-black">
                                  <CheckIcon className="w-3 h-3 text-emerald-600" />
                                  <span>Reports to: {currentMgr}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-[10px] font-black">
                                  <span>⚠️ No Manager Assigned</span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Reporting Manager Assignment Field */}
                          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                            <div className="flex-1">
                              <label className="block text-[10px] font-extrabold text-slate-450 uppercase tracking-wider mb-1">
                                Assign Reporting Manager for this Employee
                              </label>
                              <select
                                value={empMgr}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEmpManagerSelections(prev => ({
                                    ...prev,
                                    [emp.id]: val
                                  }));
                                }}
                                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 bg-slate-50 focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                              >
                                <option value="">-- None / Unassigned --</option>
                                {allManagers.some(m => m.isRecommended) && (
                                  <optgroup label={`⭐ Recommended Managers (Matches ${managingEmployeesRecord.reportingTo}):`}>
                                    {allManagers.filter(m => m.isRecommended).map(m => (
                                      <option key={m.id} value={m.name}>
                                        {m.name} ({m.designation || m.code})
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                <optgroup label="All Organizational Employees &amp; Managers:">
                                  {allManagers.filter(m => !m.isRecommended).map(m => (
                                    <option key={m.id} value={m.name}>
                                      {m.name} {m.designation ? `(${m.designation})` : ""} • {m.code}
                                    </option>
                                  ))}
                                </optgroup>
                              </select>
                            </div>

                            <div className="self-end sm:self-auto sm:pt-4">
                              <button
                                disabled={isSaving || !hasChanged}
                                onClick={() => handleUpdateEmployeeReportingManager(emp.id, empMgr)}
                                className={`px-4 py-2 rounded-xl text-xs font-black shadow-xs transition flex items-center gap-1.5 ${
                                  hasChanged
                                    ? "bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                                    : "bg-slate-100 text-slate-400 cursor-not-allowed"
                                }`}
                              >
                                {isSaving ? (
                                  <>
                                    <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                                    <span>Saving...</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckIcon className="w-3.5 h-3.5" />
                                    <span>{hasChanged ? "Save Manager" : "Saved"}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Modal Footer */}
            <div className="pt-4 border-t border-slate-150 flex justify-end">
              <button
                onClick={() => setManagingEmployeesRecord(null)}
                className="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-xs font-black transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Success Toast Notification */}
      {successToast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-top-2 duration-200">
          <CheckCircleIcon className="w-5 h-5 text-emerald-200 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* 7. Status Confirmation Modal (Deactivate/Activate) */}
      {statusConfirmRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <ExclamationTriangleIcon className="w-6 h-6 animate-bounce" />
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {statusConfirmRecord.status === "Active" ? "Deactivate Designation?" : "Activate Designation?"}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to change the status of <strong>{statusConfirmRecord.desigName}</strong> to{" "}
              <span className="font-extrabold text-slate-700">
                {statusConfirmRecord.status === "Active" ? "Inactive" : "Active"}
              </span>?
              {statusConfirmRecord.status === "Active" && statusConfirmRecord.assignedEmployeesCount > 0 && (
                <span className="block mt-2 text-rose-500 font-bold">
                  ⚠️ Note: There are {statusConfirmRecord.assignedEmployeesCount} employee(s) currently assigned to this designation. They will retain it historically.
                </span>
              )}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setStatusConfirmRecord(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={handleToggleStatusConfirm}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Delete Confirmation Modal */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <TrashIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Delete Designation permanently?</h3>
            <p className="text-xs text-slate-500">
              Are you sure you want to delete <strong>{deletingRecord.desigName}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setDeletingRecord(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="px-5 py-2 bg-rose-650 hover:bg-rose-750 text-white rounded-xl text-xs font-bold shadow-md"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Designation;
