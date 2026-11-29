// Frontend/src/components/Exit/TerminationLetter.jsx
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
  DocumentTextIcon,
  ExclamationTriangleIcon,
  BanknotesIcon,
  BuildingOffice2Icon,
  UserCircleIcon,
  CalendarDaysIcon,
  CheckBadgeIcon
} from "@heroicons/react/24/outline";
import { SAMPLE_TERMINATIONS, getStatusBadgeClass, matchesDepartment } from "./exitData";

const TERMINATION_TYPES = [
  "All",
  "Performance",
  "Restructuring",
  "Mutual Separation",
  "Contract Expiry",
  "Policy Non-Adherence"
];

// Presets for new termination issuance
const EMPLOYEE_PRESETS = [
  {
    name: "Rohan Mehra",
    id: "EMP-TECH-401",
    dept: "Engineering & IT Operations",
    desig: "Systems Engineer",
    email: "rohan.mehra@nibhr.com",
    doj: "2023-04-10"
  },
  {
    name: "Sanya Malhotra",
    id: "EMP-MKT-302",
    dept: "Sales & Marketing",
    desig: "Marketing Associate",
    email: "sanya.malhotra@nibhr.com",
    doj: "2024-01-15"
  },
  {
    name: "Vikram Saxena",
    id: "EMP-FIN-205",
    dept: "Finance & Accounts",
    desig: "Senior Billing Analyst",
    email: "vikram.saxena@nibhr.com",
    doj: "2022-08-01"
  },
  {
    name: "Kunal Deshmukh",
    id: "EMP-OPS-512",
    dept: "Underwriting & Operations",
    desig: "Operations Associate",
    email: "kunal.deshmukh@nibhr.com",
    doj: "2025-12-01"
  },
  {
    name: "Ananya Roy",
    id: "EMP-CS-119",
    dept: "Front Desk & Administration",
    desig: "Administration Executive",
    email: "ananya.roy@nibhr.com",
    doj: "2023-11-12"
  }
];

