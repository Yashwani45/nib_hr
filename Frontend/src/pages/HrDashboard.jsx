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
import { fetchHrOverview } from "../services/hrApi";
import { useAuth } from "../auth/AuthProvider";

// Modular Sub-Components
import HrDashboardOverview from "./hr/HrDashboardOverview";
import HrEmployeeModule from "./hr/HrEmployeeModule";
import HrAttendanceModule from "./hr/HrAttendanceModule";
import HrSalaryFinanceModule from "./hr/HrSalaryFinanceModule";
import HrAssetsModule from "./hr/HrAssetsModule";
import HrShiftModule from "./hr/HrShiftModule";
import HrLeaveApprovalsModule from "./hr/HrLeaveApprovalsModule";
import HrHelpdeskModule from "./hr/HrHelpdeskModule";
import HierarchyTicketManagement from "../components/Tickets/HierarchyTicketManagement";
import HrPerformanceModule from "./hr/HrPerformanceModule";
import HrReportsModule from "./hr/HrReportsModule";
import HrSettingsModule from "./hr/HrSettingsModule";
import ExitDashboard from "../components/Exit/ExitDashboard";

class HrErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("HR Module Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-white rounded-3xl p-8 border border-rose-200 shadow-sm space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
            ⚠️
          </div>
          <h3 className="text-base font-bold text-slate-900">Module Encountered an Issue</h3>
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

export default function HrDashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "overview";

  // Map legacy tab names to modern enterprise routes
  const normalizeTab = (t) => {
    if (!t) return "overview";
    const lower = String(t).trim().toLowerCase().replace(/\s+/g, "-");
    switch (lower) {
      case "employees":
        return "all-employees";
      case "directory":
        return "directory";
      case "onboarding":
        return "create-employee";
      case "attendance":
      case "attendance-reports":
        return "daily-attendance";
      case "leaves":
        return "all-leaves";
      case "payroll":
        return "salary-process";
      case "performance":
        return "employee-performance";
      case "helpdesk":
        return "all-tickets";
      case "reports":
        return "report-employees";
      case "settings":
        return "hr-config";
      case "exit":
      case "exit-dashboard":
      case "exit-mgmt":
      case "exit_mgmt":
        return "exit-management";
      case "resignation":
      case "resignations":
        return "resignations";
      case "notice-period":
      case "notice":
        return "notice-period";
      case "no-dues":
      case "dues":
        return "no-dues";
      case "fnf-settlement":
      case "fnf":
      case "settlement":
      case "f&f":
      case "f&f-settlement":
        return "fnf-settlement";
      case "exit-documents":
      case "experience-letter":
      case "experience":
      case "experience-letters":
        return "experience-letter";
      case "termination-letter":
      case "termination":
      case "terminations":
      case "termination-letters":
        return "termination-letter";
      default:
        return lower;
    }
  };

  const activeTab = normalizeTab(rawTab);

  // Overview analytics data
  const [overviewData, setOverviewData] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  // Global Toast State
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  // Fetch HR Overview Stats
  const loadOverview = useCallback(async () => {
    try {
      setLoadingOverview(true);
      const res = await fetchHrOverview();
      if (res?.success) {
        setOverviewData(res.data);
      }
    } catch (err) {
      console.error("Error loading HR overview stats:", err);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Navigate handler for sidebar or card clicks
  const handleNavigate = (tabName) => {
    setSearchParams({ tab: tabName });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const overviewCards = overviewData?.cards || {};
  const headerPendingCount =
    Number(overviewCards.pendingLeaveApprovals ?? 0)
    + Number(overviewCards.pendingExpenseApprovals ?? 0)
    + Number(overviewCards.pendingFinanceRequests ?? 0);

  return (
    <div className="smarthr-page-layout w-full space-y-5 pb-10">
      {/* ============================================================== */}
      {/* 1. TOP HEADER & BREADCRUMBS */}
      {/* ============================================================== */}
      {activeTab === "overview" ? (
        <div className="hr-dashboard-header smarthr-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 rounded-[5px] border border-slate-800 shadow-sm">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 text-white border border-white/15 flex items-center gap-1">
                <SparklesIcon className="w-3.5 h-3.5 text-[#F26522]" />
                HR Operations Suite
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-300 mb-1">
              <HomeIcon className="w-3.5 h-3.5" />
              <span>Dashboard</span>
              <ChevronRightIcon className="w-3 h-3" />
              <span className="font-semibold text-slate-100">HR Dashboard</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Human Resources Management Desk
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              Enterprise staff administration, attendance logs, payroll calculations, and compliance audits.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold text-slate-200">
                Employees <strong className="text-white">{overviewCards.totalEmployees ?? 0}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#03C95A]/15 border border-[#03C95A]/30 text-[10px] font-bold text-emerald-300">
                Present <strong>{overviewCards.presentToday ?? 0}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F26522]/15 border border-[#F26522]/30 text-[10px] font-bold text-orange-300">
                Pending <strong>{headerPendingCount}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={loadOverview}
              disabled={loadingOverview}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-[5px] border border-white/15 bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition cursor-pointer"
              title="Refresh HR Data"
            >
              <ArrowPathIcon className={`w-3.5 h-3.5 text-orange-300 ${loadingOverview ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Sync Data</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="smarthr-card flex items-center justify-between bg-white px-5 py-3 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => handleNavigate("overview")}
              className="text-blue-600 hover:text-blue-700 cursor-pointer flex items-center"
              title="HR Dashboard Overview"
            >
              <HomeIcon className="w-4 h-4 inline" />
            </button>
            <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
            <span className="font-semibold text-slate-600">HR Operations</span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
            <span className="font-black text-slate-900 capitalize">
              {["daily-attendance", "attendance", "employee-checkin", "employee-checkout", "attendance-records"].includes(activeTab)
                ? "Daily Attendance"
                : activeTab.replace(/-/g, " ")}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={loadOverview}
              disabled={loadingOverview}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              title="Refresh HR Data"
            >
              <ArrowPathIcon className={`w-3.5 h-3.5 ${loadingOverview ? "animate-spin text-blue-600" : "text-slate-600"}`} />
              <span>Sync Data</span>
            </button>
          </div>
        </div>
      )}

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
      {/* 3. DYNAMIC MODULE VIEW ROUTING */}
      {/* ============================================================== */}
      <HrErrorBoundary key={activeTab}>
      {/* 1. DASHBOARD OVERVIEW */}
      {activeTab === "overview" && (
        <HrDashboardOverview
          data={overviewData}
          onNavigate={handleNavigate}
          onRefresh={loadOverview}
          loading={loadingOverview}
        />
      )}

      {/* 2. EMPLOYEE MANAGEMENT MODULE */}
      {[
        "create-employee",
        "all-employees",
        "directory",
        "employee-details",
        "bank-details"
      ].includes(activeTab) && (
        <HrEmployeeModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 3. ATTENDANCE MANAGEMENT MODULE */}
      {[
        "daily-attendance",
        "employee-checkin",
        "employee-checkout",
        "attendance-records",
        "attendance-reports",
        "auto-punch"
      ].includes(activeTab) && (
        <HrAttendanceModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 4. SALARY & FINANCE MODULE */}
      {[
        "salary-process",
        "salary-records",
        "request-finance",
        "finance-request-history"
      ].includes(activeTab) && (
        <HrSalaryFinanceModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 5. ASSETS MANAGEMENT MODULE */}
      {[
        "all-assets",
        "add-asset",
        "assign-asset",
        "return-asset",
        "asset-history"
      ].includes(activeTab) && (
        <HrAssetsModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 6. SHIFT MANAGEMENT MODULE */}
      {[
        "shift-master",
        "assign-shift",
        "shift-schedule",
        "shift-history"
      ].includes(activeTab) && (
        <HrShiftModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 7 & 8. LEAVE MANAGEMENT & APPROVALS MODULE */}
      {[
        "all-leaves",
        "pending-leaves",
        "approved-leaves",
        "rejected-leaves",
        "leave-balance",
        "leave-reports",
        "leave-approvals",
        "expense-approvals",
        "other-requests",
        "approval-history"
      ].includes(activeTab) && (
        <HrLeaveApprovalsModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 9. EMPLOYEE HELPDESK & TICKETS MODULE */}
      {[
        "all-tickets",
        "new-tickets",
        "pending-tickets",
        "inprogress-tickets",
        "resolved-tickets",
        "closed-tickets",
        "helpdesk-reports"
      ].includes(activeTab) && (
        <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
          <HierarchyTicketManagement defaultTab="all_tickets" />
        </div>
      )}

      {/* 10. PERFORMANCE APPRAISALS MODULE */}
      {[
        "employee-performance",
        "performance-update",
        "performance-history"
      ].includes(activeTab) && (
        <HrPerformanceModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 11. CENTRALIZED REPORTS MODULE */}
      {[
        "report-employees",
        "report-attendance",
        "report-salary",
        "report-finance",
        "report-assets",
        "report-shifts",
        "report-leaves",
        "report-expenses",
        "report-helpdesk",
        "report-performance"
      ].includes(activeTab) && (
        <HrReportsModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 12. SETTINGS MODULE */}
      {[
        "hr-config",
        "employee-config",
        "document-categories",
        "approval-config",
        "notification-settings"
      ].includes(activeTab) && (
        <HrSettingsModule
          subTab={activeTab}
          onNavigate={handleNavigate}
          onShowToast={showToast}
        />
      )}

      {/* 13. EXIT MANAGEMENT MODULE (HR Full Access) */}
      {[
        "exit-management",
        "exit",
        "exit-dashboard",
        "resignations",
        "resignation",
        "notice-period",
        "no-dues",
        "fnf-settlement",
        "exit-documents",
        "experience-letter",
        "termination-letter"
      ].includes(activeTab) && (
        <ExitDashboard
          selectedTab={
            activeTab === "resignations" || activeTab === "resignation" ? "Resignations" :
            activeTab === "notice-period" ? "Notice Period" :
            activeTab === "no-dues" ? "No Dues" :
            activeTab === "fnf-settlement" ? "F&F Settlement" :
            activeTab === "experience-letter" || activeTab === "exit-documents" ? "Experience Letter" :
            activeTab === "termination-letter" ? "Termination Letter" :
            "Overview"
          }
          user={user || { role: "hr", name: "HR Manager" }}
          isHR={true}
          readOnly={false}
          onRefreshData={loadOverview}
        />
      )}
      </HrErrorBoundary>
    </div>
  );
}
