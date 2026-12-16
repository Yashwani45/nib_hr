import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  SparklesIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  HomeIcon,
  ChevronRightIcon
} from "@heroicons/react/24/outline";

// Finance & Accounts Modules
import FinanceOverview from "./finance/FinanceOverview";
import FinanceSalaryPayroll from "./finance/FinanceSalaryPayroll";
import FinanceAttendance from "./finance/FinanceAttendance";
import FinanceBank from "./finance/FinanceBank";
import FinanceExpense from "./finance/FinanceExpense";
import FinanceInventory from "./finance/FinanceInventory";
import FinanceAssets from "./finance/FinanceAssets";
import FinanceReports from "./finance/FinanceReports";

class FinanceErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("Finance Module Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-white rounded-3xl p-8 border border-rose-200 shadow-sm space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
            ⚠️
          </div>
          <h3 className="text-base font-bold text-slate-900">Finance Module Encountered an Issue</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {this.state.error?.message || "An unexpected error occurred while loading this view."}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Reload Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AccountantDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawModule = searchParams.get("module");
  const rawTab = searchParams.get("tab") || searchParams.get("sub");

  // Determine active module with seamless backwards compatibility
  const activeModule = (() => {
    if (rawModule) return rawModule.toLowerCase().trim();
    if (!rawTab || rawTab === "overview") return "overview";
    if ([
      "salary-master", "salary-structure", "employee-salary-records",
      "payroll-verification", "salary-payments", "payslip-records", "payroll-history",
      "payroll", "payslips", "loans", "deductions", "salary-records"
    ].includes(rawTab)) {
      return "salary-payroll";
    }
    if (["daily-attendance", "monthly-summary", "overtime", "leave-summary", "daily-attendance-summary", "monthly-attendance"].includes(rawTab)) {
      return "attendance";
    }
    if (["employee-bank", "company-bank", "transactions", "employee-bank-details", "company-bank-accounts", "bank-transactions"].includes(rawTab)) {
      return "bank";
    }
    if (["expense-claims", "categories", "approvals", "reimbursements", "expense-dashboard", "add-expense", "expense-categories"].includes(rawTab)) {
      return "expense";
    }
    if (["items", "stock-in-out", "stock-transfer", "vendors", "purchase", "inventory-dashboard", "item-master"].includes(rawTab)) {
      return "inventory";
    }
    if (["asset-master", "allocation", "return", "maintenance", "depreciation", "asset-dashboard", "asset-register"].includes(rawTab)) {
      return "assets";
    }
    if (rawTab.startsWith("report") || rawTab.startsWith("fin-report")) {
      return "reports";
    }
    return "overview";
  })();

  const activeSubTab = rawTab || (
    activeModule === "overview" ? "overview" :
    activeModule === "salary-payroll" ? "employee-salary-records" :
    activeModule === "attendance" ? "daily-attendance" :
    activeModule === "bank" ? "employee-bank" :
    activeModule === "expense" ? "expense-claims" :
    activeModule === "inventory" ? "items" :
    activeModule === "assets" ? "asset-master" :
    "salary-reports"
  );

  // Global Toast State
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  const handleSubNavigate = (subTabId) => {
    setSearchParams({ module: activeModule, tab: subTabId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="smarthr-page-layout w-full space-y-4 pb-10">
      {/* ============================================================== */}
      {/* 1. TOP HEADER & BREADCRUMBS */}
      {/* ============================================================== */}
      <div className="smarthr-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white px-4 py-3 rounded-[5px] border border-[#EDEDED] shadow-xs">
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setSearchParams({ module: "overview", tab: "overview" })}
            className="flex items-center gap-1.5 font-bold text-blue-600 hover:text-blue-800 transition cursor-pointer"
          >
            <HomeIcon className="w-4 h-4" />
            <span>Finance Portal</span>
          </button>
          <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
          <span className="font-semibold text-slate-600">Enterprise Accounts</span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
          <span className="font-black text-slate-900 capitalize">
            {activeModule.replace(/-/g, " ")}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[5px] border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-xs font-semibold text-slate-700 transition cursor-pointer"
            title="Refresh Finance Ledger"
          >
            <ArrowPathIcon className="w-3.5 h-3.5 text-[#F26522]" />
            <span>Sync Ledger</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. TOAST NOTIFICATION BANNER */}
      {/* ============================================================== */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold transition-all shadow-sm ${
            toast.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : toast.type === "info"
                ? "bg-blue-50 border-blue-200 text-blue-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === "error" ? (
              <XCircleIcon className="w-5 h-5 text-rose-600 shrink-0" />
            ) : toast.type === "info" ? (
              <ExclamationTriangleIcon className="w-5 h-5 text-blue-600 shrink-0" />
            ) : (
              <CheckCircleIcon className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 ml-3 cursor-pointer text-sm font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. DYNAMIC FINANCE MODULE VIEW ROUTING */}
      {/* ============================================================== */}
      <FinanceErrorBoundary key={activeModule}>
        {activeModule === "overview" && (
          <FinanceOverview
            onNavigateModule={(mod, tab) => {
              setSearchParams({ module: mod, tab });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeModule === "salary-payroll" && (
          <FinanceSalaryPayroll
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "attendance" && (
          <FinanceAttendance
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "bank" && (
          <FinanceBank
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "expense" && (
          <FinanceExpense
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "inventory" && (
          <FinanceInventory
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "assets" && (
          <FinanceAssets
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "reports" && (
          <FinanceReports
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}
      </FinanceErrorBoundary>
    </div>
  );
}
