import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { hrSchemas } from "../database/hrConsolidationData";
import {
  getTableData,
  createTableRecord,
  updateTableRecord,
  deleteTableRecord,
  uploadEmployeeFile,
  invalidateTableCache
} from "../services/hrApi";
import {
  setDbData,
  setLoading,
  setSelectedCategory,
  setSelectedModule,
  setSelectedTab,
  setViewMode,



  


  


  
  setSearchText,
  setShowSchema,
  setCheckedInState,
  updateTableRecord as reduxUpdateTableRecord,
  deleteTableRecord as reduxDeleteTableRecord,
  createTableRecord as reduxCreateTableRecord
} from "../redux/hrSlice";
const AdminDashboard = lazy(() => import("./AdminDashboard"));
const EmployeeDashboard = lazy(() => import("./EmployeeDashboard"));
import AccessDenied403 from "../components/AccessDenied403";

const OrganizationDashboard = lazy(() => import("../components/CoreSetup/OrganizationDashboard"));
const Company = lazy(() => import("../components/CoreSetup/Company"));
const Branch = lazy(() => import("../components/CoreSetup/Branch"));
const Department = lazy(() => import("../components/CoreSetup/Department"));
const Designation = lazy(() => import("../components/CoreSetup/Designation"));
const BusinessUnit = lazy(() => import("../components/CoreSetup/BusinessUnit"));
const CostCenter = lazy(() => import("../components/CoreSetup/CostCenter"));
const ReportingHierarchy = lazy(() => import("../components/CoreSetup/ReportingHierarchy"));
const OrganizationalChart = lazy(() => import("../components/CoreSetup/OrganizationalChart"));
const EmployeeProfile = lazy(() => import("../components/CoreSetup/EmployeeProfile"));
const AssetAllocation = lazy(() => import("../components/CoreSetup/AssetAllocation"));
const AssetAllocationDashboard = lazy(() => import("../components/Assets/AssetAllocationDashboard"));

import { useAuth } from "../auth/AuthProvider";
import { updateUserProfile } from "../redux/authSlice";


// Category: Department
const DepartmentDashboard = lazy(() => import("../components/Department/DepartmentDashboard"));

// Category: TalentLMS
const JobRequisition = lazy(() => import("../components/TalentLMS/JobRequisition"));
const CandidateDatabase = lazy(() => import("../components/TalentLMS/CandidateDatabase"));
const ATSApplicantTracking = lazy(() => import("../components/TalentLMS/ATSApplicantTracking"));
const KpiOkr = lazy(() => import("../components/TalentLMS/KpiOkr"));
const PerformanceReviews = lazy(() => import("../components/TalentLMS/PerformanceReviews"));
const Courses = lazy(() => import("../components/TalentLMS/Courses"));
const LmsProgress = lazy(() => import("../components/TalentLMS/LmsProgress"));
const LearningDashboard = lazy(() => import("../components/TalentLMS/LearningDashboard"));
const PerformanceMaster = lazy(() => import("../components/TalentLMS/PerformanceMaster"));
const PerformanceDashboard = lazy(() => import("../components/TalentLMS/PerformanceDashboard"));
const PerformanceKpi = lazy(() => import("../components/TalentLMS/PerformanceKpi"));
const PerformanceGoals = lazy(() => import("../components/TalentLMS/PerformanceGoals"));
const PerformanceAppraisals = lazy(() => import("../components/TalentLMS/PerformanceAppraisals"));
const PerformancePromotions = lazy(() => import("../components/TalentLMS/PerformancePromotions"));
const PerformanceIncrements = lazy(() => import("../components/TalentLMS/PerformanceIncrements"));
const PerformanceReports = lazy(() => import("../components/TalentLMS/PerformanceReports"));
const RecruitmentDashboard = lazy(() => import("../components/TalentLMS/RecruitmentDashboard"));
const JobPosting = lazy(() => import("../components/TalentLMS/JobPosting"));
const ResumeParsing = lazy(() => import("../components/TalentLMS/ResumeParsing"));
const Interview = lazy(() => import("../components/TalentLMS/Interview"));
const OfferLetter = lazy(() => import("../components/TalentLMS/OfferLetter"));
const Onboarding = lazy(() => import("../components/TalentLMS/Onboarding"));
const Joining = lazy(() => import("../components/TalentLMS/Joining"));

// Category: OperationsAssets
const DailyAttendance = lazy(() => import("../components/OperationsAssets/DailyAttendance"));
const MonthlyAttendance = lazy(() => import("../components/OperationsAssets/MonthlyAttendance"));
const AttendanceDashboard = lazy(() => import("../components/OperationsAssets/AttendanceDashboard"));
const AttendanceRegularizationAdmin = lazy(() => import("../components/OperationsAssets/AttendanceRegularizationAdmin"));
const AttendanceReportsAdmin = lazy(() => import("../components/OperationsAssets/AttendanceReportsAdmin"));
const ShiftMaster = lazy(() => import("../components/OperationsAssets/ShiftMaster"));
const LeaveTypes = lazy(() => import("../components/OperationsAssets/LeaveTypes"));
const LeaveRequests = lazy(() => import("../components/OperationsAssets/LeaveRequests"));
const LeaveDashboard = lazy(() => import("../components/OperationsAssets/LeaveDashboard"));
const LeaveReports = lazy(() => import("../components/OperationsAssets/LeaveReports"));
const LeaveBalanceReports = lazy(() => import("../components/OperationsAssets/LeaveBalanceReports"));
const Inventory = lazy(() => import("../components/OperationsAssets/Inventory"));
const HolidayMaster = lazy(() => import("../components/OperationsAssets/HolidayMaster"));
const DynamicCalendarMaster = lazy(() => import("../components/OperationsAssets/DynamicCalendarMaster"));
const SuperAdminRbacMatrix = lazy(() => import("../components/CoreSetup/SuperAdminRbacMatrix"));
const OvertimeMaster = lazy(() => import("../components/OperationsAssets/OvertimeMaster"));
const FaceEnrollment = lazy(() => import("../components/FaceRecognition/FaceEnrollment"));
const FaceAttendanceModal = lazy(() => import("../components/FaceRecognition/FaceAttendanceModal"));
const OrgAttendanceConfig = lazy(() => import("../components/Settings/OrgAttendanceConfig"));
const BiometricAttendanceTerminal = lazy(() => import("../components/Biometric/BiometricAttendanceTerminal"));
const CompanyQrAdminConsole = lazy(() => import("../components/Attendance/CompanyQrAdminConsole"));
const QrAttendanceAdminSection = lazy(() => import("../components/Attendance/QrAttendanceAdminSection"));
const AdminEmployeeQrScannerPage = lazy(() => import("./AdminEmployeeQrScannerPage"));

// Category: FinanceCompliance
const PayrollDashboard = lazy(() => import("../components/FinanceCompliance/PayrollDashboard"));
const SalaryStructure = lazy(() => import("../components/FinanceCompliance/SalaryStructure"));
const PayrollProcess = lazy(() => import("../components/FinanceCompliance/PayrollProcess"));
const PayslipManagement = lazy(() => import("../components/FinanceCompliance/PayslipManagement"));
const LoanManagement = lazy(() => import("../components/FinanceCompliance/LoanManagement"));
const ESIManagement = lazy(() => import("../components/FinanceCompliance/ESIManagement"));
const ProfessionalTax = lazy(() => import("../components/FinanceCompliance/ProfessionalTax"));
const PayrollReports = lazy(() => import("../components/FinanceCompliance/PayrollReports"));
const IncentivesClaims = lazy(() => import("../components/FinanceCompliance/IncentivesClaims"));
const PfRegistry = lazy(() => import("../components/FinanceCompliance/PfRegistry"));
const TaxDeclarations = lazy(() => import("../components/FinanceCompliance/TaxDeclarations"));
const ExpenseReimbursementSection = lazy(() => import("../components/Expenses/ExpenseReimbursementSection"));
const ExitLogs = lazy(() => import("../components/FinanceCompliance/ExitLogs"));
const ApprovalsPending = lazy(() => import("../components/FinanceCompliance/ApprovalsPending"));
const BonusMaster = lazy(() => import("../components/FinanceCompliance/BonusMaster"));
const TdsMaster = lazy(() => import("../components/FinanceCompliance/TdsMaster"));
const BankDetailsDashboard = lazy(() => import("../components/FinanceCompliance/BankDetailsDashboard"));

// Category: SupportEngagement
const DocumentLog = lazy(() => import("../components/SupportEngagement/DocumentLog"));
const ExitWorkspace = lazy(() => import("../components/SupportEngagement/ExitWorkspace"));
const AnnouncementsSurveys = lazy(() => import("../components/SupportEngagement/AnnouncementsSurveys"));
const HrTickets = lazy(() => import("../components/SupportEngagement/HrTickets"));
const ComplaintManagement = lazy(() => import("../components/SupportEngagement/ComplaintManagement"));
const QueryResolution = lazy(() => import("../components/SupportEngagement/QueryResolution"));
const ServiceRequests = lazy(() => import("../components/SupportEngagement/ServiceRequests"));
const TicketTracking = lazy(() => import("../components/SupportEngagement/TicketTracking"));
const Logs = lazy(() => import("../components/SupportEngagement/Logs"));
const EmailNotifications = lazy(() => import("../components/SupportEngagement/EmailNotifications"));
const SmsNotifications = lazy(() => import("../components/SupportEngagement/SmsNotifications"));
const PushNotifications = lazy(() => import("../components/SupportEngagement/PushNotifications"));
const ApprovalAlerts = lazy(() => import("../components/SupportEngagement/ApprovalAlerts"));
const RbacRoles = lazy(() => import("../components/SupportEngagement/RbacRoles"));
const AuditLogs = lazy(() => import("../components/SupportEngagement/AuditLogs"));
const LoginHistory = lazy(() => import("../components/SupportEngagement/LoginHistory"));
// Dedicated Enterprise Dashboards
const ExitDashboard = lazy(() => import("../components/Exit/ExitDashboard"));
const WorkflowDashboard = lazy(() => import("../components/Workflow/WorkflowDashboard"));
const HelpdeskDashboard = lazy(() => import("../components/Helpdesk/HelpdeskDashboard"));
const HierarchyTicketManagement = lazy(() => import("../components/Tickets/HierarchyTicketManagement"));
const ReportsDashboard = lazy(() => import("../components/Reports/ReportsDashboard"));
const NotificationsDashboard = lazy(() => import("../components/Notifications/NotificationsDashboard"));
const SettingsDashboard = lazy(() => import("../components/Settings/SettingsDashboard"));
const EngagementDashboard = lazy(() => import("../components/Engagement/EngagementDashboard"));
import {
  ShieldCheckIcon,
  AcademicCapIcon,
  BriefcaseIcon,
  CalendarDaysIcon,
  ClockIcon,
  DocumentDuplicateIcon,
  ReceiptPercentIcon,
  ChatBubbleLeftRightIcon,
  ComputerDesktopIcon,
  PresentationChartBarIcon,
  Cog6ToothIcon,
  UserGroupIcon,
  BuildingOffice2Icon,
  InboxStackIcon,
  TicketIcon,
  BellIcon,
  PaperClipIcon,
  PlusIcon,
  CubeIcon
} from "@heroicons/react/24/outline";

