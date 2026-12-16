import React, { useState, useEffect, useMemo } from "react";
import {
  UserGroupIcon,
  UserPlusIcon,
  UserIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ArrowDownTrayIcon,
  EyeIcon,
  PencilSquareIcon,
  CheckCircleIcon,
  XCircleIcon,
  BuildingOffice2Icon,
  EnvelopeIcon,
  PhoneIcon,
  ArrowPathIcon,
  IdentificationIcon,
  CreditCardIcon,
  CalendarDaysIcon,
  BriefcaseIcon,
  ClockIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  DocumentTextIcon,
  PlusIcon,
  SparklesIcon,
  MapPinIcon,
  AcademicCapIcon,
  ShieldCheckIcon
} from "@heroicons/react/24/outline";
import {
  fetchHrEmployees,
  createHrEmployee,
  updateHrEmployee,
  fetchHrEmployeeDetails,
  fetchHrBankDetails,
  verifyHrBankDetails,
  getTableData
} from "../../services/hrApi";
import { useAuth } from "../../auth/AuthProvider";

export default function HrEmployeeModule({ subTab, onNavigate, onShowToast }) {
  const { user } = useAuth();
  const userRole = String(
    typeof user?.role === "object"
      ? (user.role.name || user.role.roleName || "")
      : (user?.role || "")
  ).trim();
  const userDept = String(user?.department || user?.departmentName || user?.employee?.department || "").trim();
  const isCompanyWide = ["SuperAdmin", "Admin", "HRAdmin"].includes(userRole);
  const scopedDepartment =
    !isCompanyWide && userDept && !["all", "administration", "general"].includes(userDept.toLowerCase())
      ? userDept
      : "";
  // Normalize subTab to one of the 5 vertical subpoints
  const getInitialView = (tab) => {
    switch (tab) {
      case "create-employee":
      case "onboarding":
        return "create-employee";
      case "directory":
        return "directory";
      case "bank-details":
        return "bank-details";
      case "employee-details":
        return "employee-details";
      case "all-employees":
      default:
        return "all-employees";
    }
  };

  const [currentView, setCurrentView] = useState(() => getInitialView(subTab));
  const [allDocuments, setAllDocuments] = useState([]);
  const [selectedEmployeeForDocs, setSelectedEmployeeForDocs] = useState(null);

  useEffect(() => {
    if (subTab) {
      setCurrentView(getInitialView(subTab));
    }
  }, [subTab]);

  const handleViewChange = (newView) => {
    setCurrentView(newView);
    onNavigate?.(newView);
  };

  // Employee list state
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [rosterLayout, setRosterLayout] = useState("table"); // "table" | "department"
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Selected employee for view/edit modal & details view
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [detailsReturnView, setDetailsReturnView] = useState("directory");

  // Bank details list state
  const [banks, setBanks] = useState([]);
  const [bankSearch, setBankSearch] = useState("");
  const [bankStatusFilter, setBankStatusFilter] = useState("ALL");
  const [selectedBank, setSelectedBank] = useState(null);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [verifyAction, setVerifyAction] = useState("Verified");
  const [verifyRemarks, setVerifyRemarks] = useState("");

  // Create Employee Form State
  const [formData, setFormData] = useState({
    // Personal
    employeeName: "",
    photo: "",
    dateOfBirth: "",
    gender: "Male",
    mobileNumber: "",
    email: "",
    emergencyContact: "",
    // Employment
    employeeCode: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
    company: "NIB Insurance",
    branch: "Headquarters",
    department: "Operations",
    designation: "Executive",
    employeeType: "Full-Time",
    dateOfJoining: new Date().toISOString().split("T")[0],
    reportingManager: "",
    shift: "General Shift",
    employeeStatus: "Active",
    basicSalary: "",
    grossSalary: "",
    // Address
    currentAddress: "",
    permanentAddress: "",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400001",
    // Bank
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branchName: "",
    accountType: "Savings",
    // Additional
    highestDegree: "",
    prevCompany: "",
    remarks: ""
  });
  const [submitting, setSubmitting] = useState(false);

  // Load Master Employee Roster (kept unfiltered locally so KPIs & department pills stay accurate)
  const loadEmployees = async () => {
    try {
      setLoading(true);
      const [res, docsRes] = await Promise.all([
        fetchHrEmployees({ limit: 500 }),
        getTableData("documents", true, "ALL").catch(() => [])
      ]);
      if (res?.success) {
        const list = res.data || [];
        setEmployees(
          scopedDepartment
            ? list.filter((e) => String(e.department || "").trim().toLowerCase() === scopedDepartment.toLowerCase())
            : list
        );
      }
      setAllDocuments(Array.isArray(docsRes) ? docsRes : (docsRes?.data || []));
    } catch (err) {
      onShowToast?.(err.message || "Failed to load employees.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Load Bank Details
  const loadBanks = async () => {
    try {
      setLoading(true);
      const res = await fetchHrBankDetails({ search: bankSearch, status: bankStatusFilter });
      if (res?.success) {
        setBanks(res.data || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load bank details.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentView === "bank-details") {
      loadBanks();
    } else if (employees.length === 0) {
      loadEmployees();
    }
  }, [currentView, bankStatusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, deptFilter, statusFilter, rosterLayout]);

  // Initial load
  useEffect(() => {
    loadBanks();
    loadEmployees();
  }, []);

  // Auto-select saved or first employee if on details view
  useEffect(() => {
    if (currentView === "employee-details" && employees.length > 0) {
      const savedId = sessionStorage.getItem("hr_selected_employee_id");
      if (!selectedEmployee) {
        const matched = savedId ? employees.find((e) => String(e.id) === String(savedId)) : null;
        setSelectedEmployee(matched || employees[0]);
      } else {
        const refreshed = employees.find((e) => String(e.id) === String(selectedEmployee.id));
        if (refreshed && refreshed !== selectedEmployee) {
          setSelectedEmployee(refreshed);
        }
      }
      const savedReturn = sessionStorage.getItem("hr_details_return_view");
      if (savedReturn) setDetailsReturnView(savedReturn);
    }
  }, [currentView, employees]);

  // Handle Form Input Change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "employeeName" && !prev.accountHolderName ? { accountHolderName: value } : {})
    }));
  };

  // Submit Create Employee Form
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!formData.employeeName || !formData.email || !formData.mobileNumber) {
      onShowToast?.("Employee Name, Email, and Mobile Number are required.", "error");
      return;
    }

    try {
      setSubmitting(true);
      const res = await createHrEmployee(formData);
      if (res?.success) {
        onShowToast?.("Employee created and enrolled in database successfully!", "success");
        setFormData((prev) => ({
          ...prev,
          employeeName: "",
          email: "",
          mobileNumber: "",
          employeeCode: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
          accountNumber: "",
          ifscCode: ""
        }));
        handleViewChange("all-employees");
        loadEmployees();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to create employee.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const formatJoinDate = (val) => (val ? String(val).slice(0, 10) : "—");

  // View Employee Details (unwrap { employee, bank, assets, ... } payload cleanly)
  const handleViewEmployee = async (emp) => {
    try {
      const res = await fetchHrEmployeeDetails(emp.id || emp.employeeCode);
      const detail = res?.success ? (res.data?.employee || res.data) : emp;
      setSelectedEmployee(detail || emp);
      setIsViewModalOpen(true);
    } catch (e) {
      setSelectedEmployee(emp);
      setIsViewModalOpen(true);
    }
  };

  // Open Edit Modal prefilled from existing employee record
  const openEditEmployee = (emp) => {
    setEditForm({
      id: emp.id,
      employee_name: emp.employee_name || emp.employeeName || "",
      employeeCode: emp.employeeCode || emp.employeeId || "",
      email: emp.email || emp.officialEmail || "",
      mobileNumber: emp.mobileNumber || "",
      department: emp.department || "Operations",
      designation: emp.designation || "",
      branch: emp.branch || emp.branchName || "NIB Corporate Headquarters",
      shift: emp.shift || "General Shift",
      dateOfJoining: emp.dateOfJoining ? String(emp.dateOfJoining).slice(0, 10) : "",
      employeeStatus: emp.employeeStatus || emp.status || "Active",
      reportingManager: emp.reportingManager || "",
      employeeType: emp.employeeType || "Full-Time",
      basicSalary: emp.basicSalary ?? "",
      grossSalary: emp.grossSalary ?? ""
    });
    setIsViewModalOpen(false);
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editForm?.id) return;
    if (!editForm.employee_name.trim() || !editForm.email.trim()) {
      onShowToast?.("Employee name and email are required.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const payload = {
        ...editForm,
        employee_name: editForm.employee_name.trim(),
        employeeName: editForm.employee_name.trim(),
        email: editForm.email.trim(),
        status: editForm.employeeStatus,
        branchName: editForm.branch
      };
      delete payload.id;
      const res = await updateHrEmployee(editForm.id, payload);
      if (res?.success) {
        onShowToast?.(`Updated ${editForm.employee_name} successfully!`, "success");
        setIsEditModalOpen(false);
        if (selectedEmployee?.id === editForm.id && res.data) {
          setSelectedEmployee(res.data);
        }
        await loadEmployees();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to update employee details.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Full Details Page
  const handleOpenFullDetails = (emp, returnTo = currentView) => {
    const retView = returnTo === "directory" ? "directory" : "all-employees";
    if (emp?.id) {
      sessionStorage.setItem("hr_selected_employee_id", String(emp.id));
    }
    sessionStorage.setItem("hr_details_return_view", retView);
    setSelectedEmployee(emp);
    setDetailsReturnView(retView);
    handleViewChange("employee-details");
  };

  // Verify Bank Details Submit
  const handleVerifyBank = async () => {
    if (!selectedBank) return;
    try {
      setSubmitting(true);
      const res = await verifyHrBankDetails(selectedBank.id, {
        status: verifyAction,
        remarks: verifyRemarks
      });
      if (res?.success) {
        onShowToast?.(`Bank details marked as ${verifyAction}!`, "success");
        setIsVerifyModalOpen(false);
        loadBanks();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to update verification status.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Export CSV (exports currently filtered roster cleanly)
  const handleExportCsv = () => {
    const headers = "Employee ID,Name,Email,Mobile,Department,Designation,Branch,Date of Joining,Status\n";
    const rows = filteredEmployees.map((e) =>
      `"${e.employeeCode || e.employeeId || ""}","${e.employee_name || e.employeeName || ""}","${e.email || ""}","${e.mobileNumber || ""}","${e.department || "General"}","${e.designation || "Staff"}","${e.branch || e.branchName || "Headquarters"}","${formatJoinDate(e.dateOfJoining)}","${e.employeeStatus || e.status || "Active"}"`
    );
    const blob = new Blob([headers + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Employees_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Department options merged dynamically from DB employees + standard org units
  const departmentSummary = useMemo(() => {
    const counts = {};
    for (const e of employees) {
      const dept = (e.department || "General").trim();
      counts[dept] = (counts[dept] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [employees]);

  const departmentOptions = useMemo(() => {
    if (scopedDepartment) return [scopedDepartment];
    const base = [
      "Engineering & IT Operations",
      "Human Resources",
      "Sales & Marketing",
      "Finance & Accounts",
      "Front Desk & Administration",
      "Operations",
      "Underwriting",
      "Claims"
    ];
    const seen = new Set([...base, ...employees.map((e) => (e.department || "").trim()).filter(Boolean)]);
    return Array.from(seen).sort((a, b) => a.localeCompare(b));
  }, [employees]);

  // Filtered lists
  const filteredEmployees = useMemo(() => {
    const q = search.toLowerCase().trim();
    return employees.filter((e) => {
      const dept = (e.department || "General").trim();
      if (deptFilter !== "ALL" && dept.toLowerCase() !== deptFilter.toLowerCase()) return false;

      const empStatus = (e.employeeStatus || e.status || "Active").trim();
      if (statusFilter !== "ALL" && empStatus.toLowerCase() !== statusFilter.toLowerCase()) return false;

      if (!q) return true;
      const name = (e.employee_name || e.employeeName || "").toLowerCase();
      const code = (e.employeeCode || e.employeeId || "").toLowerCase();
      const email = (e.email || "").toLowerCase();
      const mobile = (e.mobileNumber || "").toLowerCase();
      const desig = (e.designation || "").toLowerCase();
      const branch = (e.branch || e.branchName || "").toLowerCase();
      return (
        name.includes(q) ||
        code.includes(q) ||
        email.includes(q) ||
        mobile.includes(q) ||
        dept.toLowerCase().includes(q) ||
        desig.includes(q) ||
        branch.includes(q)
      );
    });
  }, [employees, search, deptFilter, statusFilter]);

  const groupedByDepartment = useMemo(() => {
    const groups = new Map();
    for (const emp of filteredEmployees) {
      const dept = (emp.department || "General").trim();
      if (!groups.has(dept)) groups.set(dept, []);
      groups.get(dept).push(emp);
    }
    return Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  }, [filteredEmployees]);

  const pagedEmployees = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredEmployees.slice(start, start + pageSize);
  }, [filteredEmployees, currentPage]);

  const totalPages = Math.ceil(filteredEmployees.length / pageSize) || 1;

  const resolveDocUrl = (url) => {
    if (!url) return "";
    const str = String(url).trim();
    if (str.startsWith("http://") || str.startsWith("https://") || str.startsWith("data:")) return str;
    const base = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000").replace(/\/api\/?$/, "");
    return `${base}/${str.replace(/^\//, "")}`;
  };

  const getEmployeeDocs = (emp) => {
    if (!emp) return [];
    if (Array.isArray(emp.uploaded_documents) && emp.uploaded_documents.length > 0) {
      return emp.uploaded_documents;
    }
    const empKeys = [emp.id, emp.employeeCode, emp.emp_code, emp.employee_code, emp.employeeId, emp.email]
      .filter(Boolean)
      .map((v) => String(v).toLowerCase().trim());
    const empName = String(emp.employee_name || emp.employeeName || "").toLowerCase().trim();
    const empFirst = String(emp.firstName || "").toLowerCase().trim();

    const matched = (allDocuments || []).filter((d) => {
      const dEmpId = String(d.employee_id || d.employeeId || "").toLowerCase().trim();
      const dEmpName = String(d.employee_name || "").toLowerCase().trim();
      const dTitle = String(d.title || "").toLowerCase().trim();
      return (
        (dEmpId && empKeys.includes(dEmpId)) ||
        (empName && (dEmpName === empName || dTitle.includes(empName))) ||
        (empFirst && (dEmpName === empFirst || dTitle.includes(`- ${empFirst}`))) ||
        empKeys.some((k) => k && dTitle.includes(k))
      );
    });

    const docsList = matched.map((d) => ({
      id: d.id,
      title: d.document_type || d.title || "Document",
      fileName: d.original_file_name || d.file_name || (d.file_url ? String(d.file_url).split("/").pop() : "Uploaded File"),
      url: d.file_url || d.storage_key || "",
      status: d.status || "Pending Approval",
      date: d.issue_date || (d.created_at ? String(d.created_at).slice(0, 10) : "")
    }));

    // Merge profile_data.documents if any are missing
    try {
      const pData = typeof emp.profile_data === "string" ? JSON.parse(emp.profile_data) : emp.profile_data;
      if (pData?.documents && typeof pData.documents === "object") {
        Object.entries(pData.documents).forEach(([docType, url]) => {
          if (!url) return;
          const normType = docType.toLowerCase().replace(/[^a-z0-9]/g, "");
          const exists = docsList.some((x) => {
            const xt = String(x.title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
            return xt.includes(normType) || normType.includes(xt);
          });
          if (!exists) {
            docsList.push({
              id: `pd-${docType}`,
              title: docType,
              fileName: String(url).split("/").pop(),
              url,
              status: "Pending Approval",
              date: ""
            });
          }
        });
      }
    } catch {}

    return docsList;
  };

  // Shared table row renderer for both Flat Roster and Department-Wise views
  const renderEmployeeRow = (emp, { hideDepartment = false } = {}) => {
    const empName = emp.employee_name || emp.employeeName || "Employee";
    const initial = empName.charAt(0).toUpperCase();
    const empStatus = emp.employeeStatus || emp.status || "Active";
    const empDocs = getEmployeeDocs(emp);
    const statusBadgeClass =
      empStatus.toLowerCase() === "active"
        ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
        : empStatus.toLowerCase() === "inactive"
        ? "bg-rose-50 text-rose-700 border border-rose-200/70"
        : "bg-amber-50 text-amber-700 border border-amber-200/70";

    return (
      <tr key={emp.id} className="hover:bg-slate-50/70 transition">
        <td className="py-2.5 px-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0 text-xs">
              {initial}
            </div>
            <div className="min-w-0">
              <span className="font-bold text-slate-900 block truncate">{empName}</span>
              {emp.reportingManager && (
                <span className="text-[10px] text-slate-400 block truncate">Mgr: {emp.reportingManager}</span>
              )}
            </div>
          </div>
        </td>
        <td className="py-2.5 px-3 font-mono font-semibold text-blue-600 whitespace-nowrap">
          {emp.employeeCode || emp.employeeId || "—"}
        </td>
        <td className="py-2.5 px-3">
          <div className="truncate max-w-[190px]">{emp.email || "—"}</div>
          <div className="text-[11px] text-slate-400 font-mono">{emp.mobileNumber || "—"}</div>
        </td>
        {!hideDepartment && (
          <td className="py-2.5 px-3 font-medium text-slate-700">{emp.department || "General"}</td>
        )}
        <td className="py-2.5 px-3 text-slate-600">{emp.designation || "Staff"}</td>
        <td className="py-2.5 px-3 text-slate-500 max-w-[170px] truncate" title={emp.branch || emp.branchName || "Headquarters"}>
          {emp.branch || emp.branchName || "Headquarters"}
        </td>
        <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
          {formatJoinDate(emp.dateOfJoining)}
        </td>
        <td className="py-2.5 px-3 whitespace-nowrap">
          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusBadgeClass}`}>
            {empStatus}
          </span>
        </td>
        <td className="py-2.5 px-3 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setSelectedEmployeeForDocs(emp)}
            title="View Uploaded Documents"
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer transition ${
              empDocs.length > 0
                ? "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                : "bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <DocumentTextIcon className="w-3 h-3" />
            <span>{empDocs.length} {empDocs.length === 1 ? "Doc" : "Docs"}</span>
          </button>
        </td>
        <td className="py-2.5 px-3 text-center whitespace-nowrap">
          <div className="flex items-center justify-center gap-1">
            <button
              onClick={() => handleViewEmployee(emp)}
              title="Quick View Profile"
              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
            >
              <EyeIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => openEditEmployee(emp)}
              title="Edit Employee"
              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer"
            >
              <PencilSquareIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleOpenFullDetails(emp)}
              title="In-depth Profile Details"
              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
            >
              <DocumentTextIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate("daily-attendance")}
              title="View Attendance"
              className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 transition cursor-pointer"
            >
              <ClockIcon className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleViewChange("bank-details")}
              title="Bank Details"
              className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition cursor-pointer"
            >
              <CreditCardIcon className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  // KPI Stats
  const stats = useMemo(() => {
    const total = employees.length;
    const active = employees.filter(
      (e) => (e.status || e.employeeStatus || "").toLowerCase() === "active"
    ).length;
    const depts = new Set(employees.map((e) => e.department).filter(Boolean)).size || 1;
    const verifiedBanks = banks.filter(
      (b) => (b.verification_status || b.verificationStatus) === "Verified"
    ).length;
    return {
      total,
      active: active || total,
      depts,
      verifiedBanks
    };
  }, [employees, banks]);

  // Subpoints Configuration matching target UI
  const subpoints = [
    {
      id: "create-employee",
      title: "Create Employee",
      subtitle: "Add new employee registration",
      icon: UserPlusIcon
    },
    {
      id: "all-employees",
      title: "All Employees",
      subtitle: "Complete master roster",
      icon: UserGroupIcon,
      count: employees.length
    },
    {
      id: "directory",
      title: "Employee Profile",
      subtitle: "Visual employee cards & teams",
      icon: IdentificationIcon
    },
    {
      id: "bank-details",
      title: "Bank Details",
      subtitle: "Bank accounts & verification",
      icon: CreditCardIcon,
      count: banks.length
    }
  ];

  return (
    <div className="smarthr-page-layout flex flex-col lg:flex-row items-start gap-4">
      {/* ------------------------------------------------------------ */}
      {/* LEFT VERTICAL SUBPOINTS MENU (EMPLOYEE SUITE) */}
      {/* ------------------------------------------------------------ */}
      <div className="smarthr-card w-full lg:w-64 xl:w-68 bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm shrink-0 space-y-2.5 lg:sticky lg:top-[84px]">
        <div className="border-b border-slate-100 pb-2 px-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
            EMPLOYEE SUITE
          </span>
          <p className="text-xs font-bold text-slate-800">Module Operations</p>
        </div>

        <div className="space-y-1">
          {subpoints.map((sp) => {
            const Icon = sp.icon;
            const isActive = currentView === sp.id;
            return (
              <button
                key={sp.id}
                onClick={() => handleViewChange(sp.id)}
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
                <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                  {sp.count !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold min-w-[20px] text-center ${
                        isActive ? "bg-white text-[#F26522] font-black shadow-2xs" : "bg-slate-100 text-slate-600 border border-slate-200/80"
                      }`}
                    >
                      {sp.count}
                    </span>
                  )}
                  <ChevronRightIcon className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-300"}`} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------------------ */}
      {/* RIGHT WORKBENCH CONTENT AREA */}
      {/* ------------------------------------------------------------ */}
      <div className="flex-1 min-w-0 w-full space-y-5">
        {/* 4 Pastel KPI Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Sky Blue */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-10 h-10">
              <UserGroupIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                TOTAL EMPLOYEES
              </span>
              <span className="text-sm font-black text-slate-900">{stats.total} Enrolled</span>
            </div>
          </div>

          {/* Card 2: Soft Purple */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-10 h-10">
              <UserIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                ACTIVE STAFF
              </span>
              <span className="text-sm font-black text-slate-900">{stats.active} Active</span>
            </div>
          </div>

          {/* Card 3: Warm Amber */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-10 h-10">
              <BuildingOffice2Icon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                DEPARTMENTS
              </span>
              <span className="text-sm font-black text-slate-900">{stats.depts} Units</span>
            </div>
          </div>

          {/* Card 4: Mint Green */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-10 h-10">
              <CreditCardIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                BANK VERIFIED
              </span>
              <span className="text-sm font-black text-slate-900">{stats.verifiedBanks} Accounts</span>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* VIEW 1: CREATE EMPLOYEE REGISTRATION FORM */}
        {/* ============================================================== */}
        {currentView === "create-employee" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <UserPlusIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Create Employee Registration
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Enroll a new staff member into HRMS with automated employee credentials and payroll records.
                </p>
              </div>
              <button
                onClick={() => handleViewChange("all-employees")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <UserGroupIcon className="w-4 h-4 text-blue-600" />
                <span>View All Employees ({employees.length})</span>
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-6">
              {/* 1. Personal Information */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2 text-blue-700">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[11px] font-black">1</span>
                  Personal Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Employee Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="employeeName"
                      value={formData.employeeName}
                      onChange={handleInputChange}
                      placeholder="e.g. Ramesh Kumar"
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="ramesh@company.com"
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      name="mobileNumber"
                      value={formData.mobileNumber}
                      onChange={handleInputChange}
                      placeholder="+91 98765 43210"
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      name="dateOfBirth"
                      value={formData.dateOfBirth}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Gender</label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact</label>
                    <input
                      type="text"
                      name="emergencyContact"
                      value={formData.emergencyContact}
                      onChange={handleInputChange}
                      placeholder="Name & Contact"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Employment Information */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2 text-blue-700">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[11px] font-black">2</span>
                  Employment Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Employee ID / Code <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="employeeCode"
                      value={formData.employeeCode}
                      onChange={handleInputChange}
                      required
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold text-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                    <input
                      type="text"
                      name="company"
                      value={formData.company}
                      readOnly
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
                    <input
                      type="text"
                      name="branch"
                      value={formData.branch}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      name="department"
                      value={formData.department}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {departmentOptions.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                    <input
                      type="text"
                      name="designation"
                      value={formData.designation}
                      onChange={handleInputChange}
                      placeholder="e.g. Senior Underwriter"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Joining</label>
                    <input
                      type="date"
                      name="dateOfJoining"
                      value={formData.dateOfJoining}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Shift</label>
                    <select
                      name="shift"
                      value={formData.shift}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="General Shift">General Shift (09:30 AM - 06:30 PM)</option>
                      <option value="Morning Shift">Morning Shift (07:00 AM - 03:30 PM)</option>
                      <option value="Evening Shift">Evening Shift (03:00 PM - 11:30 PM)</option>
                      <option value="Night Shift">Night Shift (11:00 PM - 07:30 AM)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Basic Salary (₹)</label>
                    <input
                      type="number"
                      name="basicSalary"
                      value={formData.basicSalary}
                      onChange={handleInputChange}
                      placeholder="e.g. 25000"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Gross Salary (₹)</label>
                    <input
                      type="number"
                      name="grossSalary"
                      value={formData.grossSalary}
                      onChange={handleInputChange}
                      placeholder="e.g. 35000"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono font-bold text-slate-800"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Bank Information */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2 text-blue-700">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[11px] font-black">3</span>
                  Bank Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Account Holder Name</label>
                    <input
                      type="text"
                      name="accountHolderName"
                      value={formData.accountHolderName}
                      onChange={handleInputChange}
                      placeholder="As printed on Passbook"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Bank Name</label>
                    <input
                      type="text"
                      name="bankName"
                      value={formData.bankName}
                      onChange={handleInputChange}
                      placeholder="e.g. HDFC Bank, ICICI Bank"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Account Number</label>
                    <input
                      type="text"
                      name="accountNumber"
                      value={formData.accountNumber}
                      onChange={handleInputChange}
                      placeholder="e.g. 50100234567890"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">IFSC Code</label>
                    <input
                      type="text"
                      name="ifscCode"
                      value={formData.ifscCode}
                      onChange={handleInputChange}
                      placeholder="e.g. HDFC0001234"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Name</label>
                    <input
                      type="text"
                      name="branchName"
                      value={formData.branchName}
                      onChange={handleInputChange}
                      placeholder="Branch Location"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Account Type</label>
                    <select
                      name="accountType"
                      value={formData.accountType}
                      onChange={handleInputChange}
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Savings">Savings</option>
                      <option value="Salary">Salary</option>
                      <option value="Current">Current</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 4. Address & Additional */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2 text-blue-700">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[11px] font-black">4</span>
                  Address & Additional Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Current Address</label>
                    <input
                      type="text"
                      name="currentAddress"
                      value={formData.currentAddress}
                      onChange={handleInputChange}
                      placeholder="Full residential address"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">City / State</label>
                    <input
                      type="text"
                      name="city"
                      value={formData.city}
                      onChange={handleInputChange}
                      placeholder="City, State"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Education / Degree</label>
                    <input
                      type="text"
                      name="highestDegree"
                      value={formData.highestDegree}
                      onChange={handleInputChange}
                      placeholder="e.g. B.Tech / MBA"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Previous Experience</label>
                    <input
                      type="text"
                      name="prevCompany"
                      value={formData.prevCompany}
                      onChange={handleInputChange}
                      placeholder="Previous employer / years"
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                    <input
                      type="text"
                      name="remarks"
                      value={formData.remarks}
                      onChange={handleInputChange}
                      placeholder="HR notes..."
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleViewChange("all-employees")}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2"
                >
                  {submitting ? "Saving Profile..." : "Create Employee Profile"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 2: ALL EMPLOYEES MASTER ROSTER */}
        {/* ============================================================== */}
        {currentView === "all-employees" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <UserGroupIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    All Employees Master Roster
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Complete staff roster with role assignments, contact details, and drill-down actions.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
                >
                  <ArrowDownTrayIcon className="w-4 h-4 text-slate-600" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() => handleViewChange("create-employee")}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <PlusIcon className="w-4 h-4" />
                  <span>Add Employee</span>
                </button>
              </div>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-col lg:flex-row gap-3">
              <div className="relative flex-1">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, ID, email, designation, branch, or department..."
                  className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ALL">All Departments ({employees.length})</option>
                  {departmentOptions.map((dept) => {
                    const match = departmentSummary.find((d) => d.name === dept);
                    return (
                      <option key={dept} value={dept}>
                        {dept}{match ? ` (${match.count})` : ""}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Probation">Probation</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Inactive">Inactive</option>
                </select>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => setRosterLayout("table")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      rosterLayout === "table" ? "bg-white text-blue-600 shadow-2xs" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    List View
                  </button>
                  <button
                    type="button"
                    onClick={() => setRosterLayout("department")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      rosterLayout === "department" ? "bg-white text-blue-600 shadow-2xs" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    Department-Wise
                  </button>
                </div>
                <button
                  onClick={loadEmployees}
                  disabled={loading}
                  className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                  title="Refresh Roster"
                >
                  <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
                </button>
              </div>
            </div>

            {/* Table or Department-Wise Grouped View */}
            {rosterLayout === "department" ? (
              <div className="space-y-4">
                {groupedByDepartment.length > 0 ? (
                  groupedByDepartment.map(([deptName, deptStaff]) => (
                    <div key={deptName} className="rounded-2xl border border-slate-200/80 overflow-hidden bg-white">
                      <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <BuildingOffice2Icon className="w-4 h-4 text-blue-600" />
                          <h3 className="text-xs font-black text-slate-800">{deptName}</h3>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200/70">
                          {deptStaff.length} {deptStaff.length === 1 ? "Employee" : "Employees"}
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50/50 text-slate-500 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                            <tr>
                              <th className="py-2.5 px-3">Employee</th>
                              <th className="py-2.5 px-3">Employee ID</th>
                              <th className="py-2.5 px-3">Contact</th>
                              <th className="py-2.5 px-3">Designation</th>
                              <th className="py-2.5 px-3">Branch</th>
                              <th className="py-2.5 px-3">Joining Date</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3">Documents</th>
                              <th className="py-2.5 px-3 text-center">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700">
                            {deptStaff.map((emp) => renderEmployeeRow(emp, { hideDepartment: true }))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400 rounded-2xl border border-slate-100">
                    {loading ? "Loading employees from database..." : "No employees match your search criteria."}
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-2xl border border-slate-100">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-3">Employee</th>
                        <th className="py-3 px-3">Employee ID</th>
                        <th className="py-3 px-3">Contact</th>
                        <th className="py-3 px-3">Department</th>
                        <th className="py-3 px-3">Designation</th>
                        <th className="py-3 px-3">Branch</th>
                        <th className="py-3 px-3">Joining Date</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Documents</th>
                        <th className="py-3 px-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {pagedEmployees.length > 0 ? (
                        pagedEmployees.map((emp) => renderEmployeeRow(emp))
                      ) : (
                        <tr>
                          <td colSpan={10} className="py-12 text-center text-slate-400">
                            {loading ? "Loading employees from database..." : "No employees match your search criteria."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
                  <span>
                    Showing {filteredEmployees.length ? (currentPage - 1) * pageSize + 1 : 0} to{" "}
                    {Math.min(currentPage * pageSize, filteredEmployees.length)} of {filteredEmployees.length} employees
                  </span>
                  <div className="flex gap-1">
                    <button
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer font-semibold"
                    >
                      Prev
                    </button>
                    <span className="px-3 py-1.5 font-bold text-slate-800">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 disabled:opacity-40 hover:bg-slate-50 cursor-pointer font-semibold"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 3: EMPLOYEE DIRECTORY (VISUAL CARDS) */}
        {/* ============================================================== */}
        {currentView === "directory" && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/90 shadow-xs">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <IdentificationIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Employee Profile
                  </h2>
                </div>
                <p className="text-xs text-slate-500">Visual organization roster and contact cards</p>
              </div>
              <div className="w-full sm:w-72 relative">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search staff directory..."
                  className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredEmployees.map((emp) => {
                const empName = emp.employee_name || emp.employeeName || "Employee";
                const initial = empName.charAt(0).toUpperCase();
                return (
                  <div
                    key={emp.id}
                    className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs hover:shadow-md transition text-center space-y-3"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-black text-xl flex items-center justify-center mx-auto shadow-sm">
                      {initial}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 line-clamp-1">{empName}</h3>
                      <p className="text-xs text-blue-600 font-semibold">{emp.designation || "Executive"}</p>
                      <span className="text-[11px] text-slate-400 font-medium">{emp.department || "General"}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 space-y-1.5 text-left">
                      <div className="flex items-center gap-2 truncate">
                        <EnvelopeIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{emp.email || "—"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <PhoneIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{emp.mobileNumber || "—"}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleOpenFullDetails(emp)}
                      className="w-full py-2 rounded-xl border border-blue-200 text-blue-600 hover:bg-blue-50 text-xs font-bold transition cursor-pointer"
                    >
                      View Profile
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 4: IN-DEPTH EMPLOYEE DETAILS */}
        {/* ============================================================== */}
        {currentView === "employee-details" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <DocumentTextIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Employee Detailed Profile
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Comprehensive personnel record, corporate credentials, bank details, and activity logs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleViewChange(detailsReturnView || "directory")}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-xs font-bold text-blue-700 transition cursor-pointer shadow-2xs"
                >
                  <IdentificationIcon className="w-4 h-4 text-blue-600" />
                  <span>{detailsReturnView === "directory" ? "← Back to Employee Profile" : "← Back to All Employees"}</span>
                </button>
                {detailsReturnView !== "directory" && (
                  <button
                    onClick={() => handleViewChange("directory")}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
                  >
                    <UserGroupIcon className="w-4 h-4 text-slate-600" />
                    <span>All Employee Profiles</span>
                  </button>
                )}
              </div>
            </div>

            {selectedEmployee ? (
              <div className="space-y-6">
                {/* Profile Header Hero */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-blue-50/80 to-indigo-50/50 border border-blue-100">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white font-black text-2xl flex items-center justify-center shadow-md">
                      {(selectedEmployee.employee_name || selectedEmployee.employeeName || "E").charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-black text-slate-900">
                          {selectedEmployee.employee_name || selectedEmployee.employeeName}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {selectedEmployee.status || selectedEmployee.employeeStatus || "Active"}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-blue-700">
                        {selectedEmployee.designation || "Staff Member"} • {selectedEmployee.department || "Operations"}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                        ID: {selectedEmployee.employeeCode || selectedEmployee.employeeId || "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditEmployee(selectedEmployee)}
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 text-xs font-bold shadow-2xs cursor-pointer flex items-center gap-1.5"
                    >
                      <PencilSquareIcon className="w-4 h-4" />
                      <span>Edit Employee</span>
                    </button>
                    <button
                      onClick={() => handleViewEmployee(selectedEmployee)}
                      className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold shadow-2xs cursor-pointer"
                    >
                      Quick Summary
                    </button>
                  </div>
                </div>

                {/* 4 Detail Grids */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Grid 1: Personal & Contact */}
                  <div className="p-5 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-600">
                      <UserIcon className="w-4 h-4" />
                      Contact & Personal Info
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Email:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.email || "—"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Mobile:</span>
                        <span className="font-mono font-semibold text-slate-800">{selectedEmployee.mobileNumber || "—"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Date of Birth:</span>
                        <span className="font-mono text-slate-800">{selectedEmployee.dateOfBirth || "—"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Gender:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.gender || "Male"}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Emergency:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.emergencyContact || "—"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Grid 2: Employment Details */}
                  <div className="p-5 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-600">
                      <BriefcaseIcon className="w-4 h-4" />
                      Employment Credentials
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Department:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.department || "Operations"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Designation:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.designation || "Staff"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Branch:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.branch || "Headquarters"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Shift:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.shift || "General Shift"}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Date of Joining:</span>
                        <span className="font-mono text-slate-800">{selectedEmployee.dateOfJoining || "—"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Grid 3: Bank Account */}
                  <div className="p-5 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-600">
                      <CreditCardIcon className="w-4 h-4" />
                      Bank Account Information
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Bank Name:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.bankName || "—"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Account #:</span>
                        <span className="font-mono font-bold text-slate-800">
                          {selectedEmployee.masked_account || selectedEmployee.accountNumber || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">IFSC Code:</span>
                        <span className="font-mono uppercase font-bold text-blue-600">{selectedEmployee.ifscCode || "—"}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Account Type:</span>
                        <span className="font-semibold text-slate-800">{selectedEmployee.accountType || (selectedEmployee.accountNumber ? "Savings" : "—")}</span>
                      </div>
                    </div>
                  </div>

                  {/* Grid 4: Address & Location */}
                  <div className="p-5 rounded-2xl border border-slate-100 bg-slate-50/50 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-blue-600">
                      <MapPinIcon className="w-4 h-4" />
                      Address & Location
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">Current Address:</span>
                        <span className="font-semibold text-slate-800 text-right">{selectedEmployee.currentAddress || "—"}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-400">City / State:</span>
                        <span className="font-semibold text-slate-800">
                          {[selectedEmployee.city, selectedEmployee.state].filter(Boolean).join(", ") || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-slate-400">Pincode:</span>
                        <span className="font-mono text-slate-800">{selectedEmployee.pincode || selectedEmployee.pinCode || "—"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Uploaded Profile Documents Section */}
                {(() => {
                  const empDocs = getEmployeeDocs(selectedEmployee);
                  return (
                    <div className="p-5 rounded-2xl border border-slate-200/80 bg-white space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                          <DocumentTextIcon className="w-4 h-4 text-indigo-600" />
                          <span>Uploaded Employee Documents ({empDocs.length})</span>
                        </h4>
                      </div>
                      {empDocs.length === 0 ? (
                        <p className="text-xs text-slate-400 py-3 text-center">
                          No documents uploaded by this employee yet.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {empDocs.map((doc) => (
                            <div key={doc.id} className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 flex flex-col justify-between gap-2">
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-black text-slate-800 truncate">{doc.title}</span>
                                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${
                                    String(doc.status).toLowerCase() === "approved"
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                                  }`}>
                                    {doc.status}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono truncate mt-1">{doc.fileName}</div>
                              </div>
                              {doc.url && (
                                <a
                                  href={resolveDocUrl(doc.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold transition"
                                >
                                  <EyeIcon className="w-3.5 h-3.5" />
                                  <span>View Document</span>
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400">
                <p>No employee selected. Choose an employee from the master roster to view full details.</p>
                <button
                  onClick={() => handleViewChange("all-employees")}
                  className="mt-3 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
                >
                  View All Employees
                </button>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 5: BANK DETAILS & VERIFICATION */}
        {/* ============================================================== */}
        {currentView === "bank-details" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <CreditCardIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Employee Bank Account Management
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Audit bank account details, verification statuses, and IFSC routing numbers for payroll direct deposit.
                </p>
              </div>
              <button
                onClick={loadBanks}
                disabled={loading}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
                <span>Refresh Records</span>
              </button>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  placeholder="Search by name, bank, or ID..."
                  className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <select
                value={bankStatusFilter}
                onChange={(e) => setBankStatusFilter(e.target.value)}
                className="text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Verification Statuses</option>
                <option value="Verified">Verified</option>
                <option value="Pending">Pending Review</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            {/* Bank Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Employee ID</th>
                    <th className="py-3 px-3">Account Holder</th>
                    <th className="py-3 px-3">Bank Name</th>
                    <th className="py-3 px-3">Account Number</th>
                    <th className="py-3 px-3">IFSC Code</th>
                    <th className="py-3 px-3">Branch</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {banks.length > 0 ? (
                    banks.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{b.employee_name || "Staff"}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-blue-600">{b.employeeCode || "—"}</td>
                        <td className="py-2.5 px-3">{b.account_holder_name || "—"}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{b.bank_name || "—"}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-600">
                          {b.masked_account || b.account_number || "•••• •••• ••••"}
                        </td>
                        <td className="py-2.5 px-3 font-mono uppercase text-slate-700">{b.ifsc_code || "—"}</td>
                        <td className="py-2.5 px-3 text-slate-500">{b.branch_name || "—"}</td>
                        <td className="py-2.5 px-3">{b.account_type || "Savings"}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              b.verification_status === "Verified"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : b.verification_status === "Rejected"
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {b.verification_status || "Pending"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => {
                              setSelectedBank(b);
                              setVerifyAction(b.verification_status === "Verified" ? "Pending" : "Verified");
                              setIsVerifyModalOpen(true);
                            }}
                            className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition cursor-pointer"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        {loading ? "Loading bank records..." : "No bank records found."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL: VIEW EMPLOYEE PROFILE */}
      {/* ============================================================== */}
      {isViewModalOpen && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white font-black text-xl flex items-center justify-center">
                  {(selectedEmployee.employee_name || selectedEmployee.employeeName || "E").charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {selectedEmployee.employee_name || selectedEmployee.employeeName || "Employee"}
                  </h3>
                  <span className="font-mono text-xs text-blue-600 font-bold">
                    {selectedEmployee.employeeCode || selectedEmployee.employeeId || "—"}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Email</span>
                <strong className="text-slate-800 break-all">{selectedEmployee.email || "—"}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Mobile</span>
                <strong className="text-slate-800">{selectedEmployee.mobileNumber || "—"}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Department</span>
                <strong className="text-slate-800">{selectedEmployee.department || "General"}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Designation</span>
                <strong className="text-slate-800">{selectedEmployee.designation || "Staff"}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Branch</span>
                <strong className="text-slate-800">{selectedEmployee.branch || selectedEmployee.branchName || "Headquarters"}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Shift</span>
                <strong className="text-slate-800">{selectedEmployee.shift || "General Shift"}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Date of Joining</span>
                <strong className="text-slate-800">{formatJoinDate(selectedEmployee.dateOfJoining)}</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl">
                <span className="text-slate-400 block text-[11px]">Status</span>
                <strong className="text-emerald-600 font-bold">{selectedEmployee.employeeStatus || selectedEmployee.status || "Active"}</strong>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => openEditEmployee(selectedEmployee)}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer flex items-center gap-1.5"
              >
                <PencilSquareIcon className="w-4 h-4" />
                <span>Edit Employee</span>
              </button>
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: EDIT EMPLOYEE PROFILE */}
      {/* ============================================================== */}
      {isEditModalOpen && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleEditSubmit}
            className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in duration-200 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <PencilSquareIcon className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-black text-slate-900">Edit Employee Profile</h3>
                  <p className="text-[11px] text-slate-500">Update department, role, branch, shift, and employment status.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.employee_name}
                  onChange={(e) => setEditForm((p) => ({ ...p, employee_name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Employee Code</label>
                <input
                  type="text"
                  value={editForm.employeeCode}
                  onChange={(e) => setEditForm((p) => ({ ...p, employeeCode: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
                <input
                  type="text"
                  value={editForm.mobileNumber}
                  onChange={(e) => setEditForm((p) => ({ ...p, mobileNumber: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <select
                  value={editForm.department}
                  onChange={(e) => setEditForm((p) => ({ ...p, department: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  {departmentOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={editForm.designation}
                  onChange={(e) => setEditForm((p) => ({ ...p, designation: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Branch</label>
                <input
                  type="text"
                  value={editForm.branch}
                  onChange={(e) => setEditForm((p) => ({ ...p, branch: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Shift</label>
                <select
                  value={editForm.shift}
                  onChange={(e) => setEditForm((p) => ({ ...p, shift: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="General Shift">General Shift</option>
                  <option value="General Shift (09:00 - 18:00)">General Shift (09:00 - 18:00)</option>
                  <option value="Morning Shift">Morning Shift</option>
                  <option value="Evening Shift">Evening Shift</option>
                  <option value="Night Shift">Night Shift</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date of Joining</label>
                <input
                  type="date"
                  value={editForm.dateOfJoining}
                  onChange={(e) => setEditForm((p) => ({ ...p, dateOfJoining: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Employment Status</label>
                <select
                  value={editForm.employeeStatus}
                  onChange={(e) => setEditForm((p) => ({ ...p, employeeStatus: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="Active">Active</option>
                  <option value="Probation">Probation</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reporting Manager</label>
                <input
                  type="text"
                  value={editForm.reportingManager}
                  onChange={(e) => setEditForm((p) => ({ ...p, reportingManager: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Basic Salary (₹)</label>
                <input
                  type="number"
                  value={editForm.basicSalary}
                  onChange={(e) => setEditForm((p) => ({ ...p, basicSalary: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
              >
                {submitting ? "Saving Changes..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: VERIFY BANK DETAILS */}
      {/* ============================================================== */}
      {isVerifyModalOpen && selectedBank && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <h3 className="text-sm font-bold text-slate-900">
              Verify Bank Details for {selectedBank.employee_name}
            </h3>
            <p className="text-xs text-slate-500">
              Review account number and IFSC routing compliance before certifying for payroll processing.
            </p>

            <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs">
              <div>Bank: <strong>{selectedBank.bank_name || "—"}</strong></div>
              <div>Account #: <span className="font-mono font-bold">{selectedBank.masked_account || selectedBank.account_number}</span></div>
              <div>IFSC: <span className="font-mono font-bold uppercase">{selectedBank.ifsc_code || "—"}</span></div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Set Verification Status</label>
                <select
                  value={verifyAction}
                  onChange={(e) => setVerifyAction(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Verified">Verified (Approved for Payroll)</option>
                  <option value="Rejected">Rejected (Incorrect Details)</option>
                  <option value="Pending">Pending Review</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                <input
                  type="text"
                  value={verifyRemarks}
                  onChange={(e) => setVerifyRemarks(e.target.value)}
                  placeholder="e.g. Account name matches Aadhaar/PAN"
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsVerifyModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleVerifyBank}
                disabled={submitting}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
              >
                {submitting ? "Updating..." : "Save Status"}
              </button>
            </div>
          </div>
        </div>
      )}
      {selectedEmployeeForDocs && (() => {
        const emp = selectedEmployeeForDocs;
        const empName = emp.employee_name || emp.employeeName || "Employee";
        const empDocs = getEmployeeDocs(emp);
        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 space-y-4 max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900">{empName} — Uploaded Documents ({empDocs.length})</h3>
                  <p className="text-[11px] text-slate-500">{emp.designation || "Employee"} • {emp.department || "General"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEmployeeForDocs(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {empDocs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No documents uploaded by this employee yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {empDocs.map((doc) => (
                    <div key={doc.id} className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{doc.title}</div>
                        <div className="text-[11px] text-slate-500 font-mono truncate">{doc.fileName}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          String(doc.status || "").toLowerCase() === "approved"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}>
                          {doc.status || "Pending Approval"}
                        </span>
                        {doc.url && (
                          <a
                            href={resolveDocUrl(doc.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <EyeIcon className="w-3.5 h-3.5" />
                            View
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