const TerminationLetter = ({ user, isHR: propIsHR, isDeptHead: propIsDeptHead, isEmployee: propIsEmployee, readOnly, departmentFilter: propDeptFilter }) => {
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
      const stored = localStorage.getItem("hrms_exit_term_letters");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map(r => ({
            ...r,
            department: (String(r.department || "").trim().toLowerCase() === "information technology" || String(r.department || "").trim().toLowerCase() === "engineering") ? "Engineering & IT Operations" : r.department
          }));
          const ids = new Set(normalized.map(p => String(p.employeeId || p.id)));
          const missing = SAMPLE_TERMINATIONS.filter(s => !ids.has(String(s.employeeId || s.id)));
          const merged = [...normalized, ...missing];
          localStorage.setItem("hrms_exit_term_letters", JSON.stringify(merged));
          return merged;
        }
      }
    } catch (e) {}
    return SAMPLE_TERMINATIONS;
  };

  const [records, setRecords] = useState(getInitialRecords);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("All");
  const [selectedDept, setSelectedDept] = useState(isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations") : (propDeptFilter || "All Departments"));
  const [previewDoc, setPreviewDoc] = useState(null);
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);

  const persistAndSync = (newRecords) => {
    setRecords(newRecords);
    try {
      localStorage.setItem("hrms_exit_term_letters", JSON.stringify(newRecords));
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

  // Listen for real-time exit updates across dashboards
  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem("hrms_exit_term_letters");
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

  // New termination form state
  const [formData, setFormData] = useState({
    employee: EMPLOYEE_PRESETS[0].name,
    employeeId: EMPLOYEE_PRESETS[0].id,
    department: EMPLOYEE_PRESETS[0].dept,
    designation: EMPLOYEE_PRESETS[0].desig,
    email: EMPLOYEE_PRESETS[0].email,
    joiningDate: EMPLOYEE_PRESETS[0].doj,
    terminationType: "Restructuring",
    effectiveDate: new Date().toISOString().split("T")[0],
    noticePeriod: "30 Days Notice Pay",
    severanceAmount: 100000,
    reason: "Corporate restructuring and department operational realignment.",
    remarks: "Full and final dues and severance package calculated in accordance with corporate separation policies.",
    authorizedBy: "Anjali Mehta (Director - HR)"
  });

  const handleSelectPreset = (empId) => {
    const emp = EMPLOYEE_PRESETS.find(e => e.id === empId);
    if (emp) {
      setFormData(prev => ({
        ...prev,
        employee: emp.name,
        employeeId: emp.id,
        department: emp.dept,
        designation: emp.desig,
        email: emp.email,
        joiningDate: emp.doj
      }));
    }
  };

  const handleIssueSubmit = (e) => {
    e.preventDefault();
    const newRecord = {
      id: Date.now(),
      employee: formData.employee,
      employeeId: formData.employeeId,
      department: formData.department,
      designation: formData.designation,
      terminationType: formData.terminationType,
      terminationDate: new Date().toISOString().split("T")[0],
      effectiveDate: formData.effectiveDate,
      noticePeriod: formData.noticePeriod,
      severanceAmount: Number(formData.severanceAmount || 0),
      reason: formData.reason,
      remarks: formData.remarks,
      refNumber: `NIB/TERM/2026/${Math.floor(100 + Math.random() * 900)}`,
      authorizedBy: formData.authorizedBy,
      status: "Issued",
      avatar: formData.employee.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2),
      email: formData.email,
      joiningDate: formData.joiningDate
    };

    const updated = [newRecord, ...records];
    persistAndSync(updated);
    setIsIssueModalOpen(false);
    setPreviewDoc(newRecord);
  };

  const departmentList = useMemo(() => {
    const depts = new Set(["All Departments"]);
    records.forEach(r => {
      if (r.department) depts.add(r.department.trim());
    });
    ["Information Technology", "Sales & Marketing", "Finance & Accounts", "Underwriting & Operations", "Front Desk & Administration", "Human Resources"].forEach(d => depts.add(d));
    return Array.from(depts);
  }, [records]);

  const filteredRecords = useMemo(() => {
    let list = records;

    // Strict Employee Isolation: Employees only view their own termination record if any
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
      const matchType = selectedType === "All" || r.terminationType === selectedType;
      const targetDept = isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations").trim() : String(selectedDept).trim();
      const isAll = !isDeptHead && (!selectedDept || targetDept.toLowerCase() === "all departments" || targetDept.toLowerCase() === "all");
      const matchDept = isAll || matchesDepartment(r.department, targetDept);
      const matchSearch =
        String(r.employee || "").toLowerCase().includes(search.toLowerCase()) ||
        String(r.employeeId || "").toLowerCase().includes(search.toLowerCase()) ||
        String(r.department || "").toLowerCase().includes(search.toLowerCase()) ||
        (r.refNumber && String(r.refNumber).toLowerCase().includes(search.toLowerCase()));
      return matchType && matchDept && matchSearch;
    });
  }, [records, selectedType, selectedDept, search, isDeptHead, propDeptFilter, user, isEmployee]);

  const summaryStats = useMemo(() => {
    const total = filteredRecords.length;
    const restructuring = filteredRecords.filter(r => r.terminationType === "Restructuring").length;
    const performance = filteredRecords.filter(r => r.terminationType === "Performance").length;
    const totalSeverance = filteredRecords.reduce((sum, r) => sum + Number(r.severanceAmount || 0), 0);
    return { total, restructuring, performance, totalSeverance };
  }, [filteredRecords]);

  return (
    <div className="space-y-6 font-sans">
      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total Terminations</span>
          <p className="text-2xl font-black text-slate-900 tracking-tight">{summaryStats.total}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-rose-500 block tracking-wider">Performance-Based</span>
          <p className="text-2xl font-black text-rose-600 tracking-tight">{summaryStats.performance}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-indigo-500 block tracking-wider">Restructuring</span>
          <p className="text-2xl font-black text-indigo-600 tracking-tight">{summaryStats.restructuring}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-emerald-500 block tracking-wider">Severance Disbursed</span>
          <p className="text-2xl font-black text-emerald-600 tracking-tight font-mono">₹{summaryStats.totalSeverance.toLocaleString("en-IN")}</p>
        </div>
      </div>

      {/* Header & Filter Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Corporate Termination Registry</h2>
            <p className="text-xs text-slate-400 mt-0.5">Formal issuance and tracking of involuntary separations, severance packages, and termination notices.</p>
          </div>
          <div className="flex items-center gap-2">
            {isHR && (
              <button
                onClick={() => setIsIssueModalOpen(true)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                <span>Issue Termination Letter</span>
              </button>
            )}
          </div>
        </div>

        {/* Termination Type Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap gap-2">
            {TERMINATION_TYPES.map((type) => (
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
            Showing: <span className="text-rose-700 font-extrabold">{filteredRecords.length}</span> Records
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
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 focus:outline-rose-500 shadow-2xs cursor-pointer"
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
              placeholder="Search by employee name, EMP ID, designation, or ref number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold focus:outline-rose-500"
            />
          </div>
        </div>
      </div>

      {/* Terminations Table */}
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-4 py-4">EMP ID</th>
                <th className="px-4 py-4">Department</th>
                <th className="px-4 py-4">Designation</th>
                <th className="px-4 py-4">Termination Category</th>
                <th className="px-4 py-4">Effective Date</th>
                <th className="px-4 py-4">Notice Terms</th>
                <th className="px-4 py-4 text-right">Severance (₹)</th>
                <th className="px-4 py-4">Ref Number</th>
                <th className="px-4 py-4 text-center">Status</th>
                <th className="px-5 py-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-semibold">
              {filteredRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 transition">
                  <td className="px-5 py-4 font-bold text-slate-900">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-rose-50 border border-rose-100 text-rose-700 flex items-center justify-center font-black text-xs shrink-0">
                        {r.avatar || "TM"}
                      </div>
                      <div>
                        <span className="block font-bold text-slate-900">{r.employee}</span>
                        <span className="text-[10px] text-slate-400">{r.email}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 font-mono font-bold text-rose-700">{r.employeeId}</td>
                  <td className="px-4 py-4 text-slate-600">{r.department}</td>
                  <td className="px-4 py-4 text-slate-600">{r.designation}</td>
                  <td className="px-4 py-4">
                    <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-100 text-[10px] font-bold">
                      {r.terminationType}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-slate-700 font-bold">{r.effectiveDate}</td>
                  <td className="px-4 py-4 text-slate-500">{r.noticePeriod}</td>
                  <td className="px-4 py-4 text-right font-mono font-bold text-emerald-600">
                    {r.severanceAmount > 0 ? `₹${r.severanceAmount.toLocaleString("en-IN")}` : "₹0 (Dismissal)"}
                  </td>
                  <td className="px-4 py-4 font-mono text-[11px] text-slate-600">{r.refNumber}</td>
                  <td className="px-4 py-4 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${getStatusBadgeClass(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => setPreviewDoc(r)}
                        className="px-2.5 py-1 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-bold hover:bg-rose-100 transition flex items-center gap-1 cursor-pointer"
                        title="Preview Official Letter"
                      >
                        <EyeIcon className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        onClick={() => alert(`Downloading formal signed termination notice for ${r.employee}...`)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        title="Download PDF"
                      >
                        <DocumentArrowDownIcon className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => {
                          setPreviewDoc(r);
                          setTimeout(() => window.print(), 300);
                        }}
                        className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        title="Print Letter"
                      >
                        <PrinterIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={11} className="text-center py-12 text-slate-400 font-bold">
                    No termination records found {selectedDept !== "All Departments" ? `for ${selectedDept}` : ""}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. CORPORATE TERMINATION LETTER PREVIEW MODAL */}
      {/* ========================================================================= */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-sans">
          <div className="bg-white rounded-3xl p-8 shadow-2xl border border-slate-300 w-full max-w-2xl max-h-[92vh] overflow-y-auto space-y-6 text-slate-800">
            {/* Header / Letterhead */}
            <div className="border-b-2 border-rose-900 pb-4 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-black text-slate-950 tracking-wider">NATION INSURANCE BROKER</h2>
                <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-widest mt-0.5">Human Resources & Employee Relations Directorate</p>
                <p className="text-[10px] text-rose-700 font-bold mt-1">Ref No: {previewDoc.refNumber} · Date: {previewDoc.terminationDate || new Date().toISOString().split("T")[0]}</p>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Confidential Badge */}
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-full">
                Strictly Private & Confidential
              </span>
              <span className="text-xs text-slate-500 font-semibold">Mode: Formal Delivery</span>
            </div>

            {/* Recipient Details */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 text-xs space-y-1">
              <p><span className="text-slate-500">To:</span> <strong className="text-slate-900">{previewDoc.employee}</strong></p>
              <p><span className="text-slate-500">Employee ID:</span> <strong className="font-mono text-slate-800">{previewDoc.employeeId}</strong></p>
              <p><span className="text-slate-500">Designation:</span> <strong className="text-slate-800">{previewDoc.designation}</strong></p>
              <p><span className="text-slate-500">Department:</span> <strong className="text-slate-800">{previewDoc.department}</strong></p>
            </div>

            {/* Subject */}
            <div className="border-b pb-2">
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                Subject: Notice of Termination of Employment Contract
              </h3>
            </div>

            {/* Formal Body Paragraphs */}
            <div className="space-y-3.5 text-xs leading-relaxed text-slate-700">
              <p>Dear {previewDoc.employee},</p>
              
              <p>
                We are writing to formally notify you that your employment with <strong className="text-slate-900">Nation Insurance Broker</strong> in the capacity of <strong className="text-slate-900">{previewDoc.designation}</strong> within the <strong className="text-slate-900">{previewDoc.department}</strong> department is hereby terminated, effective from the close of business on <strong className="text-slate-900">{previewDoc.effectiveDate}</strong>.
              </p>

              <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200 text-xs">
                <span className="font-bold text-amber-900 block mb-0.5">Basis & Grounds for Separation:</span>
                <p className="text-amber-800">{previewDoc.reason}</p>
                {previewDoc.remarks && <p className="text-amber-700 text-[11px] mt-1">{previewDoc.remarks}</p>}
              </div>

              <p>
                In accordance with your employment agreement and corporate severance guidelines, you are entitled to <strong className="text-slate-900">{previewDoc.noticePeriod}</strong>. A severance compensation of <strong className="font-mono font-bold text-slate-900">₹{Number(previewDoc.severanceAmount || 0).toLocaleString("en-IN")}</strong> along with earned salary and accrued leave balance will be disbursed following complete No Dues certification.
              </p>

              <div className="space-y-1.5 pt-1">
                <span className="font-bold text-slate-900 block">Separation Handover Instructions:</span>
                <ul className="list-disc pl-5 space-y-1 text-[11px] text-slate-600">
                  <li>Surrender all company-issued laptops, ID badges, fobs, corporate mobile SIMs, and intellectual property by {previewDoc.effectiveDate}.</li>
                  <li>Complete departmental handover notes with your designated reporting authority.</li>
                  <li>Verify zero financial dues with Finance & Accounts department for expedited F&F release.</li>
                </ul>
              </div>

              <p className="text-[11px] text-slate-500 italic pt-2">
                You are reminded of your continuing non-disclosure and confidentiality obligations as per Section 11 of your Employment Agreement.
              </p>
            </div>

            {/* Signatures & Corporate Seal */}
            <div className="pt-6 flex justify-between items-end border-t border-slate-200">
              <div>
                <div className="w-28 h-10 border-b border-dashed border-slate-400 flex items-center justify-center text-[10px] text-slate-400 italic">
                  [Digitally Signed]
                </div>
                <p className="font-black text-xs text-slate-900 mt-1">{previewDoc.authorizedBy || "Anjali Mehta"}</p>
                <p className="text-[10px] text-slate-400">Head – Corporate Human Resources</p>
              </div>

              <div className="text-center p-3 rounded-xl border-2 border-dashed border-rose-200 bg-rose-50/50">
                <span className="text-[10px] font-black text-rose-800 block uppercase tracking-wider">Official Corporate Stamp</span>
                <span className="text-[9px] text-rose-600 block">Digitally Authenticated Notice</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-between items-center pt-3 border-t">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <PrinterIcon className="w-4 h-4" />
                <span>Print Official Notice</span>
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    alert(`Downloading official termination document for ${previewDoc.employee}...`);
                    setPreviewDoc(null);
                  }}
                  className="px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-700 shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <DocumentArrowDownIcon className="w-4 h-4" />
                  <span>Download Signed Notice PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. ISSUE TERMINATION LETTER MODAL (AUTO-FILL & CUSTOMIZE) */}
      {/* ========================================================================= */}
      {isIssueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in font-sans">
          <div className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-300 w-full max-w-xl max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 tracking-tight">Issue Official Termination Letter</h3>
                <p className="text-xs text-slate-400">Generate, customize, and issue formal termination notice with severance.</p>
              </div>
              <button
                onClick={() => setIsIssueModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleIssueSubmit} className="space-y-4 text-xs">
              {/* Employee Selection Dropdown */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select Employee (Auto-fills Profile Details):</label>
                <select
                  value={formData.employeeId}
                  onChange={(e) => handleSelectPreset(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:outline-rose-500"
                >
                  {EMPLOYEE_PRESETS.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.id}) — {emp.desig}, {emp.dept}
                    </option>
                  ))}
                </select>
              </div>

              {/* Auto-filled Read-Only Badges */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Department</span>
                  <span className="font-bold text-slate-800">{formData.department}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Designation</span>
                  <span className="font-bold text-slate-800">{formData.designation}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Official Email</span>
                  <span className="font-mono text-slate-700">{formData.email}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Date of Joining</span>
                  <span className="font-bold text-slate-800">{formData.joiningDate}</span>
                </div>
              </div>

              {/* Termination Parameters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Termination Category:</label>
                  <select
                    value={formData.terminationType}
                    onChange={(e) => setFormData({ ...formData, terminationType: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-rose-500"
                  >
                    <option value="Restructuring">Restructuring & Downsizing</option>
                    <option value="Performance">Performance-Based</option>
                    <option value="Mutual Separation">Mutual Separation Agreement</option>
                    <option value="Contract Expiry">Contract Conclusion</option>
                    <option value="Policy Non-Adherence">Policy Non-Adherence / Misconduct</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Effective Termination Date:</label>
                  <input
                    type="date"
                    value={formData.effectiveDate}
                    onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Notice / Severance Terms:</label>
                  <input
                    type="text"
                    value={formData.noticePeriod}
                    onChange={(e) => setFormData({ ...formData, noticePeriod: e.target.value })}
                    placeholder="e.g. 30 Days Notice Pay"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-rose-500"
                    required
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Severance Amount (₹):</label>
                  <input
                    type="number"
                    value={formData.severanceAmount}
                    onChange={(e) => setFormData({ ...formData, severanceAmount: e.target.value })}
                    placeholder="e.g. 100000"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold font-mono focus:outline-rose-500"
                    required
                  />
                </div>
              </div>

              {/* Reason / Justification */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Grounds / Reason for Termination:</label>
                <textarea
                  rows={2}
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-rose-500"
                  required
                />
              </div>

              {/* Remarks */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Additional HR Remarks:</label>
                <textarea
                  rows={2}
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold focus:outline-rose-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setIsIssueModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-sm cursor-pointer"
                >
                  Issue & Generate Letter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TerminationLetter;
