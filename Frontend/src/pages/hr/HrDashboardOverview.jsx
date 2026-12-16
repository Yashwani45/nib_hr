import React from "react";
import {
  UserGroupIcon,
  ClockIcon,
  CalendarDaysIcon,
  BanknotesIcon,
  BriefcaseIcon,
  DocumentCheckIcon,
  ShieldCheckIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  ArrowRightIcon,
  ArrowPathIcon,
  ArrowRightOnRectangleIcon
} from "@heroicons/react/24/outline";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from "recharts";

const COLORS = ["#F26522", "#1B84FF", "#03C95A", "#AB47BC", "#FD3995", "#0C4B5E", "#E70D0D", "#202C4B"];

export default function HrDashboardOverview({ data, onNavigate, onRefresh, loading }) {
  const cards = data?.cards || {};
  const sections = data?.sections || {};

  const attendance = sections.attendanceOverview || {};
  const employeeStats = sections.employeeOverview || {};
  const salary = sections.salaryOverview || {};
  const approvals = sections.pendingApprovals || {};
  const helpdesk = sections.helpdeskOverview || {};
  const recentActivities = sections.recentActivities || [];

  const deptData = (employeeStats.departmentBreakdown || []).map((d) => {
    const fullName = d.department || "General";
    return {
      name: fullName.length > 16 ? `${fullName.slice(0, 14)}…` : fullName,
      fullName,
      count: parseInt(d.count, 10) || 0,
      percentage: d.percentage || 0
    };
  });

  const kpiList = [
    {
      title: "Total Employees",
      value: cards.totalEmployees ?? 0,
      sub: "Active & Inactive",
      tab: "all-employees",
      icon: UserGroupIcon,
      color: "blue"
    },
    {
      title: "Active Employees",
      value: cards.activeEmployees ?? 0,
      sub: `${cards.totalEmployees ? Math.round((cards.activeEmployees / cards.totalEmployees) * 100) : 100}% of workforce`,
      tab: "all-employees",
      icon: CheckCircleIcon,
      color: "emerald"
    },
    {
      title: "Present Today",
      value: cards.presentToday ?? 0,
      sub: `${attendance.attendancePercentage || 0}% present`,
      tab: "daily-attendance",
      icon: ClockIcon,
      color: "teal"
    },
    {
      title: "Absent Today",
      value: cards.absentToday ?? 0,
      sub: "Missing or away",
      tab: "daily-attendance",
      icon: XCircleIcon,
      color: "rose"
    },
    {
      title: "Employees on Leave",
      value: cards.employeesOnLeave ?? 0,
      sub: "Approved leaves",
      tab: "all-leaves",
      icon: CalendarDaysIcon,
      color: "amber"
    },
    {
      title: "Pending Leave Approvals",
      value: cards.pendingLeaveApprovals ?? 0,
      sub: "Awaiting HR review",
      tab: "leave-approvals",
      icon: DocumentCheckIcon,
      color: "orange"
    },
    {
      title: "Pending Expense Approvals",
      value: cards.pendingExpenseApprovals ?? 0,
      sub: "Claims pending",
      tab: "expense-approvals",
      icon: ShieldCheckIcon,
      color: "purple"
    },
    {
      title: "Pending Helpdesk Requests",
      value: cards.pendingHelpdeskRequests ?? 0,
      sub: "Open queries",
      tab: "pending-tickets",
      icon: ChatBubbleLeftRightIcon,
      color: "indigo"
    },
    {
      title: "Salary Processing",
      value: cards.salaryProcessingStatus || "Processed",
      isBadge: true,
      sub: `${salary.currentPayrollMonth || "Current"} Payroll`,
      tab: "salary-process",
      icon: BanknotesIcon,
      color: cards.salaryProcessingStatus === "Pending Finance" ? "amber" : "emerald"
    },
    {
      title: "Pending Finance Requests",
      value: cards.pendingFinanceRequests ?? 0,
      sub: "Under Finance Review",
      tab: "request-finance",
      icon: BanknotesIcon,
      color: "sky"
    },
    {
      title: "Assets Inventory",
      value: `${cards.assignedAssets ?? 0} / ${cards.totalAssets ?? 0}`,
      sub: `${cards.assignedAssets ?? 0} Assigned • ${cards.totalAssets ?? 0} Total`,
      tab: "all-assets",
      icon: BriefcaseIcon,
      color: "cyan"
    },
    {
      title: "Exit Management",
      value: cards.activeExits ?? 0,
      sub: "Active separations",
      tab: "exit-management",
      icon: ArrowRightOnRectangleIcon,
      color: "rose"
    }
  ];

  const primaryKpis = kpiList.slice(0, 4);
  const secondaryKpis = kpiList.slice(4);

  const getColorClasses = (c) => {
    switch (c) {
      case "emerald":
        return { circle: "bg-[#00C875]", soft: "bg-[#00C875]/10", text: "text-[#00C875]", hoverBorder: "hover:border-[#00C875]/45" };
      case "teal":
        return { circle: "bg-[#0E5268]", soft: "bg-[#0E5268]/10", text: "text-[#0E5268]", hoverBorder: "hover:border-[#0E5268]/45" };
      case "rose":
        return { circle: "bg-[#EF2525]", soft: "bg-[#EF2525]/10", text: "text-[#EF2525]", hoverBorder: "hover:border-[#EF2525]/45" };
      case "amber":
        return { circle: "bg-[#FF783E]", soft: "bg-[#FF783E]/10", text: "text-[#FF783E]", hoverBorder: "hover:border-[#FF783E]/45" };
      case "orange":
        return { circle: "bg-[#FF783E]", soft: "bg-[#FF783E]/10", text: "text-[#FF783E]", hoverBorder: "hover:border-[#FF783E]/45" };
      case "purple":
        return { circle: "bg-[#A947C5]", soft: "bg-[#A947C5]/10", text: "text-[#A947C5]", hoverBorder: "hover:border-[#A947C5]/45" };
      case "indigo":
        return { circle: "bg-[#123B5D]", soft: "bg-[#123B5D]/10", text: "text-[#123B5D]", hoverBorder: "hover:border-[#123B5D]/45" };
      case "sky":
        return { circle: "bg-[#2685FF]", soft: "bg-[#2685FF]/10", text: "text-[#2685FF]", hoverBorder: "hover:border-[#2685FF]/45" };
      case "cyan":
        return { circle: "bg-[#0E5268]", soft: "bg-[#0E5268]/10", text: "text-[#0E5268]", hoverBorder: "hover:border-[#0E5268]/45" };
      case "violet":
        return { circle: "bg-[#F73591]", soft: "bg-[#F73591]/10", text: "text-[#F73591]", hoverBorder: "hover:border-[#F73591]/45" };
      case "blue":
      default:
        return { circle: "bg-[#2685FF]", soft: "bg-[#2685FF]/10", text: "text-[#2685FF]", hoverBorder: "hover:border-[#2685FF]/45" };
    }
  };

  const renderKpiCard = (kpi, idx, featured = false) => {
    const style = getColorClasses(kpi.color);
    const Icon = kpi.icon;
    return (
      <button
        key={`${kpi.title}-${idx}`}
        onClick={() => onNavigate(kpi.tab)}
        className={`smarthr-card text-left bg-white border border-[#E5E7EB] shadow-[0_2px_6px_rgba(23,43,77,0.04)] hover:shadow-[0_8px_20px_rgba(23,43,77,0.10)] transition-all duration-200 group relative overflow-hidden flex flex-col justify-between cursor-pointer ${style.hoverBorder} ${
          featured ? "p-5 min-h-[156px]" : "p-4 min-h-[132px]"
        }`}
      >
        <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-[#F26522] via-[#1B84FF] to-[#03C95A] opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="flex items-start justify-between gap-3">
          <div className={`${featured ? "w-11 h-11" : "w-9 h-9"} rounded-full ${style.circle} text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}>
            <Icon className={`${featured ? "w-5 h-5" : "w-4 h-4"} stroke-[2.2]`} />
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#F8F9FA] border border-[#EDEDED] text-[9px] font-bold uppercase tracking-wide text-[#6B7280]">
            {featured ? "Priority" : "Module"}
          </span>
        </div>
        <div className="w-full mt-3">
          <span className="text-xs font-medium text-[#718096] line-clamp-1 block">{kpi.title}</span>
          <div className="flex items-baseline gap-2 mt-1">
            {kpi.isBadge ? (
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${style.soft} ${style.text}`}>
                {kpi.value}
              </span>
            ) : (
              <span className={`${featured ? "text-2xl" : "text-xl"} font-bold text-[#172B4D] tracking-tight`}>
                {kpi.value}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between mt-2 text-[11px] text-[#718096]">
            <span className="truncate">{kpi.sub}</span>
            <span className="text-[11px] font-medium text-[#123B5D] group-hover:text-[#F26522] underline shrink-0 ml-1">
              Open
            </span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. PRIORITY KPI CARDS */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <div>
            <h2 className="text-sm font-bold text-[#202C4B]">Workforce Snapshot</h2>
            <p className="text-[11px] text-[#6B7280]">Key HR metrics for today</p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8FAF0] text-[#03C95A] border border-[#03C95A]/20 text-[10px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#03C95A] animate-pulse" />
            Live
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {primaryKpis.map((kpi, idx) => renderKpiCard(kpi, idx, true))}
        </div>
      </div>

      {/* 2. OPERATIONS KPI CARDS */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <div>
            <h2 className="text-sm font-bold text-[#202C4B]">Operations & Finance</h2>
            <p className="text-[11px] text-[#6B7280]">Approvals, payroll, assets and helpdesk</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {secondaryKpis.map((kpi, idx) => renderKpiCard(kpi, idx))}
        </div>
      </div>

      {/* 3. DASHBOARD SECTIONS (A: ATTENDANCE & B: EMPLOYEE OVERVIEW) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* SECTION A: ATTENDANCE OVERVIEW */}
        <div className="smarthr-card lg:col-span-6 bg-white p-5 border border-slate-200 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="w-8 h-8 rounded-[5px] bg-[#EBF4FF] text-[#1B84FF] flex items-center justify-center">
                  <ClockIcon className="w-4 h-4" />
                </span>
                Attendance Overview
              </h3>
              <p className="text-xs text-slate-400">Real-time daily attendance punch distribution</p>
            </div>
            <button
              onClick={() => onNavigate("daily-attendance")}
              className="px-3 py-1.5 rounded-[5px] bg-[#FEF1EB] text-[#F26522] border border-[#FAD9C8] hover:bg-[#FDE4D7] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              View Roster <ArrowRightIcon className="w-3 h-3" />
            </button>
          </div>

          {/* Progress bar */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Overall Presence</span>
              <span className="font-mono text-blue-600">{attendance.attendancePercentage || 0}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, attendance.attendancePercentage || 0)}%`,
                  background: "linear-gradient(90deg, #1B84FF 0%, #03C95A 100%)"
                }}
              />
            </div>
          </div>

          {/* Attendance metric pills */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100">
              <span className="text-[11px] font-semibold text-emerald-800">Present</span>
              <p className="text-xl font-bold font-mono text-emerald-700">{attendance.presentToday || 0}</p>
            </div>
            <div className="p-3 bg-rose-50/60 rounded-xl border border-rose-100">
              <span className="text-[11px] font-semibold text-rose-800">Absent</span>
              <p className="text-xl font-bold font-mono text-rose-700">{attendance.absentToday || 0}</p>
            </div>
            <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-100">
              <span className="text-[11px] font-semibold text-amber-800">Late Arrivals</span>
              <p className="text-xl font-bold font-mono text-amber-700">{attendance.lateToday || 0}</p>
            </div>
            <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-100">
              <span className="text-[11px] font-semibold text-purple-800">On Leave</span>
              <p className="text-xl font-bold font-mono text-purple-700">{attendance.employeesOnLeave || 0}</p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[11px] font-semibold text-slate-700">Missing Punches</span>
              <p className="text-xl font-bold font-mono text-slate-800">{attendance.missingPunches || 0}</p>
            </div>
            <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100">
              <span className="text-[11px] font-semibold text-blue-800">Total Workforce</span>
              <p className="text-xl font-bold font-mono text-blue-700">{cards.totalEmployees || 0}</p>
            </div>
          </div>
        </div>

        {/* SECTION B: EMPLOYEE OVERVIEW */}
        <div className="smarthr-card lg:col-span-6 bg-white p-5 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="w-8 h-8 rounded-[5px] bg-[#E8FAF0] text-[#03C95A] flex items-center justify-center">
                  <UserGroupIcon className="w-4 h-4" />
                </span>
                Department-wise Employees
              </h3>
              <p className="text-xs text-slate-400">Headcount distribution across departments</p>
            </div>
            <button
              onClick={() => onNavigate("all-employees")}
              className="px-3 py-1.5 rounded-[5px] bg-[#EBF4FF] text-[#1B84FF] border border-[#D6E9FF] hover:bg-[#D6E9FF] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              All Employees <ArrowRightIcon className="w-3 h-3" />
            </button>
          </div>

          <div className="h-52 w-full">
            {deptData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData} margin={{ top: 8, right: 10, left: -20, bottom: 20 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} interval={0} angle={-15} textAnchor="end" height={46} />
                  <YAxis tick={{ fontSize: 10, fill: "#64748b" }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#1e293b", borderColor: "#334155", borderRadius: "8px", color: "#fff", fontSize: "12px" }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ""}
                  />
                  <Bar dataKey="count" fill="#1B84FF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No department data available
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
            <div>Active: <strong className="text-slate-800">{employeeStats.activeEmployees || cards.activeEmployees || 0}</strong></div>
            <div>Inactive: <strong className="text-slate-800">{employeeStats.inactiveEmployees || 0}</strong></div>
            <div>New Joiners (30d): <strong className="text-emerald-600">+{employeeStats.newJoiners || 0}</strong></div>
          </div>
        </div>
      </div>

      {/* 3. DASHBOARD SECTIONS (C: SALARY, D: PENDING APPROVALS, E: HELPDESK) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* SECTION C: SALARY OVERVIEW */}
        <div className="smarthr-card bg-white p-5 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BanknotesIcon className="w-4 h-4 text-emerald-600" />
              Salary & Finance
            </h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono">
              {salary.currentPayrollMonth || "Current"}
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Total Salary Records</span>
              <strong className="font-mono text-slate-800">{salary.totalSalaryRecords || 0}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Processed Salaries</span>
              <strong className="font-mono text-emerald-600">{salary.processedSalaries || 0}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Pending Salaries</span>
              <strong className="font-mono text-amber-600">{salary.pendingSalaries || 0}</strong>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-500">Finance Requests</span>
              <strong className="font-mono text-blue-600">{salary.requestsSentToFinance || 0}</strong>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Finance Approval Status</span>
              <span className="font-semibold text-slate-700">{salary.financeApprovalStatus || "Up to Date"}</span>
            </div>
          </div>

          <div className="pt-2 flex gap-2">
            <button
              onClick={() => onNavigate("salary-process")}
              className="flex-1 py-1.5 rounded-[5px] bg-[#F26522] hover:bg-[#E05615] text-white text-xs font-bold transition text-center cursor-pointer"
            >
              Process Salary
            </button>
            <button
              onClick={() => onNavigate("request-finance")}
              className="flex-1 py-1.5 rounded-[5px] border border-[#EDEDED] hover:bg-[#F8F9FA] text-slate-700 text-xs font-semibold transition text-center cursor-pointer"
            >
              Request Finance
            </button>
          </div>
        </div>

        {/* SECTION D: PENDING APPROVALS */}
        <div className="smarthr-card bg-white p-5 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <DocumentCheckIcon className="w-4 h-4 text-orange-600" />
              Pending Approvals
            </h3>
            <span className="text-xs font-mono font-bold text-orange-600">
              {(approvals.leaveRequests || 0) + (approvals.expenseRequests || 0) + (approvals.otherHrRequests || 0)} Total
            </span>
          </div>

          <div className="space-y-3">
            <button
              onClick={() => onNavigate("leave-approvals")}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-orange-50/60 border border-slate-200 hover:border-orange-200 transition text-left cursor-pointer group"
            >
              <div>
                <p className="text-xs font-bold text-slate-800 group-hover:text-orange-900">Leave Requests</p>
                <p className="text-[11px] text-slate-400">Casual, Sick & Earned</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black font-mono text-orange-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                  {approvals.leaveRequests || 0}
                </span>
                <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-600" />
              </div>
            </button>

            <button
              onClick={() => onNavigate("expense-approvals")}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-purple-50/60 border border-slate-200 hover:border-purple-200 transition text-left cursor-pointer group"
            >
              <div>
                <p className="text-xs font-bold text-slate-800 group-hover:text-purple-900">Expense Claims</p>
                <p className="text-[11px] text-slate-400">Reimbursement submissions</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black font-mono text-purple-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                  {approvals.expenseRequests || 0}
                </span>
                <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-600" />
              </div>
            </button>

            <button
              onClick={() => onNavigate("other-requests")}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 transition text-left cursor-pointer group"
            >
              <div>
                <p className="text-xs font-bold text-slate-800 group-hover:text-blue-900">Other HR Requests</p>
                <p className="text-[11px] text-slate-400">Profile & general requests</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black font-mono text-blue-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                  {approvals.otherHrRequests || 0}
                </span>
                <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
              </div>
            </button>
          </div>
        </div>

        {/* SECTION E: HELPDESK OVERVIEW */}
        <div className="smarthr-card bg-white p-5 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ChatBubbleLeftRightIcon className="w-4 h-4 text-indigo-600" />
              Helpdesk Overview
            </h3>
            <button
              onClick={() => onNavigate("all-tickets")}
              className="px-3 py-1.5 rounded-[5px] bg-[#FEF1EB] text-[#F26522] border border-[#FAD9C8] hover:bg-[#FDE4D7] text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              All Tickets <ArrowRightIcon className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => onNavigate("new-tickets")}
              className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-left hover:bg-blue-100/60 transition cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-blue-800">New Tickets</span>
              <p className="text-lg font-bold font-mono text-blue-700">{helpdesk.newTickets || 0}</p>
            </button>
            <button
              onClick={() => onNavigate("pending-tickets")}
              className="p-3 bg-amber-50/60 rounded-xl border border-amber-100 text-left hover:bg-amber-100/60 transition cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-amber-800">Open Tickets</span>
              <p className="text-lg font-bold font-mono text-amber-700">{helpdesk.openTickets || 0}</p>
            </button>
            <button
              onClick={() => onNavigate("inprogress-tickets")}
              className="p-3 bg-purple-50/60 rounded-xl border border-purple-100 text-left hover:bg-purple-100/60 transition cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-purple-800">In Progress</span>
              <p className="text-lg font-bold font-mono text-purple-700">{helpdesk.inProgressTickets || 0}</p>
            </button>
            <button
              onClick={() => onNavigate("resolved-tickets")}
              className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100 text-left hover:bg-emerald-100/60 transition cursor-pointer"
            >
              <span className="text-[11px] font-semibold text-emerald-800">Resolved</span>
              <p className="text-lg font-bold font-mono text-emerald-700">{helpdesk.resolvedTickets || 0}</p>
            </button>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
            <span>Overdue Tickets:</span>
            <span className="font-bold text-rose-600 font-mono">{helpdesk.overdueTickets || 0}</span>
          </div>
        </div>
      </div>

      {/* 4. SECTION F: RECENT ACTIVITIES AUDIT TABLE */}
      <div className="smarthr-card bg-white p-5 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheckIcon className="w-4 h-4 text-blue-600" />
              Recent HR Activities & Audit Logs
            </h3>
            <p className="text-xs text-slate-400">Chronological history of operations performed across HR modules</p>
          </div>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] border border-[#EDEDED] text-xs font-semibold text-slate-600 hover:bg-[#F8F9FA] transition cursor-pointer"
          >
            <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
              <tr>
                <th className="py-2.5 px-3">Employee Name</th>
                <th className="py-2.5 px-3">Activity</th>
                <th className="py-2.5 px-3">Date & Time</th>
                <th className="py-2.5 px-3">Performed By</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {recentActivities.length > 0 ? (
                recentActivities.map((act) => (
                  <tr key={act.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {act.employee_name || "System"}
                    </td>
                    <td className="py-2.5 px-3">{act.activity}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">
                      {new Date(act.created_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-600">{act.performed_by || "HR Admin"}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">
                        {act.status || "Completed"}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No recent activity logs recorded yet.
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
