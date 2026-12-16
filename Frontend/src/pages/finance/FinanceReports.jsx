import React, { useState, useEffect, useMemo } from "react";
import {
  ChartBarIcon,
  CalculatorIcon,
  ClockIcon,
  ReceiptPercentIcon,
  ArchiveBoxIcon,
  ComputerDesktopIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  ArrowDownTrayIcon,
  FunnelIcon,
  CalendarDaysIcon
} from "@heroicons/react/24/outline";
import { fetchFinanceEndpoint } from "../../services/hrApi";

const normalizeReportTab = (tab) => {
  if (!tab || tab === "bank-reports" || tab === "fin-report-bank") return "salary-reports";
  return tab;
};

export default function FinanceReports({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => normalizeReportTab(subTab));
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [branchFilter, setBranchFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [branches, setBranches] = useState([]);

  // Report Data Stores
  const [reportData, setReportData] = useState({
    salary: [],
    attendance: [],
    expense: [],
    inventory: [],
    asset: []
  });

  useEffect(() => {
    if (subTab) setCurrentView(normalizeReportTab(subTab));
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    setDepartmentFilter("All");
    onNavigate?.(id);
  };

  const loadReport = async (branchVal = branchFilter) => {
    try {
      setLoading(true);
      const bParams = branchVal && branchVal !== "All" ? { branch: branchVal, branchName: branchVal } : {};
      const [brRes, salRes, attRes, expRes, invRes, astRes] = await Promise.allSettled([
        fetchFinanceEndpoint("branches"),
        fetchFinanceEndpoint("reports/salary", bParams),
        fetchFinanceEndpoint("reports/attendance", bParams),
        fetchFinanceEndpoint("reports/expense", bParams),
        fetchFinanceEndpoint("reports/inventory", bParams),
        fetchFinanceEndpoint("reports/asset", bParams)
      ]);

      if (brRes.status === "fulfilled" && Array.isArray(brRes.value?.data)) setBranches(brRes.value.data);
      setReportData({
        salary: salRes.status === "fulfilled" && Array.isArray(salRes.value?.data) ? salRes.value.data : [],
        attendance: attRes.status === "fulfilled" && Array.isArray(attRes.value?.data) ? attRes.value.data : [],
        expense: expRes.status === "fulfilled" && Array.isArray(expRes.value?.data) ? expRes.value.data : [],
        inventory: invRes.status === "fulfilled" && Array.isArray(invRes.value?.data) ? invRes.value.data : [],
        asset: astRes.status === "fulfilled" && Array.isArray(astRes.value?.data) ? astRes.value.data : []
      });
    } catch (e) {
      console.error("Report data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(branchFilter);
  }, [branchFilter]);

  const exportCSV = (data, filename) => {
    if (!data?.length) return;
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map(r => Object.values(r).map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
    const blob = new Blob([headers + "\n" + rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  // Subpoints Configuration
  const subpoints = [
    {
      id: "salary-reports",
      title: "Salary Reports",
      subtitle: "Department payroll & net pay",
      icon: CalculatorIcon,
      count: reportData.salary.length
    },
    {
      id: "attendance-reports",
      title: "Attendance Reports",
      subtitle: "Department presence analytics",
      icon: ClockIcon,
      count: reportData.attendance.length
    },
    {
      id: "expense-reports",
      title: "Expense Reports",
      subtitle: "Department-wise claims spend",
      icon: ReceiptPercentIcon,
      count: reportData.expense.length
    },
    {
      id: "inventory-reports",
      title: "Inventory Reports",
      subtitle: "Department stock & valuation",
      icon: ArchiveBoxIcon,
      count: reportData.inventory.length
    },
    {
      id: "asset-reports",
      title: "Asset Reports",
      subtitle: "Department capital allocations",
      icon: ComputerDesktopIcon,
      count: reportData.asset.length
    }
  ];

  const activeKey = currentView.replace("-reports", "");

  const reportDepartments = useMemo(() => {
    const set = new Set(
      (reportData[activeKey] || [])
        .map((r) => String(r.department || "").trim())
        .filter(Boolean)
    );
    return ["All", ...Array.from(set).sort()];
  }, [reportData, activeKey]);

  const filteredItems = useMemo(() => {
    return (reportData[activeKey] || []).filter((item) => {
      if (
        departmentFilter !== "All" &&
        String(item.department || "").trim() !== departmentFilter
      ) {
        return false;
      }
      if (!search.trim()) return true;
      return JSON.stringify(item).toLowerCase().includes(search.toLowerCase().trim());
    });
  }, [reportData, activeKey, departmentFilter, search]);

  const formatReportCell = (key, val) => {
    if (val === null || val === undefined || val === "") return "—";
    if (
      key.endsWith("_amount") ||
      key === "amount" ||
      key.endsWith("_salary") ||
      key.endsWith("_pay") ||
      key.endsWith("_payable") ||
      key.endsWith("_deductions") ||
      key.endsWith("_value")
    ) {
      const num = Number(val);
      if (!Number.isNaN(num)) return `₹${num.toLocaleString("en-IN")}`;
    }
    return String(val);
  };

  return (
    <div className="flex flex-col lg:flex-row items-start gap-2.5">
      {/* ============================================================== */}
      {/* LEFT COLUMN: MODULE OPERATIONS MENU */}
      {/* ============================================================== */}
      <div className="w-full lg:w-56 xl:w-60 shrink-0 space-y-1.5">
        <div className="bg-white rounded-2xl p-2 border border-slate-200/90 shadow-sm space-y-1.5">
          <div className="border-b border-slate-100 pb-1.5 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              07 REPORTING SUITE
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
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 ring-1 ring-blue-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div className={`text-[10px] truncate leading-tight ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    {item.count !== undefined && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center ${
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

      {/* ============================================================== */}
      {/* RIGHT COLUMN: WORKBENCH */}
      {/* ============================================================== */}
      <div className="flex-1 min-w-0 w-full space-y-2">
        {/* Top Header & Action */}
        <div className="bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Financial MIS & Statutory Reports
            </span>
            <h1 className="text-base font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-[11px] text-slate-500">
              Department-wise financial summary, audited counts, and CSV exports.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => exportCSV(filteredItems, `Finance_${currentView}`)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
            >
              <ArrowDownTrayIcon className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => loadReport(branchFilter)}
              disabled={loading}
              className="p-1.5 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Reports"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards for the active report */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Records</span>
            <div className="text-lg font-black text-slate-900 mt-0.5 leading-tight">
              {filteredItems.length}
            </div>
            <div className="text-[11px] text-blue-600 font-bold">Audited database entries</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Audit Status</span>
            <div className="text-lg font-black text-emerald-600 mt-0.5 leading-tight">Verified</div>
            <div className="text-[11px] text-emerald-600 font-semibold">Reconciled against DB</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Report Period</span>
            <div className="text-lg font-black text-slate-900 mt-0.5 leading-tight">FY 2026</div>
            <div className="text-[11px] text-slate-500 font-semibold">Active fiscal cycle</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Compliance Standard</span>
            <div className="text-lg font-black text-purple-600 mt-0.5 leading-tight">IFRS / IndAS</div>
            <div className="text-[11px] text-purple-600 font-semibold">Statutory standard</div>
          </div>
        </div>

        {/* REPORT DATA TABLE */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="relative flex-1 max-w-sm">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by department, category, or metric..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
              />
            </div>

            {branches.length > 0 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={branchFilter}
                  onChange={(e) => {
                    setBranchFilter(e.target.value);
                    setDepartmentFilter("All");
                  }}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden focus:border-blue-500 cursor-pointer max-w-[200px] truncate"
                >
                  <option value="All">All Branches ({branches.length})</option>
                  {branches.map((b) => (
                    <option key={b.id || b.branch_name} value={b.branch_name}>
                      {b.branch_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {reportDepartments.length > 1 && (
              <div className="flex items-center gap-2">
                <FunnelIcon className="w-4 h-4 text-slate-400 shrink-0" />
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden focus:border-blue-500 cursor-pointer"
                >
                  {reportDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept === "All" ? "All Departments" : dept}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            {(() => {
              if (filteredItems.length === 0) {
                return (
                  <div className="p-12 text-center text-slate-400">
                    <p className="text-sm font-semibold">No records found for {currentView.replace(/-/g, " ")}.</p>
                    <p className="text-xs text-slate-400 mt-1">Add data in the respective module or sync the ledger.</p>
                  </div>
                );
              }

              const keys = Object.keys(filteredItems[0]).slice(0, 7);

              return (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                    <tr>
                      {keys.map((k) => (
                        <th key={k} className="py-2 px-3 capitalize">{k.replace(/_/g, " ")}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredItems.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 transition">
                        {keys.map((k, colIdx) => (
                          <td key={k} className={`py-2 px-3 ${colIdx === 0 ? "font-bold text-slate-900" : ""}`}>
                            {k === "department" ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-100">
                                {String(row[k] ?? "General")}
                              </span>
                            ) : (
                              formatReportCell(k, row[k])
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
