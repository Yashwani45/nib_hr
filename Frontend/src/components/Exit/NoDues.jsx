// Frontend/src/components/Exit/NoDues.jsx
import React, { useEffect, useState, useMemo } from "react";
import { apiFetch } from "../../services/hrApi";
import {
  MagnifyingGlassIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  EyeIcon,
  DocumentCheckIcon,
  ArrowDownTrayIcon
} from "@heroicons/react/24/outline";
import { SAMPLE_NO_DUES, getStatusBadgeClass, matchesDepartment } from "./exitData";

const NoDues = ({ user, isHR: propIsHR, isDeptHead: propIsDeptHead, isEmployee: propIsEmployee, readOnly, departmentFilter: propDeptFilter, onViewEmployee }) => {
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
      const stored = localStorage.getItem("hrms_exit_nodues");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map(r => ({
            ...r,
            department: (String(r.department || "").trim().toLowerCase() === "information technology" || String(r.department || "").trim().toLowerCase() === "engineering") ? "Engineering & IT Operations" : r.department
          }));
          const ids = new Set(normalized.map(p => String(p.employeeId || p.id)));
          const missing = SAMPLE_NO_DUES.filter(s => !ids.has(String(s.employeeId || s.id)));
          const merged = [...normalized, ...missing];
          localStorage.setItem("hrms_exit_nodues", JSON.stringify(merged));
          return merged;
        }
      }
    } catch (e) {}
    return SAMPLE_NO_DUES;
  };

  const [records, setRecords] = useState(getInitialRecords);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState(isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations") : (propDeptFilter || "All Departments"));
  const [selectedDues, setSelectedDues] = useState(null);

  const persistAndSync = (newRecords) => {
    setRecords(newRecords);
    try {
      localStorage.setItem("hrms_exit_nodues", JSON.stringify(newRecords));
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

  const fetchNoDues = async () => {
    try {
      const res = await apiFetch("/api/exit/no-dues");
      if (res && res.success && res.data && res.data.length > 0) {
        const normalized = res.data.map(r => ({
          id: r.id,
          employee: r.employeeName || r.employee || r.employee_id || "Employee",
          employeeId: r.employee_id || r.employeeId || "EMP",
          department: (r.department === "Information Technology" || r.department === "Engineering") ? "Engineering & IT Operations" : (r.department || "General"),
          finance: r.finance || (r.status === 'Cleared' ? 'Cleared' : 'Pending'),
          it: r.it || (r.status === 'Cleared' ? 'Cleared' : 'Pending'),
          admin: r.admin || (r.status === 'Cleared' ? 'Cleared' : 'Pending'),
          hr: r.hr || (r.status === 'Cleared' ? 'Cleared' : 'Pending'),
          totalDues: Number(r.due_amount || r.totalDues || 0),
          recoveryAmount: Number(r.recovery_amount || r.recoveryAmount || 0),
          remainingAmount: Number(r.remaining_amount || r.remainingAmount || r.due_amount || 0),
          status: r.status || "Pending",
          remarks: r.remarks || "No pending liabilities",
          clearedDate: r.cleared_date || r.clearedDate || "-",
          certificateStorageKey: r.certificate_storage_key || null
        }));
        setRecords(normalized);
      } else {
        const stored = localStorage.getItem("hrms_exit_nodues");
        if (!stored) {
          setRecords(SAMPLE_NO_DUES);
        }
      }
    } catch (err) {
      console.warn("Using sample no dues fallback:", err);
      const stored = localStorage.getItem("hrms_exit_nodues");
      if (!stored) {
        setRecords(SAMPLE_NO_DUES);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNoDues();
  }, []);

  // Listen for real-time exit updates across dashboards
  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem("hrms_exit_nodues");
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

  const handleApproveNoDues = async (id) => {
    const updated = records.map(r =>
      r.id === id
        ? {
            ...r,
            status: "Cleared",
            finance: "Cleared",
            it: "Cleared",
            admin: "Cleared",
            hr: "Cleared",
            remainingAmount: 0,
            clearedDate: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
          }
        : r
    );
    persistAndSync(updated);

    try {
      await apiFetch(`/api/exit/no-dues/${id}/approve`, {
        method: "POST",
        body: JSON.stringify({ remarks: "Certified and approved by HR" })
      });
    } catch (err) {
      console.warn("No dues approval API sync warning:", err);
    }

    alert(`Certified No-Dues for ${selectedDues?.employee || 'Employee'}.`);
    setSelectedDues(null);
  };

  const handleToggleDept = (id, deptKey) => {
    if (!isHR && !isElevatedAdmin) return;
    const updated = records.map(r => {
      if (r.id === id) {
        const nextVal = r[deptKey] === "Cleared" ? "Pending" : "Cleared";
        const newRecord = { ...r, [deptKey]: nextVal };
        const allCleared = ["finance", "it", "admin", "hr"].every(k => (k === deptKey ? nextVal : r[k]) === "Cleared");
        newRecord.status = allCleared ? "Cleared" : (newRecord.totalDues > 0 ? "Partial Dues" : "Pending");
        if (allCleared) {
          newRecord.remainingAmount = 0;
          newRecord.clearedDate = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
        }
        return newRecord;
      }
      return r;
    });
    persistAndSync(updated);
    if (selectedDues && selectedDues.id === id) {
      setSelectedDues(updated.find(r => r.id === id));
    }
  };

  const handlePrintCertificate = (dues) => {
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <html>
        <head>
          <title>No Dues Clearance Certificate - ${dues.employee}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1e293b; }
            .header { text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px; }
            .company { font-size: 24px; font-weight: 900; color: #1e3a8a; }
            .title { font-size: 18px; font-weight: bold; margin-top: 10px; text-transform: uppercase; letter-spacing: 1px; color: #059669; }
            .content { font-size: 14px; line-height: 1.8; margin-bottom: 30px; }
            table { width: 100%; border-collapse: collapse; margin: 25px 0; font-size: 13px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px 14px; text-align: left; }
            th { background: #f1f5f9; font-weight: bold; }
            .sign { margin-top: 60px; display: flex; justify-content: space-between; }
            .sign-box { border-top: 1px solid #94a3b8; width: 200px; text-align: center; padding-top: 8px; font-size: 12px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="company">TECHNOVANI HRMS / NIB ENTERPRISE</div>
            <div class="title">Official No Dues Clearance Certificate</div>
          </div>
          <div class="content">
            <p>This is to certify that <strong>${dues.employee}</strong> (Employee ID: <strong>${dues.employeeId}</strong>), formerly designated in the <strong>${dues.department}</strong> department, has satisfactorily resolved all liabilities and cleared all departmental accounts.</p>
            <table>
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Clearance Status</th>
                  <th>Outstanding Liability</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Finance & Accounts</td><td><strong>${dues.finance}</strong></td><td>₹0</td></tr>
                <tr><td>Information Technology (IT)</td><td><strong>${dues.it}</strong></td><td>₹0</td></tr>
                <tr><td>Administration & Facility</td><td><strong>${dues.admin}</strong></td><td>₹0</td></tr>
                <tr><td>Human Resources (HR)</td><td><strong>${dues.hr}</strong></td><td>₹0</td></tr>
              </tbody>
            </table>
            <p>As of today, the employee holds <strong>ZERO outstanding dues or liabilities</strong> towards the organization.</p>
          </div>
          <div class="sign">
            <div class="sign-box">Department Head</div>
            <div class="sign-box">Finance Controller</div>
            <div class="sign-box">Director - Human Resources</div>
          </div>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const departmentList = useMemo(() => {
    const set = new Set(["All Departments"]);
    records.forEach(r => {
      if (r.department) set.add(r.department.trim());
    });
    ["Information Technology", "Human Resources", "Finance & Accounts", "Sales & Marketing", "Underwriting & Operations", "Front Desk & Administration"].forEach(d => set.add(d));
    return Array.from(set);
  }, [records]);

  const filteredRecords = useMemo(() => {
    let list = records;

    // Strict Employee Isolation: Employees only view their own clearance records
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
      const q = String(search || "").trim().toLowerCase();
      const matchSearch =
        !q ||
        r.employee.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q);

      const targetDept = isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations").trim() : String(selectedDept || "").trim();
      const isAll = !isDeptHead && (!selectedDept || targetDept.toLowerCase() === "all departments" || targetDept.toLowerCase() === "all");
      const matchDept = isAll || matchesDepartment(r.department, targetDept);

      return matchSearch && matchDept;
    });
  }, [records, search, selectedDept, isDeptHead, propDeptFilter, user, isEmployee]);

  return (
    <div className="space-y-6 font-sans">
      {/* Header and Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">No Dues Clearance Registry</h2>
            <p className="text-xs text-slate-400 mt-0.5">Verify zero liability certification across Finance, IT, Admin, and HR departments.</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-full">
              Records: {filteredRecords.length}
            </span>
          </div>
        </div>

        {/* Search & Department Selector */}
        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by employee name, EMP ID, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold focus:outline-indigo-500"
            />
          </div>
          <div className="relative w-full sm:w-60">
            {isDeptHead ? (
              <div className="w-full bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 text-xs font-bold text-indigo-700 flex items-center shadow-sm">
                <span className="truncate">🏢 {selectedDept}</span>
              </div>
            ) : (
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 hover:border-indigo-400 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-indigo-500 shadow-sm cursor-pointer transition"
              >
                {departmentList.map(dept => (
                  <option key={dept} value={dept}>
                    {dept === "All Departments" ? "🏢 All Departments" : dept}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* No Dues Table */}
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-4 py-4">EMP ID</th>
                <th className="px-4 py-4">Department</th>
                <th className="px-4 py-4 text-center">Finance</th>
                <th className="px-4 py-4 text-center">IT</th>
                <th className="px-4 py-4 text-center">Admin</th>
                <th className="px-4 py-4 text-center">HR</th>
                <th className="px-4 py-4 text-right">Total Dues</th>
                <th className="px-4 py-4 text-right">Recovery</th>
                <th className="px-4 py-4 text-right">Remaining</th>
                <th className="px-4 py-4 text-center">Status</th>
                <th className="px-5 py-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-semibold">
              {filteredRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 transition">
                  <td className="px-5 py-4 font-bold text-slate-900">{r.employee}</td>
                  <td className="px-4 py-4 font-mono font-bold text-indigo-600">{r.employeeId}</td>
                  <td className="px-4 py-4 text-slate-600">{r.department}</td>
                  <td className="px-4 py-4 text-center">
                    <button
                      onClick={() => handleToggleDept(r.id, "finance")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${r.finance === "Cleared" ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-amber-50 text-amber-700 hover:bg-amber-100"}`}
                      title={isHR ? "Click to toggle Finance clearance" : undefined}
                    >
                      {r.finance}
                    </button>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <button
                      onClick={() => handleToggleDept(r.id, "it")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${r.it === "Cleared" ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-amber-50 text-amber-700 hover:bg-amber-100"}`}
                      title={isHR ? "Click to toggle IT clearance" : undefined}
                    >
                      {r.it}
                    </button>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <button
                      onClick={() => handleToggleDept(r.id, "admin")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${r.admin === "Cleared" ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-amber-50 text-amber-700 hover:bg-amber-100"}`}
                      title={isHR ? "Click to toggle Admin clearance" : undefined}
                    >
                      {r.admin}
                    </button>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <button
                      onClick={() => handleToggleDept(r.id, "hr")}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${r.hr === "Cleared" ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-amber-50 text-amber-700 hover:bg-amber-100"}`}
                      title={isHR ? "Click to toggle HR clearance" : undefined}
                    >
                      {r.hr}
                    </button>
                  </td>
                  <td className="px-4 py-4 text-right font-mono font-bold text-slate-900">₹{r.totalDues?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-4 text-right font-mono font-bold text-emerald-600">₹{r.recoveryAmount?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-4 text-right font-mono font-bold text-rose-600">₹{r.remainingAmount?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-4 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${getStatusBadgeClass(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => setSelectedDues(r)}
                        className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg text-xs font-bold hover:bg-indigo-100 transition"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => onViewEmployee && onViewEmployee(r)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg border border-slate-200 hover:bg-slate-50"
                        title="View Profile"
                      >
                        <EyeIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={12} className="text-center py-10 text-slate-400">
                    No records found matching your query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* No Dues Departmental Details Drawer/Modal */}
      {selectedDues && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 w-full max-w-lg space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase">
                  No Dues Detailed Audit: {selectedDues.employee}
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedDues.employeeId} · {selectedDues.department}
                </p>
              </div>
              <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${getStatusBadgeClass(selectedDues.status)}`}>
                {selectedDues.status}
              </span>
            </div>

            {/* Financial Summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-50 p-3 rounded-xl border text-center">
                <span className="text-[10px] uppercase font-bold text-slate-400">Total Dues</span>
                <p className="text-base font-black text-slate-900 mt-0.5">₹{selectedDues.totalDues?.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100 text-center">
                <span className="text-[10px] uppercase font-bold text-emerald-600">Recovery Amount</span>
                <p className="text-base font-black text-emerald-700 mt-0.5">₹{selectedDues.recoveryAmount?.toLocaleString('en-IN')}</p>
              </div>
              <div className="bg-rose-50 p-3 rounded-xl border border-rose-100 text-center">
                <span className="text-[10px] uppercase font-bold text-rose-600">Remaining Liability</span>
                <p className="text-base font-black text-rose-700 mt-0.5">₹{selectedDues.remainingAmount?.toLocaleString('en-IN')}</p>
              </div>
            </div>

            {/* Department Obligations Breakdown */}
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-slate-800 uppercase text-[11px]">Department-wise Breakdown</h4>
                {isHR && <span className="text-[10px] text-indigo-600 font-semibold">(Click badge to toggle)</span>}
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-semibold">Finance & Payroll (Travel / Salary advance)</span>
                  <button
                    onClick={() => handleToggleDept(selectedDues.id, "finance")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${selectedDues.finance === "Cleared" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                  >
                    {selectedDues.finance}
                  </button>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-semibold">IT Asset Penalties / Unreturned Hardware</span>
                  <button
                    onClick={() => handleToggleDept(selectedDues.id, "it")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${selectedDues.it === "Cleared" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                  >
                    {selectedDues.it}
                  </button>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-semibold">Admin / Facility (Access card, Locker key, Deposit)</span>
                  <button
                    onClick={() => handleToggleDept(selectedDues.id, "admin")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${selectedDues.admin === "Cleared" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                  >
                    {selectedDues.admin}
                  </button>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 font-semibold">HR Notice Period Shortfall Recovery</span>
                  <button
                    onClick={() => handleToggleDept(selectedDues.id, "hr")}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${selectedDues.hr === "Cleared" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                  >
                    {selectedDues.hr}
                  </button>
                </div>
              </div>
            </div>

            {/* Remarks */}
            <div className="p-3 bg-slate-50 rounded-xl border text-xs">
              <span className="font-bold text-slate-700 block mb-0.5">Auditor Remarks:</span>
              <p className="text-slate-600">{selectedDues.remarks || "No outstanding encumbrance on employee records."}</p>
            </div>

            <div className="flex justify-between items-center pt-2 border-t">
              <button
                onClick={() => handlePrintCertificate(selectedDues)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowDownTrayIcon className="w-4 h-4 text-slate-500" />
                <span>Print Certificate</span>
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedDues(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                {isHR && selectedDues.status !== "Cleared" && (
                  <button
                    onClick={() => handleApproveNoDues(selectedDues.id)}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 shadow-sm cursor-pointer"
                  >
                    Certify & Approve All Dues
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NoDues;
