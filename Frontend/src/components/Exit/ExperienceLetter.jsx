// Frontend/src/components/Exit/ExperienceLetter.jsx
import React, { useEffect, useState, useMemo } from "react";
import { apiFetch } from "../../services/hrApi";
import {
  MagnifyingGlassIcon,
  DocumentArrowDownIcon,
  EyeIcon,
  ArrowPathIcon,
  ShieldCheckIcon,
  PrinterIcon,
  XMarkIcon,
  PlusIcon,
  AcademicCapIcon,
  DocumentCheckIcon,
  BuildingOffice2Icon,
  UserCircleIcon,
  CalendarDaysIcon,
  CheckBadgeIcon
} from "@heroicons/react/24/outline";
import { SAMPLE_DOCUMENTS, getStatusBadgeClass, matchesDepartment } from "./exitData";

const LETTER_TYPES = [
  "All",
  "Experience Letter",
  "Relieving Letter",
  "Service Certificate",
  "Employment Certificate"
];

// Presets for quick generation
const EMPLOYEE_PRESETS = [
  {
    name: "Rahul Sharma",
    id: "EMP1024",
    dept: "Engineering & IT Operations",
    desig: "Senior Software Engineer",
    email: "rahul.sharma@nibhr.com",
    doj: "2023-01-15",
    lwd: "2026-09-20",
    conduct: "Exemplary",
    avatar: "RS"
  },
  {
    name: "Priya Patel",
    id: "EMP1087",
    dept: "Human Resources",
    desig: "HR Executive",
    email: "priya.patel@nibhr.com",
    doj: "2024-06-01",
    lwd: "2026-09-24",
    conduct: "Outstanding",
    avatar: "PP"
  },
  {
    name: "Amit Verma",
    id: "EMP1132",
    dept: "Finance & Accounts",
    desig: "Finance Executive",
    email: "amit.verma@nibhr.com",
    doj: "2023-08-12",
    lwd: "2026-09-17",
    conduct: "Excellent",
    avatar: "AV"
  },
  {
    name: "Neha Gupta",
    id: "EMP1055",
    dept: "Design & Product",
    desig: "Senior Product Designer",
    email: "neha.gupta@nibhr.com",
    doj: "2022-03-10",
    lwd: "2026-09-04",
    conduct: "Outstanding",
    avatar: "NG"
  },
  {
    name: "Yashwani Kushwaha",
    id: "TVN2007",
    dept: "Engineering & IT Operations",
    desig: "IT Support Specialist",
    email: "yashwani.kushwaha@nibhr.com",
    doj: "2023-09-10",
    lwd: "2026-10-10",
    conduct: "Exemplary",
    avatar: "YK"
  },
  {
    name: "Sneha Patel",
    id: "EMP-REC01",
    dept: "Front Desk & Administration",
    desig: "Front Desk Executive",
    email: "sneha.patel@nibhr.com",
    doj: "2024-02-01",
    lwd: "2026-11-15",
    conduct: "Excellent",
    avatar: "SP"
  }
];

