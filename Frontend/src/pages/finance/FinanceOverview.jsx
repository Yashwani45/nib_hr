import React, { useState, useEffect, useMemo } from "react";
import {
  BanknotesIcon,
  ClockIcon,
  ReceiptPercentIcon,
  ArchiveBoxIcon,
  ComputerDesktopIcon,
  ChartBarIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  CalculatorIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
  BoltIcon,
  CheckCircleIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  CubeIcon,
  Squares2X2Icon,
  DocumentTextIcon,
  ChevronDownIcon
} from "@heroicons/react/24/outline";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  LabelList,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from "recharts";
import { fetchFinanceEndpoint, formatDate, getTableData } from "../../services/hrApi";
import { useAuth } from "../../auth/AuthProvider";

const DONUT_COLORS = ["#1B84FF", "#AB47BC", "#03C95A", "#F26522", "#0C4B5E", "#FD3995"];

const DEPT_BADGE_THEMES = [
  "bg-blue-100 text-blue-600",
  "bg-indigo-100 text-indigo-600",
  "bg-emerald-100 text-emerald-600",
  "bg-amber-100 text-amber-600",
  "bg-purple-100 text-purple-600",
  "bg-cyan-100 text-cyan-600"
];

const formatINRCompact = (val) => {
  const num = Number(val || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return `₹${num.toLocaleString("en-IN")}`;
};

const formatYAxisLakh = (v) => {
  const num = Number(v || 0);
  if (num === 0) return "₹0";
  if (num >= 100000) return `₹${Math.round(num / 100000)}L`;
  if (num >= 1000) return `₹${Math.round(num / 1000)}K`;
  return `₹${num}`;
};

export default function FinanceOverview({ onNavigateModule }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState("All");
  const [selectedDept, setSelectedDept] = useState("All");
  const [periodFilter, setPeriodFilter] = useState("FY 2026-27");

  const activeCompany = user?.companyName || localStorage.getItem("selected_company_name") || "Company";

  const [branches, setBranches] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);
  const [batches, setBatches] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [invItems, setInvItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [assets, setAssets] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [salaryReport, setSalaryReport] = useState([]);
  const [attendanceReport, setAttendanceReport] = useState([]);
  const [expenseReport, setExpenseReport] = useState([]);
  const [inventoryReport, setInventoryReport] = useState([]);
  const [assetReport, setAssetReport] = useState([]);

  const loadDashboard = async (branchFilterVal = selectedBranch) => {
    try {
      setLoading(true);
      const bParams =
        branchFilterVal && branchFilterVal !== "All"
          ? { branch: branchFilterVal, branchName: branchFilterVal }
          : {};

      const [
        brRes,
        bRes,
        pRes,
        expRes,
        invRes,
        movRes,
        astRes,
        alcRes,
        rSalRes,
        rAttRes,
        rExpRes,
        rInvRes,
        rAstRes,
        empRes,
        deptRes
      ] = await Promise.allSettled([
        fetchFinanceEndpoint("branches"),
        fetchFinanceEndpoint("payroll-batches"),
        fetchFinanceEndpoint("payslip-records", bParams),
        fetchFinanceEndpoint("expenses", bParams),
        fetchFinanceEndpoint("inventory/items", bParams),
        fetchFinanceEndpoint("inventory/movements"),
        fetchFinanceEndpoint("assets", bParams),
        fetchFinanceEndpoint("assets/allocations", bParams),
        fetchFinanceEndpoint("reports/salary", bParams),
        fetchFinanceEndpoint("reports/attendance", bParams),
        fetchFinanceEndpoint("reports/expense", bParams),
        fetchFinanceEndpoint("reports/inventory", bParams),
        fetchFinanceEndpoint("reports/asset", bParams),
        getTableData("employees", true, "ALL").catch(() => []),
        getTableData("departments", true).catch(() => [])
      ]);

      if (brRes.status === "fulfilled" && Array.isArray(brRes.value?.data)) setBranches(brRes.value.data);
      if (bRes.status === "fulfilled" && Array.isArray(bRes.value?.data)) setBatches(bRes.value.data);
      if (pRes.status === "fulfilled" && Array.isArray(pRes.value?.data)) setPayslips(pRes.value.data);
      if (expRes.status === "fulfilled" && Array.isArray(expRes.value?.data)) setExpenses(expRes.value.data);
      if (invRes.status === "fulfilled" && Array.isArray(invRes.value?.data)) setInvItems(invRes.value.data);
      if (movRes.status === "fulfilled" && Array.isArray(movRes.value?.data)) setMovements(movRes.value.data);
      if (astRes.status === "fulfilled" && Array.isArray(astRes.value?.data)) setAssets(astRes.value.data);
      if (alcRes.status === "fulfilled" && Array.isArray(alcRes.value?.data)) setAllocations(alcRes.value.data);
      if (rSalRes.status === "fulfilled" && Array.isArray(rSalRes.value?.data)) setSalaryReport(rSalRes.value.data);
      if (rAttRes.status === "fulfilled" && Array.isArray(rAttRes.value?.data)) setAttendanceReport(rAttRes.value.data);
      if (rExpRes.status === "fulfilled" && Array.isArray(rExpRes.value?.data)) setExpenseReport(rExpRes.value.data);
      if (rInvRes.status === "fulfilled" && Array.isArray(rInvRes.value?.data)) setInventoryReport(rInvRes.value.data);
      if (rAstRes.status === "fulfilled" && Array.isArray(rAstRes.value?.data)) setAssetReport(rAstRes.value.data);
      if (empRes.status === "fulfilled") {
        const list = Array.isArray(empRes.value) ? empRes.value : (empRes.value?.data || []);
        setEmployees(list);
      }
      if (deptRes.status === "fulfilled") {
        const list = Array.isArray(deptRes.value) ? deptRes.value : (deptRes.value?.data || []);
        setDepartmentsList(list);
      }
    } catch (e) {
      console.error("Finance overview load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(selectedBranch);
  }, [selectedBranch]);

  const scopedEmployees = useMemo(() => {
    const activeOnly = employees.filter((e) => String(e.status || "Active").toLowerCase() !== "inactive");
    if (selectedBranch === "All") return activeOnly;
    const target = selectedBranch.toLowerCase().trim();
    const matchedBranch = branches.find((b) => String(b.branch_name || b.branchName || "").toLowerCase().trim() === target);
    return activeOnly.filter((e) => {
      const eBranch = String(e.branchName || e.branch || "").toLowerCase().trim();
      return eBranch === target || (matchedBranch && String(e.branch_id || e.branchId || "") === String(matchedBranch.id));
    });
  }, [employees, branches, selectedBranch]);

  // Unified Cross-Module Department Matrix
  const departmentOverview = useMemo(() => {
    const map = new Map();
    const ensure = (dept) => {
      const name = String(dept || "").trim() || "Company / Branch";
      if (!map.has(name)) {
        map.set(name, {
          department: name,
          staffCount: 0,
          payrollGross: 0,
          payrollDeductions: 0,
          payrollNet: 0,
          payslipCount: 0,
          attendanceRecords: 0,
          attendancePresent: 0,
          expenseAmount: 0,
          expenseClaims: 0,
          inventoryItems: 0,
          inventoryValue: 0,
          assetAllocations: 0
        });
      }
      return map.get(name);
    };

    departmentsList.forEach((deptRow) => {
      const dName = deptRow.deptName || deptRow.dept_name || deptRow.name;
      if (dName) ensure(dName);
    });

    scopedEmployees.forEach((emp) => {
      const deptName = String(emp.departmentName || emp.department || emp.deptName || "").trim() || "Company / Branch";
      const d = ensure(deptName);
      d.staffCount += 1;
    });

    salaryReport.forEach((r) => {
      const d = ensure(r.department);
      d.payrollGross += Number(r.total_gross_salary || 0);
      d.payrollDeductions += Number(r.total_deductions || 0);
      d.payrollNet += Number(r.total_net_payable || 0);
      d.payslipCount += Number(r.payslip_count || 0);
    });
    attendanceReport.forEach((r) => {
      const d = ensure(r.department);
      d.attendanceRecords += Number(r.total_records || 0);
      d.attendancePresent += Number(r.present_count || 0);
    });
    expenseReport.forEach((r) => {
      const d = ensure(r.department);
      d.expenseAmount += Number(r.total_amount || 0);
      d.expenseClaims += Number(r.claim_count || 0);
    });
    inventoryReport.forEach((r) => {
      const d = ensure(r.department);
      d.inventoryItems += Number(r.total_items || 0);
      d.inventoryValue += Number(r.total_value || 0);
    });
    assetReport.forEach((r) => {
      const d = ensure(r.department);
      d.assetAllocations += Number(r.total_allocations || 0);
    });

    return Array.from(map.values()).sort(
      (a, b) =>
        b.payrollNet + b.expenseAmount + b.inventoryValue + b.staffCount * 10 -
        (a.payrollNet + a.expenseAmount + a.inventoryValue + a.staffCount * 10)
    );
  }, [departmentsList, scopedEmployees, salaryReport, attendanceReport, expenseReport, inventoryReport, assetReport]);

  const departmentOptions = useMemo(
    () => ["All", ...departmentOverview.map((d) => d.department).sort()],
    [departmentOverview]
  );

  const filteredMatrix = useMemo(() => {
    if (selectedDept === "All") return departmentOverview;
    return departmentOverview.filter((d) => d.department === selectedDept);
  }, [departmentOverview, selectedDept]);

  // Top 4 KPI Metrics
  const payrollMetrics = useMemo(() => {
    if (selectedDept !== "All" || selectedBranch !== "All") {
      const net = filteredMatrix.reduce((s, d) => s + d.payrollNet, 0);
      const gross = filteredMatrix.reduce((s, d) => s + d.payrollGross, 0);
      const ded = filteredMatrix.reduce((s, d) => s + d.payrollDeductions, 0);
      const slips = filteredMatrix.reduce((s, d) => s + d.payslipCount, 0);
      const dedRate = gross > 0 ? ((ded / gross) * 100).toFixed(1) : "0.0";
      return { net, gross, ded, dedRate, slips };
    }
    const batchNet = batches.reduce((s, b) => s + Number(b.total_net_payable || 0), 0);
    const batchGross = batches.reduce((s, b) => s + Number(b.total_gross_salary || 0), 0);
    const batchDed = batches.reduce((s, b) => s + Number(b.total_deductions || 0), 0);
    const net = batchNet > 0 ? batchNet : filteredMatrix.reduce((s, d) => s + d.payrollNet, 0);
    const gross = batchGross > 0 ? batchGross : filteredMatrix.reduce((s, d) => s + d.payrollGross, 0);
    const ded = batchDed > 0 ? batchDed : filteredMatrix.reduce((s, d) => s + d.payrollDeductions, 0);
    const dedRate = gross > 0 ? ((ded / gross) * 100).toFixed(1) : "0.0";
    return { net, gross, ded, dedRate, slips: payslips.length };
  }, [selectedDept, selectedBranch, filteredMatrix, batches, payslips]);

  const expenseMetrics = useMemo(() => {
    const scoped =
      selectedDept === "All"
        ? expenses
        : expenses.filter((e) => (String(e.department || "").trim() || "General") === selectedDept);
    const total = scoped.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
    const pending = scoped.filter((e) => (e.status || "Pending").toLowerCase() === "pending").length;
    const approvedOrPaid = scoped.filter(
      (e) =>
        ["approved", "paid", "reimbursed"].includes(String(e.status || "").toLowerCase()) ||
        ["paid", "reimbursed"].includes(String(e.reimbursement_status || "").toLowerCase())
    ).length;
    const approvalRate = scoped.length > 0 ? Math.round((approvedOrPaid / scoped.length) * 100) : 0;
    return { total, count: scoped.length, pending, approvalRate };
  }, [expenses, selectedDept]);

  const attendanceMetrics = useMemo(() => {
    const total = filteredMatrix.reduce((s, r) => s + r.attendanceRecords, 0);
    const present = filteredMatrix.reduce((s, r) => s + r.attendancePresent, 0);
    const staffTotal =
      selectedDept === "All"
        ? scopedEmployees.length
        : scopedEmployees.filter(
            (e) => (String(e.departmentName || e.department || "").trim() || "Company / Branch") === selectedDept
          ).length;
    const pct = total > 0 ? Number(((present / total) * 100).toFixed(1)) : 0;
    return { total, present, staffTotal, pct };
  }, [filteredMatrix, scopedEmployees, selectedDept]);

  const assetInvMetrics = useMemo(() => {
    const invCount =
      selectedDept === "All"
        ? invItems.length
        : filteredMatrix.reduce((s, d) => s + d.inventoryItems, 0);
    const invVal = filteredMatrix.reduce((s, d) => s + d.inventoryValue, 0);
    const allocCount =
      selectedDept === "All"
        ? allocations.length
        : filteredMatrix.reduce((s, d) => s + d.assetAllocations, 0);
    return { invCount, invVal, totalAssets: assets.length, allocCount };
  }, [selectedDept, invItems, allocations, assets, filteredMatrix]);

  // Row 2 Chart 1: Monthly Payroll Trend
  const monthlyPayrollData = useMemo(() => {
    return [...batches]
      .reverse()
      .map((b) => ({
        month: String(b.payroll_month || b.batch_code || "Cycle").slice(0, 3),
        fullMonth: b.payroll_month || b.batch_code,
        Gross: Math.round(Number(b.total_gross_salary || 0)),
        NetPay: Math.round(Number(b.total_net_payable || 0)),
        Deductions: Math.round(Number(b.total_deductions || 0))
      }));
  }, [batches]);

  // Row 2 Chart 2: Department Expense Mix Donut
  const deptExpenseChartData = useMemo(() => {
    return departmentOverview
      .filter((d) => d.expenseAmount > 0)
      .map((d) => ({
        name: d.department,
        value: Math.round(d.expenseAmount),
        claims: d.expenseClaims
      }));
  }, [departmentOverview]);

  const totalChartExpense = useMemo(
    () => deptExpenseChartData.reduce((s, x) => s + x.value, 0),
    [deptExpenseChartData]
  );

  // Row 2 Chart 3: Department Payroll Cost BarChart
  const deptPayrollChartData = useMemo(() => {
    return filteredMatrix
      .filter((d) => d.payrollNet > 0 || d.payrollGross > 0)
      .map((d) => ({
        dept:
          d.department === "Information Technology"
            ? "IT"
            : d.department === "Human Resources"
            ? "HR"
            : d.department === "Sales & Marketing"
            ? "Sales"
            : d.department.length > 10
            ? d.department.slice(0, 9) + "…"
            : d.department,
        fullDept: d.department,
        NetPay: Math.round(d.payrollNet),
        Deductions: Math.round(d.payrollDeductions)
      }));
  }, [filteredMatrix]);

  // Row 3 Left: Capital Asset Breakdown BarChart
  const assetCategoryChartData = useMemo(() => {
    const map = new Map();
    const scopedRows =
      selectedDept === "All"
        ? assetReport
        : assetReport.filter((r) => (String(r.department || "").trim() || "General") === selectedDept);
    scopedRows.forEach((r) => {
      const cat = r.asset_category || r.assetCategory || "Other";
      map.set(cat, (map.get(cat) || 0) + Number(r.total_allocations || r.count || 0));
    });
    return Array.from(map.entries())
      .map(([category, count]) => ({
        shortCat: category.replace(" License", "").replace("Access Card", "Access"),
        category,
        count
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [assetReport, selectedDept]);

  // Row 3 Right: Live Feeds (real combined items across modules)
  const liveFeedItems = useMemo(() => {
    const feed = [];
    if (batches[0]) {
      feed.push({
        id: `batch-${batches[0].id}`,
        title: `Payroll ${batches[0].batch_code || batches[0].payroll_month}`,
        subtitle: `${batches[0].status || "Verified"} • ₹${Number(batches[0].total_net_payable || 0).toLocaleString("en-IN")}`,
        badge: batches[0].payroll_month?.slice(0, 3) || "Live",
        icon: CheckCircleIcon,
        theme: "bg-emerald-100 text-emerald-600",
        module: "salary-payroll",
        tab: "payroll-verification"
      });
    }
    if (expenses[0]) {
      feed.push({
        id: `exp-${expenses[0].id}`,
        title: `${expenses[0].claim_id || "Expense"} (${expenses[0].status || "Pending"})`,
        subtitle: `${expenses[0].employee_name || expenses[0].emp_name || "Staff"} • ${expenses[0].department || "General"}`,
        badge: `₹${parseFloat(expenses[0].amount || 0).toLocaleString("en-IN")}`,
        icon: DocumentTextIcon,
        theme: "bg-blue-100 text-blue-600",
        module: "expense",
        tab: "expense-claims"
      });
    }
    if (movements[0] || invItems[0]) {
      const m = movements[0];
      const it = invItems[0];
      feed.push({
        id: `inv-${m?.id || it?.id}`,
        title: m ? `Stock ${m.movement_type || "Log"}: ${m.item_name || "Inventory"}` : `Inventory: ${it.category || "IT Equipment"}`,
        subtitle: `${m?.location || it?.department || "Central Store"} (${invItems.length} SKUs)`,
        badge: `${m?.quantity || it?.quantity || invItems.length} pcs`,
        icon: CubeIcon,
        theme: "bg-purple-100 text-purple-600",
        module: "inventory",
        tab: "items"
      });
    }
    if (allocations[0]) {
      feed.push({
        id: `ast-${allocations[0].id}`,
        title: `Asset: ${allocations[0].assetName || allocations[0].asset_name || allocations[0].assetCategory || "Hardware"}`,
        subtitle: `${allocations[0].employee || "Staff"} (${allocations[0].department || "General"})`,
        badge: allocations[0].assetCategory || "Asset",
        icon: ComputerDesktopIcon,
        theme: "bg-amber-100 text-amber-600",
        module: "assets",
        tab: "allocation"
      });
    }
    if (feed.length === 0 && scopedEmployees.length > 0) {
      scopedEmployees.slice(0, 4).forEach((emp) => {
        const empName = emp.employeeName || emp.employee_name || [emp.firstName, emp.lastName].filter(Boolean).join(" ") || "Staff";
        const roleLabel = emp.designation || emp.role || "Employee";
        const deptLabel = emp.departmentName || emp.department || "Company";
        feed.push({
          id: `emp-${emp.id || empName}`,
          title: empName,
          subtitle: `${roleLabel} • ${deptLabel}`,
          badge: emp.branchName || emp.branch || "Active",
          icon: UserGroupIcon,
          theme: "bg-indigo-100 text-indigo-600",
          module: "salary-payroll",
          tab: "employee-salary-records"
        });
      });
    }
    return feed;
  }, [batches, expenses, movements, invItems, allocations, scopedEmployees]);

  // Row 4 Left: Quick Workspaces (6 pastel tiles)
  const quickWorkspaceTiles = [
    {
      title: "Salary & Payroll",
      module: "salary-payroll",
      tab: "employee-salary-records",
      icon: CalculatorIcon,
      bg: "from-blue-100/80 via-blue-50 to-sky-50 border-blue-200/70",
      iconBg: "bg-blue-600 text-white",
      arrow: "text-blue-600"
    },
    {
      title: "Attendance",
      module: "attendance",
      tab: "daily-attendance",
      icon: UserGroupIcon,
      bg: "from-emerald-100/75 via-emerald-50 to-teal-50 border-emerald-200/70",
      iconBg: "bg-emerald-600 text-white",
      arrow: "text-emerald-600"
    },
    {
      title: "Expense Management",
      module: "expense",
      tab: "expense-claims",
      icon: ReceiptPercentIcon,
      bg: "from-violet-100/75 via-purple-50 to-indigo-50 border-violet-200/70",
      iconBg: "bg-violet-600 text-white",
      arrow: "text-violet-600"
    },
    {
      title: "Inventory Management",
      module: "inventory",
      tab: "items",
      icon: ArchiveBoxIcon,
      bg: "from-amber-100/75 via-orange-50 to-yellow-50 border-amber-200/70",
      iconBg: "bg-amber-600 text-white",
      arrow: "text-amber-600"
    },
    {
      title: "Asset Management",
      module: "assets",
      tab: "asset-master",
      icon: ShieldCheckIcon,
      bg: "from-cyan-100/75 via-teal-50 to-sky-50 border-cyan-200/70",
      iconBg: "bg-teal-600 text-white",
      arrow: "text-teal-600"
    },
    {
      title: "Reports",
      module: "reports",
      tab: "salary-reports",
      icon: ChartBarIcon,
      bg: "from-indigo-100/75 via-blue-50 to-slate-50 border-indigo-200/70",
      iconBg: "bg-indigo-600 text-white",
      arrow: "text-indigo-600"
    }
  ];

  return (
    <div className="w-full space-y-2.5">
      {/* 1. TOP CENTERED DASHBOARD HEADER WITH LEFT & RIGHT CONTROLS */}
      <div className="bg-white/90 px-4 py-2.5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col xl:flex-row items-center justify-between gap-2.5">
        {/* Left: Branch & Department Selectors */}
        <div className="w-full xl:w-auto flex flex-wrap items-center gap-2 justify-start">
          <div className="relative flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-2xs hover:border-blue-300 transition">
            <BuildingOffice2Icon className="w-4 h-4 text-emerald-600 shrink-0" />
            <select
              value={selectedBranch}
              onChange={(e) => {
                setSelectedBranch(e.target.value);
                setSelectedDept("All");
              }}
              className="appearance-none bg-transparent text-xs font-bold text-slate-700 pr-5 focus:outline-hidden cursor-pointer max-w-[190px] truncate"
            >
              <option value="All">All Branches ({branches.length || 0})</option>
              {branches.map((b) => (
                <option key={b.id || b.branch_name} value={b.branch_name}>
                  {b.branch_name} ({b.headcount ?? 0})
                </option>
              ))}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2" />
          </div>

          <div className="relative flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 shadow-2xs hover:border-blue-300 transition">
            <Squares2X2Icon className="w-4 h-4 text-blue-600 shrink-0" />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="appearance-none bg-transparent text-xs font-bold text-slate-700 pr-5 focus:outline-hidden cursor-pointer max-w-[180px] truncate"
            >
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept === "All" ? "All Departments" : dept}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2" />
          </div>
        </div>

        {/* Center: Brand Title */}
        <div className="flex items-center gap-2.5 text-left">
          <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0">
            <ChartBarIcon className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div className="text-left">
            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
              Finance Analytical Dashboard
            </h1>
            <p className="text-[11px] text-slate-500 leading-tight">
              {activeCompany} • {selectedBranch === "All" ? `${branches.length || 0} Active Branches` : selectedBranch}
            </p>
          </div>
        </div>

        {/* Right: Period Filter + Refresh */}
        <div className="w-full xl:w-auto flex items-center justify-end gap-2">
          <div className="relative flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs">
            <CalendarDaysIcon className="w-4 h-4 text-slate-500 shrink-0" />
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="appearance-none bg-transparent text-xs font-bold text-slate-700 pr-4 focus:outline-hidden cursor-pointer"
            >
              <option value="FY 2026-27">FY 2026-27</option>
              <option value="Last 12 Months">Last 12 Months</option>
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2" />
          </div>

          <button
            onClick={() => loadDashboard(selectedBranch)}
            disabled={loading}
            title="Refresh Analytical Data"
            className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer shadow-2xs"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* 2. TOP 4 REFERENCE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* KPI 1: Net Payroll */}
        <div
          onClick={() => onNavigateModule?.("salary-payroll", "employee-salary-records")}
          className="bg-white border border-[#E5E7EB] rounded-[10px] p-4 shadow-[0_2px_6px_rgba(23,43,77,0.04)] cursor-pointer hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#2685FF]/40 transition flex flex-col justify-between space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#2685FF] text-white flex items-center justify-center shrink-0">
                <BanknotesIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#718096]">Net Payroll</div>
                <div className="text-xl font-bold text-[#172B4D] leading-tight">
                  ₹{Number(payrollMetrics.net || 0).toLocaleString("en-IN")}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00C875]/10 text-[#00C875] shrink-0">
              {batches.length} Cycles
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-[#718096] mb-1.5">
              <span>{payrollMetrics.slips} Payslips &nbsp;|&nbsp; {payrollMetrics.dedRate}% Deductions</span>
              <span className="text-[#123B5D] underline font-medium">View Details</span>
            </div>
            <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2685FF] rounded-full transition-all duration-500"
                style={{ width: `${payrollMetrics.slips > 0 ? Math.min(100, Math.max(15, 100 - Number(payrollMetrics.dedRate || 0))) : 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI 2: Expense Claims */}
        <div
          onClick={() => onNavigateModule?.("expense", "expense-claims")}
          className="bg-white border border-[#E5E7EB] rounded-[10px] p-4 shadow-[0_2px_6px_rgba(23,43,77,0.04)] cursor-pointer hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#00C875]/40 transition flex flex-col justify-between space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#00C875] text-white flex items-center justify-center shrink-0">
                <ReceiptPercentIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#718096]">Expense Claims</div>
                <div className="text-xl font-bold text-[#172B4D] leading-tight">
                  ₹{Number(expenseMetrics.total || 0).toLocaleString("en-IN")}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00C875]/10 text-[#00C875] shrink-0">
              {expenseMetrics.count} Claims
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-[#718096] mb-1.5">
              <span>{expenseMetrics.pending} Pending &nbsp;|&nbsp; {expenseMetrics.approvalRate}% Cleared</span>
              <span className="text-[#123B5D] underline font-medium">View Details</span>
            </div>
            <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#00C875] rounded-full transition-all duration-500"
                style={{ width: `${expenseMetrics.count > 0 ? expenseMetrics.approvalRate : 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI 3: Attendance Rate */}
        <div
          onClick={() => onNavigateModule?.("attendance", "daily-attendance")}
          className="bg-white border border-[#E5E7EB] rounded-[10px] p-4 shadow-[0_2px_6px_rgba(23,43,77,0.04)] cursor-pointer hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#A947C5]/40 transition flex flex-col justify-between space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#A947C5] text-white flex items-center justify-center shrink-0">
                <UserGroupIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#718096]">Attendance Rate</div>
                <div className="text-xl font-bold text-[#172B4D] leading-tight">
                  {attendanceMetrics.pct}%
                </div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00C875]/10 text-[#00C875] shrink-0">
              Verified
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-[#718096] mb-1.5">
              <span>
                {attendanceMetrics.total > 0
                  ? `Present: ${attendanceMetrics.present.toLocaleString("en-IN")} / ${attendanceMetrics.total.toLocaleString("en-IN")}`
                  : `Active Staff: ${attendanceMetrics.staffTotal.toLocaleString("en-IN")} Members`}
              </span>
              <span className="text-[#123B5D] underline font-medium">View Details</span>
            </div>
            <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#A947C5] rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, attendanceMetrics.pct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI 4: Assets & Stock */}
        <div
          onClick={() => onNavigateModule?.("assets", "asset-master")}
          className="bg-white border border-[#E5E7EB] rounded-[10px] p-4 shadow-[0_2px_6px_rgba(23,43,77,0.04)] cursor-pointer hover:shadow-[0_6px_16px_rgba(23,43,77,0.08)] hover:border-[#FF783E]/40 transition flex flex-col justify-between space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#FF783E] text-white flex items-center justify-center shrink-0">
                <CubeIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-medium text-[#718096]">Assets &amp; Stock</div>
                <div className="text-xl font-bold text-[#172B4D] leading-tight">
                  ₹{Number(assetInvMetrics.invVal || 0).toLocaleString("en-IN")}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FF783E]/12 text-[#FF783E] shrink-0">
              {assetInvMetrics.totalAssets} Assets
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] font-medium text-[#718096] mb-1.5">
              <span>{assetInvMetrics.invCount} SKUs &nbsp;|&nbsp; {assetInvMetrics.allocCount} Allocated</span>
              <span className="text-[#123B5D] underline font-medium">View Details</span>
            </div>
            <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FF783E] rounded-full transition-all duration-500"
                style={{
                  width: `${
                    assetInvMetrics.totalAssets > 0
                      ? Math.min(100, Math.round((assetInvMetrics.allocCount / assetInvMetrics.totalAssets) * 100))
                      : 0
                  }%`
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. ROW 2: 3 EQUAL CHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
        {/* CHART 1: Monthly Payroll Trend */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <ChartBarIcon className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-extrabold text-slate-900">Monthly Payroll Trend</h2>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border border-slate-200 text-slate-600 bg-slate-50">
              {periodFilter}
            </span>
          </div>

          <div className="flex items-center justify-center gap-3 text-[10px] font-semibold text-slate-600 mb-1">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-600" />Gross Pay</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Net Payable</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" />Deductions</span>
          </div>

          <div className="h-48 w-full">
            {monthlyPayrollData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No payroll cycle data.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyPayrollData} margin={{ top: 6, right: 10, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="mockGross" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="mockNet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="mockDed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={formatYAxisLakh} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, undefined]}
                    labelFormatter={(_, p) => p?.[0]?.payload?.fullMonth || ""}
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "11px" }}
                  />
                  <Area type="monotone" dataKey="Gross" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} fill="url(#mockGross)" />
                  <Area type="monotone" dataKey="NetPay" name="Net Payable" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} fill="url(#mockNet)" />
                  <Area type="monotone" dataKey="Deductions" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} fill="url(#mockDed)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* CHART 2: Department Expense Mix (Donut with centered Total + Right % Legend) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <ReceiptPercentIcon className="w-4 h-4 text-emerald-600" />
              <h2 className="text-xs font-extrabold text-slate-900">Department Expense Mix</h2>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border border-slate-200 text-slate-600 bg-slate-50">
              All Claims
            </span>
          </div>

          {deptExpenseChartData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              No department expense claims recorded.
            </div>
          ) : (
            <div className="grid grid-cols-12 items-center gap-1 flex-1 my-auto">
              <div className="col-span-6 h-48 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={deptExpenseChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {deptExpenseChartData.map((_, i) => (
                        <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, "Spend"]}
                      contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "11px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-sm font-black text-slate-900 font-mono leading-tight">
                    {formatINRCompact(totalChartExpense)}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">Total</span>
                </div>
              </div>

              <div className="col-span-6 space-y-1.5 pr-1">
                {deptExpenseChartData.map((item, idx) => {
                  const pct = totalChartExpense > 0 ? ((item.value / totalChartExpense) * 100).toFixed(1) : "0.0";
                  return (
                    <div
                      key={item.name}
                      onClick={() => setSelectedDept(selectedDept === item.name ? "All" : item.name)}
                      className="flex items-center justify-between text-[11px] py-0.5 px-1.5 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                        />
                        <span className="font-semibold text-slate-700 truncate">{item.name}</span>
                      </div>
                      <span className="font-mono font-bold text-slate-800 ml-1 shrink-0">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* CHART 3: Department Payroll Cost */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <CalculatorIcon className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-extrabold text-slate-900">Department Payroll Cost</h2>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg border border-slate-200 text-slate-600 bg-slate-50">
              {periodFilter}
            </span>
          </div>

          <div className="flex items-center justify-center gap-3 text-[10px] font-semibold text-slate-600 mb-1">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" />Net Payable</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-300" />Deductions</span>
          </div>

          <div className="h-48 w-full">
            {deptPayrollChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No department payroll figures.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptPayrollChartData} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="dept" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={formatYAxisLakh} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`₹${Number(val).toLocaleString("en-IN")}`, undefined]}
                    labelFormatter={(_, p) => p?.[0]?.payload?.fullDept || ""}
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "11px" }}
                  />
                  <Bar dataKey="NetPay" name="Net Payable" fill="#3b82f6" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="Deductions" fill="#c4b5fd" radius={[5, 5, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* 4. ROW 3: 3-6-3 GRID (CAPITAL ASSET BREAKDOWN | DEPARTMENT FINANCE MATRIX | LIVE FEEDS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* LEFT (3 cols): Capital Asset Breakdown with value labels above bars */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <ComputerDesktopIcon className="w-4 h-4 text-blue-600 shrink-0" />
              <h2 className="text-xs font-extrabold text-slate-900 truncate">Capital Asset Breakdown</h2>
            </div>
            <button
              onClick={() => onNavigateModule?.("assets", "asset-master")}
              className="text-[10px] font-bold px-2 py-0.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              All Assets
            </button>
          </div>

          <div className="h-52 w-full flex-1">
            {assetCategoryChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No asset categories recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assetCategoryChartData} margin={{ top: 18, right: 6, left: -20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="shortCat" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    formatter={(val) => [`${val} Units`, "Allocated"]}
                    labelFormatter={(_, p) => p?.[0]?.payload?.category || ""}
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e2e8f0", fontSize: "11px" }}
                  />
                  <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={28}>
                    <LabelList dataKey="count" position="top" style={{ fontSize: 10, fontWeight: 700, fill: "#334155" }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* CENTER (6 cols): Department Finance Matrix */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Squares2X2Icon className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-extrabold text-slate-900">Department Finance Matrix</h2>
            </div>
            <button
              onClick={() => onNavigateModule?.("reports", "salary-reports")}
              className="text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              View All →
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100 text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="py-2 px-3">Department</th>
                  <th className="py-2 px-3">Staff</th>
                  <th className="py-2 px-3">Payroll Net</th>
                  <th className="py-2 px-3">Attendance %</th>
                  <th className="py-2 px-3">Expense Spend</th>
                  <th className="py-2 px-3">Inventory/Assets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredMatrix.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">
                      No department data found.
                    </td>
                  </tr>
                ) : (
                  filteredMatrix.slice(0, 6).map((d, idx) => {
                    const attRate =
                      d.attendanceRecords > 0 ? ((d.attendancePresent / d.attendanceRecords) * 100).toFixed(1) : null;
                    return (
                      <tr
                        key={d.department}
                        onClick={() => setSelectedDept(selectedDept === d.department ? "All" : d.department)}
                        className="hover:bg-blue-50/30 transition cursor-pointer"
                      >
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                DEPT_BADGE_THEMES[idx % DEPT_BADGE_THEMES.length]
                              }`}
                            >
                              <BuildingOffice2Icon className="w-3.5 h-3.5" />
                            </span>
                            <span className="font-bold text-slate-800 truncate max-w-[140px]">{d.department}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-700">
                          {d.staffCount || 0}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">
                          {d.payrollNet > 0 ? `₹${d.payrollNet.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-2 px-3">
                          {attRate !== null ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-mono">
                              {attRate}%
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-800">
                          {d.expenseAmount > 0 ? `₹${d.expenseAmount.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-700">
                          {d.inventoryValue > 0
                            ? `₹${d.inventoryValue.toLocaleString("en-IN")}`
                            : d.assetAllocations > 0
                            ? `${d.assetAllocations} Assets`
                            : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* RIGHT (3 cols): Live Feeds */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3 flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
            <div className="flex items-center gap-1.5">
              <BoltIcon className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-extrabold text-slate-900">Live Feeds</h2>
            </div>
            <button
              onClick={() => onNavigateModule?.("expense", "expense-claims")}
              className="text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              View All →
            </button>
          </div>

          <div className="space-y-2 flex-1 flex flex-col justify-between">
            {liveFeedItems.length === 0 ? (
              <div className="text-center text-xs text-slate-400 py-8">No recent activity logged.</div>
            ) : (
              liveFeedItems.map((ev) => {
                const Icon = ev.icon;
                return (
                  <div
                    key={ev.id}
                    onClick={() => onNavigateModule?.(ev.module, ev.tab)}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50/70 hover:bg-blue-50/50 border border-slate-100 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${ev.theme}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-slate-800 truncate">{ev.title}</div>
                        <div className="text-[10px] text-slate-500 truncate">{ev.subtitle}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 shrink-0">{ev.badge}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 5. ROW 4: QUICK WORKSPACES (8 cols) + LATEST PAYROLL CYCLES (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Quick Workspaces 6 Tiles */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5">
          <div className="flex items-center gap-1.5 mb-2.5">
            <BoltIcon className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-extrabold text-slate-900">Quick Workspaces</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2">
            {quickWorkspaceTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.module}
                  onClick={() => onNavigateModule?.(tile.module, tile.tab)}
                  className={`bg-gradient-to-br ${tile.bg} border rounded-2xl p-3 text-left flex flex-col justify-between min-h-[104px] hover:shadow-md hover:-translate-y-0.5 transition cursor-pointer group`}
                >
                  <div className={`w-8 h-8 rounded-xl ${tile.iconBg} flex items-center justify-center shadow-xs`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-extrabold text-slate-800 leading-tight">{tile.title}</div>
                    <div className="flex justify-end mt-1.5">
                      <ArrowRightIcon className={`w-3.5 h-3.5 ${tile.arrow} group-hover:translate-x-0.5 transition`} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Latest Payroll Cycles */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <CalendarDaysIcon className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-extrabold text-slate-900">Latest Payroll Cycles</h2>
            </div>
            <button
              onClick={() => onNavigateModule?.("salary-payroll", "payroll-verification")}
              className="text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              View All →
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100 text-[10px] uppercase">
                <tr>
                  <th className="py-2 px-3">Cycle</th>
                  <th className="py-2 px-3">Month</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Processed On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {batches.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="p-4 text-center text-slate-400">
                      No payroll cycles found.
                    </td>
                  </tr>
                ) : (
                  batches.slice(0, 3).map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => onNavigateModule?.("salary-payroll", "payroll-verification")}
                      className="hover:bg-slate-50/70 cursor-pointer"
                    >
                      <td className="py-2 px-3 font-mono font-bold text-slate-900 text-[11px]">
                        {b.batch_code || b.id}
                      </td>
                      <td className="py-2 px-3 text-[11px] font-semibold text-slate-600">
                        {String(b.payroll_month || "").slice(0, 3)} {String(b.financial_year || "").slice(0, 4)}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            String(b.status || "").toLowerCase() === "paid"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-blue-50 text-blue-700 border-blue-200"
                          }`}
                        >
                          {b.status || "Verified"}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right text-[11px] text-slate-500 font-medium">
                        {formatDate(b.verified_at || b.approved_at || b.created_at) || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
