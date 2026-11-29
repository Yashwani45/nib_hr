import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import {
  SparklesIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  BuildingOffice2Icon,
  HomeIcon,
  ChevronRightIcon,
  ArrowLeftIcon
} from "@heroicons/react/24/outline";

// 9 Dedicated Department Head Modules
import DeptDashboardModule from "./department_head/DeptDashboardModule";
import DeptProfileModule from "./department_head/DeptProfileModule";
import DeptPerformanceModule from "./department_head/DeptPerformanceModule";
import DeptEmployeeModule from "./department_head/DeptEmployeeModule";
import DeptTaskModule from "./department_head/DeptTaskModule";
import DeptReportsModule from "./department_head/DeptReportsModule";
import DeptApprovalsModule from "./department_head/DeptApprovalsModule";
import DeptNotificationsModule from "./department_head/DeptNotificationsModule";
import DeptSettingsModule from "./department_head/DeptSettingsModule";
import HierarchyTicketManagement from "../components/Tickets/HierarchyTicketManagement";
import ExitDashboard from "../components/Exit/ExitDashboard";

class DeptErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("Department Head Module Error:", error, errorInfo);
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

export default function DepartmentHeadDashboard() {
  const { user: authUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawModule = searchParams.get("module");
  const rawTab = searchParams.get("tab") || searchParams.get("sub");

  // Determine active module
  const activeModule = (() => {
    if (rawModule) return rawModule.toLowerCase().trim();
    if (rawTab === "tickets" || rawTab === "all-tickets" || rawTab === "helpdesk") {
      return "tickets";
    }
    if (
      rawModule === "exit" ||
      rawModule === "exit-management" ||
      ["exit", "exit-management", "exit-dashboard", "resignations", "resignation", "notice-period", "no-dues", "fnf-settlement", "experience-letter", "termination-letter", "exit-documents"].includes(rawTab?.toLowerCase())
    ) {
      return "exit";
    }
    if (!rawTab || rawTab === "overview" || ["department-overview", "finance-ops", "team-performance"].includes(rawTab)) {
      return "dashboard";
    }
    if (["personal", "contact", "professional", "documents"].includes(rawTab)) {
      return "profile";
    }
    if (["goals", "kpis", "self-assessment", "reviews"].includes(rawTab)) {
      return "performance";
    }
    if (["directory", "employee-details", "assignments", "assets"].includes(rawTab)) {
      return "employees";
    }
    if (["create-tasks", "assign-tasks", "track-tasks", "review-tasks"].includes(rawTab)) {
      return "tasks";
    }
    if (rawTab.includes("report")) {
      return "reports";
    }
    if (rawTab.includes("approval") || ["leave-approvals", "expense-approvals", "purchase-approvals", "asset-requests", "payroll-approvals"].includes(rawTab) || rawModule === "approvals") {
      return "tickets";
    }
    if (["alerts", "announcements", "messages", "notifications"].includes(rawTab) || rawModule === "notifications") {
      return "settings";
    }
    if (["dept-info", "team-structure", "approval-rules", "notifications", "policies"].includes(rawTab)) {
      return "settings";
    }
    return "dashboard";
  })();

  const activeSubTab = rawTab || (
    activeModule === "dashboard" ? "overview" :
    activeModule === "profile" ? "personal" :
    activeModule === "performance" ? "goals" :
    activeModule === "employees" ? "directory" :
    activeModule === "tasks" ? "create-tasks" :
    activeModule === "reports" ? "employee-reports" :
    activeModule === "approvals" ? "leave-approvals" :
    "dept-info"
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

  const activeCompany = localStorage.getItem("selected_company_name") || "NIB Insurance";

  return (
    <div className="w-full space-y-5">
      {/* 1. TOP HEADER & BREADCRUMBS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setSearchParams({ module: "dashboard", tab: "overview" })}
            className="flex items-center gap-1.5 font-bold text-blue-600 hover:text-blue-800 transition cursor-pointer"
          >
            <HomeIcon className="w-4 h-4" />
            <span>Department Head Portal</span>
          </button>
          <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
          <span className="font-semibold text-slate-600">Executive Workspace</span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-slate-400 stroke-[2.5]" />
          <span className="font-black text-slate-900 capitalize">
            {activeModule.replace(/-/g, " ")}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 shadow-2xs">
            <BuildingOffice2Icon className="w-4 h-4 text-slate-500" />
            <span>{activeCompany}</span>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
            title="Sync Data"
          >
            <ArrowPathIcon className="w-3.5 h-3.5 text-slate-600" />
            <span>Sync Data</span>
          </button>
        </div>
      </div>

      {/* 2. TOAST BANNER */}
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

      {/* 3. DYNAMIC MODULE ROUTING */}
      <DeptErrorBoundary key={activeModule}>
        {activeModule === "dashboard" && (
          <DeptDashboardModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "profile" && (
          <DeptProfileModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "performance" && (
          <DeptPerformanceModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "employees" && (
          <DeptEmployeeModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "tasks" && (
          <DeptTaskModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "reports" && (
          <DeptReportsModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "approvals" && (
          <DeptApprovalsModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "notifications" && (
          <DeptNotificationsModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "settings" && (
          <DeptSettingsModule
            subTab={activeSubTab}
            onNavigate={handleSubNavigate}
            onShowToast={showToast}
          />
        )}

        {activeModule === "tickets" && (
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
            <HierarchyTicketManagement defaultTab={rawTab?.includes("approval") || rawModule === "approvals" ? "approvals_requests" : "assigned_to_me"} />
          </div>
        )}

        {/* EXIT MANAGEMENT MODULE (Read-Only View for Department Head - Strictly locked to Department) */}
        {activeModule === "exit" && (() => {
          const deptHeadDept =
            authUser?.department ||
            authUser?.departmentName ||
            localStorage.getItem("selected_dept_name") ||
            localStorage.getItem("user_department") ||
            "Engineering & IT Operations";

          return (
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
              <ExitDashboard
                selectedTab={rawTab || "Overview"}
                user={{
                  ...(authUser || {}),
                  role: "department_head",
                  name: authUser?.name || "Department Head",
                  department: deptHeadDept
                }}
                departmentFilter={deptHeadDept}
                isDeptHead={true}
                isHR={false}
                readOnly={true}
              />
            </div>
          );
        })()}
      </DeptErrorBoundary>
    </div>
  );
}