// Premium Payroll Process dashboard list view
const PayrollProcessDashboard = ({ records, onOpenEdit, onDelete }) => {
  return (
    <div className="space-y-4 font-sans">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Recent Payroll Computations</h3>
        <span className="text-xs text-indigo-600 bg-indigo-50 border border-indigo-100 rounded-full px-2 py-0.5 font-bold">Total: {records.length} Records</span>
      </div>

      <div className="space-y-3">
        {records.map((row) => {
          const netVal = Number(row.netSalary || 0).toLocaleString('en-IN');
          const grossVal = Number(row.grossSalary || 0).toLocaleString('en-IN');
          const dedVal = Number(row.totalDeductions || 0).toLocaleString('en-IN');
          
          return (
            <div 
              key={row.id} 
              className="bg-white border border-slate-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:shadow-md hover:border-slate-200/80 transition-all duration-200"
            >
              {/* Left: Icon & Employee Details */}
              <div className="flex items-center gap-3 min-w-[200px]">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 font-extrabold text-sm shrink-0 border border-indigo-100">
                  ₹
                </div>
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">
                    {row.employee || "Unknown Employee"}
                  </h4>
                  <p className="text-[11px] text-slate-400 font-bold flex items-center gap-1.5 mt-0.5">
                    <span>{row.employeeCode || "No Code"}</span>
                    <span className="h-1 w-1 bg-slate-300 rounded-full"></span>
                    <span>{row.department || "General"}</span>
                  </p>
                </div>
              </div>

              {/* Middle: Month & Salary Structure */}
              <div className="min-w-[120px]">
                <p className="text-xs text-slate-600 font-extrabold">
                  {row.payrollMonth || "January"} {row.payrollYear || "2024"}
                </p>
                <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                  {row.payrollType || "Monthly"} • {row.salaryStructure || "Standard"}
                </p>
              </div>

              {/* Middle: Calculations */}
              <div className="min-w-[140px]">
                <p className="text-xs text-slate-600 font-bold">
                  Gross: <span className="text-slate-800 font-semibold">₹{grossVal}</span>
                </p>
                <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                  Deductions: <span className="text-red-500 font-semibold">-₹{dedVal}</span>
                </p>
              </div>

              {/* Net Salary Highlight */}
              <div className="min-w-[100px]">
                <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">Net Payout</span>
                <span className="font-extrabold text-indigo-600 text-sm mt-0.5 block">
                  ₹{netVal}
                </span>
              </div>

              {/* Status Pills */}
              <div className="flex items-center gap-2 min-w-[130px]">
                <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${
                  row.payrollStatus === "Completed" 
                    ? "bg-green-50 text-green-700 border-green-200" 
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}>
                  {row.payrollStatus || "Draft"}
                </span>
                <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${
                  row.paymentStatus === "Paid" 
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                    : "bg-red-50 text-red-700 border-red-200"
                }`}>
                  {row.paymentStatus || "Pending"}
                </span>
              </div>

              {/* Right: Actions */}
              <div className="flex items-center gap-2 self-end md:self-auto">
                <button
                  onClick={() => onOpenEdit(row)}
                  className="p-1.5 rounded-lg border border-slate-100 hover:border-blue-200 hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition"
                  title="Edit Record"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                  </svg>
                </button>
                <button
                  onClick={() => onDelete(row.id)}
                  className="p-1.5 rounded-lg border border-slate-100 hover:border-red-200 hover:bg-red-50 text-slate-400 hover:text-red-600 transition"
                  title="Delete Record"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-3.5 h-3.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                  </svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// AssetAllocationDashboard is imported from ../components/Assets/AssetAllocationDashboard

// Categories mapping modules together for a cleaner Sidebar experience
const CATEGORIES = {
  CORE: {
    label: "Core & Setup",
    icon: BuildingOffice2Icon,
    modules: ["1. Organization Setup", "2. Employee Management", "10. ESS & MSS", "20. Security & Admin"]
  },
  ORG_SETUP: {
    label: "Organization Setup",
    icon: BuildingOffice2Icon,
    modules: ["1. Organization Setup"]
  },
  EMPLOYEE_MGMT: {
    label: "Employee Management",
    icon: BuildingOffice2Icon,
    modules: ["2. Employee Management"]
  },
  TALENT: {
    label: "Talent & LMS",
    icon: AcademicCapIcon,
    modules: ["3. Recruitment & Onboarding", "8. Performance Management", "9. Learning & Development"]
  },
  RECRUITMENT: {
    label: "Recruitment",
    icon: AcademicCapIcon,
    modules: ["3. Recruitment & Onboarding"]
  },
  PERFORMANCE: {
    label: "Performance Management",
    icon: AcademicCapIcon,
    modules: ["8. Performance Management"]
  },
  OPERATIONS: {
    label: "Operations & Assets",
    icon: ClockIcon,
    modules: ["4. Attendance & Shift", "5. Leave Management", "11. Asset Management"]
  },
  ATTENDANCE: {
    label: "Attendance",
    icon: ClockIcon,
    modules: ["4. Attendance & Shift"]
  },
  LEAVE_MGMT: {
    label: "Leave Management",
    icon: CalendarDaysIcon,
    modules: ["5. Leave Management"]
  },
  FINANCE: {
    label: "Finance & Compliance",
    icon: ReceiptPercentIcon,
    modules: ["6. Payroll & Compensation", "7. Statutory & Tax", "12. Travel & Expense", "14. Employee Exit", "15. Workflow & Approval"]
  },
  PAYROLL: {
    label: "Payroll",
    icon: ReceiptPercentIcon,
    modules: ["6. Payroll & Compensation", "7. Statutory & Tax"]
  },
  EMP_EXPENSES: {
    label: "Expense Claims",
    icon: ReceiptPercentIcon,
    modules: ["12. Travel & Expense"]
  },
  EXIT: {
    label: "Exit Management",
    icon: ReceiptPercentIcon,
    modules: ["14. Employee Exit"]
  },
  EXIT_MGMT: {
    label: "Exit Management",
    icon: ReceiptPercentIcon,
    modules: ["14. Employee Exit"]
  },
  INVENTORY: {
    label: "Inventory & Assets",
    icon: CubeIcon,
    modules: ["11. Asset Management"]
  },
  ASSET_MGMT: {
    label: "Inventory & Assets",
    icon: CubeIcon,
    modules: ["11. Asset Management"]
  },
  WORKFLOW: {
    label: "Workflow & Approval",
    icon: ReceiptPercentIcon,
    modules: ["15. Workflow & Approval"]
  },
  SUPPORT: {
    label: "Support & Engagement",
    icon: ChatBubbleLeftRightIcon,
    modules: ["13. Document Management", "16. Employee Engagement", "17. Helpdesk & HR Ticketing", "19. Notifications", "18. Reports & Analytics", "21. Settings & Configuration"]
  },
  HELPDESK: {
    label: "Helpdesk",
    icon: ChatBubbleLeftRightIcon,
    modules: ["17. Helpdesk & HR Ticketing"]
  },
  NOTIFICATIONS: {
    label: "Notifications",
    icon: ChatBubbleLeftRightIcon,
    modules: ["19. Notifications"]
  },
  REPORTS: {
    label: "Reports",
    icon: PresentationChartBarIcon,
    modules: ["18. Reports & Analytics"]
  },
  SETTINGS: {
    label: "Settings",
    icon: Cog6ToothIcon,
    modules: ["21. Settings & Configuration", "20. Security & Admin"]
  },
  DEPARTMENT: {
    label: "Department",
    icon: UserGroupIcon,
    modules: ["Department Workspace"]
  }
};

// Maps frontend tab names to MySQL database table names
const tabToSqlTableMap = {
  "Organization Analytics": "company",
  "Organization Dashboard": "company",
  "Company": "company",
  "Company Settings": "company",
  "Branch": "branch",
  "Department": "department",
  "Designation": "designation",
  "Designation Master": "designation",
  "Designation Workspace": "designation",
  "Business Unit": "business_unit",
  "Cost Center": "cost_center",
  "Reporting Hierarchy": "reporting_hierarchy",
  "Employee Profile": "employees",
  "Employee List": "employees",
  "Add Employee": "employees",
  "Job Requisition": "job_requisition",
  "Candidate Database": "candidate_database",
  "ATS (Applicant Tracking)": "ats_applicant_tracking",
  "Recruitment Dashboard": "ats_applicant_tracking",
  "Job Posting": "job_postings",
  "Resume Parsing": "candidate_database",
  "Interview": "interviews",
  "Offer Letter": "offer_letters",
  "Letter Workspace": "documents",
  "Onboarding": "onboarding_tasks",
  "Joining": "joining_records",
  "Candidates": "candidate_database",
  "Interviews": "interviews",
  "Hiring Status": "joining_records",
  "My Position": "joining_records",
  "My Offer Letter": "offer_letters",
  "My Joining Date": "joining_records",
  "My Onboarding": "onboarding_tasks",
  "My Joining Status": "joining_records",
  "Asset Allocation": "asset_allocation",
  "Daily Attendance": "daily_attendance",
  "Monthly Attendance": "daily_attendance",
  "Attendance Dashboard": "daily_attendance",
  "Bank Details": "employees",
  "Employee Dashboard": "employees",
  "Helpdesk Dashboard": "hr_tickets",
  "Reports Dashboard": "reports_management",
  "Settings Dashboard": "audit_logs",
  "Attendance Regularization": "attendance_regularization",
  "Biometric Attendance": "biometric_logs",
  "Biometric": "biometric_logs",
  "Biometric Logs": "biometric_logs",
  "Company QR Attendance": "daily_attendance",
  "Shift Master": "shift_master",
  "Leave Types": "leave_types",
  "Leave Request": "leave_requests",
  "Leave Requests": "leave_requests",
  "leave_request": "leave_requests",
  "Leave Dashboard": "leave_requests",
  "Leave Balance": "employees",
  "Payroll Dashboard": "payroll_runs",
  "Payslips": "payslips",
  "Loan & Advance": "loan_management",
  "Salary Structure": "salary_structure",
  "Incentives & Claims": "incentives_claims",
  "PF Registry": "pf_registry",
  "Tax Declarations": "tax_declarations",
  "KPI & OKR": "performance_appraisals",
  "KPI": "performance_appraisals",
  "OKR": "performance_appraisals",
  "Goals": "performance_appraisals",
  "Performance Reviews": "performance_appraisals",
  "Performance Master": "performance_appraisals",
  "Performance Cycles": "performance_appraisals",
  "Performance Dashboard": "performance_appraisals",
  "Self Appraisal": "performance_appraisals",
  "Manager Review": "performance_appraisals",
  "Manager Feedback": "performance_appraisals",
  "360° Feedback": "performance_appraisals",
  "Competency Evaluation": "performance_appraisals",
  "Performance Rating": "performance_appraisals",
  "Performance History": "performance_appraisals",
  "Development Plan": "performance_appraisals",
  "PIP": "performance_appraisals",
  "Promotion": "performance_appraisals",
  "Increment": "performance_appraisals",
  "Promotions": "performance_appraisals",
  "Increments": "performance_appraisals",
  "Promotion & Increment": "performance_appraisals",
  "Learning Dashboard": "learning_dashboards",
  "Training": "training_records",
  "Courses": "courses",
  "LMS Progress": "lms_progress",
  "Certification": "certification_tracking",
  "Learning Reports": "training_feedback",
  "Inventory": "inventory",
  "Expense Claims": "expense_claims",
  "Expense Reimbursement": "expense_claims",
  "Document Log": "document_log",
  "Exit Logs": "exit_logs",
  "Exit Dashboard": "exit_requests",
  "Resignation": "exit_requests",
  "Notice Period": "notice_periods",
  "Exit Clearance": "exit_clearances",
  "Asset Return": "asset_returns",
  "No Dues": "no_dues",
  "F&F Settlement": "fnf_settlements",
  "Exit Interview": "exit_interviews",
  "Experience Letter": "experience_letters",
  "Exit History": "exit_requests",
  "Approvals Pending": "leave_requests",
  "Announcements & Surveys": "announcements_surveys",
  "HR Tickets": "hr_tickets",
  "Complaint Management": "complaint_management",
  "Query Resolution": "query_resolution",
  "Service Requests": "service_requests",
  "Ticket Tracking": "ticket_tracking",
  "Logs": "logs",
  "Email Notifications": "email_notifications",
  "SMS Notifications": "sms_notifications",
  "Push Notifications": "push_notifications",
  "Approval Alerts": "approval_alerts",
  "RBAC Roles": "rbac_roles",
  "Audit Logs": "audit_logs",
  "Login History": "login_history",
  "Holiday Calendar": "holidays",
  "Holiday Master": "holidays",
  "Leave Type Master": "leave_type_masters",
  "Overtime": "overtime_masters",
  "Overtime Master": "overtime_masters",
  "Bonus": "bonus_masters",
  "Bonus Master": "bonus_masters",
  "TDS": "tds_masters",
  "TDS Master": "tds_masters",
  "Performance": "performance_masters",
  "Payroll Process": "payroll_process",
  "Payslip": "payslips",
  "Loan Management": "loan_management",
  "ESI Management": "esi_management",
  "Professional Tax (PT)": "professional_tax",
  "Reports": "reports_management"
};

const componentRegistry = {
  "Payroll Dashboard": PayrollDashboard,
  "payroll_dashboard": PayrollDashboard,
  "Payslips": PayslipManagement,
  "Loan & Advance": LoanManagement,
  "loan_and_advance": LoanManagement,
  "Payroll Process": PayrollProcess,
  "payroll_process": PayrollProcess,
  "Payslip": PayslipManagement,
  "payslips": PayslipManagement,
  "Loan Management": LoanManagement,
  "loan_management": LoanManagement,
  "ESI Management": ESIManagement,
  "esi_management": ESIManagement,
  "Professional Tax (PT)": ProfessionalTax,
  "professional_tax": ProfessionalTax,
  "Professional Tax": ProfessionalTax,
  "Payroll Reports": PayrollReports,
  "payroll_reports": PayrollReports,
  "salary_structure": SalaryStructure,
  "Bank Details": BankDetailsDashboard,
  "Department Dashboard": DepartmentDashboard,
  "Department Workspace": DepartmentDashboard,
  "Organization Analytics": OrganizationDashboard,
  "Organization Dashboard": OrganizationDashboard,
  "Company": Company,
  "Branch": Branch,
  "Department": Department,
  "Designation": Designation,
  "Designation Master": Designation,
  "Designation Workspace": Designation,
  "Business Unit": BusinessUnit,
  "Cost Center": CostCenter,
  "Reporting Hierarchy": ReportingHierarchy,
  "Organizational Chart": OrganizationalChart,
  "Employee Profile": EmployeeProfile,
  "Employee List": EmployeeProfile,
  "Add Employee": EmployeeProfile,
  "Employee Management": EmployeeProfile,
  "employee_profile": EmployeeProfile,
  "Asset Allocation": AssetAllocationDashboard,
  "Job Requisition": JobRequisition,
  "Candidate Database": CandidateDatabase,
  "Candidates": CandidateDatabase,
  "ATS (Applicant Tracking)": ATSApplicantTracking,
  "Recruitment Dashboard": RecruitmentDashboard,
  "Job Posting": JobPosting,
  "Resume Parsing": ResumeParsing,
  "Interview": Interview,
  "Interviews": Interview,
  "Offer Letter": OfferLetter,
  "Letter Workspace": DocumentLog,
  "My Offer Letter": OfferLetter,
  "Onboarding": Onboarding,
  "My Onboarding": Onboarding,
  "Joining": Joining,
  "Hiring Status": Joining,
  "My Position": Joining,
  "My Joining Date": Joining,
  "My Joining Status": Joining,
  "KPI & OKR": PerformanceReviews,
  "Performance Reviews": PerformanceReviews,
  "Performance Master": PerformanceMaster,
  "Performance Cycles": PerformanceReviews,
  "Performance Dashboard": PerformanceDashboard,
  "Goals": PerformanceReviews,
  "Self Appraisal": PerformanceReviews,
  "Manager Review": PerformanceReviews,
  "Manager Feedback": PerformanceReviews,
  "360° Feedback": PerformanceReviews,
  "Competency Evaluation": PerformanceReviews,
  "Performance Rating": PerformanceReviews,
  "Performance History": PerformanceReviews,
  "Development Plan": PerformanceReviews,
  "PIP": PerformanceReviews,
  "Promotion": PerformanceReviews,
  "Increment": PerformanceReviews,
  "Promotions": PerformanceReviews,
  "Increments": PerformanceReviews,
  "Promotion & Increment": PerformanceReviews,
  "OKR": PerformanceReviews,
  "KPI": PerformanceReviews,
  "Learning Dashboard": LearningDashboard,
  "Training": LearningDashboard,
  "Courses": LearningDashboard,
  "LMS Progress": LearningDashboard,
  "Certification": LearningDashboard,
  "Learning Reports": LearningDashboard,
  "Daily Attendance": DailyAttendance,
  "Monthly Attendance": MonthlyAttendance,
  "Face Attendance": FaceAttendanceModal,
  "Face Enrollment": FaceEnrollment,
  "Org Attendance Config": OrgAttendanceConfig,
  "Attendance Configuration": OrgAttendanceConfig,
  "Employee Dashboard": EmployeeDashboard,
  "Attendance Dashboard": AttendanceDashboard,
  "Attendance Regularization": AttendanceRegularizationAdmin,
  "Biometric Attendance": BiometricAttendanceTerminal,
  "Biometric": BiometricAttendanceTerminal,
  "Biometric Logs": BiometricAttendanceTerminal,
  "Company QR Attendance": CompanyQrAdminConsole,
  "QR Attendance": CompanyQrAdminConsole,
  "qr_attendance": CompanyQrAdminConsole,
  "Recruitment": RecruitmentDashboard,
  "recruitment": RecruitmentDashboard,
  "Performance": PerformanceDashboard,
  "performance": PerformanceDashboard,
  "Reports": AttendanceReportsAdmin,
  "reports_management": AttendanceReportsAdmin,
  "Shift Master": ShiftMaster,
  "Leave Types": LeaveTypes,
  "Leave Type Master": LeaveTypes,
  "Leave Request": LeaveRequests,
  "Leave Requests": LeaveRequests,
  "Leave Dashboard": LeaveDashboard,
  "Leave Management": LeaveDashboard,
  "leave_management": LeaveDashboard,
  "Leave Balance": LeaveRequests,
  "Holiday Calendar": HolidayMaster,
  "Holiday Master": HolidayMaster,
  "holidays": HolidayMaster,
  "Dynamic Calendar": DynamicCalendarMaster,
  "Roles & Permissions": SuperAdminRbacMatrix,
  "Permission Matrix": SuperAdminRbacMatrix,
  "RBAC": SuperAdminRbacMatrix,
  "Overtime": OvertimeMaster,
  "Overtime Master": OvertimeMaster,
  "Asset Dashboard": AssetAllocationDashboard,
  "Inventory": Inventory,
  "Salary Structure": SalaryStructure,
  "Incentives & Claims": IncentivesClaims,
  "PF Registry": PfRegistry,
  "Tax Declarations": TaxDeclarations,
  "TDS Master": TdsMaster,
  "Bonus": BonusMaster,
  "Bonus Master": BonusMaster,
  "Expense Claims": ExpenseReimbursementSection,
  "Expense Reimbursement": ExpenseReimbursementSection,
  "expense_claims": ExpenseReimbursementSection,
  "Exit Logs": ExitLogs,
  "Workflow Dashboard": WorkflowDashboard,
  "Approvals Pending": LeaveRequests,
  "Document Log": DocumentLog,
  "Announcements & Surveys": AnnouncementsSurveys,
  "Helpdesk Dashboard": HelpdeskDashboard,
  "HR Tickets": HrTickets,
  "Complaint Management": ComplaintManagement,
  "Query Resolution": QueryResolution,
  "Service Requests": ServiceRequests,
  "Ticket Tracking": TicketTracking,
  "Logs": Logs,
  "Email Notifications": EmailNotifications,
  "SMS Notifications": SmsNotifications,
  "Push Notifications": PushNotifications,
  "RBAC Roles": RbacRoles,
  "Audit Logs": SettingsDashboard,
  "Login History": LoginHistory,
  "Exit Dashboard": ExitDashboard,
  "Resignation": ExitDashboard,
  "Resignations": ExitDashboard,
  "Notice Period": ExitDashboard,
  "Exit Clearance": ExitDashboard,
  "Asset Return": AssetAllocationDashboard,
  "No Dues": ExitDashboard,
  "F&F Settlement": ExitDashboard,
  "Exit Interview": ExitDashboard,
  "Experience Letter": ExitDashboard,
  "Termination Letter": ExitDashboard,
  "Exit History": ExitDashboard,
  "Reports Dashboard": ReportsDashboard,
  "Notifications Dashboard": NotificationsDashboard,
  "Notifications": NotificationsDashboard,
  "Settings Dashboard": SettingsDashboard,
  "Settings": SettingsDashboard,
  "Company Settings": SettingsDashboard,
  "Attendance Settings": SettingsDashboard,
  "Leave Settings": SettingsDashboard,
  "Payroll Settings": SettingsDashboard,
  "Shift Settings": SettingsDashboard,
  "Notification Settings": SettingsDashboard,
  "Email Templates": SettingsDashboard,
  "Document Templates": SettingsDashboard,
  "Security": SettingsDashboard,
  "Engagement Dashboard": EngagementDashboard
};

const HrConsolidationHub = () => {
  const { user } = useAuth();
  const userRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
  const isAuthorizedAdmin = userRole === "SuperAdmin" || userRole === "Admin";
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const categoryParam = searchParams.get("category") || "CORE";
  const tabParam = searchParams.get("tab") || "Company";

  const dispatch = useDispatch();

  const [uploadProgress, setUploadProgress] = useState({});

  const checkSectionCompletion = (section, form) => {
    if (!form) return false;
    switch (section) {
      case "Basic Information":
        return !!(form.firstName && form.lastName && form.gender && form.dateOfBirth);
      case "Official Information":
        return !!(form.company || form.branch || form.department);
      case "Contact Information":
        return !!(form.mobileNumber && form.personalEmail && form.currentAddress);
      case "Identity Documents":
        return !!(form.aadhaarNumber || form.panNumber);
      case "Bank & Payroll":
        return !!(form.bankName && form.accountNumber && form.ifscCode);
      case "Emergency Contact":
        return !!(form.emergencyContactName && form.emergencyMobile);
      case "Education":
        return !!(form.education && (Array.isArray(form.education) ? form.education.length > 0 : Object.keys(form.education).length > 0));
      case "Experience":
        return !!(form.experience && (Array.isArray(form.experience) ? form.experience.length > 0 : Object.keys(form.experience).length > 0));
      case "Skills & Certifications":
        return !!(form.skills && String(form.skills).trim() !== "");
      case "Attendance Settings":
        return !!(form.shift || form.workingHours);
      case "Leave Settings":
        return !!(form.leavePolicy || form.casualLeave);
      case "Asset Assignment":
        return !!(form.assets && (Array.isArray(form.assets) ? form.assets.length > 0 : Object.keys(form.assets).length > 0));
      case "System Login":
        return !!(form.username && form.password);
      case "Documents":
        return !!(form.documents && (Array.isArray(form.documents) ? form.documents.length > 0 : Object.keys(form.documents).length > 0));
      case "Performance":
        return true;
      case "Exit Information":
        return true;
      case "Audit Information":
        return true;
      default:
        return false;
    }
  };

  const calculateCompletionPercentage = (form) => {
    let score = 0;
    let total = 0;
    
    const checkField = (val) => {
      total++;
      if (val && String(val).trim() !== "") score++;
    };

    checkField(form.firstName);
    checkField(form.lastName);
    checkField(form.gender);
    checkField(form.dateOfBirth);
    checkField(form.maritalStatus);
    checkField(form.bloodGroup);
    checkField(form.nationality);
    checkField(form.photo);

    checkField(form.mobileNumber);
    checkField(form.personalEmail);
    checkField(form.currentAddress);
    checkField(form.permanentAddress);
    checkField(form.city);
    checkField(form.state);
    checkField(form.pinCode);

    checkField(form.aadhaarNumber);
    checkField(form.panNumber);
    checkField(form.passportNumber);

    checkField(form.bankName);
    checkField(form.accountHolderName);
    checkField(form.accountNumber);
    checkField(form.ifscCode);

    checkField(form.emergencyContactName);
    checkField(form.emergencyMobile);

    total++;
    if (form.education && (Array.isArray(form.education) ? form.education.length > 0 : Object.keys(form.education).length > 0)) {
      score++;
    }
    total++;
    if (form.experience && (Array.isArray(form.experience) ? form.experience.length > 0 : Object.keys(form.experience).length > 0)) {
      score++;
    }
    total++;
    if (form.skills && String(form.skills).trim() !== "") {
      score++;
    }
    total++;
    if (form.documents && (Array.isArray(form.documents) ? form.documents.length > 0 : Object.keys(form.documents).length > 0)) {
      score++;
    }

    return Math.round((score / total) * 100);
  };

  const handleFileUpload = async (e, docKey) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("File size must not exceed 5MB.");
      return;
    }

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (docKey !== "photo" && !allowedTypes.includes(file.type)) {
      alert("Only PDF, Word, and Image files are allowed.");
      return;
    }

    const fd = new FormData();
    fd.append("file", file);
    fd.append("companyName", employeeForm.company || user?.companyName || "");
    fd.append("department", employeeForm.department || "General");
    fd.append("employeeId", employeeForm.employeeCode || employeeForm.employeeId || employeeForm.emp_code || employeeForm.id || "EMP");
    fd.append("employeeName", employeeForm.employeeName || `${employeeForm.firstName || ''} ${employeeForm.lastName || ''}`.trim() || "Employee");
    fd.append("documentType", docKey);

    setUploadProgress(prev => ({ ...prev, [docKey]: 30 }));
    try {
      const url = await uploadEmployeeFile(fd);
      setUploadProgress(prev => ({ ...prev, [docKey]: 100 }));
      if (docKey === "photo") {
        setEmployeeForm(prev => ({ ...prev, photo: url || prev.photo }));
      } else {
        setEmployeeForm(prev => ({
          ...prev,
          documents: {
            ...(prev.documents || {}),
            [docKey]: url || file.name
          }
        }));
      }
    } catch (err) {
      console.error("Upload error:", err);
      const reader = new FileReader();
      reader.onload = () => {
        if (docKey === "photo") {
          setEmployeeForm(prev => ({ ...prev, photo: reader.result }));
        } else {
          setEmployeeForm(prev => ({
            ...prev,
            documents: {
              ...(prev.documents || {}),
              [docKey]: file.name + " (" + (file.size / 1024).toFixed(1) + " KB)"
            }
          }));
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setTimeout(() => {
        setUploadProgress(prev => {
          const copy = { ...prev };
          delete copy[docKey];
          return copy;
        });
      }, 1000);
    }
  };


  // Selectors for global hub state from Redux Store
  const dbData = useSelector((state) => state.hr.dbData);
  const loading = useSelector((state) => state.hr.loading);
  const selectedCategory = useSelector((state) => state.hr.selectedCategory);
  const selectedModule = useSelector((state) => state.hr.selectedModule);
  const selectedTab = useSelector((state) => state.hr.selectedTab);
  const viewMode = useSelector((state) => state.hr.viewMode);
  const searchText = useSelector((state) => state.hr.searchText);
  const showSchema = useSelector((state) => state.hr.showSchema);
  const checkedIn = useSelector((state) => state.hr.checkedIn);
  const punchTime = useSelector((state) => state.hr.punchTime);

  useEffect(() => {
    if (userRole === "Employee") {
      navigate("/employee/dashboard", { replace: true });
      return;
    }
    if (selectedTab === "Leave Dashboard" && viewMode !== "dashboard") {
      dispatch(setViewMode("dashboard"));
    }
  }, [userRole, viewMode, selectedTab, dispatch, navigate]);

  const isDynamicSubDept = selectedCategory === "DEPARTMENT";

  // Modal / Form state for CRUD (ephemeral component state)
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formFields, setFormFields] = useState({});
  const [validationError, setValidationError] = useState("");
  const [openDeptModalTrigger, setOpenDeptModalTrigger] = useState(0);

  const [employeeForm, setEmployeeForm] = useState({
    photo: "",
    employeeId: "",
    employeeCode: "",
    firstName: "",
    middleName: "",
    lastName: "",
    gender: "Male",
    dateOfBirth: "",
    maritalStatus: "Single",
    bloodGroup: "",
    nationality: "Indian",
    company: "NIB Insurance",
    branch: "",
    department: "",
    designation: "",
    reportingManager: "",
    employeeType: "Full-Time",
    employeeStatus: "Active",
    officialEmail: "",
    dateOfJoining: "",
    mobileNumber: "",
    alternateMobile: "",
    personalEmail: "",
    currentAddress: "",
    permanentAddress: "",
    aadhaarNumber: "",
    panNumber: "",
    passportNumber: "",
    drivingLicense: "",
    uanNumber: "",
    esicNumber: "",
    bankName: "",
    accountHolderName: "",
    accountNumber: "",
    ifscCode: "",
    basicSalary: "",
    grossSalary: "",
    ctc: "",
    pfApplicable: false,
    esiApplicable: false,
    emergencyContactName: "",
    emergencyRelation: "",
    emergencyMobile: "",
    highestDegree: "",
    specialization: "",
    university: "",
    passingYear: "",
    educationGpa: "",
    prevCompany: "",
    prevDesignation: "",
    totalExpYears: "",
    prevSalary: "",
    technicalSkills: "",
    certifications: "",
    shift: "General Shift",
    weeklyOff: "Sunday",
    attendanceMode: "Biometric",
    casualLeaveBalance: 12,
    sickLeaveBalance: 8,
    earnedLeaveBalance: 15,
    assets: [],
    documents: {},
    kpiValue: "",
    rating: "3",
    resignationDate: "",
    lastWorkingDay: "",
    createdBy: "System Admin"
  });

  const [profileTab, setProfileTab] = useState("Basic Information");

  const empsList = dbData["Employee Profile"] || dbData["employee_profile"] || dbData["employees"] || [];
  const currentUserProfile = useMemo(() => {
    return empsList.find(e => {
      const dbEmail = String(e.email || "").toLowerCase().trim();
      const loginEmail = String(user?.email || "").toLowerCase().trim();
      const dbUsername = dbEmail.split('@')[0];
      const loginUsername = loginEmail.split('@')[0];
      
      return dbEmail === loginEmail || 
             (dbUsername && loginUsername && dbUsername === loginUsername) ||
             (e.employeeCode && user?.username && String(e.employeeCode).toLowerCase().trim() === String(user.username).toLowerCase().trim()) ||
             (e.companyEmail && String(e.companyEmail).toLowerCase().trim() === loginEmail);
    });
  }, [empsList, user]);

  // Filter records prop if user is standard Employee or non-admin
  const emailLower = String(user?.email || "").toLowerCase().trim();
  const isAdminEmail = emailLower.includes("admin") || emailLower.includes("yashtech");
  const shouldFilter = (userRole === "Employee") || !isAdminEmail;

  const filterRecordsForEmployee = (inputRecords, tabKey) => {
    const key = String(tabKey || "").toLowerCase().trim();
    const userRoleStr = String(userRole || '').toLowerCase().trim();

    // Check Employee Recruitment & Joining Portal tabs
    const recruitmentPersonalTables = ['offer_letters', 'onboarding_tasks', 'joining_records', 'my position', 'my offer letter', 'my joining date', 'my onboarding', 'my joining status', 'offer letter', 'onboarding', 'joining'];
    if (userRoleStr === 'employee' && recruitmentPersonalTables.some(t => key.includes(t) || t.includes(key))) {
      const userEmail = String(user?.email || "").toLowerCase().trim();
      return inputRecords.filter(r => 
        String(r.candidate_email || r.candidateEmail || r.email || "").toLowerCase().trim() === userEmail
      );
    } else if (userRoleStr === 'employee' && ['job_requisition', 'job_postings', 'job_posting', 'candidate_database', 'interviews', 'ats_applicant_tracking'].some(t => key.includes(t))) {
      return []; // Blocked
    }

    if (!shouldFilter) return inputRecords;
    
    const personalTables = [
      'daily_attendance', 'attendance_regularization', 'biometric_logs',
      'payroll_process', 'payroll process', 'payslips', 'payslip', 'loan_management', 'loan management',
      'esi_management', 'esi management', 'professional_tax', 'professional tax (pt)', 'salary_structure', 'salary structure'
    ];
    
    const isPersonalTable = personalTables.some(t => key.includes(t) || t.includes(key));
    if (!isPersonalTable) return inputRecords;
    
    const empId = currentUserProfile?.employeeCode || currentUserProfile?.emp_code || "";
    if (!empId) {
      const fallbackName = String(user?.email || "").split("@")[0].toLowerCase().trim();
      return inputRecords.filter(r => {
        const empName = String(r.employee || r.empName || r.name || "").toLowerCase();
        return empName.includes(fallbackName);
      });
    }
    
    const empCodeCol = (key.includes('salary_structure') || key.includes('salary structure'))
      ? 'employeeId' 
      : ((key.includes('asset_allocation') || key.includes('asset allocation')) ? 'empId' : 'employeeCode');
      
    return inputRecords.filter(r => String(r[empCodeCol] || r.empId || r.employeeCode || "").toLowerCase().trim() === String(empId).toLowerCase().trim());
  };

  const filterRecordsForManager = (inputRecords, tabKey) => {
    const cleanRole = String(userRole || '').toLowerCase().trim();
    if (cleanRole !== 'manager') return inputRecords;

    const key = String(tabKey || "").toLowerCase().trim();
    const managerDept = String(currentUserProfile?.department || "").toLowerCase().trim();

    if (key.includes('job_requisition') || key.includes('job requisition')) {
      return inputRecords.filter(r => 
        String(r.department || r.deptName || '').toLowerCase().trim() === managerDept
      );
    }
    if (key.includes('job_posting') || key.includes('job posting') || key.includes('job_postings') || key.includes('job postings')) {
      return inputRecords.filter(r => 
        String(r.department || '').toLowerCase().trim() === managerDept
      );
    }
    if (key.includes('candidate_database') || key.includes('candidates')) {
      const interviews = dbData["ATS (Applicant Tracking)"] || dbData["interviews"] || [];
      const managerInterviews = filterRecordsForManager(interviews, 'interviews');
      const allowedEmails = managerInterviews.map(i => String(i.candidate_email || '').toLowerCase().trim());
      const allowedNames = managerInterviews.map(i => String(i.candidate || '').toLowerCase().trim());
      return inputRecords.filter(r => 
        allowedEmails.includes(String(r.email || '').toLowerCase().trim()) ||
        allowedNames.includes(String(r.candidateName || r.name || '').toLowerCase().trim())
      );
    }
    if (key.includes('interviews') || key.includes('interview') || key.includes('ats_applicant_tracking') || key.includes('ats (applicant tracking)')) {
      const jobPostings = dbData["Job Posting"] || dbData["job_postings"] || [];
      const managerJobTitles = jobPostings
        .filter(p => String(p.department || '').toLowerCase().trim() === managerDept)
        .map(p => String(p.title || '').toLowerCase().trim());

      const requisitions = dbData["Job Requisition"] || dbData["job_requisition"] || [];
      const managerReqTitles = requisitions
        .filter(r => String(r.department || '').toLowerCase().trim() === managerDept)
        .map(r => String(r.jobTitle || '').toLowerCase().trim());

      const allowedJobTitles = [...managerJobTitles, ...managerReqTitles];
      return inputRecords.filter(r => 
        allowedJobTitles.includes(String(r.job_title || r.jobPosting || '').toLowerCase().trim())
      );
    }
    if (['offer_letters', 'offer letter', 'onboarding_tasks', 'onboarding', 'joining_records', 'joining'].some(t => key.includes(t))) {
      return [];
    }

    return inputRecords;
  };

  useEffect(() => {
    if (currentUserProfile) {
      let parsed = {};
      try {
        if (currentUserProfile.profile_data) {
          parsed = JSON.parse(currentUserProfile.profile_data);
        } else if (currentUserProfile.profileData) {
          parsed = typeof currentUserProfile.profileData === "string" ? JSON.parse(currentUserProfile.profileData) : currentUserProfile.profileData;
        }
      } catch (e) {
        console.error("Error parsing profileData in Hub:", e);
      }

      const details = { ...currentUserProfile };
      const jsonCols = ['education', 'experience', 'skills', 'assets', 'documents', 'kpis', 'promotionHistory', 'awards', 'activityTimeline', 'weeklyOff'];
      jsonCols.forEach(col => {
        if (details[col] && typeof details[col] === 'string') {
          try {
            details[col] = JSON.parse(details[col]);
          } catch (err) {}
        }
      });

      setEmployeeForm(prev => ({
        ...prev,
        ...details,
        ...parsed,
        documents: parsed.documents || details.documents || prev.documents || {},
        assets: parsed.assets || details.assets || prev.assets || []
      }));
    }
  }, [currentUserProfile]);

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    if (!employeeForm.firstName || !employeeForm.firstName.trim()) {
      alert("First Name is required.");
      return;
    }

    const compPercent = calculateCompletionPercentage(employeeForm);

    const isProfileFinished = !!(
      employeeForm.firstName &&
      employeeForm.lastName &&
      employeeForm.gender &&
      employeeForm.dateOfBirth &&
      employeeForm.mobileNumber &&
      employeeForm.personalEmail &&
      employeeForm.currentAddress &&
      employeeForm.bankName &&
      employeeForm.accountNumber &&
      employeeForm.ifscCode
    );

    const newStatus = isProfileFinished ? "Complete" : "Profile Incomplete";
    const finalCompletion = isProfileFinished ? 100 : compPercent;

    const constructedName = `${employeeForm.firstName} ${employeeForm.lastName || ""}`.trim();
    const profileDataStr = JSON.stringify({
      ...employeeForm,
      profileStatus: newStatus,
      profileCompletion: finalCompletion,
      updatedBy: user?.email || "Employee Self",
      updatedDate: new Date().toLocaleDateString()
    });
    const payload = {
      ...employeeForm,
      employee_name: constructedName,
      email: employeeForm.officialEmail || currentUserProfile?.email || user?.email,
      department: employeeForm.department || currentUserProfile?.department || "Operations",
      profile_data: profileDataStr,
      profileStatus: newStatus,
      profileCompletion: finalCompletion
    };

    delete payload.created_at;
    delete payload.updated_at;
    delete payload.createdAt;
    delete payload.updatedAt;

    try {
      if (currentUserProfile && currentUserProfile.id) {
        await updateTableRecord("employees", currentUserProfile.id, payload);
      } else {
        const newId = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : "emp-" + Math.random().toString(36).substring(2, 15);
        await createTableRecord("employees", {
          ...payload,
          id: newId,
          user_id: user?.id || null
        });
      }

      if (isProfileFinished) {
        dispatch(updateUserProfile({ profileStatus: "Complete", profileCompletion: 100 }));
        alert("Congratulations! Your onboarding profile is complete and your dashboard has been unlocked!");
      } else {
        dispatch(updateUserProfile({ profileCompletion: finalCompletion }));
        if (e) alert("Progress saved successfully!");
      }

      fetchAllData();
    } catch (err) {
      alert(err.message || "Failed to save profile.");
    }
  };

  const handleSaveAndContinue = async (e) => {
    e.preventDefault();
    await handleSaveProfile(null);

    const tabsList = [
      "Basic Information",
      "Official Information",
      "Contact Information",
      "Identity Documents",
      "Bank & Payroll",
      "Emergency Contact",
      "Education",
      "Experience",
      "Skills & Certifications",
      "Attendance Settings",
      "Leave Settings",
      "Asset Assignment",
      "System Login",
      "Documents",
      "Performance",
      "Exit Information",
      "Audit Information"
    ];
    const currentIndex = tabsList.indexOf(profileTab);
    if (currentIndex >= 0 && currentIndex < tabsList.length - 1) {
      setProfileTab(tabsList[currentIndex + 1]);
    }
  };

  // Sync state with URL category and tab parameters
  useEffect(() => {
    if (categoryParam) {
      dispatch(setSelectedCategory(categoryParam));
      
      if (tabParam) {
        const activeTab = tabParam;
        dispatch(setSelectedTab(activeTab));
        
        // Special case mapping for shared tab name "Reports"
        if (tabParam === "Reports") {
          let resolvedModule = "18. Reports & Analytics";
          if (categoryParam === "LEAVE_MGMT") resolvedModule = "5. Leave Management";
          else if (categoryParam === "ATTENDANCE") resolvedModule = "4. Attendance & Shift";
          else if (categoryParam === "PAYROLL") resolvedModule = "6. Payroll & Compensation";
          else if (categoryParam === "PERFORMANCE") resolvedModule = "8. Performance Management";
          else if (categoryParam === "LEARNING") resolvedModule = "9. Learning & Development";
          else if (categoryParam === "ASSET_MGMT") resolvedModule = "11. Asset Management";
          else if (categoryParam === "DOCUMENT_MGMT") resolvedModule = "13. Document Management";
          
          dispatch(setSelectedModule(resolvedModule));
        } else {
          // Find which module this tab belongs to dynamically
          let found = false;
          for (const [modName, modSchema] of Object.entries(hrSchemas)) {
            if (modSchema[tabParam]) {
              dispatch(setSelectedModule(modName));
              found = true;
              break;
            }
          }
          if (!found) {
            // Fallback to first module of the category if tab is not found in schema
            const catData = CATEGORIES[categoryParam];
            if (catData && catData.modules.length > 0) {
              dispatch(setSelectedModule(catData.modules[0]));
            }
          }
        }
      } else {
        const catData = CATEGORIES[categoryParam];
        if (catData && catData.modules.length > 0) {
          const firstModule = catData.modules[0];
          dispatch(setSelectedModule(firstModule));
          const moduleSchema = hrSchemas[firstModule] || {};
          const tabs = Object.keys(moduleSchema);
          if (tabs.length > 0) {
            dispatch(setSelectedTab(tabs[0]));
          }
        }
      }
    }
  }, [categoryParam, tabParam, dispatch]);

  const isFetchingAllRef = useRef(false);

  // Fetch all tables from MySQL database with safe concurrency chunking
  const fetchAllData = async (silent = true, forceBypass = false) => {
    if (isFetchingAllRef.current) return;
    isFetchingAllRef.current = true;
    try {
      const uniqueTables = [...new Set(Object.values(tabToSqlTableMap))];
      const tableMap = {};
      const chunkSize = 4;
      for (let i = 0; i < uniqueTables.length; i += chunkSize) {
        const chunk = uniqueTables.slice(i, i + chunkSize);
        const chunkRes = await Promise.all(chunk.map(tbl => getTableData(tbl, forceBypass).catch(() => [])));
        chunk.forEach((tbl, idx) => {
          tableMap[tbl] = chunkRes[idx] || [];
        });
      }
      
      const newDbState = {};
      Object.keys(tabToSqlTableMap).forEach(tab => {
        const tbl = tabToSqlTableMap[tab];
        newDbState[tab] = tableMap[tbl] || [];
      });
      dispatch(setDbData(newDbState));
    } catch (err) {
      console.error("Error loading data from database:", err);
    } finally {
      isFetchingAllRef.current = false;
      window.dispatchEvent(new Event('refresh-complete'));
    }
  };

  useEffect(() => {
    fetchAllData();

    const handleSilentRefresh = () => {
      fetchAllData(true);
    };

    const handleBranchOrTenantChange = () => {
      invalidateTableCache();
      isFetchingAllRef.current = false;
      fetchAllData(true, true);
    };

    window.addEventListener("silent-refresh", handleSilentRefresh);
    window.addEventListener("branches_updated", handleBranchOrTenantChange);
    window.addEventListener("branch_changed", handleBranchOrTenantChange);
    window.addEventListener("branch_switched", handleBranchOrTenantChange);
    window.addEventListener("companies_updated", handleBranchOrTenantChange);
    window.addEventListener("storage", handleBranchOrTenantChange);

    return () => {
      window.removeEventListener("silent-refresh", handleSilentRefresh);
      window.removeEventListener("branches_updated", handleBranchOrTenantChange);
      window.removeEventListener("branch_changed", handleBranchOrTenantChange);
      window.removeEventListener("branch_switched", handleBranchOrTenantChange);
      window.removeEventListener("companies_updated", handleBranchOrTenantChange);
      window.removeEventListener("storage", handleBranchOrTenantChange);
    };
  }, [dispatch]);

  // Synchronize checkedIn and punchTime state dynamically for the logged-in admin user
  useEffect(() => {
    const attendanceList = dbData["Daily Attendance"] || [];
    const empId = currentUserProfile?.employeeCode || currentUserProfile?.emp_code || "TVN2007";
    const todayStr = new Date().toISOString().split("T")[0];
    const todayAtt = attendanceList.find(a => 
      a.date === todayStr && 
      String(a.empId).toLowerCase().trim() === String(empId).toLowerCase().trim()
    );
    if (todayAtt && todayAtt.checkIn && (!todayAtt.checkOut || todayAtt.checkOut === "--")) {
      dispatch(setCheckedInState({ checkedIn: true, punchTime: todayAtt.checkIn }));
    } else {
      dispatch(setCheckedInState({ checkedIn: false, punchTime: "" }));
    }
  }, [dbData, currentUserProfile, dispatch]);

  // ATS Kanban Stage updates
  const handleAtsMove = async (appId, recordId, nextStage) => {
    try {
      await updateTableRecord("ats_applicant_tracking", recordId, { stage: nextStage });
      // Update Redux state reactively
      dispatch(reduxUpdateTableRecord({
        tableName: "ATS (Applicant Tracking)",
        id: recordId,
        fields: { stage: nextStage }
      }));
    } catch (err) {
      alert("Failed to update applicant stage in database.");
    }
  };

  // Get active fields based on active module & tab
  const activeFields = useMemo(() => {
    if (selectedModule === "Department Workspace") {
      // Dynamic sub-departments share the same schema structure
      return [
        { name: "deptCode", label: "Department Code", type: "text", required: true },
        { name: "deptName", label: "Department Name", type: "text", required: true },
        { name: "head", label: "Department Head", type: "text" },
        { name: "parentDept", label: "Parent Department", type: "text" },
        { name: "company", label: "Company", type: "text" },
        { name: "branch", label: "Branch", type: "text" },
        { name: "description", label: "Description", type: "textarea" },
        { name: "status", label: "Status", type: "select", options: ["Active", "Inactive"] }
      ];
    }
    if (
      selectedTab === "Company" || 
      selectedTab === "Company Settings" || 
      selectedTab === "company" || 
      selectedTab === "company_settings" ||
      selectedTab?.toLowerCase().includes("company")
    ) {
      return hrSchemas["1. Organization Setup"]?.["Company"] || [];
    }
    const moduleSchema = hrSchemas[selectedModule] || {};
    if (moduleSchema[selectedTab]) return moduleSchema[selectedTab];
    if (moduleSchema[selectedTab + " Master"]) return moduleSchema[selectedTab + " Master"];
    if (moduleSchema[selectedTab.replace(/ Master$/i, "")]) return moduleSchema[selectedTab.replace(/ Master$/i, "")];

    // Global fallback across all modules
    for (const mod of Object.keys(hrSchemas)) {
      if (hrSchemas[mod]?.[selectedTab]) return hrSchemas[mod][selectedTab];
      if (hrSchemas[mod]?.[selectedTab + " Master"]) return hrSchemas[mod][selectedTab + " Master"];
      if (hrSchemas[mod]?.[selectedTab.replace(/ Master$/i, "")]) return hrSchemas[mod][selectedTab.replace(/ Master$/i, "")];
    }
    return hrSchemas[selectedTab] || [];
  }, [selectedModule, selectedTab]);

  const sqlTableName = useMemo(() => {
    return tabToSqlTableMap[selectedTab] || "department";
  }, [selectedTab]);

  // Sync tab when changing modules
  const handleModuleChange = (moduleName) => {
    dispatch(setSelectedModule(moduleName));
    const moduleSchema = hrSchemas[moduleName] || {};
    const tabs = Object.keys(moduleSchema);
    if (tabs.length > 0) {
      dispatch(setSelectedTab(tabs[0]));
    } else {
      dispatch(setSelectedTab(""));
    }
    dispatch(setSearchText(""));
    setValidationError("");
  };

  // CRUD handlers
  const handleOpenCreate = () => {
    if (
      selectedTab === "Department" ||
      selectedModule === "Department Workspace" ||
      selectedTab?.toLowerCase().includes("dept") ||
      selectedModule?.toLowerCase().includes("dept") ||
      selectedCategory === "DEPARTMENT"
    ) {
      setOpenDeptModalTrigger(prev => prev + 1);
      return;
    }

    if (selectedTab === "Branch" || selectedTab?.toLowerCase().includes("branch")) {
      const currentBranches = dbData["Branch"] || dbData["branch"] || dbData["branches"] || [];
      if (currentBranches.length >= 50) {
        alert("Maximum limit of 50 branches has been reached for this company. Cannot add more branches.");
        return;
      }
    }
    const emptyForm = {};
    activeFields.forEach(f => {
      if (f.name === "company" || f.name === "company_name") {
        emptyForm[f.name] = user?.companyName || user?.company || "NIB Insurance";
      } else {
        emptyForm[f.name] = f.type === "number" ? "" : f.type === "select" ? (f.options?.[0] || "") : "";
      }
    });

    if (
      selectedTab === "Company" || 
      selectedTab === "Company Settings" || 
      selectedTab?.toLowerCase().includes("company")
    ) {
      emptyForm.type = emptyForm.type || "Pvt Ltd";
      emptyForm.status = emptyForm.status || "Active";
      emptyForm.currency = emptyForm.currency || "INR (₹)";
      emptyForm.financialYear = emptyForm.financialYear || "2026-27";
      emptyForm.timezone = emptyForm.timezone || "IST (UTC+5:30)";
      emptyForm.country = emptyForm.country || "India";
    }

    setFormFields(emptyForm);
    setEditingRecord(null);
    setValidationError("");
    setShowModal(true);
  };

  const handleOpenEdit = (record) => {
    setFormFields({ ...record });
    setEditingRecord(record);
    setValidationError("");
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this record in database?")) {
      try {
        const success = await deleteTableRecord(sqlTableName, id);
        if (success) {
          dispatch(reduxDeleteTableRecord({
            tableName: selectedTab,
            id
          }));
          await fetchAllData();
          if (sqlTableName === "branch" || selectedTab === "Branch") {
            window.dispatchEvent(new Event("branches_updated"));
          } else if (sqlTableName === "company" || selectedTab === "Company Settings") {
            window.dispatchEvent(new Event("companies_updated"));
          }
        }
      } catch (err) {
        alert("Failed to delete record from database: " + err.message);
      }
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setValidationError("");

    const fieldsToValidate = (!editingRecord && (sqlTableName === "employees" || sqlTableName === "employee_profile"))
      ? [
          { name: "employeeName", label: "EMPLOYEE NAME", required: true },
          { name: "email", label: "EMAIL", required: true },
          { name: "password", label: "PASSWORD", required: true },
          { name: "department", label: "DEPARTMENT" }
        ]
      : activeFields;

    const missing = fieldsToValidate.find(f => f.required && (!formFields[f.name] || String(formFields[f.name]).trim() === ""));
    if (missing) {
      setValidationError(`"${missing.label}" is required.`);
      return;
    }

    if (!editingRecord && (sqlTableName === "branch" || sqlTableName === "branches" || selectedTab === "Branch")) {
      const currentBranches = dbData["Branch"] || dbData["branch"] || dbData["branches"] || [];
      if (currentBranches.length >= 50) {
        setValidationError("Maximum capacity limit of 50 branches reached for this company.");
        return;
      }
    }

    try {
      if (editingRecord) {
        // Edit mode (database update)
        const updatedRecord = await updateTableRecord(sqlTableName, editingRecord.id, formFields);
        if (updatedRecord) {
          dispatch(reduxUpdateTableRecord({
            tableName: selectedTab,
            id: editingRecord.id,
            fields: formFields
          }));
          await fetchAllData();
        }
      } else {
        // Create mode (database insert)
        let payload = { ...formFields };
        if (sqlTableName === "employees" || sqlTableName === "employee_profile") {
          payload = {
            firstName: formFields.employeeName || "",
            lastName: "",
            email: formFields.email || "",
            password: formFields.password || "securepassword",
            department: formFields.department || "Operations",
            companyEmail: formFields.email || "",
            profileStatus: "Profile Incomplete",
            profileCompletion: 15
          };
        }

        const createdRecord = await createTableRecord(sqlTableName, payload);
        if (createdRecord) {
          dispatch(reduxCreateTableRecord({
            tableName: selectedTab,
            record: createdRecord
          }));
          await fetchAllData();
          if (sqlTableName === "branch" || selectedTab === "Branch") {
            window.dispatchEvent(new Event("branches_updated"));
          } else if (sqlTableName === "company" || selectedTab === "Company Settings") {
            window.dispatchEvent(new Event("companies_updated"));
          }
        }
      }
      setShowModal(false);
    } catch (err) {
      const msg = err.message || "";
      if (msg.toLowerCase().includes("email already exists")) {
        setValidationError("Email already exists. Please use a unique email address.");
      } else {
        setValidationError(msg.replace(/^Error:\s*/i, "") || "Failed to write to MySQL database.");
      }
    }
  };

  // Check in check out simulation with database storage
  const handlePunchClick = async () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    const dateStr = now.toISOString().split("T")[0];

    const empId = currentUserProfile?.employeeCode || currentUserProfile?.emp_code || "TVN2007";
    const empName = `${currentUserProfile?.firstName || ""} ${currentUserProfile?.lastName || ""}`.trim() || currentUserProfile?.employeeName || "Yashwani";

    try {
      if (!checkedIn) {
        const newRecord = {
          empId: empId,
          name: empName,
          date: dateStr,
          checkIn: timeStr,
          checkOut: "--",
          workingHours: 0,
          status: "Present",
          lateComing: 0,
          earlyLeaving: 0,
          overtime: 0,
          company: currentUserProfile?.company || localStorage.getItem("selected_company_name") || "",
          branch: currentUserProfile?.branch || (localStorage.getItem("selected_branch_name") !== "All Branches" ? localStorage.getItem("selected_branch_name") : "") || "",
          department: currentUserProfile?.department || "Operations",
          shift: "General Shift"
        };
        const savedRecord = await createTableRecord("daily_attendance", newRecord);
        if (savedRecord) {
          dispatch(setCheckedInState({ checkedIn: true, punchTime: timeStr }));
          dispatch(reduxCreateTableRecord({
            tableName: "Daily Attendance",
            record: savedRecord
          }));
        }
      } else {
        // Find latest punch
        const attendanceList = dbData["Daily Attendance"] || [];
        const latestPunch = attendanceList.find(item => item.empId === empId && item.checkOut === "--");
        if (latestPunch) {
          const updatedRecord = await updateTableRecord("daily_attendance", latestPunch.id, {
            checkOut: timeStr,
            workingHours: 8.5
          });
          if (updatedRecord) {
            dispatch(setCheckedInState({ checkedIn: false, punchTime: "" }));
            dispatch(reduxUpdateTableRecord({
              tableName: "Daily Attendance",
              id: latestPunch.id,
              fields: { checkOut: timeStr, workingHours: 8.5 }
            }));
          }
        } else {
          dispatch(setCheckedInState({ checkedIn: false, punchTime: "" }));
        }
      }
    } catch (err) {
      alert("Failed to write check-in record to database.");
    }
  };

  // Payslip rendering selected employee state
  const [selectedPayslipEmp, setSelectedPayslipEmp] = useState("Rahul Sharma");

  const computedPayslip = useMemo(() => {
    const salarySheet = dbData["Salary Structure"] || [];
    return salarySheet.find(sheet => sheet.empName === selectedPayslipEmp) || salarySheet[0] || {};
  }, [dbData, selectedPayslipEmp]);

  // List of active tabs based on selected module
  const currentTabs = useMemo(() => {
    if (selectedModule === "Department Workspace") {
      const departmentsList = dbData["Department"] || [];
      const names = departmentsList.map(d => d.deptName || d.dept_name || d.name).filter(Boolean);
      return Array.from(new Set(names));
    }
    const fromSchema = Object.keys(hrSchemas[selectedModule] || {});
    if (fromSchema.length > 0) return fromSchema;
    if (selectedTab) return [selectedTab];
    return [];
  }, [selectedModule, dbData]);

  // Filtered rows of the active tab table
  const filteredTableRows = useMemo(() => {
    let tableData = dbData[selectedTab] || [];
    tableData = filterRecordsForEmployee(tableData, selectedTab);
    if (!searchText) return tableData;

    return tableData.filter(row => {
      return Object.values(row).some(val =>
        String(val).toLowerCase().includes(searchText.toLowerCase())
      );
    });
  }, [dbData, selectedTab, searchText, filterRecordsForEmployee]);

  // Enforce Department HR module authorization guard
  const isModuleAllowed = useMemo(() => {
    const userRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
    if (!user || userRole === "SuperAdmin" || userRole === "Admin") return true;

    const targetTab = String(selectedTab || "").toLowerCase().trim();
    const targetMod = String(selectedModule || "").toLowerCase().trim();
    const targetCat = String(selectedCategory || "").toLowerCase().trim();

    // Always permit Department Workspaces, Department Dashboards, and main Hub Dashboards
    if (
      targetCat === "department" ||
      targetMod.includes("department") ||
      targetMod.includes("workspace") ||
      targetTab.includes("workspace") ||
      targetTab.includes("dashboard") ||
      targetTab === "department"
    ) {
      return true;
    }

    if (userRole === "DepartmentHR" || (user.assignedModules && Array.isArray(user.assignedModules) && user.assignedModules.length > 0)) {
      const allowed = (user.assignedModules || []).map(m => String(m).toLowerCase().trim());
      
      return allowed.some(m => 
        targetTab.includes(m) || m.includes(targetTab) || 
        targetMod.includes(m) || m.includes(targetMod) ||
        m === "dashboard"
      );
    }

    return true;
  }, [user, selectedTab, selectedModule, selectedCategory]);

  // ==================== RENDERING CUSTOM TAB DASHBOARDS ====================
  const renderTabDashboard = (tabName) => {
    if (!isModuleAllowed) {
      return <AccessDenied403 moduleName={tabName || selectedModule} />;
    }

    // Check if this is a dynamic sub-department or Department HR user
    const departmentsList = dbData["Department"] || [];
    const matchedDept = departmentsList.find(d => 
      (d.deptName || d.dept_name || d.name || "").toLowerCase() === (tabName || "").toLowerCase() ||
      (d.deptCode || d.dept_code || d.code || "").toLowerCase() === (tabName || "").toLowerCase()
    );

    if (user?.role === "DepartmentHR" && (tabName === "Department" || tabName === "Departments" || tabName === "Department Dashboard" || tabName === "Department Workspace")) {
      const deptDetail = matchedDept || {
        id: user?.departmentId || "dept_hr",
        deptName: user?.departmentName || "Department Operations",
        deptCode: user?.departmentCode || "DEPT",
        assignedModules: user?.assignedModules || [],
        status: "Active",
        description: `${user?.departmentName || "Department"} Operations & HR Strategy Command Center.`
      };

      return (
        <DepartmentDashboard
          deptDetail={deptDetail}
          dbData={dbData}
        />
      );
    }

    if (tabName === "Department" || tabName === "Departments") {
      const Component = componentRegistry["Department"];
      if (Component) {
        return (
          <Component
            records={dbData["Department"] || []}
            dbData={dbData}
            openCreateTrigger={openDeptModalTrigger}
          />
        );
      }
    }

    if (matchedDept || selectedCategory?.toUpperCase() === "DEPARTMENT" || selectedModule === "Department Workspace" || tabName === "Department Workspace" || tabName === "Department Dashboard") {
      const deptDetail = matchedDept || {
        id: tabName,
        deptName: tabName,
        deptCode: (tabName || "DEP").substring(0, 3).toUpperCase(),
        status: "Active",
        description: `${tabName} Department Workspace`
      };

      return (
        <DepartmentDashboard
          deptDetail={deptDetail}
          dbData={dbData}
        />
      );
    }

    if (tabName === "Organization Analytics" || tabName === "Organization Dashboard" || (selectedModule === "1. Organization Setup" && (tabName === "Organization Analytics" || tabName === "Dashboard"))) {
      return (
        <OrganizationDashboard
          dbData={dbData}
          onRefreshData={fetchAllData}
          onOpenCreate={handleOpenCreate}
          onOpenEdit={handleOpenEdit}
        />
      );
    }

    if (tabName === "Employee Dashboard") {
      return <EmployeeDashboard />;
    }

    if (tabName === "Monthly Attendance") {
      const records = dbData["daily_attendance"] || dbData["Monthly Attendance"] || [];
      return (
        <MonthlyAttendance
          records={records}
          dbData={dbData}
          onRefreshData={fetchAllData}
        />
      );
    }

    if (tabName === "Attendance Dashboard") {
      return <AttendanceDashboard dbData={dbData} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Recruitment Dashboard") {
      return <RecruitmentDashboard dbData={dbData} onRefreshData={fetchAllData} openCreateTrigger={handleOpenCreate} />;
    }

    if (tabName === "Leave Dashboard") {
      return <LeaveDashboard dbData={dbData} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Performance Dashboard") {
      return <PerformanceDashboard dbData={dbData} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Learning Dashboard") {
      return <LearningDashboard selectedTab={tabName} user={user} onRefreshData={fetchAllData} />;
    }

    if (
      tabName === "Asset Dashboard" || 
      tabName === "Asset Allocation" || 
      tabName === "Asset Return" ||
      tabName === "Inventory" ||
      tabName === "Company Inventory" ||
      tabName === "Inventory & Assets" ||
      selectedCategory === "INVENTORY" ||
      selectedCategory === "ASSET_MGMT"
    ) {
      return (
        <AssetAllocationDashboard
          records={dbData["Asset Allocation"] || dbData["asset_allocations"] || []}
          dbData={dbData}
          onRefreshData={fetchAllData}
          selectedTab={tabName}
          title="Company Inventory & Assets"
          subtitle="Real-time register of company assets, device inventory, staff allocation status, and return tracking."
          initialScope="all"
          initialMainTab={tabName === "Asset Return" ? "return" : "allocation"}
        />
      );
    }

    if (tabName === "Workflow Dashboard" || selectedCategory === "WORKFLOW") {
      return <WorkflowDashboard selectedTab={tabName} user={user} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Helpdesk Dashboard" || tabName === "Tickets Console" || tabName === "HR Tickets" || selectedCategory === "HELPDESK" || selectedCategory === "TICKETS") {
      return <HierarchyTicketManagement defaultTab="all_tickets" />;
    }

    const normalizedExitTab = String(tabName || "").toLowerCase().trim().replace(/[\s_]+/g, "-");
    if (
      [
        "exit-dashboard",
        "exit-management",
        "exit",
        "resignations",
        "resignation",
        "notice-period",
        "no-dues",
        "fnf-settlement",
        "experience-letter",
        "exit-documents",
        "termination-letter"
      ].includes(normalizedExitTab) ||
      tabName === "Exit Dashboard" ||
      tabName === "Exit Management" ||
      tabName === "Resignation" ||
      tabName === "Resignations" ||
      tabName === "Notice Period" ||
      tabName === "No Dues" ||
      tabName === "F&F Settlement" ||
      tabName === "Experience Letter" ||
      tabName === "Termination Letter" ||
      selectedCategory === "EXIT_MGMT" ||
      selectedCategory === "EXIT"
    ) {
      return <ExitDashboard selectedTab={tabName} user={user} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Expense Claims" || tabName === "Expense Reimbursement" || selectedCategory === "EMP_EXPENSES" || selectedCategory === "EXPENSES") {
      const userRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
      const isAdmin = userRole === "SuperAdmin" || userRole === "Admin" || userRole === "HR" || userRole === "HRAdmin";
      return (
        <ExpenseReimbursementSection
          employeeProfile={currentUserProfile}
          currentUser={user}
          canManageEmployees={isAdmin}
          isRegularEmployee={!isAdmin}
          dashboardViewMode={isAdmin ? "workforce" : "personal"}
          selectedDeptFilter="All Departments"
          onNavigateTab={(category, tab) => {
            dispatch(setSelectedCategory(category));
            dispatch(setSelectedTab(tab));
          }}
        />
      );
    }

    if (tabName === "Reports Dashboard" || (selectedCategory === "REPORTS" && tabName === "Dashboard") || selectedCategory === "REPORTS") {
      return <ReportsDashboard selectedTab={tabName} user={user} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Notifications Dashboard" || (selectedCategory === "NOTIFICATIONS" && tabName === "Dashboard") || selectedCategory === "NOTIFICATIONS") {
      return <NotificationsDashboard selectedTab={tabName} user={user} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Settings Dashboard" || (selectedCategory === "SETTINGS" && tabName === "Dashboard")) {
      return <SettingsDashboard selectedTab={tabName} user={user} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Engagement Dashboard" || (selectedCategory === "ENGAGEMENT" && tabName === "Dashboard") || selectedCategory === "ENGAGEMENT") {
      return <EngagementDashboard selectedTab={tabName} user={user} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Attendance Regularization") {
      const sqlTabKey = tabToSqlTableMap[tabName] || tabName;
      let records = dbData[tabName] || dbData[sqlTabKey] || [];
      const userRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
      if (userRole === "Employee") {
        const empId = currentUserProfile?.employeeCode || currentUserProfile?.emp_code || "";
        records = records.filter(r => String(r.empId || "").toLowerCase().trim() === String(empId).toLowerCase().trim());
      }
      return <AttendanceRegularizationAdmin records={records} dbData={dbData} openCreateTrigger={handleOpenCreate} />;
    }

    if (tabName === "Company QR Attendance") {
      return (
        <div className="py-2">
          <CompanyQrAdminConsole />
        </div>
      );
    }

    if (tabName === "Scan Employee QR" || tabName === "Admin QR Scanner" || tabName === "Scan Employee QR 📷") {
      return (
        <div className="py-2">
          <AdminEmployeeQrScannerPage standalone={false} />
        </div>
      );
    }

    if (tabName === "QR Attendance" || tabName === "Employee QR Attendance" || tabName === "QR Code Directory" || tabName === "QR Attendance 📷") {
      return (
        <QrAttendanceAdminSection
          dbData={dbData}
          onRefreshData={fetchAllData}
        />
      );
    }

    if (tabName === "Reports" && selectedModule === "4. Attendance & Shift") {
      return <AttendanceReportsAdmin dbData={dbData} />;
    }

    if (tabName === "Reports" && selectedModule === "5. Leave Management") {
      return <LeaveReports dbData={dbData} onRefreshData={fetchAllData} />;
    }

    if (tabName === "Payroll Dashboard" || tabName === "payroll_dashboard") {
      return <PayrollDashboard dbData={dbData} onRefreshData={fetchAllData} />;
    }

    if ((tabName === "Reports" && (selectedModule === "6. Payroll & Compensation" || selectedCategory === "PAYROLL")) || tabName === "Payroll Reports") {
      return <PayrollReports dbData={dbData} onRefreshData={fetchAllData} />;
    }

    if (selectedModule === "8. Performance Management") {
      if (tabName === "Dashboard") return <PerformanceDashboard />;
      if (tabName === "Performance Master") return <PerformanceMaster onRefreshData={fetchAllData} />;
      if (tabName === "KPI & OKR") return <PerformanceKpi />;
      if (tabName === "Goals") return <PerformanceGoals />;
      if (tabName === "Appraisals") return <PerformanceAppraisals />;
      if (tabName === "Promotions") return <PerformancePromotions />;
      if (tabName === "Increments") return <PerformanceIncrements />;
      if (tabName === "Reports") return <PerformanceReports />;
    }

    const sqlTabKey = tabToSqlTableMap[tabName] || tabName;
    let records = dbData[tabName] || dbData[sqlTabKey] || dbData["Employee Profile"] || dbData["employee_profile"] || dbData["employees"] || [];
    records = filterRecordsForEmployee(records, tabName);
    records = filterRecordsForManager(records, tabName);
    
    if (tabName === "Asset Allocation") {
      const userRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
      if (String(userRole || "").toLowerCase().trim() === "employee") {
        const empId = currentUserProfile?.employeeCode || currentUserProfile?.emp_code || "";
        records = records.filter(r => String(r.empId || "").toLowerCase().trim() === String(empId).toLowerCase().trim());
      }
    }

    const Component = componentRegistry[tabName] || componentRegistry[sqlTabKey];
    if (Component) {
      return (
        <Component
          records={records}
          dbData={dbData}
          selectedTab={tabName}
          user={user}
          openCreateTrigger={handleOpenCreate}
          onOpenEdit={handleOpenEdit}
          onDelete={handleDelete}
          onRefreshData={fetchAllData}
          handleAtsMove={handleAtsMove}
          checkedIn={checkedIn}
          punchTime={punchTime}
          handlePunchClick={handlePunchClick}
          selectedPayslipEmp={selectedPayslipEmp}
          setSelectedPayslipEmp={setSelectedPayslipEmp}
          computedPayslip={computedPayslip}
        />
      );
    }

    if (records.length === 0) {
      return (
        <div className="text-center py-12 border border-dashed rounded-2xl bg-gray-50/50 p-6">
          <div className="text-slate-300 text-4xl mb-2">📋</div>
          <h4 className="font-bold text-gray-800 text-sm">No Records Found for {tabName}</h4>
          <p className="text-xs text-gray-500 mt-1 mb-4">No active records currently exist in this section.</p>
          {isAuthorizedAdmin && (
            <button
              onClick={handleOpenCreate}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition cursor-pointer"
            >
              + Create First Record
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="overflow-x-auto border border-slate-200/80 rounded-2xl shadow-xs">
        <table className="min-w-full divide-y divide-slate-100 text-left text-xs bg-white">
          <thead className="bg-slate-50/70 border-b border-slate-200/80">
            <tr>
              <th className="px-4 py-3 text-slate-500 font-bold uppercase tracking-wider">S.No</th>
              {activeFields.slice(0, 5).map(f => (
                <th key={f.name} className="px-4 py-3 text-slate-500 font-bold uppercase tracking-wider">
                  {f.label}
                </th>
              ))}
              {isAuthorizedAdmin && (
                <th className="px-4 py-3 text-slate-500 font-bold uppercase tracking-wider text-right">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {records.map((row, idx) => (
              <tr key={row.id || idx} className="hover:bg-gray-50/50 transition">
                <td className="px-4 py-3 text-gray-400">{idx + 1}</td>
                {activeFields.slice(0, 5).map(f => {
                  const value = row[f.name];
                  return (
                    <td key={f.name} className="px-4 py-3 max-w-[180px] truncate">
                      {f.type === "select" && value === "Active" ? (
                        <span className="px-2 py-0.5 bg-green-50 text-green-700 rounded-full font-bold text-[10px] border border-green-200">
                          Active
                        </span>
                      ) : f.type === "select" && ["Inactive", "Rejected", "Failed"].includes(value) ? (
                        <span className="px-2 py-0.5 bg-red-50 text-red-700 rounded-full font-bold text-[10px] border border-red-200">
                          {value}
                        </span>
                      ) : f.type === "select" && ["Pending", "Draft", "In Progress"].includes(value) ? (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full font-bold text-[10px] border border-amber-200">
                          {value}
                        </span>
                      ) : String(value ?? "--")}
                    </td>
                  );
                })}
                {isAuthorizedAdmin && (
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => handleOpenEdit(row)}
                      className="text-blue-600 hover:text-blue-800 font-semibold hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(row.id)}
                      className="text-red-500 hover:text-red-700 font-semibold hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const isEmployeeWorkspaceTab = ["Employee List", "Add Employee", "employee_profile", "employees"].includes(selectedTab);
  const isDesignationTab = ["Designation", "Designation Master", "Designation Workspace", "designation", "designations"].includes(selectedTab);
  const isCustomSetupTab = ["Organization Analytics", "Organization Dashboard", "Business Unit", "Cost Center", "Reporting Hierarchy", "Organizational Chart"].includes(selectedTab);



  return (
    <Suspense fallback={<div className="p-8 text-center text-xs font-medium text-[#718096]">Loading module...</div>}>
    <div className="min-h-screen text-gray-800 bg-gray-50/50 p-2">
      {/* Main Workspace */}
      <div className="w-full bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 font-sans">
        {/* Module Header */}
        {!isEmployeeWorkspaceTab && !isDesignationTab && !isCustomSetupTab && selectedTab !== "Department" && selectedTab !== "Department Workspace" && selectedTab !== "Company" && selectedTab !== "Company Settings" && selectedTab !== "Reports" && selectedTab !== "Document Log" && selectedTab !== "Documents" && selectedTab !== "Letter Workspace" && selectedTab !== "Asset Allocation" && selectedTab !== "Asset Dashboard" && selectedTab !== "asset_allocations" && selectedTab !== "Asset Return" && selectedTab !== "Inventory" && selectedTab !== "Company Inventory" && selectedTab !== "Inventory & Assets" && selectedCategory !== "INVENTORY" && selectedTab !== "Holiday Calendar" && selectedTab !== "Holiday Master" && selectedTab !== "Expense Claims" && selectedTab !== "Expense Reimbursement" && selectedTab !== "Exit Dashboard" && selectedTab !== "Exit Management" && selectedCategory !== "EXIT_MGMT" && selectedModule !== "8. Performance Management" && (
            <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${selectedTab === "Company" ? "mb-6" : "border-b pb-5 mb-6"}`}>
              <div>
                <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
                  {selectedTab === "Company" ? "Company Profile" : (selectedTab === "Leave Requests" ? "Leave Request" : (selectedTab || "Workspace"))}
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                  {selectedTab === "Company" 
                    ? "Official company profile, registered headquarters, legal registration numbers, and operational configurations." 
                    : (selectedTab === "Leave Requests" || selectedTab === "Leave Request")
                    ? "Manage employee leave applications, approve or reject requests, and monitor department leave balances."
                    : `Manage and configure ${selectedTab || "organization"} records, settings, and operations.`}
                </p>
              </div>

              {!isDynamicSubDept && currentTabs.length > 0 && isAuthorizedAdmin && selectedTab !== "Employee Profile" && selectedTab !== "Employee Dashboard" && selectedTab !== "Add Employee" && selectedTab !== "employees" && selectedTab !== "Shift Master" && selectedTab !== "Shift" && selectedTab !== "Overtime" && selectedTab !== "Overtime Master" && selectedTab !== "Attendance Dashboard" && selectedTab !== "Attendance" && selectedTab !== "Asset Allocation" && selectedTab !== "Asset Dashboard" && selectedTab !== "asset_allocations" && selectedTab !== "Asset Return" && selectedTab !== "Holiday Calendar" && selectedTab !== "Holiday Master" && selectedTab !== "Leave Types" && (
                <div className="flex items-center gap-2">
                  {(selectedTab === "Company" || selectedTab === "Company Settings" || selectedTab?.toLowerCase().includes("company")) ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => {
                          const comps = dbData["Company"] || dbData["company"] || [];
                          const selectedCode = localStorage.getItem("selected_company_code") || "";
                          const primaryComp = comps.find(c => 
                            (c.companyCode && c.companyCode.toLowerCase() === selectedCode.toLowerCase()) || 
                            (c.company_code && c.company_code.toLowerCase() === selectedCode.toLowerCase())
                          ) || comps.find(c => c.cinNumber || c.panNumber || c.phone || c.gstNumber) || comps[0];
                          if (primaryComp) {
                            handleOpenEdit(primaryComp);
                          } else {
                            handleOpenCreate();
                          }
                        }}
                        className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-2xs transition cursor-pointer"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5 text-slate-500">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                        </svg>
                        <span>Edit Profile</span>
                      </button>
                      <button
                        onClick={handleOpenCreate}
                        className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
                      >
                        <PlusIcon className="w-4 h-4" />
                        <span>Add Company Record</span>
                      </button>
                    </div>
                  ) : selectedTab !== "Branch" ? (
                    <button
                      onClick={handleOpenCreate}
                      className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-semibold shadow-sm transition cursor-pointer"
                    >
                      <span>+ Add {selectedTab === "Department" ? "New Department" : selectedTab}</span>
                    </button>
                  ) : null}
                </div>
              )}
            </div>
        )}

        {/* Loading Spinner */}
        {loading && (
          <div className="flex items-center justify-center p-4 bg-slate-50 border border-slate-100 rounded-xl mb-4 text-xs font-medium text-slate-600 gap-2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600"></div>
            <span>Syncing database table row records...</span>
          </div>
        )}

        {/* Main Content Area */}
        <div className="space-y-6">
          {renderTabDashboard(selectedTab)}
        </div>
      </div>

      {/* CRUD Side Drawer/Modal Dialog */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm transition-opacity">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xl max-w-xl w-full max-h-[85vh] flex flex-col animate-fade-in">
            {/* Header */}
            <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 rounded-t-3xl">
              <div>
                <h3 className="font-bold text-gray-900 text-base">
                  {editingRecord ? "Edit" : "Create New"} {(selectedTab === "Company Settings" || selectedTab === "Company" || selectedTab?.toLowerCase().includes("company")) ? "Company" : selectedTab} Record
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {(selectedTab === "Company Settings" || selectedTab === "Company" || selectedTab?.toLowerCase().includes("company"))
                    ? "Official company profile, registered headquarters, legal registration numbers, and operational parameters."
                    : "Please write directly to the database table."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4 font-sans">
              {validationError && (
                <div className="p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-xs rounded">
                  {validationError}
                </div>
              )}

              {(!editingRecord && (sqlTableName === "employees" || sqlTableName === "employee_profile")) ? (
                <div className="grid grid-cols-1 gap-4">
                  {[
                    { name: "employeeName", label: "EMPLOYEE NAME", type: "text", required: true, placeholder: "Enter employee name..." },
                    { name: "email", label: "EMAIL", type: "text", required: true, placeholder: "technovani@gmail.com" },
                    { name: "password", label: "PASSWORD", type: "password", required: true, placeholder: "••••••••" },
                    { name: "department", label: "DEPARTMENT", type: "text", placeholder: "Enter department..." }
                  ].map(f => (
                    <div key={f.name}>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-0.5">
                        <span>{f.label}</span>
                        {f.required && <span className="text-red-500 font-bold">*</span>}
                      </label>
                      <input
                        type={f.type}
                        value={formFields[f.name] || ""}
                        onChange={(e) => setFormFields(prev => ({ ...prev, [f.name]: e.target.value }))}
                        className="w-full text-xs border border-gray-200 rounded-lg p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-none font-bold"
                        placeholder={f.placeholder}
                        required={f.required}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeFields.map(f => (
                    <div key={f.name} className={`${f.type === "textarea" ? "md:col-span-2" : ""}`}>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center gap-0.5">
                        <span>{f.label}</span>
                        {f.required && <span className="text-red-500 font-bold">*</span>}
                      </label>

                      {f.type === "select" ? (
                        <select
                          value={formFields[f.name] || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFormFields(prev => {
                              const updated = { ...prev, [f.name]: val };
                              if (f.name === "department" && (selectedTab === "Shift Master" || sqlTableName === "shift_master")) {
                                updated.employee = "";
                              }
                              if (f.name === "employee" || f.name === "employee_id") {
                                if (val === "All Employees") {
                                  updated.employee = "All Employees";
                                } else {
                                  const emps = dbData["employees"] || dbData["employee_profile"] || dbData["Employee Profile"] || [];
                                  const selected = emps.find(emp => {
                                    const empName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employeeName || emp.employee_name || emp.email;
                                    return empName === val || emp.id === val || emp.email === val;
                                  });
                                  if (selected) {
                                    updated.employeeCode = selected.employeeCode || selected.empCode || selected.employeeId || `EMP-${selected.id || '101'}`;
                                    updated.empId = selected.empCode || selected.employeeCode || selected.employeeId || `EMP-${selected.id || '101'}`;
                                    if ((selectedTab !== "Shift Master" && sqlTableName !== "shift_master") || !updated.department || updated.department === "All Departments") {
                                      updated.department = selected.department || "Operations";
                                    }
                                    updated.designation = selected.designation || "Staff Professional";
                                    updated.officialEmail = selected.officialEmail || selected.email || "";
                                    updated.bankAccount = selected.bankAccount || selected.accountNumber || "Primary Bank A/C";
                                    updated.uanNumber = selected.uanNumber || selected.uan || "UAN1008874";
                                    updated.panNumber = selected.panNumber || selected.pan || "ABCDE1234F";
                                    updated.esiNumber = selected.esiNumber || selected.esi || "ESI9005521";
                                  }
                                }
                              }
                              return updated;
                            });
                          }}
                          className="w-full text-xs border border-gray-200 rounded-lg p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-none font-bold text-slate-800 cursor-pointer"
                        >
                          {(f.name === "employee" || f.name === "approvedBy" || f.name === "generatedBy" || f.name === "employee_id") ? (
                            <>
                              <option value="">-- Select Employee --</option>
                              {(selectedTab === "Shift Master" || sqlTableName === "shift_master" || selectedTab?.toLowerCase().includes("overtime") || sqlTableName?.includes("overtime")) && (
                                <option value="All Employees">
                                  {(formFields.department || formFields.applicableDept) && (formFields.department || formFields.applicableDept) !== "All Departments" 
                                    ? `All Employees in ${formFields.department || formFields.applicableDept}` 
                                    : "All Employees (All Departments)"}
                                </option>
                              )}
                              {(() => {
                                const allEmps = dbData["employees"] || dbData["employee_profile"] || dbData["Employee Profile"] || [];
                                const currentDept = formFields.department || formFields.applicableDept;
                                const isSpecialTab = selectedTab === "Shift Master" || sqlTableName === "shift_master" || selectedTab?.toLowerCase().includes("overtime");
                                const filtered = (isSpecialTab && currentDept && currentDept !== "All Departments")
                                  ? allEmps.filter(e => {
                                      const empDept = String(e.department || '').trim().toLowerCase();
                                      const selDept = String(currentDept).trim().toLowerCase();
                                      return empDept === selDept || empDept.includes(selDept) || selDept.includes(empDept);
                                    })
                                  : allEmps;

                                return filtered.map(emp => {
                                  const name = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.employeeName || emp.employee_name || emp.email;
                                  const code = emp.employeeCode || emp.empCode || emp.employeeId || "";
                                  const dept = emp.department ? ` • ${emp.department}` : "";
                                  return (
                                    <option key={emp.id || name} value={name}>
                                      {name} {code ? `(${code})` : ""}{isSpecialTab ? dept : ""}
                                    </option>
                                  );
                                });
                              })()}
                            </>
                          ) : (f.name === "company" || f.name === "company_name") ? (
                            <>
                              <option value="">-- Select Company --</option>
                              {(() => {
                                const companiesFromDb = (dbData["Company"] || dbData["company"] || []).map(c => c.companyName || c.company_name || c.name).filter(Boolean);
                                const defaultCompany = user?.companyName || user?.company || "NIB Insurance";
                                const allCompanies = Array.from(new Set([...companiesFromDb, defaultCompany]));
                                return allCompanies.map(c => (
                                  <option key={c} value={c}>{c}</option>
                                ));
                              })()}
                            </>
                          ) : (f.name === "department" || f.name === "department_id" || f.name === "applicableDept" || f.name === "applicable_dept") ? (
                            <>
                              <option value="">-- Select Department --</option>
                              {(selectedTab === "Shift Master" || sqlTableName === "shift_master" || selectedTab?.toLowerCase().includes("overtime") || sqlTableName?.includes("overtime")) && (
                                <option value="All Departments">All Departments (Company-wide)</option>
                              )}
                              {(() => {
                                const deptsFromDb = (dbData["Department"] || dbData["department"] || dbData["departments"] || []).map(d => d.deptName || d.dept_name || d.name).filter(Boolean);
                                const defaultDepts = f.options || ["Sales & Marketing", "Information Technology", "Finance & Accounts", "Human Resources", "Operations"];
                                const allDepts = Array.from(new Set([...deptsFromDb, ...defaultDepts]));
                                return allDepts.map(d => (
                                  <option key={d} value={d}>{d}</option>
                                ));
                              })()}
                            </>
                          ) : (f.name === "branch" || f.name === "branch_name" || f.name === "branchId") ? (
                            <>
                              <option value="">-- Select Branch --</option>
                              {(() => {
                                const branchesFromDb = (dbData["Branch"] || dbData["branch"] || dbData["branches"] || []).map(b => b.branchName || b.branch_name || b.name).filter(Boolean);
                                const defaultBranches = f.options || [];
                                const allBranches = Array.from(new Set([...branchesFromDb, ...defaultBranches]));
                                return allBranches.map(b => (
                                  <option key={b} value={b}>{b}</option>
                                ));
                              })()}
                            </>
                          ) : (f.name === "designation" || f.name === "designation_name" || f.name === "desigName") ? (
                            <>
                              <option value="">-- Select Designation --</option>
                              {(() => {
                                const desigsFromDb = (dbData["Designation"] || dbData["designation"] || dbData["designations"] || []).map(d => d.desigName || d.desig_name || d.name).filter(Boolean);
                                const defaultDesigs = f.options || ["HR Manager", "Software Engineer", "Senior Developer", "Team Lead", "Operations Manager", "Accountant"];
                                const allDesigs = Array.from(new Set([...desigsFromDb, ...defaultDesigs]));
                                return allDesigs.map(d => (
                                  <option key={d} value={d}>{d}</option>
                                ));
                              })()}
                            </>
                          ) : (
                            f.options?.map(opt => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))
                          )}
                        </select>
                      ) : f.type === "textarea" ? (
                        <textarea
                          rows={3}
                          value={formFields[f.name] || ""}
                          onChange={(e) => setFormFields(prev => ({ ...prev, [f.name]: e.target.value }))}
                          className="w-full text-xs border border-gray-200 rounded-lg p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                          placeholder={`Enter ${f.label.toLowerCase()}...`}
                        />
                      ) : (
                        <input
                          type={f.type || "text"}
                          value={formFields[f.name] || ""}
                          onChange={(e) => setFormFields(prev => ({ ...prev, [f.name]: e.target.value }))}
                          className="w-full text-xs border border-gray-200 rounded-lg p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                          placeholder={`Enter ${f.label.toLowerCase()}...`}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="border-t pt-4 mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer shadow-2xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                >
                  {editingRecord ? "Save Changes" : "Create Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </Suspense>
  );
};

export default HrConsolidationHub;
