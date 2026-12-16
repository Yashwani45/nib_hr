import React, { useState, useEffect } from "react";
import {
  ChartBarIcon,
  ArrowDownTrayIcon,
  PrinterIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ArrowPathIcon
} from "@heroicons/react/24/outline";
import { fetchHrReports } from "../../services/hrApi";

const REPORT_TABS = [
  { id: "employees", name: "Employee Directory", tab: "report-employees" },
  { id: "attendance", name: "Daily Attendance", tab: "report-attendance" },
  { id: "salary", name: "Salary Processing", tab: "report-salary" },
  { id: "finance", name: "Finance Requests", tab: "report-finance" },
  { id: "assets", name: "Asset Allocations", tab: "report-assets" },
  { id: "shifts", name: "Shift Schedules", tab: "report-shifts" },
  { id: "leaves", name: "Leave Requests", tab: "report-leaves" },
  { id: "expenses", name: "Expense Claims", tab: "report-expenses" },
  { id: "helpdesk", name: "Helpdesk Tickets", tab: "report-helpdesk" },
  { id: "performance", name: "Performance Appraisals", tab: "report-performance" }
];

export default function HrReportsModule({ subTab, onNavigate, onShowToast }) {
  // Determine report type from subTab
  const currentReportId = REPORT_TABS.find((r) => r.tab === subTab)?.id || "employees";
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("ALL");

  const loadReport = async () => {
    try {
      setLoading(true);
      const res = await fetchHrReports({ reportType: currentReportId, department, search });
      if (res?.success) {
        setData(res.data || []);
      }
    } catch (e) {
      onShowToast?.(e.message || "Failed to load report.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [subTab, currentReportId, department]);

  const handleExportCsv = () => {
    if (!data.length) return;
    const keys = Object.keys(data[0] || {});
    const headers = keys.join(",") + "\n";
    const rows = data.map((row) =>
      keys.map((k) => `"${String(row[k] || "").replace(/"/g, '""')}"`).join(",")
    );
    const blob = new Blob([headers + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `HR_Report_${currentReportId}_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
  };

  const keysToDisplay = data.length > 0 ? Object.keys(data[0]).slice(0, 8) : [];

  return (
    <div className="smarthr-page-layout space-y-4">
      <div className="smarthr-card bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ChartBarIcon className="w-5 h-5 text-blue-600" />
              Centralized HR Intelligence & Audit Reports
            </h2>
            <p className="text-xs text-slate-500">
              Exportable compliance registers and management summary tables.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            >
              <ArrowDownTrayIcon className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
            >
              <PrinterIcon className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>

        {/* 10 Report Selectors */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {REPORT_TABS.map((r) => {
            const active = r.tab === subTab || (subTab === "reports" && r.id === "employees");
            return (
              <button
                key={r.id}
                onClick={() => onNavigate(r.tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                  active
                    ? "bg-[#F26522] text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {r.name}
              </button>
            );
          })}
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="relative">
            <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search in report..."
              className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Departments</option>
              <option value="Human Resources">Human Resources</option>
              <option value="Engineering">Engineering</option>
              <option value="Underwriting">Underwriting</option>
              <option value="Operations">Operations</option>
              <option value="Finance & Accounts">Finance & Accounts</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button
              onClick={loadReport}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Report Data Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
              <tr>
                {keysToDisplay.map((k) => (
                  <th key={k} className="py-3 px-3 capitalize">
                    {k.replace(/([A-Z])/g, " $1").replace(/_/g, " ")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {data.length > 0 ? (
                data.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50/60 transition">
                    {keysToDisplay.map((k) => (
                      <td key={k} className="py-2.5 px-3 font-medium">
                        {String(row[k] ?? "—")}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={keysToDisplay.length || 5} className="py-8 text-center text-slate-400">
                    {loading ? "Calculating report queries..." : "No records found for the selected criteria."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