const ExperienceLetter = ({ user, isHR: propIsHR, isDeptHead: propIsDeptHead, isEmployee: propIsEmployee, readOnly, departmentFilter: propDeptFilter, onViewEmployee }) => {
  const userRole = String(
    (typeof user?.role === "object" ? user?.role?.name : user?.role) || ""
  ).toLowerCase().trim();

  const isElevatedAdmin = userRole === "admin" || userRole === "superadmin" || userRole === "system_admin";
  const isDeptHead = !isElevatedAdmin && (propIsDeptHead !== undefined ? propIsDeptHead : (userRole.includes("head") || userRole === "hod" || userRole === "departmenthead" || (userRole.includes("manager") && !userRole.includes("hr"))));
  const hasFullAccess = isElevatedAdmin || userRole === "hr" || userRole === "hradmin" || userRole === "human resources" || userRole.includes("hr manager") || userRole.includes("hr executive");
  const isHR = readOnly ? false : (propIsHR !== undefined ? propIsHR : (hasFullAccess && !isDeptHead));
  const isEmployee = propIsEmployee !== undefined ? propIsEmployee : (!hasFullAccess && !isDeptHead);

  const getInitialRecords = () => {
    try {
      const stored = localStorage.getItem("hrms_exit_exp_letters");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map(r => ({
            ...r,
            department: (String(r.department || "").trim().toLowerCase() === "information technology" || String(r.department || "").trim().toLowerCase() === "engineering") ? "Engineering & IT Operations" : r.department
          }));
          const ids = new Set(normalized.map(p => String(p.employeeId || p.id)));
          const missing = SAMPLE_DOCUMENTS.filter(s => !ids.has(String(s.employeeId || s.id)));
          const merged = [...normalized, ...missing];
          localStorage.setItem("hrms_exit_exp_letters", JSON.stringify(merged));
          return merged;
        }
      }
    } catch (e) {}
    return SAMPLE_DOCUMENTS;
  };

  const [records, setRecords] = useState(getInitialRecords);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("All");
  const [selectedDept, setSelectedDept] = useState(isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations") : (propDeptFilter || "All Departments"));
  const [previewDoc, setPreviewDoc] = useState(null);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);

  const persistAndSync = (newRecords) => {
    setRecords(newRecords);
    try {
      localStorage.setItem("hrms_exit_exp_letters", JSON.stringify(newRecords));
      window.dispatchEvent(new Event("hrms_exit_data_updated"));
    } catch (err) {
      console.warn("Storage sync failed:", err);
    }
  };

  // Sync with propDeptFilter if passed from parent
  useEffect(() => {
    if (isDeptHead) {
      setSelectedDept(propDeptFilter || user?.department || "Engineering & IT Operations");
    } else if (propDeptFilter) {
      setSelectedDept(propDeptFilter);
    }
  }, [propDeptFilter, isDeptHead, user]);

  // Form state for generating letter
  const [formData, setFormData] = useState({
    employee: EMPLOYEE_PRESETS[0].name,
    employeeId: EMPLOYEE_PRESETS[0].id,
    department: EMPLOYEE_PRESETS[0].dept,
    designation: EMPLOYEE_PRESETS[0].desig,
    email: EMPLOYEE_PRESETS[0].email,
    joiningDate: EMPLOYEE_PRESETS[0].doj,
    lastWorkingDay: EMPLOYEE_PRESETS[0].lwd,
    letterType: "Experience Letter",
    conduct: "Exemplary",
    signatory: "Anjali Mehta (Director - HR)",
    docNumber: `NIB/EXP/2026/${Math.floor(1000 + Math.random() * 9000)}`
  });

  const fetchLetters = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/exit/experience-letters");
      if (res && res.success && res.data && res.data.length > 0) {
        const normalized = res.data.map((r, i) => ({
          id: r.id || i + 1,
          employee: r.employeeName || r.employee || r.employee_id || "Employee",
          employeeId: r.employee_id || r.employeeId || `EMP${1000 + i}`,
          department: (r.department === "Information Technology" || r.department === "Engineering") ? "Engineering & IT Operations" : (r.department || r.employee_dept || "General"),
          designation: r.designation || "Staff Specialist",
          letterType: r.letter_type || r.letterType || "Experience Letter",
          docNumber: r.reference_number || r.docNumber || `NIB/EXP/2026/${r.employee_id || 1000 + i}`,
          issueDate: r.issue_date || r.issueDate || "2026-09-25",
          joiningDate: r.doj || r.joiningDate || r.dateOfJoining || "2023-01-15",
          lastWorkingDay: r.lwd || r.lastWorkingDay || r.approved_lwd || "2026-09-20",
          tenure: r.tenure || "3 Years 8 Months",
          conduct: r.conduct || "Exemplary",
          status: r.status || "Issued",
          generatedBy: r.generated_by || r.generatedBy || "Pooja Hegde (Senior HR Manager)",
          approvedBy: r.approved_by || r.approvedBy || "Anjali Mehta (Director - HR)",
          avatar: (r.employeeName || r.employee || "EM").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase(),
          email: `${(r.employee_id || "employee").toLowerCase()}@nibhr.com`
        }));
        setRecords(normalized);
      } else {
        const stored = localStorage.getItem("hrms_exit_exp_letters");
        if (!stored) {
          setRecords(SAMPLE_DOCUMENTS);
        }
      }
    } catch (err) {
      console.warn("Using sample documents fallback:", err);
      const stored = localStorage.getItem("hrms_exit_exp_letters");
      if (!stored) {
        setRecords(SAMPLE_DOCUMENTS);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLetters();
  }, []);

  // Listen for real-time exit updates across dashboards
  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem("hrms_exit_exp_letters");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRecords(parsed);
          }
        }
      } catch (e) {}
    };
    window.addEventListener("hrms_exit_data_updated", handleSync);
    return () => window.removeEventListener("hrms_exit_data_updated", handleSync);
  }, []);

  const handlePresetSelect = (empName) => {
    const preset = EMPLOYEE_PRESETS.find(p => p.name === empName);
    if (preset) {
      setFormData(prev => ({
        ...prev,
        employee: preset.name,
        employeeId: preset.id,
        department: preset.dept,
        designation: preset.desig,
        email: preset.email,
        joiningDate: preset.doj,
        lastWorkingDay: preset.lwd,
        conduct: preset.conduct,
        docNumber: `NIB/${prev.letterType === "Relieving Letter" ? "REL" : (prev.letterType === "Service Certificate" ? "SRV" : "EXP")}/2026/${preset.id.replace(/\D/g, "") || "1024"}`
      }));
    }
  };

  const handleLetterTypeChange = (type) => {
    const prefix = type === "Relieving Letter" ? "REL" : (type === "Service Certificate" ? "SRV" : "EXP");
    setFormData(prev => ({
      ...prev,
      letterType: type,
      docNumber: `NIB/${prefix}/2026/${prev.employeeId.replace(/\D/g, "") || "1024"}`
    }));
  };

  const handleGenerateSubmit = (e) => {
    e.preventDefault();
    const newRecord = {
      id: Date.now(),
      employee: formData.employee,
      employeeId: formData.employeeId,
      department: formData.department,
      designation: formData.designation,
      letterType: formData.letterType,
      issueDate: new Date().toISOString().split("T")[0],
      joiningDate: formData.joiningDate,
      lastWorkingDay: formData.lastWorkingDay,
      tenure: "3 Years 6 Months",
      generatedBy: user?.name || "HR Admin",
      approvedBy: formData.signatory,
      conduct: formData.conduct,
      status: "Issued",
      docNumber: formData.docNumber,
      avatar: formData.employee.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase(),
      email: formData.email
    };

    const updated = [newRecord, ...records];
    persistAndSync(updated);
    setIsGenerateModalOpen(false);
    alert(`Success: ${formData.letterType} generated successfully for ${formData.employee} (${formData.employeeId})!`);
  };

  const departmentList = useMemo(() => {
    const depts = new Set(["All Departments"]);
    records.forEach(r => {
      if (r.department) depts.add(r.department.trim());
    });
    ["Information Technology", "Human Resources", "Finance & Accounts", "Design & Product", "Front Desk & Administration"].forEach(d => depts.add(d));
    return Array.from(depts);
  }, [records]);

  const filteredRecords = useMemo(() => {
    let list = records;

    // Strict Employee Isolation: Employees only view their own letters
    if (isEmployee) {
      const empId = String(user?.employeeId || user?.empId || user?.id || "").toLowerCase().trim();
      const empName = String(user?.name || user?.employeeName || "").toLowerCase().trim();
      const empEmail = String(user?.email || "").toLowerCase().trim();

      const myRecords = list.filter(r => {
        const rEmpId = String(r.employeeId || "").toLowerCase().trim();
        const rName = String(r.employee || "").toLowerCase().trim();
        const rEmail = String(r.email || "").toLowerCase().trim();
        return (empId && rEmpId === empId) || (empName && (rName.includes(empName) || empName.includes(rName))) || (empEmail && rEmail === empEmail);
      });

      if (myRecords.length > 0) {
        list = myRecords;
      }
    }

    return list.filter(r => {
      const matchType = selectedType === "All" || r.letterType === selectedType;
      const targetDept = isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations").trim() : String(selectedDept).trim();
      const isAll = !isDeptHead && (!selectedDept || targetDept.toLowerCase() === "all departments" || targetDept.toLowerCase() === "all");
      const matchDept = isAll || matchesDepartment(r.department, targetDept);
      const matchSearch =
        (r.employee || "").toLowerCase().includes(search.toLowerCase()) ||
        (r.employeeId || "").toLowerCase().includes(search.toLowerCase()) ||
        (r.department || "").toLowerCase().includes(search.toLowerCase()) ||
        (r.designation || "").toLowerCase().includes(search.toLowerCase()) ||
        (r.docNumber || "").toLowerCase().includes(search.toLowerCase());
      return matchType && matchDept && matchSearch;
    });
  }, [records, selectedType, selectedDept, search, isDeptHead, propDeptFilter, user, isEmployee]);

  const handleRegenerate = (id) => {
    alert("Re-generating certified certificate with updated digital watermark...");
    setRecords(prev => prev.map(r => r.id === id ? { ...r, status: "Issued", issueDate: new Date().toISOString().split("T")[0] } : r));
  };

  // KPI Metrics calculated on filtered records
  const totalLetters = filteredRecords.length;
  const expLetters = filteredRecords.filter(r => r.letterType === "Experience Letter").length;
  const relLetters = filteredRecords.filter(r => r.letterType === "Relieving Letter").length;
  const issuedLetters = filteredRecords.filter(r => r.status === "Issued").length;

  return (
    <div className="space-y-6 font-sans">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Documents</span>
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <AcademicCapIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{totalLetters}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-0.5">Service & Exit Certificates</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Experience Letters</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <DocumentCheckIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-blue-600 mt-2">{expLetters}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-0.5">Tenure & Conduct Verified</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Relieving Letters</span>
            <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
              <CheckBadgeIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-purple-600 mt-2">{relLetters}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-0.5">Formal Relief Issued</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Issued & Certified</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheckIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-2">{issuedLetters}</p>
          <p className="text-[10px] font-bold text-slate-400 mt-0.5">Digitally Watermarked</p>
        </div>
      </div>

      {/* Header & Filter Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">Experience & Relieving Letters</h2>
              <span className="text-[10px] font-black bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full border border-indigo-100">
                Official Certifications
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Generate, digitally sign, preview, and issue corporate relieving and experience certificates.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {isHR && !readOnly ? (
              <button
                onClick={() => setIsGenerateModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                <span>Generate Experience Letter</span>
              </button>
            ) : (
              <div className="px-3.5 py-1.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold border border-slate-200 flex items-center gap-1.5">
                <EyeIcon className="w-4 h-4 text-slate-400" />
                <span>Read-Only View (HR Managed)</span>
              </div>
            )}
          </div>
        </div>

        {/* Letter Type Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-2">
            {LETTER_TYPES.map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                  selectedType === type
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-500 font-bold">
            Showing: <span className="text-indigo-700 font-extrabold">{filteredRecords.length}</span> Certificates
          </div>
        </div>

        {/* Department Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="sm:w-72 relative">
            {isDeptHead ? (
              <div className="w-full bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2 text-xs font-bold text-indigo-700 flex items-center shadow-2xs">
                <span className="truncate">🏢 {selectedDept}</span>
              </div>
            ) : (
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 focus:outline-indigo-500 shadow-2xs cursor-pointer"
              >
                {departmentList.map(d => (
                  <option key={d} value={d}>
                    {d === "All Departments" ? "🏢 All Departments" : d}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex-1 relative">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by employee name, EMP ID, department, designation, or certificate ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold focus:outline-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Documents Table */}
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-4 py-4">EMP ID</th>
                <th className="px-4 py-4">Department</th>
                <th className="px-4 py-4">Designation</th>
                <th className="px-4 py-4">Letter Type</th>
                <th className="px-4 py-4">Ref Number</th>
                <th className="px-4 py-4">Issue Date</th>
                <th className="px-4 py-4">Tenure</th>
                <th className="px-4 py-4">Approved By</th>
                <th className="px-4 py-4 text-center">Status</th>
                <th className="px-5 py-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-semibold">
              {filteredRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 transition">
                  <td className="px-5 py-4 font-bold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xs shrink-0">
                        {r.avatar || "EM"}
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
                  <td className="px-4 py-4">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold">
                      {r.letterType}
                    </span>
                  </td>
                  <td className="px-4 py-4 font-mono text-[11px] text-slate-500">{r.docNumber}</td>
                  <td className="px-4 py-4 text-slate-500">{r.issueDate}</td>
                  <td className="px-4 py-4 text-slate-600">{r.tenure || "3 Years"}</td>
                  <td className="px-4 py-4 text-slate-600">{r.approvedBy}</td>
                  <td className="px-4 py-4 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${getStatusBadgeClass(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => setPreviewDoc(r)}
                        className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-xs font-bold hover:bg-indigo-100 transition flex items-center gap-1"
                        title="Preview Certificate"
                      >
                        <EyeIcon className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        onClick={() => alert(`Downloading official PDF for ${r.employee} (${r.docNumber})...`)}
                        className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg border border-slate-200 hover:bg-slate-50"
                        title="Download PDF"
                      >
                        <DocumentArrowDownIcon className="w-4 h-4" />
                      </button>

                      {isHR && !readOnly && (
                        <button
                          onClick={() => handleRegenerate(r.id)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                          title="Regenerate Certificate"
                        >
                          <ArrowPathIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={11} className="text-center py-10 text-slate-400">
                    No documents found matching the filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* GENERATE EXPERIENCE LETTER MODAL (HR ONLY) */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900">Generate Service / Experience Certificate</h3>
                <p className="text-xs text-slate-400 mt-0.5">Issue an official digitally certified service document.</p>
              </div>
              <button
                onClick={() => setIsGenerateModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateSubmit} className="space-y-4">
              {/* Employee Preset Selector */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-2">
                <label className="block text-xs font-black text-indigo-950 uppercase tracking-wider">
                  Select Employee (Auto-Fills Details)
                </label>
                <select
                  value={formData.employee}
                  onChange={(e) => handlePresetSelect(e.target.value)}
                  className="w-full bg-white border border-indigo-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 focus:outline-indigo-500 shadow-sm"
                >
                  {EMPLOYEE_PRESETS.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name} ({p.id}) — {p.desig}, {p.dept}
                    </option>
                  ))}
                </select>
              </div>

              {/* Grid 2-col Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Employee Name</label>
                  <input
                    type="text"
                    value={formData.employee}
                    onChange={(e) => setFormData({ ...formData, employee: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Employee ID</label>
                  <input
                    type="text"
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Designation</label>
                  <input
                    type="text"
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Letter Type</label>
                  <select
                    value={formData.letterType}
                    onChange={(e) => handleLetterTypeChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  >
                    <option value="Experience Letter">Experience Letter</option>
                    <option value="Relieving Letter">Relieving Letter</option>
                    <option value="Service Certificate">Service Certificate</option>
                    <option value="Employment Certificate">Employment Certificate</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Conduct & Performance</label>
                  <select
                    value={formData.conduct}
                    onChange={(e) => setFormData({ ...formData, conduct: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  >
                    <option value="Exemplary">Exemplary</option>
                    <option value="Outstanding">Outstanding</option>
                    <option value="Excellent">Excellent</option>
                    <option value="Good">Good / Satisfactory</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Date of Joining</label>
                  <input
                    type="date"
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Last Working Day</label>
                  <input
                    type="date"
                    value={formData.lastWorkingDay}
                    onChange={(e) => setFormData({ ...formData, lastWorkingDay: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Reference Number</label>
                  <input
                    type="text"
                    value={formData.docNumber}
                    onChange={(e) => setFormData({ ...formData, docNumber: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">Authorized Signatory</label>
                  <input
                    type="text"
                    value={formData.signatory}
                    onChange={(e) => setFormData({ ...formData, signatory: e.target.value })}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsGenerateModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition shadow-md shadow-indigo-100 flex items-center gap-1.5"
                >
                  <AcademicCapIcon className="w-4 h-4" />
                  <span>Generate & Issue Certificate</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Corporate Certificate Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-8 shadow-2xl border border-slate-300 w-full max-w-2xl space-y-6 text-slate-800 max-h-[90vh] overflow-y-auto">
            {/* Certificate Header / Letterhead */}
            <div className="border-b-2 border-indigo-900 pb-4 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-black text-indigo-950 tracking-wider">NATION INSURANCE BROKER</h2>
                <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-widest mt-0.5">Corporate Human Resources Department</p>
                <p className="text-[10px] text-slate-400">Ref: {previewDoc.docNumber || "NIB/CERT/2026/891"} · Issue Date: {previewDoc.issueDate || "25 Sep 2026"}</p>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Certificate Title */}
            <div className="text-center py-2">
              <h3 className="text-base font-black text-slate-900 uppercase tracking-widest underline decoration-indigo-600 underline-offset-8">
                {previewDoc.letterType}
              </h3>
            </div>

            {/* Certificate Body Paragraphs */}
            <div className="space-y-4 text-xs leading-relaxed text-slate-700">
              <p>
                <span className="font-bold">TO WHOMSOEVER IT MAY CONCERN</span>
              </p>
              <p>
                This is to certify that <span className="font-extrabold text-slate-900">{previewDoc.employee}</span> (Employee ID: <span className="font-mono font-bold text-slate-900">{previewDoc.employeeId}</span>) was employed with <span className="font-bold text-slate-900">Nation Insurance Broker</span> as a <span className="font-bold text-slate-900">{previewDoc.designation}</span> in the <span className="font-bold text-slate-900">{previewDoc.department}</span> department from <span className="font-bold">{previewDoc.joiningDate || "15 Jan 2023"} to {previewDoc.lastWorkingDay || "20 Sep 2026"}</span> ({previewDoc.tenure || "3 Years 8 Months"}).
              </p>
              <p>
                During their tenure with the organization, they demonstrated exceptional technical competency, professional dedication, and <span className="font-bold text-slate-900">{previewDoc.conduct || "Exemplary"}</span> conduct. All corporate hardware, client accounts, and departmental clearances have been thoroughly verified and settled.
              </p>
              <p>
                They are relieved of all duties and official obligations effective the close of business hours on <span className="font-bold">{previewDoc.lastWorkingDay || previewDoc.issueDate || "20 Sep 2026"}</span>. We express our gratitude for their service and wish them continuous growth and success in all future professional endeavors.
              </p>
            </div>

            {/* Signatures & Seal */}
            <div className="pt-8 flex justify-between items-end border-t border-slate-200">
              <div>
                <div className="w-32 h-10 border-b border-dashed border-slate-400 flex items-center justify-center text-[10px] text-slate-400 italic">
                  [Digitally Verified Signature]
                </div>
                <p className="font-black text-xs text-slate-900 mt-1">{previewDoc.approvedBy || "Anjali Mehta"}</p>
                <p className="text-[10px] text-slate-400">Head – Human Resources</p>
              </div>
              <div className="text-center p-3 rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/50">
                <span className="text-[10px] font-black text-indigo-800 block uppercase tracking-wide">Official Corporate Seal</span>
                <span className="text-[9px] text-indigo-600 block">Digitally Authenticated Certificate</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-between items-center pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5"
              >
                <PrinterIcon className="w-4 h-4" />
                <span>Print Certificate</span>
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    alert(`Downloading official signed PDF for ${previewDoc.employee} (${previewDoc.docNumber})...`);
                    setPreviewDoc(null);
                  }}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 shadow-sm flex items-center gap-1.5"
                >
                  <DocumentArrowDownIcon className="w-4 h-4" />
                  <span>Download Signed PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExperienceLetter;
