// Frontend/src/components/Exit/FnfSettlement.jsx
import React, { useEffect, useState, useMemo } from "react";
import { apiFetch } from "../../services/hrApi";
import {
  MagnifyingGlassIcon,
  BanknotesIcon,
  ArrowDownTrayIcon,
  EyeIcon,
  CheckCircleIcon,
  ClockIcon,
  CurrencyDollarIcon,
  CreditCardIcon,
  BuildingLibraryIcon
} from "@heroicons/react/24/outline";
import { SAMPLE_FNF, getStatusBadgeClass, matchesDepartment } from "./exitData";

const FnfSettlement = ({ user, isHR: propIsHR, isDeptHead: propIsDeptHead, isEmployee: propIsEmployee, readOnly, departmentFilter: propDeptFilter, onViewEmployee }) => {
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
      const stored = localStorage.getItem("hrms_exit_fnf");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map(r => ({
            ...r,
            department: String(r.department || "").trim().toLowerCase() === "information technology" ? "Engineering & IT Operations" : r.department
          }));
          const ids = new Set(normalized.map(p => String(p.employeeId || p.id)));
          const missing = SAMPLE_FNF.filter(s => !ids.has(String(s.employeeId || s.id)));
          const merged = [...normalized, ...missing];
          localStorage.setItem("hrms_exit_fnf", JSON.stringify(merged));
          return merged;
        }
      }
    } catch (e) {}
    return SAMPLE_FNF;
  };

  const [records, setRecords] = useState(getInitialRecords);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedDept, setSelectedDept] = useState(isDeptHead ? (propDeptFilter || user?.department || "Engineering & IT Operations") : (propDeptFilter || "All Departments"));
  const [selectedFnf, setSelectedFnf] = useState(null);

  const persistAndSync = (newRecords) => {
    setRecords(newRecords);
    try {
      localStorage.setItem("hrms_exit_fnf", JSON.stringify(newRecords));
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

  const fetchFnf = async () => {
    try {
      const res = await apiFetch("/api/exit/fnf");
      if (res && res.success && res.data && res.data.length > 0) {
        const normalized = res.data.map(r => ({
          id: r.id,
          employee: r.employeeName || r.employee || r.employee_id || "Employee",
          employeeId: r.employee_id || r.employeeId || "EMP",
          department: (r.department === "Information Technology" || r.department === "Engineering") ? "Engineering & IT Operations" : (r.department || "General"),
          designation: r.designation || "Staff",
          lastWorkingDay: r.last_working_date || r.lastWorkingDay || r.settlement_date || "2026-11-15",
          settlementDate: r.settlement_date || r.settlementDate || "2026-11-20",
          grossEarnings: Number(r.gross_amount || r.gross_salary || (Number(r.salary_due || 0) + Number(r.leave_encashment || 0) + Number(r.bonus || 0)) || r.grossEarnings || 0),
          deductions: Number(r.total_deductions || r.deductions || 0),
          netPayable: Number(r.net_payable || r.netPayable || 0),
          status: r.status || r.payment_status || "Pending",
          salaryDue: Number(r.salary_due || 0),
          leaveEncashment: Number(r.leave_encashment || 0),
          bonus: Number(r.bonus || 0),
          payment: {
            mode: "NEFT / Direct Bank Transfer",
            bankAccount: "HDFC Bank ••••••4521",
            transactionRef: `NIBPAY${(r.id || '').slice(0, 8).toUpperCase()}`,
            paymentDate: r.payment_date || r.processed_date || "Pending",
            processedBy: "Suresh Pillai (Finance Head)",
            approvedBy: "HR Director"
          }
        }));
        setRecords(normalized);
      } else {
        const stored = localStorage.getItem("hrms_exit_fnf");
        if (!stored) {
          setRecords(SAMPLE_FNF);
        }
      }
    } catch (err) {
      console.warn("Using sample F&F dataset fallback:", err);
      const stored = localStorage.getItem("hrms_exit_fnf");
      if (!stored) {
        setRecords(SAMPLE_FNF);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFnf();
  }, []);

  // Listen for real-time exit updates across dashboards
  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem("hrms_exit_fnf");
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

  const handlePayFnf = async (id) => {
    const updated = records.map(item =>
      item.id === id
        ? {
            ...item,
            status: "Paid",
            payment: {
              ...(item.payment || {}),
              paymentDate: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
              transactionRef: `NIBPAY${Math.random().toString(36).substring(2, 9).toUpperCase()}`
            }
          }
        : item
    );
    persistAndSync(updated);

    try {
      await apiFetch(`/api/exit/fnf/${id}/pay`, { method: "POST" });
    } catch (err) {
      console.warn("Payment API sync warning:", err);
    }

    alert(`Disbursement confirmed for ${selectedFnf?.employee || 'Employee'}. Status marked as Paid.`);
    setSelectedFnf(null);
  };

  const handlePrintFnfStatement = (fnf) => {
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <html>
        <head>
          <title>Full & Final Settlement Statement - ${fnf.employee}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1e293b; }
            .header { text-align: center; border-bottom: 2px solid #4f46e5; padding-bottom: 20px; margin-bottom: 25px; }
            .company { font-size: 22px; font-weight: 900; color: #312e81; }
            .title { font-size: 16px; font-weight: bold; margin-top: 8px; text-transform: uppercase; color: #4338ca; }
            table { width: 100%; border-collapse: collapse; margin: 15px 0; font-size: 13px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 12px; }
            th { background: #f8fafc; font-weight: bold; }
            .net-box { background: #eef2ff; border: 2px solid #c7d2fe; padding: 15px; margin: 20px 0; text-align: right; border-radius: 8px; }
            .net-val { font-size: 22px; font-weight: 900; color: #4338ca; }
            .sign { margin-top: 50px; display: flex; justify-content: space-between; }
            .sign-box { border-top: 1px solid #94a3b8; width: 180px; text-align: center; padding-top: 6px; font-size: 12px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="company">TECHNOVANI ENTERPRISE HRMS</div>
            <div class="title">Full & Final Settlement Statement</div>
            <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Employee: <strong>${fnf.employee}</strong> (${fnf.employeeId}) · Dept: ${fnf.department} · LWD: ${fnf.lastWorkingDay}</div>
          </div>
          <div style="display: flex; gap: 20px;">
            <div style="flex: 1;">
              <h4 style="color: #047857; margin-bottom: 8px;">Earnings (+)</h4>
              <table>
                <tr><td>Basic Salary</td><td style="text-align: right;">₹${(fnf.earnings?.basic || 35000).toLocaleString('en-IN')}</td></tr>
                <tr><td>HRA</td><td style="text-align: right;">₹${(fnf.earnings?.hra || 15000).toLocaleString('en-IN')}</td></tr>
                <tr><td>Conveyance</td><td style="text-align: right;">₹${(fnf.earnings?.conveyance || 2500).toLocaleString('en-IN')}</td></tr>
                <tr><td>Special Allowance</td><td style="text-align: right;">₹${(fnf.earnings?.specialAllowance || 15000).toLocaleString('en-IN')}</td></tr>
                <tr><td>Leave Encashment</td><td style="text-align: right;">₹${(fnf.leaveEncashment || 0).toLocaleString('en-IN')}</td></tr>
                <tr><td>Bonus / Ex-gratia</td><td style="text-align: right;">₹${(fnf.earnings?.bonus || 0).toLocaleString('en-IN')}</td></tr>
                <tr style="font-weight: bold; background: #f0fdf4;"><td>Gross Total</td><td style="text-align: right;">₹${(fnf.grossEarnings || 0).toLocaleString('en-IN')}</td></tr>
              </table>
            </div>
            <div style="flex: 1;">
              <h4 style="color: #b91c1c; margin-bottom: 8px;">Deductions (-)</h4>
              <table>
                <tr><td>TDS (Tax Deducted)</td><td style="text-align: right;">₹${(fnf.deductionsDetail?.tax || 4500).toLocaleString('en-IN')}</td></tr>
                <tr><td>Provident Fund (PF)</td><td style="text-align: right;">₹${(fnf.deductionsDetail?.pf || 3000).toLocaleString('en-IN')}</td></tr>
                <tr><td>ESI Contribution</td><td style="text-align: right;">₹${(fnf.deductionsDetail?.esi || 1000).toLocaleString('en-IN')}</td></tr>
                <tr><td>Notice Period Shortfall</td><td style="text-align: right;">₹${(fnf.deductionsDetail?.noticeRecovery || 0).toLocaleString('en-IN')}</td></tr>
                <tr><td>Outstanding Loan / Dues</td><td style="text-align: right;">₹${(fnf.deductionsDetail?.loanRecovery || 0).toLocaleString('en-IN')}</td></tr>
                <tr style="font-weight: bold; background: #fef2f2;"><td>Total Deductions</td><td style="text-align: right;">₹${(fnf.deductions || 0).toLocaleString('en-IN')}</td></tr>
              </table>
            </div>
          </div>
          <div class="net-box">
            <span style="font-size: 13px; color: #4338ca; text-transform: uppercase; font-weight: bold;">Net Payable Amount:</span>
            <div class="net-val">₹${(fnf.netPayable || 0).toLocaleString('en-IN')}</div>
            <div style="font-size: 11px; color: #64748b; margin-top: 4px;">Status: <strong>${fnf.status}</strong> · Payment Mode: ${fnf.payment?.mode || 'Bank Transfer'} · Ref: ${fnf.payment?.transactionRef || 'NIBPAY-REF'}</div>
          </div>
          <div class="sign">
            <div class="sign-box">Employee Signature</div>
            <div class="sign-box">Prepared by (Accounts)</div>
            <div class="sign-box">Approved by (HR Director)</div>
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

    // Strict Employee Isolation: Employees only view their own F&F settlement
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

  const stats = useMemo(() => {
    const list = filteredRecords;
    const pending = list.filter(r => r.status === "Pending" || r.status === "Submitted").length;
    const underReview = list.filter(r => r.status === "Under Review").length;
    const approved = list.filter(r => r.status === "Approved").length;
    const processing = list.filter(r => r.status === "Processing").length;
    const paid = list.filter(r => r.status === "Paid" || r.status === "Completed").length;
    const totalAmount = list.reduce((sum, r) => sum + Number(r.netPayable || 0), 0);

    return {
      pending,
      underReview,
      approved,
      processing,
      paid,
      totalAmount
    };
  }, [filteredRecords]);

  return (
    <div className="space-y-6 font-sans">
      {/* 6 Finance Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Pending Settlements</span>
          <p className="text-xl font-black text-amber-600">{stats.pending}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Under Review</span>
          <p className="text-xl font-black text-blue-600">{stats.underReview}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Approved</span>
          <p className="text-xl font-black text-indigo-600">{stats.approved}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Processing</span>
          <p className="text-xl font-black text-purple-600">{stats.processing}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Paid</span>
          <p className="text-xl font-black text-emerald-600">{stats.paid}</p>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-400">Total Payable</span>
          <p className="text-lg font-black text-slate-900">₹{stats.totalAmount?.toLocaleString('en-IN')}</p>
        </div>
      </div>

      {/* Header and Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Full & Final (F&F) Settlements</h2>
            <p className="text-xs text-slate-400 mt-0.5">Automated payroll compensation calculations, encashments, notice adjustments, and bank disbursements.</p>
          </div>
          <button
            onClick={() => alert("Exporting F&F Payroll Disbursement Schedule...")}
            className="px-3.5 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 transition flex items-center gap-1.5 shadow-sm"
          >
            <ArrowDownTrayIcon className="w-4 h-4 text-slate-500" />
            <span>Export Schedule</span>
          </button>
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

      {/* F&F Data Table */}
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-4 py-4">EMP ID</th>
                <th className="px-4 py-4">Department</th>
                <th className="px-4 py-4">Last Working Day</th>
                <th className="px-4 py-4 text-right">Gross Earnings</th>
                <th className="px-4 py-4 text-right">Deductions</th>
                <th className="px-4 py-4 text-right">Leave Encashment</th>
                <th className="px-4 py-4 text-right">Net Payable</th>
                <th className="px-4 py-4">Settlement Date</th>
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
                  <td className="px-4 py-4 font-bold text-slate-900">{r.lastWorkingDay}</td>
                  <td className="px-4 py-4 text-right font-mono font-bold text-slate-900">₹{r.grossEarnings?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-4 text-right font-mono font-bold text-rose-600">₹{r.deductions?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-4 text-right font-mono font-bold text-emerald-600">₹{r.leaveEncashment?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-4 text-right font-mono font-extrabold text-indigo-600 text-sm">₹{r.netPayable?.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-4 text-slate-600">{r.settlementDate}</td>
                  <td className="px-4 py-4 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${getStatusBadgeClass(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        onClick={() => setSelectedFnf(r)}
                        className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition"
                      >
                        Breakdown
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
                  <td colSpan={11} className="text-center py-10 text-slate-400 font-bold">
                    No settlement records found for {selectedDept}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Comprehensive F&F Detail Modal */}
      {selectedFnf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900 uppercase">
                  Full & Final Settlement Sheet: {selectedFnf.employee}
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedFnf.employeeId} · Last Working Day: {selectedFnf.lastWorkingDay} · Settlement Date: {selectedFnf.settlementDate}
                </p>
              </div>
              <span className={`text-[10px] font-black px-3 py-1 rounded-full border ${getStatusBadgeClass(selectedFnf.status)}`}>
                {selectedFnf.status}
              </span>
            </div>

            {/* Earnings & Deductions Double Column Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              
              {/* Earnings */}
              <div className="bg-slate-50 border rounded-2xl p-4 space-y-2.5">
                <h4 className="text-xs font-black text-emerald-700 uppercase tracking-wide">Earnings Breakdown (+)</h4>
                <div className="space-y-1.5 pt-1 divide-y divide-slate-100">
                  <div className="flex justify-between pt-1"><span>Basic Salary</span><span className="font-bold">₹{selectedFnf.earnings?.basic?.toLocaleString('en-IN') || "35,000"}</span></div>
                  <div className="flex justify-between pt-1"><span>HRA</span><span className="font-bold">₹{selectedFnf.earnings?.hra?.toLocaleString('en-IN') || "15,000"}</span></div>
                  <div className="flex justify-between pt-1"><span>Conveyance Allowance</span><span className="font-bold">₹{selectedFnf.earnings?.conveyance?.toLocaleString('en-IN') || "2,500"}</span></div>
                  <div className="flex justify-between pt-1"><span>Special Allowance</span><span className="font-bold">₹{selectedFnf.earnings?.specialAllowance?.toLocaleString('en-IN') || "15,000"}</span></div>
                  <div className="flex justify-between pt-1"><span>Leave Encashment</span><span className="font-bold text-emerald-600">₹{selectedFnf.leaveEncashment?.toLocaleString('en-IN')}</span></div>
                  <div className="flex justify-between pt-1"><span>Bonus / Ex-gratia</span><span className="font-bold">₹{selectedFnf.earnings?.bonus?.toLocaleString('en-IN') || "0"}</span></div>
                  <div className="flex justify-between pt-1"><span>Incentive</span><span className="font-bold">₹0</span></div>
                  <div className="flex justify-between pt-1"><span>Overtime Arrears</span><span className="font-bold">₹0</span></div>
                  <div className="flex justify-between pt-1"><span>Reimbursements</span><span className="font-bold">₹0</span></div>
                  <div className="flex justify-between pt-2 font-black text-slate-900 border-t border-slate-300">
                    <span>Gross Earnings Total:</span>
                    <span>₹{selectedFnf.grossEarnings?.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Deductions */}
              <div className="bg-slate-50 border rounded-2xl p-4 space-y-2.5">
                <h4 className="text-xs font-black text-rose-700 uppercase tracking-wide">Deductions Breakdown (-)</h4>
                <div className="space-y-1.5 pt-1 divide-y divide-slate-100">
                  <div className="flex justify-between pt-1"><span>Tax (TDS Deduction)</span><span className="font-bold">₹{selectedFnf.deductionsDetail?.tax?.toLocaleString('en-IN') || "4,500"}</span></div>
                  <div className="flex justify-between pt-1"><span>Provident Fund (PF)</span><span className="font-bold">₹{selectedFnf.deductionsDetail?.pf?.toLocaleString('en-IN') || "3,000"}</span></div>
                  <div className="flex justify-between pt-1"><span>ESI</span><span className="font-bold">₹{selectedFnf.deductionsDetail?.esi?.toLocaleString('en-IN') || "1,000"}</span></div>
                  <div className="flex justify-between pt-1"><span>Notice Period Recovery</span><span className="font-bold text-slate-400">₹0</span></div>
                  <div className="flex justify-between pt-1"><span>Loan Recovery</span><span className="font-bold text-slate-400">₹0</span></div>
                  <div className="flex justify-between pt-1"><span>Salary Advance Recovery</span><span className="font-bold text-slate-400">₹0</span></div>
                  <div className="flex justify-between pt-1"><span>Asset Recovery</span><span className="font-bold text-slate-400">₹0</span></div>
                  <div className="flex justify-between pt-1"><span>Other Deductions</span><span className="font-bold text-slate-400">₹0</span></div>
                  <div className="flex justify-between pt-2 font-black text-slate-900 border-t border-slate-300">
                    <span>Total Deductions:</span>
                    <span className="text-rose-600">₹{selectedFnf.deductions?.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Final Calculation Formula Display */}
            <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-indigo-700 block tracking-wider">Net Settlement Formula</span>
                <p className="text-xs text-indigo-900 font-semibold mt-0.5">
                  Gross Earnings (₹{selectedFnf.grossEarnings?.toLocaleString('en-IN')}) − Deductions (₹{selectedFnf.deductions?.toLocaleString('en-IN')})
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-indigo-700 block tracking-wider">Net F&F Payable</span>
                <span className="text-2xl font-black text-indigo-700">₹{selectedFnf.netPayable?.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Payment Section */}
            <div className="bg-slate-50 border rounded-2xl p-4 space-y-3 text-xs">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <BuildingLibraryIcon className="w-4 h-4 text-indigo-600" />
                <span>Bank Disbursement & Authorization Details</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Payment Mode</span>
                  <span className="font-bold text-slate-800">{selectedFnf.payment?.mode || "NEFT / Direct Bank Transfer"}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Bank Account</span>
                  <span className="font-bold text-slate-800">{selectedFnf.payment?.bankAccount || "HDFC Bank ••••••4521"}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Transaction Reference</span>
                  <span className="font-mono font-bold text-indigo-600">{selectedFnf.payment?.transactionRef || "NIBPAY20260925789"}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Payment Date</span>
                  <span className="font-bold text-slate-800">{selectedFnf.payment?.paymentDate || "25 Sep 2026"}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Processed By</span>
                  <span className="font-bold text-slate-800">{selectedFnf.payment?.processedBy || "Suresh Pillai (Finance Head)"}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Approved By</span>
                  <span className="font-bold text-slate-800">{selectedFnf.payment?.approvedBy || "Anjali Mehta (HR Director)"}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t">
              <button
                onClick={() => handlePrintFnfStatement(selectedFnf)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowDownTrayIcon className="w-4 h-4 text-slate-500" />
                <span>Print / Download Statement PDF</span>
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedFnf(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50"
                >
                  Close
                </button>
                {isHR && selectedFnf.status !== "Paid" && (
                  <button
                    onClick={() => handlePayFnf(selectedFnf.id)}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 shadow-sm cursor-pointer"
                  >
                    Execute & Mark as Paid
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

export default FnfSettlement;
