import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { setDbData } from "../redux/hrSlice";
import { getTableData, apiFetch } from "../services/hrApi";
import { useAuth } from "../auth/AuthProvider";
import {
  HomeIcon,
  BuildingOffice2Icon,
  ClockIcon,
  ChatBubbleLeftRightIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  UserIcon,
  UserCircleIcon,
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
  CubeIcon,
  TrophyIcon,
  ArrowTrendingUpIcon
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

  // Organization-configured attendance methods (BIOMETRIC, FACE)
  const [enabledAttendanceMethods, setEnabledAttendanceMethods] = useState(["BIOMETRIC", "FACE"]);

  useEffect(() => {
    const loadAttendanceMethods = async () => {
      const role = String(typeof user?.role === "object" ? user?.role?.name : user?.role || "").trim().toLowerCase();
      if (!(["admin", "superadmin"].includes(role))) return;
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const res = await apiFetch("/api/operations/attendance/config");
        if (res?.data?.methods && Array.isArray(res.data.methods)) {
          const active = res.data.methods
            .filter(m => Boolean(m.isEnabled ?? m.is_enabled))
            .map(m => {
              const norm = String(m.methodType || m.method_type || m.method || "").toUpperCase();
              return norm === "FACE_RECOGNITION" ? "FACE" : norm;
            })
            .filter(m => ["BIOMETRIC", "FACE"].includes(m));
          if (active.length > 0) {
            setEnabledAttendanceMethods(active);
          }
        }
      } catch (e) {}
    };

    loadAttendanceMethods();
    window.addEventListener("org-config-updated", loadAttendanceMethods);
    window.addEventListener("companies_updated", loadAttendanceMethods);
    return () => {
      window.removeEventListener("org-config-updated", loadAttendanceMethods);
      window.removeEventListener("companies_updated", loadAttendanceMethods);
    };
  }, [activeCompanyName, user?.id, user?.role]);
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
                ? "/department-head/dashboard"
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
          { name: "Monthly Attendance", tab: "Monthly Attendance" },
          ...(enabledAttendanceMethods.includes("FACE") ? [{ name: "Face Attendance", tab: "Face Attendance" }] : []),
          { name: "Shift Management", tab: "Shift Master" },
          ...(enabledAttendanceMethods.includes("BIOMETRIC") ? [{ name: "Biometric", tab: "Biometric" }] : [])
        ]
      },
      {
        name: "Leave Management",
        categoryKey: "LEAVE_MGMT",
        icon: CalendarDaysIcon,
        children: [
          { name: "Leaves", tab: "Leave Types" },
          { name: "Holidays", tab: "Holiday Calendar" },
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
          { name: "Professional Tax (PT)", path: "/payroll/pt", tab: "Professional Tax (PT)" }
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
  }, [enabledAttendanceMethods]);

  const activeMenuItems = useMemo(() => {
    // Collect all unique custom modules
    const standardModuleNames = [
      "dashboard", "organization setup", "employee management", "recruitment", 
      "attendance", "leave management", "payroll", "expense claims", 
      "exit management", "inventory", "inventory & assets", "company inventory", "assets", "user management", "helpdesk", "tickets", "ticket management", "reports", "settings"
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

    // Keep each authenticated role in its own stable navigation workspace.
    if (!user) return [];
    if (isElevatedAdmin) {
      return [...menuItems, ...customMenuItems];
    }

    // 1. Role: Employee -> Pure Employee Self-Service (ESS).
    if (roleLower === "employee") {
      return [
        { path: "/employee/dashboard", name: "Dashboard Overview", icon: HomeIcon },
        {
          name: "My Profile",
          categoryKey: "EMPLOYEE_MGMT",
          icon: UserCircleIcon,
          children: [
            { name: "Personal Information", tab: "Employee Profile", path: "/employee/dashboard?category=EMPLOYEE_MGMT&tab=Employee%20Profile" },
            { name: "My Documents", tab: "Documents", path: "/employee/dashboard?category=EMPLOYEE_MGMT&tab=Documents" },
            { name: "My Assets", tab: "Assets", path: "/employee/dashboard?category=EMPLOYEE_MGMT&tab=Assets" }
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
        { path: "/hr/dashboard?tab=employee-performance", tab: "employee-performance", name: "Performance", icon: TrophyIcon },
        { path: "/tickets", tab: "all-tickets", name: "Ticket Management", icon: TicketIcon }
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
        { path: "/accountant/dashboard?module=overview&tab=overview", tab: "overview", name: "Dashboard", icon: HomeIcon },
        {
          name: "Salary & Payroll",
          path: "/accountant/dashboard?module=salary-payroll&tab=employee-salary-records",
          tab: "salary-payroll",
          icon: CalculatorIcon
        },
        {
          name: "Attendance",
          path: "/accountant/dashboard?module=attendance&tab=daily-attendance",
          tab: "attendance",
          icon: ClockIcon
        },
        {
          name: "Expense Management",
          path: "/accountant/dashboard?module=expense&tab=expense-claims",
          tab: "expense",
          icon: ReceiptPercentIcon
        },
        {
          name: "Inventory Management",
          path: "/accountant/dashboard?module=inventory&tab=items",
          tab: "inventory",
          icon: ArchiveBoxIcon
        },
        {
          name: "Asset Management",
          path: "/accountant/dashboard?module=assets&tab=asset-master",
          tab: "assets",
          icon: ComputerDesktopIcon
        },
        {
          name: "Financial Reports",
          path: "/accountant/dashboard?module=reports&tab=salary-reports",
          tab: "reports",
          icon: ChartBarIcon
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
        { path: "/receptionist/dashboard?tab=overview", tab: "overview", name: "Dashboard Overview", icon: HomeIcon },
        { path: "/receptionist/dashboard?tab=leads", tab: "leads", name: "Lead & Enquiry Management", icon: UserPlusIcon },
        { path: "/receptionist/dashboard?tab=meetings", tab: "meetings", name: "Meeting Management", icon: CalendarDaysIcon },
        { path: "/receptionist/dashboard?tab=mails", tab: "mails", name: "Mail Management", icon: InboxStackIcon },
        { path: "/receptionist/dashboard?tab=visitors", tab: "visitors", name: "Walk-in / Visitor Management", icon: UserGroupIcon },
        { path: "/receptionist/dashboard?tab=calls", tab: "calls", name: "Call Management", icon: PhoneArrowDownLeftIcon },
        { path: "/receptionist/dashboard?tab=hr-reports", tab: "hr-reports", name: "HR Reports", icon: ChartBarIcon },
        {
          name: "Employee Requests",
          categoryKey: "RECEPTION_REQUESTS",
          icon: DocumentCheckIcon,
          children: [
            { name: "Renewal Requests", tab: "requests-renewals", path: "/receptionist/dashboard?tab=requests-renewals" },
            { name: "Claim Requests", tab: "requests-claims", path: "/receptionist/dashboard?tab=requests-claims" },
            { name: "Ticket Management", tab: "requests-tickets", path: "/receptionist/dashboard?tab=requests-tickets" }
          ]
        },
        { path: "/receptionist/dashboard?tab=dept-updates", tab: "dept-updates", name: "Department-wise Updates", icon: BellIcon }
      ];
    }

    // 5. Role: Department Head / Manager / DepartmentHR OR on route /department-head
    if (
      location.pathname === "/department-head" ||
      location.pathname.startsWith("/department-head/") ||
      location.pathname.startsWith("/manager") ||
      roleLower === "departmenthead" ||
      roleLower === "department head" ||
      roleLower === "departmenthr" ||
      roleLower === "manager" ||
      roleLower === "hod"
    ) {
      return [
        { path: "/department-head/dashboard?module=dashboard&tab=overview", tab: "dashboard", name: "Dashboard", icon: HomeIcon },
        { path: "/department-head/dashboard?module=profile&tab=personal", tab: "profile", name: "My Profile", icon: UserCircleIcon },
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
        { path: "/tickets", tab: "tickets", name: "Ticket Management", icon: TicketIcon }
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

    return [];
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
    roleLower === "departmenthr" ||
    roleLower === "manager"
  );

  const getSidebarIconTheme = (item) => {
    const key = `${item?.name || ""} ${item?.categoryKey || ""}`.toLowerCase();
    if (key.includes("dashboard")) {
      return "bg-blue-50 text-blue-600 border border-blue-200/60 group-hover:bg-blue-100 group-hover:text-blue-700";
    }
    if (key.includes("profile")) {
      return "bg-violet-50 text-violet-600 border border-violet-200/60 group-hover:bg-violet-100 group-hover:text-violet-700";
    }
    if (key.includes("organization")) {
      return "bg-indigo-50 text-indigo-600 border border-indigo-200/60 group-hover:bg-indigo-100 group-hover:text-indigo-700";
    }
    if (key.includes("employee") || key.includes("visitor")) {
      return "bg-purple-50 text-purple-600 border border-purple-200/60 group-hover:bg-purple-100 group-hover:text-purple-700";
    }
    if (key.includes("attendance")) {
      return "bg-cyan-50 text-cyan-600 border border-cyan-200/60 group-hover:bg-cyan-100 group-hover:text-cyan-700";
    }
    if (key.includes("leave") || key.includes("appointment")) {
      return "bg-amber-50 text-amber-600 border border-amber-200/60 group-hover:bg-amber-100 group-hover:text-amber-700";
    }
    if (key.includes("payroll") || key.includes("salary") || key.includes("bank")) {
      return "bg-emerald-50 text-emerald-600 border border-emerald-200/60 group-hover:bg-emerald-100 group-hover:text-emerald-700";
    }
    if (key.includes("expense")) {
      return "bg-rose-50 text-rose-600 border border-rose-200/60 group-hover:bg-rose-100 group-hover:text-rose-700";
    }
    if (key.includes("exit")) {
      return "bg-orange-50 text-orange-600 border border-orange-200/60 group-hover:bg-orange-100 group-hover:text-orange-700";
    }
    if (key.includes("inventory") || key.includes("asset")) {
      return "bg-teal-50 text-teal-600 border border-teal-200/60 group-hover:bg-teal-100 group-hover:text-teal-700";
    }
    if (key.includes("ticket") || key.includes("helpdesk")) {
      return "bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-200/60 group-hover:bg-fuchsia-100 group-hover:text-fuchsia-700";
    }
    if (key.includes("performance") || key.includes("report") || key.includes("task")) {
      return "bg-sky-50 text-sky-600 border border-sky-200/60 group-hover:bg-sky-100 group-hover:text-sky-700";
    }
    return "bg-slate-100 text-slate-600 border border-slate-200/70 group-hover:bg-blue-50 group-hover:text-blue-600 group-hover:border-blue-200/70";
  };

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
        className={`smarthr-sidebar fixed left-0 top-0 h-screen bg-white text-[#4B5563] border-r border-[#EDEDED] z-50 lg:z-30 transition-all duration-300 ease-in-out flex flex-col ${
          isOpen
            ? "w-[82vw] max-w-[270px] lg:w-64 lg:max-w-none translate-x-0"
            : "w-[82vw] max-w-[270px] -translate-x-full lg:w-20 lg:max-w-none lg:translate-x-0"
        }`}
      >
        {/* 1. Header Brand Section with Logo, Title & Mobile Close Button */}
        <div
          className={`h-[60px] flex items-center border-b border-[#EDEDED] shrink-0 transition-all duration-300 ${
            isOpen ? "px-4 sm:px-5 justify-between" : "px-0 justify-center"
          }`}
        >
          <Link to="/" onClick={closeOnMobile} className="flex items-center gap-2.5 min-w-0">
            <img 
              src={technoLogo} 
              alt="HRMS" 
              className="h-7 w-7 object-contain shrink-0"
            />
            {isOpen && (
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-[17px] font-bold tracking-tight text-[#202C4B] whitespace-nowrap select-none">
                  Techno<span className="text-[#F26522]">HR</span>
                </span>
              </div>
            )}
          </Link>

          {/* Desktop Pin / Unpin Button */}
          {isOpen && (
            <button
              type="button"
              onClick={() => {
                const nextPinned = !isPinned;
                setIsPinned(nextPinned);
                if (!nextPinned && window.innerWidth >= 1024) {
                  setIsOpen(false);
                }
              }}
              className={`hidden lg:inline-flex items-center justify-center p-1.5 rounded-md border transition cursor-pointer ${
                isPinned
                  ? "bg-[#FEF1EB] text-[#F26522] border-[#FAD9C8] hover:bg-[#FDE4D7]"
                  : "bg-[#F8F9FA] text-slate-400 border-[#EDEDED] hover:text-[#202C4B] hover:bg-slate-100"
              }`}
              title={isPinned ? "Unpin sidebar (collapse)" : "Pin sidebar open"}
              aria-label={isPinned ? "Unpin sidebar" : "Pin sidebar"}
            >
              <PinIcon className="w-4 h-4" pinned={isPinned} />
            </button>
          )}

          {/* Mobile Close Button (X) - visible only on mobile screens when open */}
          {isOpen && (
            <button
              onClick={() => setIsOpen(false)}
              className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
              title="Close menu"
              aria-label="Close menu"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Company Dropdown / Badge */}
        {isOpen && (
          <div className="px-3 py-2 mx-3 mt-3 rounded-md bg-[#F8F9FA] border border-[#EDEDED] text-[#202C4B] flex items-center justify-between text-xs font-semibold shrink-0">
            <span className="truncate">{activeCompanyName || "Acme Corporation"}</span>
            <span className="text-slate-400 text-[10px]">▾</span>
          </div>
        )}

        {/* Section Label */}
        {isOpen && (
          <div className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#9CA3AF] shrink-0">
            MAIN MENU
          </div>
        )}

        {/* 2. Menu Navigation */}
        <nav className={`flex-1 px-2.5 pb-3 ${isOpen ? "space-y-0.5" : "space-y-1 pt-2"} overflow-y-auto max-h-[calc(100vh-8.5rem)] lg:max-h-[calc(100vh-7.5rem)] scrollbar-thin scrollbar-thumb-slate-200`}>
          {activeMenuItems.map((item) => {
            const Icon = item.icon;
            const iconTheme = getSidebarIconTheme(item);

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
                  const rawMod = searchParams.get("module");
                  const currentModule = rawMod || (!searchParams.get("tab") || currentTab === "overview" ? "overview" : "salary-payroll");
                  if (item.tab === "overview" || item.name === "Dashboard") {
                    active = isPathMatch && currentModule === "overview";
                  } else if (item.tab === "salary-payroll" || item.name === "Salary & Payroll") {
                    active = isPathMatch && currentModule === "salary-payroll";
                  } else if (item.tab === "attendance" || item.name === "Attendance") {
                    active = isPathMatch && currentModule === "attendance";
                  } else if (item.tab === "expense" || item.name === "Expense Management") {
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
                  : isPathMatch && !searchParams.get("tab") && (!searchParams.get("category") || searchParams.get("category") === "EMP_DASHBOARD"));
              }

              let activeThemeClass = "bg-[#F3F4F6] text-[#F26522] font-semibold rounded-[6px] border-l-[3px] border-[#F26522]";
              let inactiveClass = "text-[#4B5563] hover:text-[#F26522] hover:bg-[#F8F9FA] font-medium rounded-[6px]";

              return (
                <Link
                  key={item.name || item.path}
                  to={item.path}
                  onClick={closeOnMobile}
                  title={!isOpen ? item.name : undefined}
                  className={
                    isOpen
                      ? `w-full flex items-center justify-between gap-2.5 px-2.5 py-2 text-[13px] transition-all duration-150 group relative ${
                          active
                            ? activeThemeClass
                            : inactiveClass
                        }`
                      : `w-10 h-10 mx-auto flex items-center justify-center rounded-lg transition group ${
                          active
                            ? activeThemeClass
                            : "hover:bg-[#FFF5F0] text-slate-500 hover:text-[#F26522]"
                        }`
                  }
                >
                  {isOpen ? (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-all duration-200 ${
                            active
                              ? "bg-[#FEF1EB] text-[#F26522]"
                              : "text-[#6B7280] group-hover:text-[#F26522]"
                          }`}
                        >
                          <Icon className="w-[17px] h-[17px] stroke-[1.9]" />
                        </div>
                        <span className="whitespace-nowrap overflow-hidden transition-all duration-300 truncate">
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
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                        active
                          ? "bg-white/20 text-white shadow-xs ring-1 ring-white/30"
                          : `${iconTheme} group-hover:scale-105`
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px] stroke-[1.9]" />
                    </div>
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
                      ? `w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[6px] font-medium text-[13px] transition-all duration-150 group ${
                          isCategoryActive
                            ? "bg-[#F3F4F6] text-[#F26522] font-semibold border-l-[3px] border-[#F26522]"
                            : "text-[#4B5563] hover:bg-[#F8F9FA] hover:text-[#F26522]"
                        }`
                      : `w-10 h-10 mx-auto flex items-center justify-center rounded-[6px] transition group ${
                          isCategoryActive
                            ? "bg-[#FEF1EB] text-[#F26522]"
                            : "hover:bg-[#F8F9FA] text-[#6B7280] hover:text-[#F26522]"
                        }`
                  }
                >
                  {isOpen ? (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-all duration-200 ${
                            isCategoryActive
                              ? "bg-[#FEF1EB] text-[#F26522]"
                              : "text-[#6B7280] group-hover:text-[#F26522]"
                          }`}
                        >
                          <Icon className="w-[17px] h-[17px] stroke-[1.9]" />
                        </div>
                        <span className="whitespace-nowrap overflow-hidden transition-all duration-300 text-left truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className={`shrink-0 ml-1 ${isCategoryActive ? "text-[#F26522]" : "text-slate-400 group-hover:text-[#F26522]"}`}>
                        {isCategoryExpanded ? (
                          <ChevronDownIcon className="w-3.5 h-3.5 stroke-[2.2]" />
                        ) : (
                          <ChevronRightIcon className="w-3.5 h-3.5 stroke-[2.2]" />
                        )}
                      </span>
                    </>
                  ) : (
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                        isCategoryActive
                          ? "bg-white/20 text-white shadow-xs ring-1 ring-white/30"
                          : `${iconTheme} group-hover:scale-105`
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px] stroke-[1.9]" />
                    </div>
                  )}
                </button>

                {/* Sub-items list nested under expanded accordion */}
                {isCategoryExpanded && (
                  <div className="pl-2.5 pr-1 py-0.5 space-y-0.5 border-l-2 border-slate-100 ml-5">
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
                          className={`group flex items-center text-left px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all duration-150 ${
                            isChildActive
                              ? "text-[#F26522] bg-[#FFF5F0] font-semibold"
                              : "text-slate-600 hover:text-[#F26522] hover:bg-slate-50"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 mr-2 transition-colors ${
                            isChildActive ? "bg-[#F26522] ring-2 ring-[#F26522]/25" : "bg-slate-300 group-hover:bg-[#F26522]/60"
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



        {isElevatedAdmin && location.pathname === "/admin/dashboard" && (
          <div className="shrink-0 px-3 pb-3">
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("open-role-portals"));
                closeOnMobile();
              }}
              className={`w-full flex items-center ${isOpen ? "justify-center gap-2 px-4" : "justify-center px-2"} py-2.5 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-semibold shadow-sm transition cursor-pointer`}
              title="Role Portals"
              aria-label="Role Portals"
            >
              <ShieldCheckIcon className="w-4 h-4 shrink-0" />
              {isOpen && <span>Role Portals</span>}
            </button>
          </div>
        )}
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
