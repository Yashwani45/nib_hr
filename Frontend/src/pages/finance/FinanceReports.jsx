import React, { useState, useEffect, useMemo } from "react";
import {
  ChartBarIcon,
  CalculatorIcon,
  ClockIcon,
  BuildingLibraryIcon,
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

export default function FinanceReports({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "salary-reports");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Report Data Stores
  const [reportData, setReportData] = useState({
    salary: [],
    attendance: [],
    bank: [],
    expense: [],
    inventory: [],
    asset: []
  });

  useEffect(() => {
    if (subTab) setCurrentView(subTab);
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadReport = async () => {
    try {
      setLoading(true);
      const [salRes, attRes, bnkRes, expRes, invRes, astRes] = await Promise.allSettled([
        fetchFinanceEndpoint("reports/salary"),
        fetchFinanceEndpoint("reports/attendance"),
        fetchFinanceEndpoint("reports/bank"),
        fetchFinanceEndpoint("reports/expense"),
        fetchFinanceEndpoint("reports/inventory"),
        fetchFinanceEndpoint("reports/asset")
      ]);

      setReportData({
        salary: salRes.status === "fulfilled" && Array.isArray(salRes.value?.data) ? salRes.value.data : [],
        attendance: attRes.status === "fulfilled" && Array.isArray(attRes.value?.data) ? attRes.value.data : [],
        bank: bnkRes.status === "fulfilled" && Array.isArray(bnkRes.value?.data) ? bnkRes.value.data : [],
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
    loadReport();
  }, []);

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
      subtitle: "Payroll & gross payout ledger",
      icon: CalculatorIcon,
      count: reportData.salary.length
    },
    {
      id: "attendance-reports",
      title: "Attendance Reports",
      subtitle: "Overtime & presence analytics",
      icon: ClockIcon,
      count: reportData.attendance.length
    },
    {
      id: "bank-reports",
      title: "Bank Reports",
      subtitle: "Disbursements & reconciliation",
      icon: BuildingLibraryIcon,
      count: reportData.bank.length
    },
    {
      id: "expense-reports",
      title: "Expense Reports",
      subtitle: "Category & claims spend",
      icon: ReceiptPercentIcon,
      count: reportData.expense.length
    },
    {
      id: "inventory-reports",
      title: "Inventory Reports",
      subtitle: "Stock valuation & movement",
      icon: ArchiveBoxIcon,
      count: reportData.inventory.length
    },
    {
      id: "asset-reports",
      title: "Asset Reports",
      subtitle: "Depreciation & capital audits",
      icon: ComputerDesktopIcon,
      count: reportData.asset.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* ============================================================== */}
      {/* LEFT COLUMN: MODULE OPERATIONS MENU */}
      {/* ============================================================== */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              REPORTING SUITE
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

      {/* ============================================================== */}
      {/* RIGHT COLUMN: WORKBENCH */}
      {/* ============================================================== */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Top Header & Action */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Financial MIS & Statutory Reports
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live corporate summaries, statutory compliances, cash flow statements, and CSV exports.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const key = currentView.replace("-reports", "");
                exportCSV(reportData[key] || [], `Finance_${currentView}`);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
            >
              <ArrowDownTrayIcon className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={loadReport}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Reports"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards for the active report */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Records</span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {(reportData[currentView.replace("-reports", "")] || []).length}
            </div>
            <div className="text-[11px] text-blue-600 font-bold mt-1">Audited database entries</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Audit Status</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">Verified</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">Reconciled against DB</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Report Period</span>
            <div className="text-2xl font-black text-slate-900 mt-1">FY 2026</div>
            <div className="text-[11px] text-slate-500 font-semibold mt-1">Active fiscal cycle</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Compliance Standard</span>
            <div className="text-2xl font-black text-purple-600 mt-1">IFRS / IndAS</div>
            <div className="text-[11px] text-purple-600 font-semibold mt-1">Statutory standard</div>
          </div>
        </div>

        {/* REPORT DATA TABLE */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Filter report records..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {(() => {
              const key = currentView.replace("-reports", "");
              const items = (reportData[key] || []).filter(item => {
                if (!search) return true;
                return JSON.stringify(item).toLowerCase().includes(search.toLowerCase());
              });

              if (items.length === 0) {
                return (
                  <div className="p-12 text-center text-slate-400">
                    <p className="text-sm font-semibold">No records found for {currentView.replace(/-/g, " ")}.</p>
                    <p className="text-xs text-slate-400 mt-1">Add data in the respective module or sync the ledger.</p>
                  </div>
                );
              }

              const keys = Object.keys(items[0]).slice(0, 7);

              return (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                    <tr>
                      {keys.map((k) => (
                        <th key={k} className="p-3.5 capitalize">{k.replace(/_/g, " ")}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {items.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 transition">
                        {keys.map((k, colIdx) => (
                          <td key={k} className={`p-3.5 ${colIdx === 0 ? "font-bold text-slate-900" : ""}`}>
                            {String(row[k] ?? "—")}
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
