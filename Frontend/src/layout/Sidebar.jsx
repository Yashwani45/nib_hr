import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { setDbData } from "../redux/hrSlice";
import { getTableData } from "../services/hrApi";
import { useAuth } from "../auth/AuthProvider";
import {
  HomeIcon,
  BuildingOffice2Icon,
  ClockIcon,
  ChatBubbleLeftRightIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  UserIcon,
  UserGroupIcon,
  BriefcaseIcon,
  CalendarDaysIcon,
  BanknotesIcon,
  ArrowRightOnRectangleIcon,
  Cog6ToothIcon,
  PresentationChartBarIcon,
  DocumentTextIcon,
  ReceiptPercentIcon,
  XMarkIcon,
  SparklesIcon,
  UserPlusIcon,
  ShieldCheckIcon,
  AcademicCapIcon,
  DocumentCheckIcon,
  CreditCardIcon,
  CalculatorIcon,
  BuildingStorefrontIcon,
  QrCodeIcon,
  PhoneArrowDownLeftIcon,
  QuestionMarkCircleIcon,
  InboxStackIcon,
  ArrowDownTrayIcon,
  BuildingLibraryIcon,
  CurrencyRupeeIcon,
  MagnifyingGlassIcon,
  MoonIcon,
  SunIcon,
  CheckCircleIcon,
  ChartBarIcon,
  ArchiveBoxIcon,
  ComputerDesktopIcon,
  BellIcon,
  TicketIcon,
  CubeIcon
} from "@heroicons/react/24/outline";
import technoLogo from "../assets/shortlogo1.png";

const PinIcon = ({ className, pinned }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill={pinned ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ transform: pinned ? "none" : "rotate(45deg)", transition: "transform 0.25s ease" }}
  >
    <line x1="12" x2="12" y1="17" y2="22" />
    <path d="M5 12V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6" />
    <path d="M2 12h20" />
    <path d="M9 12a3 3 0 1 0 6 0" />
  </svg>
);

const Sidebar = ({ isOpen, setIsOpen, isPinned, setIsPinned }) => {
  const dispatch = useDispatch();
  const { logout, user } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const dbData = useSelector((state) => state.hr.dbData) || {};
  const departmentsList = dbData.Department || [];

  const currentUserRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
  const roleLower = String(currentUserRole || "").toLowerCase().trim();
  const isElevatedAdmin = roleLower === "admin" || roleLower === "superadmin";

  const [openMenus, setOpenMenus] = useState(() => {
    try {
      const saved = localStorage.getItem("sidebar_open_menus");
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // Save open menus to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem("sidebar_open_menus", JSON.stringify(openMenus));
  }, [openMenus]);

  // Auto-expand active category in HR panel
  useEffect(() => {
    if (!isElevatedAdmin && (location.pathname === "/hr" || location.pathname.startsWith("/hr/"))) {
      const currentTab = searchParams.get("tab") || "overview";
      if (["create-employee", "all-employees", "directory", "employee-details", "bank-details"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Employee Management": true }));
      } else if (["daily-attendance", "employee-checkin", "employee-checkout", "attendance-records", "attendance-reports"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Attendance": true }));
      } else if (["all-leaves", "pending-leaves", "leave-balance"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Leave Management": true }));
      } else if (["salary-process", "payslips", "request-finance"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Payroll": true }));
      } else if (["report-employees", "report-attendance", "report-payroll"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Reports": true }));
      }
    }
  }, [location.pathname, searchParams]);

  // Dark Mode preference
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("hrms_dark_mode") === "true";
  });

  useEffect(() => {
    localStorage.setItem("hrms_dark_mode", darkMode);
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  // Synchronize dynamic custom modules from localStorage and event notifications
  const [customModulesList, setCustomModulesList] = useState(() => {
    try {
      const stored = localStorage.getItem("hrms_custom_modules");
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    const handleSync = () => {
      try {
        const stored = localStorage.getItem("hrms_custom_modules");
        if (stored) {
          setCustomModulesList(JSON.parse(stored));
        }
      } catch (e) {}
    };
    window.addEventListener("custom_modules_updated", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("custom_modules_updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const activeCompanyName = localStorage.getItem("selected_company_name") || user?.companyName || "NIB Insurance";
  const userRole = typeof user?.role === "object" ? user?.role?.name : (user?.role || "Employee");
  const isGeneric = (val) => {
    if (!val) return true;
    const s = String(val).trim().toLowerCase();
    return s === "admin" || s === "administrator" || s === "user" || s === "root";
  };
  const rawName = user?.firstName 
    ? `${user.firstName} ${user.lastName || ''}`.trim() 
    : (user?.name || user?.employeeName || "");
  const userName = (!isGeneric(rawName) && rawName) 
    ? rawName 
    : (String(userRole).toLowerCase().includes("admin") ? "Yashwani" : (user?.email?.split('@')[0] || "User"));
  const userInitial = (userName.charAt(0) || "Y").toUpperCase();

  // Handle mobile body scroll lock & Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen && window.innerWidth < 1024) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    if (isOpen && window.innerWidth < 1024) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, setIsOpen]);

  const handleMouseEnter = () => {
    if (window.innerWidth >= 1024) {
      setIsOpen(true);
    }
  };

  const handleMouseLeave = () => {
    if (window.innerWidth >= 1024 && !isPinned) {
      setIsOpen(false);
    }
  };

  // Load department table if not populated yet
  useEffect(() => {
    if (!departmentsList || departmentsList.length === 0) {
      getTableData("department").then((data) => {
        if (data && Array.isArray(data) && data.length > 0) {
          dispatch(setDbData({ ...dbData, Department: data }));
        }
      }).catch(err => console.error("Error loading departments in sidebar:", err));
    }
  }, [dispatch]);

  const menuItems = useMemo(() => {
    const resolvedRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
    const roleLower = String(resolvedRole || "").toLowerCase();
    const defaultDashboardPath = roleLower === "superadmin"
      ? "/super-admin/dashboard"
      : roleLower === "manager"
        ? "/manager/dashboard"
        : (roleLower === "hr" || roleLower === "hradmin")
          ? "/hr/dashboard"
          : (roleLower === "accountant" || roleLower === "finance")
            ? "/accountant/dashboard"
            : roleLower === "receptionist"
              ? "/receptionist/dashboard"
              : roleLower === "departmenthr"
                ? "/hr-hub?category=DEPARTMENT&tab=Department%20Dashboard"
                : roleLower === "employee"
                  ? "/employee/dashboard"
                  : "/admin/dashboard";

    return [
      { path: defaultDashboardPath, name: "Dashboard Overview", icon: HomeIcon },
      {
        name: "Organization Setup",
        categoryKey: "ORG_SETUP",
        icon: BuildingOffice2Icon,
        children: [
          { name: "Company Profile", tab: "Company" },
          { name: "Branch", tab: "Branch" },
          { name: "Department", tab: "Department" },
          { name: "Designation Master", tab: "Designation" }
        ]
      },
      {
        name: "Employee Management",
        categoryKey: "EMPLOYEE_MGMT",
        icon: UserGroupIcon,
        children: [
          { name: "All Employees", tab: "Employee List" },
          { name: "Documents", tab: "Document Log" },
          { name: "Assets", tab: "Asset Allocation" },
        ]
      },
      {
        name: "Attendance",
        categoryKey: "ATTENDANCE",
        icon: ClockIcon,
        children: [
          { name: "QR Attendance", tab: "QR Attendance" },
          { name: "Monthly Attendance", tab: "Monthly Attendance" },
          { name: "Face Attendance", tab: "Face Attendance" },
          { name: "Shift Management", tab: "Shift Master" },
          { name: "Biometric", tab: "Biometric" }
        ]
      },
      {
        name: "Leave Management",
        categoryKey: "LEAVE_MGMT",
        icon: CalendarDaysIcon,
        children: [
          { name: "Leave Type Master", tab: "Leave Types" },
          { name: "Holiday Master", tab: "Holiday Calendar" },
          { name: "Leave Request", tab: "Leave Requests" }
        ]
      },
      {
        name: "Payroll",
        categoryKey: "PAYROLL",
        icon: BanknotesIcon,
        children: [
          { name: "Payroll Dashboard", path: "/payroll/dashboard", tab: "Payroll Dashboard" },
          { name: "Salary Structure", path: "/payroll/salary-structure", tab: "Salary Structure" },
          { name: "Payroll Process", path: "/payroll/process", tab: "Payroll Process" },
          { name: "Payslips", path: "/payroll/payslips", tab: "Payslips" },
          { name: "Loan & Advance", path: "/payroll/loan-advance", tab: "Loan & Advance" },
          { name: "ESI Management", path: "/payroll/esi", tab: "ESI Management" },
          { name: "Professional Tax (PT)", path: "/payroll/pt", tab: "Professional Tax (PT)" },
          { name: "Payroll Reports", path: "/payroll/reports", tab: "Payroll Reports" }
        ]
      },
      {
        name: "Expense Claims",
        categoryKey: "EMP_EXPENSES",
        icon: ReceiptPercentIcon,
        children: [
          { name: "Expense Reimbursement", tab: "Expense Reimbursement" }
        ]
      },

      {
        name: "Exit Management",
        categoryKey: "EXIT_MGMT",
        icon: ArrowRightOnRectangleIcon,
        path: "/hr-hub?category=EXIT_MGMT&tab=Exit%20Dashboard",
        tab: "Exit Dashboard"
      },

      {
        name: "Inventory & Assets",
        categoryKey: "INVENTORY",
        icon: CubeIcon,
        path: "/hr-hub?category=INVENTORY&tab=Inventory",
        tab: "Inventory"
      },

      {
        name: "Ticket Management",
        categoryKey: "TICKETS",
        icon: TicketIcon,
        children: [
          { name: "Tickets Console", tab: "Tickets Console", path: "/tickets" }
        ]
      }
    ];
  }, []);

  const activeMenuItems = useMemo(() => {
    // Collect all unique custom modules
    const standardModuleNames = [
      "dashboard", "organization setup", "employee management", "recruitment", 
      "attendance", "leave management", "payroll", "expense claims", 
      "exit management", "inventory", "inventory & assets", "company inventory", "assets", "helpdesk", "tickets", "ticket management", "reports", "settings"
    ];
    
    const assigned = Array.isArray(user?.assignedModules) ? user.assignedModules : [];
    const allCustomNames = Array.from(new Set([
      ...customModulesList,
      ...assigned
    ])).filter(m => !standardModuleNames.includes(String(m).toLowerCase().trim()));

    const customMenuItems = allCustomNames.map(customName => ({
      name: customName,
      categoryKey: `CUSTOM_${customName.replace(/\s+/g, '_').toUpperCase()}`,
      icon: SparklesIcon,
      path: `/admin/dashboard?category=CUSTOM&tab=${encodeURIComponent(customName)}`,
      tab: customName,
      isCustom: true
    }));

    // 0. Elevated Admin / SuperAdmin -> ALWAYS full Admin Console. Never switch to sub-role consoles!
    if (isElevatedAdmin || !user) {
      return [...menuItems, ...customMenuItems];
    }

    // 1. Role: Employee -> Pure Employee Self-Service (ESS).
    if (roleLower === "employee") {
      return [
        { path: "/employee/dashboard", name: "Dashboard Overview", icon: HomeIcon },
        {
          name: "My Profile",
          categoryKey: "EMPLOYEE_MGMT",
          icon: UserGroupIcon,
          children: [
            { name: "Personal Information", tab: "Employee Profile", path: "/employee/dashboard?category=EMPLOYEE_MGMT&tab=Employee%20Profile" },
            { name: "My Documents", tab: "Documents", path: "/employee/dashboard?category=EMPLOYEE_MGMT&tab=Documents" },
            { name: "My Assets", tab: "Assets", path: "/employee/dashboard?category=EMPLOYEE_MGMT&tab=Assets" },
            { name: "Bank Details", tab: "Bank Details", path: "/employee/dashboard?category=EMPLOYEE_MGMT&tab=Bank%20Details" }
          ]
        },
        {
          name: "Attendance",
          categoryKey: "EMP_ATTENDANCE",
          icon: ClockIcon,
          children: [
            { name: "Monthly Attendance", tab: "Monthly Attendance", path: "/employee/dashboard?category=EMP_ATTENDANCE&tab=Monthly%20Attendance" }
          ]
        },
        {
          name: "Leave",
          categoryKey: "EMP_LEAVE",
          icon: CalendarDaysIcon,
          children: [
            { name: "Apply Leave", tab: "Apply Leave", path: "/employee/dashboard?category=EMP_LEAVE&tab=Apply%20Leave" }
          ]
        },
        {
          name: "Payroll",
          categoryKey: "EMP_PAYROLL",
          icon: BanknotesIcon,
          children: [
            { name: "My Payslips", tab: "My Payslips", path: "/employee/dashboard?category=EMP_PAYROLL&tab=My%20Payslips" }
          ]
        },
        {
          name: "Expense Claims",
          categoryKey: "EMP_EXPENSES",
          icon: ReceiptPercentIcon,
          children: [
            { name: "Expense Reimbursement", tab: "Expense Reimbursement", path: "/employee/dashboard?category=EMP_EXPENSES&tab=Expense%20Reimbursement" }
          ]
        },
        {
          name: "Ticket Management",
          categoryKey: "TICKETS",
          icon: TicketIcon,
          children: [
            { name: "My Tickets", tab: "Tickets Console", path: "/tickets" }
          ]
        }
      ];
    }

    // 2. Role: HR / HRAdmin OR on route /hr
    if (
      location.pathname === "/hr" || 
      location.pathname.startsWith("/hr/") || 
      roleLower === "hr" || 
      roleLower === "hradmin"
    ) {
      return [
        { path: "/hr/dashboard?tab=overview", tab: "overview", name: "Dashboard", icon: HomeIcon },
        { path: "/hr/dashboard?tab=all-employees", tab: "all-employees", name: "Employee Management", icon: UserGroupIcon },
        { path: "/hr/dashboard?tab=daily-attendance", tab: "daily-attendance", name: "Attendance", icon: ClockIcon },
        { path: "/hr/dashboard?tab=all-leaves", tab: "all-leaves", name: "Leave Management", icon: DocumentCheckIcon },
        { path: "/hr/dashboard?tab=salary-process", tab: "salary-process", name: "Payroll", icon: BanknotesIcon },
        { path: "/hr/dashboard?tab=all-assets", tab: "all-assets", name: "Assets", icon: BriefcaseIcon },
        {
          name: "Exit Management",
          categoryKey: "EXIT_MGMT",
          icon: ArrowRightOnRectangleIcon,
          path: "/hr/dashboard?tab=exit-management",
          tab: "exit-management"
        },
        { path: "/hr/dashboard?tab=employee-performance", tab: "employee-performance", name: "Performance", icon: AcademicCapIcon },
        { path: "/tickets", tab: "all-tickets", name: "Ticket Management", icon: TicketIcon },
        { path: "/hr/dashboard?tab=hr-config", tab: "hr-config", name: "Settings", icon: Cog6ToothIcon }
      ];
    }

    // 3. Role: Accountant / Finance OR on route /accountant
    if (
      location.pathname === "/accountant" ||
      location.pathname.startsWith("/accountant/") ||
      roleLower === "accountant" || 
      roleLower === "finance"
    ) {
      return [
        { path: "/accountant/dashboard?tab=overview", tab: "overview", name: "Dashboard", icon: HomeIcon },
        {
          name: "Salary & Payroll",
          categoryKey: "FINANCE_SALARY_PAYROLL",
          icon: CalculatorIcon,
          children: [
            { name: "Salary Master", tab: "salary-master", path: "/accountant/dashboard?tab=salary-master" },
            { name: "Salary Structure", tab: "salary-structure", path: "/accountant/dashboard?tab=salary-structure" },
            { name: "Employee Salary Records", tab: "employee-salary-records", path: "/accountant/dashboard?tab=employee-salary-records" },
            { name: "Monthly Payroll", tab: "monthly-payroll", path: "/accountant/dashboard?tab=monthly-payroll" },
            { name: "Payroll Verification", tab: "payroll-verification", path: "/accountant/dashboard?tab=payroll-verification" },
            { name: "Salary Payments", tab: "salary-payments", path: "/accountant/dashboard?tab=salary-payments" },
            { name: "Payslip Records", tab: "payslip-records", path: "/accountant/dashboard?tab=payslip-records" },
            { name: "Payroll History", tab: "payroll-history", path: "/accountant/dashboard?tab=payroll-history" }
          ]
        },
        {
          name: "Attendance",
          categoryKey: "FINANCE_ATTENDANCE",
          icon: ClockIcon,
          children: [
            { name: "Daily Attendance Summary", tab: "daily-attendance-summary", path: "/accountant/dashboard?tab=daily-attendance-summary" },
            { name: "Monthly Attendance", tab: "monthly-attendance", path: "/accountant/dashboard?tab=monthly-attendance" },
            { name: "Employee Attendance", tab: "employee-attendance", path: "/accountant/dashboard?tab=employee-attendance" },
            { name: "Overtime Records", tab: "overtime-records", path: "/accountant/dashboard?tab=overtime-records" },
            { name: "Leave & Deduction Summary", tab: "leave-deduction-summary", path: "/accountant/dashboard?tab=leave-deduction-summary" },
            { name: "Attendance Payroll Verification", tab: "attendance-payroll-verification", path: "/accountant/dashboard?tab=attendance-payroll-verification" }
          ]
        },
        {
          name: "Bank Management",
          categoryKey: "FINANCE_BANK",
          icon: BuildingLibraryIcon,
          children: [
            { name: "Employee Bank Details", tab: "employee-bank-details", path: "/accountant/dashboard?tab=employee-bank-details" },
            { name: "Company Bank Accounts", tab: "company-bank-accounts", path: "/accountant/dashboard?tab=company-bank-accounts" },
            { name: "Bank Transactions", tab: "bank-transactions", path: "/accountant/dashboard?tab=bank-transactions" },
            { name: "Payment History", tab: "payment-history", path: "/accountant/dashboard?tab=payment-history" },
            { name: "Bank Reconciliation", tab: "bank-reconciliation", path: "/accountant/dashboard?tab=bank-reconciliation" }
          ]
        },
        {
          name: "Expense Management",
          categoryKey: "FINANCE_EXPENSES",
          icon: ReceiptPercentIcon,
          children: [
            { name: "Expense Dashboard", tab: "expense-dashboard", path: "/accountant/dashboard?tab=expense-dashboard" },
            { name: "Add Expense", tab: "add-expense", path: "/accountant/dashboard?tab=add-expense" },
            { name: "Expense Categories", tab: "expense-categories", path: "/accountant/dashboard?tab=expense-categories" },
            { name: "Expense Approvals", tab: "expense-approvals", path: "/accountant/dashboard?tab=expense-approvals" },
            { name: "Expense Payments", tab: "expense-payments", path: "/accountant/dashboard?tab=expense-payments" },
            { name: "Expense History", tab: "expense-history", path: "/accountant/dashboard?tab=expense-history" },
            { name: "Recurring Expenses", tab: "recurring-expenses", path: "/accountant/dashboard?tab=recurring-expenses" }
          ]
        },
        {
          name: "Inventory Management",
          categoryKey: "FINANCE_INVENTORY",
          icon: ArchiveBoxIcon,
          children: [
            { name: "Inventory Dashboard", tab: "inventory-dashboard", path: "/accountant/dashboard?tab=inventory-dashboard" },
            { name: "Item Master", tab: "item-master", path: "/accountant/dashboard?tab=item-master" },
            { name: "Item Categories", tab: "item-categories", path: "/accountant/dashboard?tab=item-categories" },
            { name: "Stock Inward", tab: "stock-inward", path: "/accountant/dashboard?tab=stock-inward" },
            { name: "Stock Outward", tab: "stock-outward", path: "/accountant/dashboard?tab=stock-outward" },
            { name: "Stock Issue", tab: "stock-issue", path: "/accountant/dashboard?tab=stock-issue" },
            { name: "Stock Return", tab: "stock-return", path: "/accountant/dashboard?tab=stock-return" },
            { name: "Stock Adjustment", tab: "stock-adjustment", path: "/accountant/dashboard?tab=stock-adjustment" },
            { name: "Stock Reports", tab: "stock-reports", path: "/accountant/dashboard?tab=stock-reports" }
          ]
        },
        {
          name: "Asset Management",
          categoryKey: "FINANCE_ASSETS",
          icon: ComputerDesktopIcon,
          children: [
            { name: "Asset Dashboard", tab: "asset-dashboard", path: "/accountant/dashboard?tab=asset-dashboard" },
            { name: "Asset Categories", tab: "asset-categories", path: "/accountant/dashboard?tab=asset-categories" },
            { name: "Asset Register", tab: "asset-register", path: "/accountant/dashboard?tab=asset-register" },
            { name: "Asset Purchase", tab: "asset-purchase", path: "/accountant/dashboard?tab=asset-purchase" },
            { name: "Asset Allocation", tab: "asset-allocation", path: "/accountant/dashboard?tab=asset-allocation" },
            { name: "Asset Return", tab: "asset-return", path: "/accountant/dashboard?tab=asset-return" },
            { name: "Asset Maintenance", tab: "asset-maintenance", path: "/accountant/dashboard?tab=asset-maintenance" },
            { name: "Asset Depreciation", tab: "asset-depreciation", path: "/accountant/dashboard?tab=asset-depreciation" },
            { name: "Asset Reports", tab: "asset-reports", path: "/accountant/dashboard?tab=asset-reports" }
          ]
        },
        {
          name: "Financial Reports",
          categoryKey: "FINANCIAL_REPORTS",
          icon: ChartBarIcon,
          children: [
            { name: "Salary Reports", tab: "fin-report-salary", path: "/accountant/dashboard?tab=fin-report-salary" },
            { name: "Attendance Reports", tab: "fin-report-attendance", path: "/accountant/dashboard?tab=fin-report-attendance" },
            { name: "Bank Reports", tab: "fin-report-bank", path: "/accountant/dashboard?tab=fin-report-bank" },
            { name: "Expense Reports", tab: "fin-report-expense", path: "/accountant/dashboard?tab=fin-report-expense" },
            { name: "Inventory Reports", tab: "fin-report-inventory", path: "/accountant/dashboard?tab=fin-report-inventory" },
            { name: "Asset Reports", tab: "fin-report-asset", path: "/accountant/dashboard?tab=fin-report-asset" },
            { name: "Branch-wise Reports", tab: "fin-report-branch", path: "/accountant/dashboard?tab=fin-report-branch" },
            { name: "Department-wise Reports", tab: "fin-report-dept", path: "/accountant/dashboard?tab=fin-report-dept" },
            { name: "Monthly Reports", tab: "fin-report-monthly", path: "/accountant/dashboard?tab=fin-report-monthly" },
            { name: "Yearly Reports", tab: "fin-report-yearly", path: "/accountant/dashboard?tab=fin-report-yearly" }
          ]
        }
      ];
    }

    // 4. Role: Receptionist OR on route /receptionist
    if (
      location.pathname === "/receptionist" ||
      location.pathname.startsWith("/receptionist/") ||
      roleLower === "receptionist"
    ) {
      return [
        { path: "/receptionist/dashboard?tab=overview", tab: "overview", name: "Dashboard", icon: HomeIcon },
        { path: "/receptionist/dashboard?tab=visitors", tab: "visitors", name: "All Visitors", icon: UserGroupIcon },
        { path: "/receptionist/dashboard?tab=checkin", tab: "checkin", name: "Attendance", icon: ClockIcon },
        { path: "/receptionist/dashboard?tab=appointments", tab: "appointments", name: "Appointments", icon: CalendarDaysIcon },
        { path: "/receptionist/dashboard?tab=reports", tab: "reports", name: "Reports", icon: ChartBarIcon },
        { path: "/receptionist/dashboard?tab=settings", tab: "settings", name: "Settings", icon: Cog6ToothIcon }
      ];
    }

    // 5. Role: Department Head / Manager OR on route /department-head
    if (
      location.pathname === "/department-head" ||
      location.pathname.startsWith("/department-head/") ||
      location.pathname.startsWith("/manager") ||
      roleLower === "departmenthead" ||
      roleLower === "department head" ||
      roleLower === "manager" ||
      roleLower === "hod"
    ) {
      return [
        { path: "/department-head/dashboard?module=dashboard&tab=overview", tab: "dashboard", name: "Dashboard", icon: HomeIcon },
        { path: "/department-head/dashboard?module=profile&tab=personal", tab: "profile", name: "My Profile", icon: UserIcon },
        { path: "/department-head/dashboard?module=performance&tab=goals", tab: "performance", name: "My Performance", icon: SparklesIcon },
        { path: "/department-head/dashboard?module=employees&tab=directory", tab: "employees", name: "Employee Management", icon: UserGroupIcon },
        { path: "/department-head/dashboard?module=tasks&tab=create-tasks", tab: "tasks", name: "Team & Task Management", icon: BriefcaseIcon },
        {
          name: "Exit Management",
          categoryKey: "EXIT_MGMT",
          icon: ArrowRightOnRectangleIcon,
          path: "/department-head/dashboard?module=exit&tab=overview",
          tab: "exit"
        },
        { path: "/department-head/dashboard?module=reports&tab=employee-reports", tab: "reports", name: "Internal Reports", icon: ChartBarIcon },
        { path: "/tickets", tab: "tickets", name: "Ticket Management", icon: TicketIcon },
        { path: "/department-head/dashboard?module=settings&tab=dept-info", tab: "settings", name: "Department Settings", icon: Cog6ToothIcon }
      ];
    }

    // 6. Role: DepartmentHR (granular assigned modules)
    if (roleLower === "departmenthr" || (user?.assignedModules && Array.isArray(user.assignedModules) && user.assignedModules.length > 0)) {
      const baseAllowed = (user?.assignedModules && Array.isArray(user.assignedModules) && user.assignedModules.length > 0)
        ? user.assignedModules.map((m) => String(m).toLowerCase().trim())
        : ["dashboard", "organization setup", "employee management", "recruitment", "attendance", "leave management", "payroll", "performance", "training", "asset", "helpdesk", "reports"];

      const allowed = [...baseAllowed, "expense claims", "expense", "expenses", "expense reimbursement", "claims"];

      const standardFiltered = menuItems
        .filter((item) => {
          const itemName = item.name.toLowerCase().trim();
          if (itemName === "dashboard overview" && allowed.some((m) => m.includes("dashboard"))) {
            return true;
          }
          return allowed.some((m) => itemName.includes(m) || m.includes(itemName));
        })
        .map((item) => {
          if (item.name === "Organization Setup" && item.children) {
            return {
              ...item,
              children: item.children.filter((child) => {
                const childName = (child.name || "").toLowerCase();
                return !["company profile", "branch"].includes(childName);
              })
            };
          }
          return item;
        })
        .filter((item) => !item.children || item.children.length > 0);

      const userCustomItems = customMenuItems.filter(ci => 
        allowed.some(m => m === ci.name.toLowerCase().trim() || ci.name.toLowerCase().trim().includes(m))
      );

      return [...standardFiltered, ...userCustomItems];
    }

    return [...menuItems, ...customMenuItems];
  }, [menuItems, user, customModulesList, location.pathname, isElevatedAdmin, roleLower]);

    // Auto-expand category accordions on mount or query/route updates
  useEffect(() => {
    const activeCategory = searchParams.get("category");
    if (activeCategory) {
      const match = activeMenuItems.find((item) => item.categoryKey === activeCategory);
      if (match && match.children) {
        setOpenMenus((prev) => ({ ...prev, [match.name]: true }));
      }
    }
    // Keep Payroll expanded whenever any /payroll route is active
    if (location.pathname.startsWith("/payroll")) {
      setOpenMenus((prev) => ({ ...prev, Payroll: true }));
    }
    // Auto-expand Receptionist category accordions on sub-tabs
    if (location.pathname.startsWith("/receptionist")) {
      const currentTab = searchParams.get("tab") || "overview";
      if (["register", "visitors", "history"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "New Visitor Registration": true }));
      }
      if (["checkin", "checkout"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Attendance": true }));
      }
    }
    // Auto-expand HR category accordions on sub-tabs
    if (!isElevatedAdmin && (location.pathname === "/hr" || location.pathname.startsWith("/hr/"))) {
      const currentTab = searchParams.get("tab") || "overview";
      if (["create-employee", "all-employees", "directory", "employee-details", "bank-details"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Employee Management": true }));
      }
      if (["daily-attendance", "employee-checkin", "employee-checkout", "attendance-records", "attendance-reports"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Attendance": true }));
      }
      if (["salary-process", "salary-records", "request-finance", "finance-request-history"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Salary & Finance": true }));
      }
      if (["all-assets", "add-asset", "assign-asset", "return-asset", "asset-history"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Assets Management": true }));
      }
      if (["shift-master", "assign-shift", "shift-schedule", "shift-history"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Shift Management": true }));
      }
      if (["all-leaves", "pending-leaves", "approved-leaves", "rejected-leaves", "leave-balance", "leave-reports"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Leave Management": true }));
      }
      if (["leave-approvals", "expense-approvals", "other-requests", "approval-history"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Approvals": true }));
      }
      if (["all-tickets", "new-tickets", "pending-tickets", "inprogress-tickets", "resolved-tickets", "closed-tickets", "helpdesk-reports"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Employee Helpdesk": true }));
      }
      if (["employee-performance", "performance-update", "performance-history"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Performance": true }));
      }
      if (["report-employees", "report-attendance", "report-salary", "report-finance", "report-assets", "report-shifts", "report-leaves", "report-expenses", "report-helpdesk", "report-performance"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Reports": true }));
      }
      if (["hr-config", "employee-config", "document-categories", "approval-config", "notification-settings"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Settings": true }));
      }
    }
    // Auto-expand Accountant/Finance category accordions on sub-tabs
    if (location.pathname.startsWith("/accountant")) {
      const currentTab = searchParams.get("tab") || "overview";
      if (["salary-master", "salary-structure", "employee-salary-records", "monthly-payroll", "payroll-verification", "salary-payments", "payslip-records", "payroll-history"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Salary & Payroll": true }));
      }
      if (["daily-attendance-summary", "monthly-attendance", "employee-attendance", "overtime-records", "leave-deduction-summary", "attendance-payroll-verification"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Attendance": true }));
      }
      if (["employee-bank-details", "company-bank-accounts", "bank-transactions", "payment-history", "bank-reconciliation"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Bank Management": true }));
      }
      if (["expense-dashboard", "add-expense", "expense-categories", "expense-approvals", "expense-payments", "expense-history", "recurring-expenses"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Expense Management": true }));
      }
      if (["inventory-dashboard", "item-master", "item-categories", "stock-inward", "stock-outward", "stock-issue", "stock-return", "stock-adjustment", "stock-reports"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Inventory Management": true }));
      }
      if (["asset-dashboard", "asset-categories", "asset-register", "asset-purchase", "asset-allocation", "asset-return", "asset-maintenance", "asset-depreciation", "asset-reports"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Asset Management": true }));
      }
      if (["fin-report-salary", "fin-report-attendance", "fin-report-bank", "fin-report-expense", "fin-report-inventory", "fin-report-asset", "fin-report-branch", "fin-report-dept", "fin-report-monthly", "fin-report-yearly"].includes(currentTab)) {
        setOpenMenus((prev) => ({ ...prev, "Financial Reports": true }));
      }
    }
  }, [searchParams, location.pathname, activeMenuItems]);

  const toggleMenu = (name) => {
    setOpenMenus((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  };

  const closeOnMobile = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      setIsOpen(false);
    }
  };

  const isHrPanel = !isElevatedAdmin && (
    location.pathname === "/hr" || 
    location.pathname.startsWith("/hr/") || 
    location.pathname === "/accountant" ||
    location.pathname.startsWith("/accountant/") ||
    location.pathname === "/department-head" ||
    location.pathname.startsWith("/department-head/") ||
    location.pathname.startsWith("/manager") ||
    roleLower === "hr" || 
    roleLower === "hradmin" || 
    roleLower === "accountant" ||
    roleLower === "finance" ||
    roleLower === "departmenthead" ||
    roleLower === "department head" ||
    roleLower === "manager"
  );

  return (
    <>
      {/* Mobile Dimmer Backdrop: closes sidebar when clicking outside */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden transition-opacity duration-300"
          aria-label="Close navigation overlay"
        />
      )}

      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`fixed left-0 top-0 h-screen bg-white text-slate-700 border-r border-slate-200/90 shadow-sm z-50 lg:z-30 transition-all duration-300 ease-in-out flex flex-col ${
          isOpen
            ? "w-[82vw] max-w-[270px] sm:w-72 translate-x-0"
            : "w-[82vw] max-w-[270px] sm:w-72 -translate-x-full lg:w-20 lg:translate-x-0"
        }`}
      >
        {/* 1. Header Brand Section with Logo, Title & Mobile Close Button */}
        <div
          className={`h-16 flex items-center border-b border-slate-100 shrink-0 transition-all duration-300 ${
            isOpen ? "px-4 sm:px-5 justify-between" : "px-0 justify-center"
          }`}
        >
          <Link to="/" onClick={closeOnMobile} className="flex items-center gap-2.5 min-w-0">
            <img 
              src={technoLogo} 
              alt="HRMS" 
              className="h-8 w-8 sm:h-8 sm:w-8 object-contain shrink-0"
            />
            {isOpen && (
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-lg font-black tracking-tight text-slate-900 whitespace-nowrap select-none">
                  HRMS
                </span>
              </div>
            )}
          </Link>

          {/* Mobile Close Button (X) - visible only on mobile screens when open */}
          {isOpen && (
            <button
              onClick={() => setIsOpen(false)}
              className="lg:hidden p-1.5 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
              title="Close menu"
              aria-label="Close menu"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Company Dropdown / Badge */}
        {isOpen && (
          <div className="px-3 py-1.5 mx-3 mt-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-between text-xs font-semibold shrink-0 shadow-2xs">
            <span className="truncate">{activeCompanyName || "Acme Corporation"}</span>
            <span className="text-slate-400 text-[10px]">▾</span>
          </div>
        )}

        {/* 2. Menu Navigation */}
        <nav className={`flex-1 p-2 sm:p-2.5 ${isOpen ? "space-y-1" : "space-y-1.5"} overflow-y-auto max-h-[calc(100vh-8.5rem)] lg:max-h-[calc(100vh-7.5rem)] scrollbar-thin scrollbar-thumb-slate-200`}>
          {activeMenuItems.map((item) => {
            const Icon = item.icon;

            if (!item.children) {
              // Single Link (Dashboard Overview, Flat items or Custom Modules)
              const currentTab = searchParams.get("tab") || "overview";
              const isPathMatch = location.pathname === item.path.split("?")[0];

              let active = false;
              if (isHrPanel) {
                if (location.pathname.startsWith("/department-head") || location.pathname.startsWith("/manager")) {
                  const currentModule = searchParams.get("module") || "dashboard";
                  active = isPathMatch && (item.tab === currentModule || (!searchParams.get("module") && item.tab === "dashboard"));
                } else if (location.pathname.startsWith("/accountant")) {
                  const currentModule = searchParams.get("module") || "salary-payroll";
                  if (item.tab === "salary-payroll" || item.name === "Salary & Payroll") {
                    active = isPathMatch && (currentModule === "salary-payroll" || !searchParams.get("module"));
                  } else if (item.tab === "attendance" || item.name === "Attendance") {
                    active = isPathMatch && currentModule === "attendance";
                  } else if (item.tab === "bank" || item.name === "Bank") {
                    active = isPathMatch && currentModule === "bank";
                  } else if (item.tab === "expense" || item.name === "Expense") {
                    active = isPathMatch && currentModule === "expense";
                  } else if (item.tab === "inventory" || item.name === "Inventory") {
                    active = isPathMatch && currentModule === "inventory";
                  } else if (item.tab === "assets" || item.name === "Assets") {
                    active = isPathMatch && currentModule === "assets";
                  } else if (item.tab === "reports" || item.name === "Reports") {
                    active = isPathMatch && currentModule === "reports";
                  } else {
                    active = isPathMatch && (item.tab === currentTab || item.tab === currentModule);
                  }
                } else if (item.name === "Dashboard") {
                  active = isPathMatch && (currentTab === "overview" || !searchParams.get("tab"));
                } else if (item.name === "Employee Management") {
                  active = isPathMatch && ["create-employee", "all-employees", "directory", "onboarding", "employee-details", "bank-details"].includes(currentTab);
                } else if (item.name === "Attendance") {
                  active = isPathMatch && ["daily-attendance", "attendance", "employee-checkin", "employee-checkout", "attendance-records", "attendance-reports"].includes(currentTab);
                } else if (item.name === "Leave Management") {
                  active = isPathMatch && ["all-leaves", "pending-leaves", "approved-leaves", "rejected-leaves", "leave-balance", "leave-reports", "leave-approvals", "expense-approvals", "other-requests", "approval-history"].includes(currentTab);
                } else if (item.name === "Payroll") {
                  active = isPathMatch && ["salary-process", "salary-records", "request-finance", "finance-request-history"].includes(currentTab);
                } else if (item.name === "Assets" || item.name === "Inventory & Assets" || item.categoryKey === "INVENTORY") {
                  active = isPathMatch && (searchParams.get("category") === "INVENTORY" || searchParams.get("category") === "ASSET_MGMT" || ["all-assets", "add-asset", "assign-asset", "return-asset", "asset-history", "inventory", "company-inventory", "asset-allocation", "asset-dashboard", "asset-return"].includes(currentTab.toLowerCase()));
                } else if (item.name === "Exit Management" || item.categoryKey === "EXIT_MGMT") {
                  active = isPathMatch && ["exit-management", "exit", "exit-dashboard", "resignations", "resignation", "notice-period", "no-dues", "fnf-settlement", "experience-letter", "exit-documents", "termination-letter"].includes(currentTab);
                } else if (item.name === "Performance") {
                  active = isPathMatch && ["employee-performance", "performance-update", "performance-history"].includes(currentTab);
                } else if (item.name === "Helpdesk") {
                  active = isPathMatch && ["all-tickets", "new-tickets", "pending-tickets", "inprogress-tickets", "resolved-tickets", "closed-tickets", "helpdesk-reports"].includes(currentTab);
                } else if (item.name === "Reports") {
                  active = isPathMatch && (currentTab.startsWith("report-") || currentTab === "Reports" || currentTab === "Reports Dashboard" || searchParams.get("category") === "REPORTS");
                } else if (item.name === "Settings") {
                  active = isPathMatch && ["hr-config", "employee-config", "document-categories", "approval-config", "notification-settings"].includes(currentTab);
                } else {
                  active = isPathMatch && item.tab === currentTab;
                }
              } else {
                const isAttendanceMatch = (item.tab === "daily-attendance" && [
                  "daily-attendance", "attendance", "employee-checkin", "employee-checkout", "attendance-records", "attendance-reports"
                ].includes(currentTab)) || (
                  (item.tab === "checkin" || item.name === "Attendance") && ["checkin", "checkout"].includes(currentTab)
                );
                const isExitMatch = (item.name === "Exit Management" || item.categoryKey === "EXIT_MGMT") && (
                  searchParams.get("category") === "EXIT_MGMT" ||
                  searchParams.get("category") === "EXIT" ||
                  ["Exit Dashboard", "exit-dashboard", "exit-management", "exit", "resignations", "resignation", "notice-period", "no-dues", "fnf-settlement", "experience-letter", "termination-letter"].includes(currentTab)
                );
                const isInventoryMatch = (item.name === "Inventory & Assets" || item.categoryKey === "INVENTORY") && (
                  searchParams.get("category") === "INVENTORY" ||
                  searchParams.get("category") === "ASSET_MGMT" ||
                  ["inventory", "asset-allocation", "asset-dashboard", "asset-return", "company-inventory"].includes(currentTab.toLowerCase())
                );
                active = isExitMatch || isInventoryMatch || (item.path?.includes("?")
                  ? isPathMatch && (item.tab ? (currentTab === item.tab || isAttendanceMatch) : true)
                  : isPathMatch && (!searchParams.get("category") || searchParams.get("category") === "EMP_DASHBOARD"));
              }

              let activeThemeClass = "bg-blue-600 text-white font-bold rounded-2xl shadow-md shadow-blue-500/25 ring-1 ring-blue-600";
              let inactiveClass = "text-slate-600 hover:text-blue-600 hover:bg-slate-50 font-semibold rounded-2xl";

              return (
                <Link
                  key={item.name || item.path}
                  to={item.path}
                  onClick={closeOnMobile}
                  title={!isOpen ? item.name : undefined}
                  className={
                    isOpen
                      ? `w-full flex items-center justify-between gap-3 px-3.5 py-3 text-xs sm:text-sm transition-all duration-150 group relative ${
                          active
                            ? activeThemeClass
                            : inactiveClass
                        }`
                      : `w-11 h-11 mx-auto flex items-center justify-center rounded-2xl transition ${
                          active
                            ? activeThemeClass
                            : "hover:bg-slate-100 text-slate-500 hover:text-blue-600"
                        }`
                  }
                >
                  {isOpen ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className={`w-5 h-5 shrink-0 ${active ? "text-white" : "text-slate-500 group-hover:text-blue-600"}`} />
                        <span className="whitespace-nowrap overflow-hidden transition-all duration-300 truncate font-semibold">
                          {item.name}
                        </span>
                      </div>
                      {item.isCustom ? (
                        <span className="ml-auto bg-amber-500/20 text-amber-500 text-[9px] font-extrabold px-1.5 py-0.5 rounded border border-amber-500/30 uppercase tracking-wider shrink-0">
                          Custom
                        </span>
                      ) : item.badge ? (
                        <span className="ml-auto bg-blue-500/20 text-blue-600 text-[10px] font-bold px-1.5 py-0.5 rounded">
                          {item.badge}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <Icon className={`w-5 h-5 shrink-0 ${active ? "text-white" : "text-slate-500"}`} />
                  )}
                </Link>
              );
            }

            // Category accordion links
            const isCategoryExpanded = !!openMenus[item.name] && isOpen;
            const isCategoryActive = ((location.pathname === "/hr-hub" || location.pathname === "/employee/dashboard") && searchParams.get("category") === item.categoryKey) ||
              (item.categoryKey === "PAYROLL" && location.pathname.startsWith("/payroll")) ||
              (item.categoryKey === "EXIT_MGMT" && (searchParams.get("module") === "exit" || ["exit-management", "resignations", "notice-period", "no-dues", "fnf-settlement", "experience-letter", "termination-letter"].includes(searchParams.get("tab")))) ||
              (item.children && item.children.some(child => (child.tab && searchParams.get("tab") === child.tab && (location.pathname.startsWith("/receptionist") || location.pathname === "/hr" || location.pathname.startsWith("/hr/") || location.pathname.startsWith("/department-head"))) || (child.path && (location.pathname + location.search) === child.path)));

            return (
              <div key={item.name} className="space-y-0.5">
                <button
                  onClick={() => {
                    if (!isOpen) setIsOpen(true);
                    toggleMenu(item.name);
                  }}
                  title={!isOpen ? item.name : undefined}
                  className={
                    isOpen
                      ? `w-full flex items-center justify-between gap-2.5 px-3 py-2 sm:px-3 sm:py-2 rounded-xl font-semibold text-xs transition-all duration-150 ${
                          isCategoryActive
                            ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 border border-blue-500"
                            : "text-slate-700 hover:bg-slate-50 hover:text-blue-600"
                        }`
                      : `w-12 h-12 mx-auto flex items-center justify-center rounded-xl transition ${
                          isCategoryActive
                            ? "bg-blue-600 text-white shadow-md shadow-blue-500/25"
                            : "hover:bg-slate-100 text-slate-500 hover:text-blue-600"
                        }`
                  }
                >
                  {isOpen ? (
                    <>
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        <Icon className={`w-5 h-5 sm:w-5 sm:h-5 shrink-0 ${isCategoryActive ? "text-white" : "text-slate-500 group-hover:text-blue-600"}`} />
                        <span className="whitespace-nowrap overflow-hidden transition-all duration-300 text-left truncate font-semibold">
                          {item.name}
                        </span>
                      </div>
                      <span className={`shrink-0 ml-1 ${isCategoryActive ? "text-white/80" : "text-slate-400"}`}>
                        {isCategoryExpanded ? (
                          <ChevronDownIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        ) : (
                          <ChevronRightIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        )}
                      </span>
                    </>
                  ) : (
                    <Icon className={`w-5 h-5 shrink-0 ${isCategoryActive ? "text-white" : "text-slate-500"}`} />
                  )}
                </button>

                {/* Sub-items list nested under expanded accordion */}
                {isCategoryExpanded && (
                  <div className="pl-2.5 sm:pl-3 pr-1 py-1 space-y-0.5 border-l-2 border-slate-100 ml-4 sm:ml-5">
                    {item.children.map((child) => {
                      if (child.name === "Logout") {
                        return (
                          <button
                            key={child.name}
                            onClick={() => {
                              closeOnMobile();
                              logout();
                            }}
                            className="w-full block text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold transition text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                          >
                            • {child.name}
                          </button>
                        );
                      }

                      const isDedicatedActive = child.path && (
                        location.pathname === child.path ||
                        (location.pathname + location.search) === child.path ||
                        (child.tab && searchParams.get("tab") === child.tab) ||
                        (child.path.startsWith("/payroll/") && location.pathname === child.path)
                      );
                      const isHubActive = (location.pathname === "/hr-hub" || location.pathname === "/employee/dashboard") &&
                        searchParams.get("category") === item.categoryKey &&
                        (
                          searchParams.get("tab") === (child.tab || child.name) ||
                          (!searchParams.get("tab") && item.children[0]?.tab === (child.tab || child.name)) ||
                          (child.tab === "Leave Requests" && ["Approvals Pending", "Leave Balance", "Leave Request", "Leave Requests"].includes(searchParams.get("tab")))
                        );
                      const isChildActive = isDedicatedActive || isHubActive;

                      const childPath = child.path 
                        ? child.path 
                        : `/hr-hub?category=${item.categoryKey}&tab=${encodeURIComponent(child.tab || child.name)}`;

                      return (
                        <Link
                          key={child.name}
                          to={childPath}
                          onClick={closeOnMobile}
                          className={`group flex items-center text-left px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium transition-all duration-150 ${
                            isChildActive
                              ? "text-blue-600 bg-blue-50 font-bold shadow-2xs"
                              : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 mr-2 transition-colors ${
                            isChildActive ? "bg-blue-600 ring-2 ring-blue-500/30" : "bg-slate-300 group-hover:bg-slate-400"
                          }`} />
                          <span className="truncate">{child.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>



        {/* 4. Mobile Footer Section (Concise User & Company Card) */}
        {isOpen && (
          <div className="lg:hidden p-3 border-t border-slate-100 bg-slate-50 shrink-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs uppercase">
                  {userInitial}
                </div>
                <div className="min-w-0 leading-tight">
                  <p className="text-xs font-black text-slate-800 truncate">{userName}</p>
                  <p className="text-[10px] font-bold text-slate-500 truncate flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>{activeCompanyName}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  closeOnMobile();
                  logout();
                }}
                className="p-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition cursor-pointer shrink-0"
                title="Logout"
                aria-label="Logout"
              >
                <ArrowRightOnRectangleIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Gradients definition for sidebar icons */}
        <svg className="absolute w-0 h-0 pointer-events-none overflow-hidden" aria-hidden="true" width="0" height="0">
          <defs>
            <linearGradient id="active-icon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient id="inactive-icon-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
        </svg>
      </aside>
    </>
  );
};

export default Sidebar;
