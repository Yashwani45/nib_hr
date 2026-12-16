import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BuildingStorefrontIcon,
  UserGroupIcon,
  UserPlusIcon,
  QrCodeIcon,
  CalendarDaysIcon,
  ClockIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ArrowDownTrayIcon,
  ExclamationTriangleIcon,
  PrinterIcon,
  EyeIcon,
  PencilSquareIcon,
  TrashIcon,
  MapPinIcon,
  ArrowRightIcon,
  ArrowRightOnRectangleIcon,
  CalendarIcon,
  ChartBarIcon,
  PresentationChartBarIcon,
  EnvelopeIcon,
  PhoneIcon,
  Cog6ToothIcon,
  UserIcon,
  BuildingOffice2Icon,
  BriefcaseIcon,
  IdentificationIcon,
  CameraIcon,
  SparklesIcon,
  CheckIcon,
  XMarkIcon,
  StarIcon,
  PlusIcon,
  BellIcon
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
  Cell,
  AreaChart,
  Area,
  CartesianGrid,
  Legend,
  LabelList
} from "recharts";
import { useAuth } from "../auth/AuthProvider";
import {
  ReceptionistLeadsTab,
  ReceptionistMeetingsTab,
  ReceptionistMailsTab,
  ReceptionistCallsTab,
  ReceptionistHrReportsTab,
  ReceptionistRequestsTab,
  ReceptionistDeptUpdatesTab
} from "./receptionist/ReceptionistModules";
import {
  apiFetch,
  fetchReceptionBranches,
  fetchReceptionOverview,
  fetchVisitors,
  lookupRepeatVisitor,
  registerVisitor,
  updateVisitor,
  deleteVisitor,
  cancelVisitor,
  updateMeetingStatus,
  checkInVisitor,
  checkOutVisitor,
  approveVisitor,
  rejectVisitor,
  generateVisitorPass,
  verifyVisitorPass,
  revokeVisitorPass,
  fetchVisitorPasses,
  fetchAppointments,
  createAppointment,
  rescheduleAppointment,
  cancelAppointment,
  confirmAppointment,
  markAppointmentNoShow,
  checkInAppointment,
  fetchEmergencyList,
  fetchDailyReceptionReports,
  fetchMonthlyReceptionReports,
  fetchVisitorAuditLogs,
  fetchReceptionDirectory,
  fetchVisits,
  fetchCurrentlyInsideVisits,
  fetchEligibleCheckinVisits,
  createVisit,
  checkInVisit,
  checkOutVisit,
  fetchVisitorById,
  fetchDepartmentReports,
  fetchEmployeeReports,
  fetchCategoryReports,
  fetchCheckinCheckoutReports,
  fetchPendingCheckoutReports,
  fetchAppointmentReports,
  fetchVisitorCategories,
  createVisitorCategory,
  updateVisitorCategory,
  deleteVisitorCategory,
  fetchVisitPurposes,
  createVisitPurpose,
  updateVisitPurpose,
  deleteVisitPurpose,
  fetchPassSettings,
  updatePassSettings,
  fetchNotificationSettings,
  updateNotificationSettings,
  formatDate
} from "../services/hrApi";

const COLORS = ["#F26522", "#03C95A", "#FFC107", "#FD3995", "#AB47BC", "#0C4B5E", "#E70D0D", "#1B84FF", "#202C4B"];

export default function ReceptionistDashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const urlView = searchParams.get("view");
  const [activeTab, setActiveTab] = useState(
    urlTab === "history" ? "visitors" : urlTab === "attendance" ? "checkin" : (urlTab || "overview")
  );
  const [visitorsSubView, setVisitorsSubView] = useState(urlTab === "history" || urlView === "history" ? "history" : "directory");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [dashboardSummary, setDashboardSummary] = useState(null);

  const loadDashboardSummary = useCallback(async () => {
    try {
      const res = await apiFetch("/api/reception/dashboard-summary");
      if (res?.success && res?.data) setDashboardSummary(res.data);
    } catch {}
  }, []);

  useEffect(() => {
    loadDashboardSummary();
  }, [loadDashboardSummary]);

  const handleModuleNotify = useCallback((msg, isError = false) => {
    if (isError) setErrorMsg(msg);
    else setSuccessMsg(msg);
  }, []);

  // Sync activeTab with URL param
  useEffect(() => {
    if (urlTab) {
      if (urlTab === "history") {
        setActiveTab("visitors");
        setVisitorsSubView("history");
      } else if (urlTab === "attendance") {
        setActiveTab("checkin");
      } else if (urlTab !== activeTab) {
        setActiveTab(urlTab);
      }
      setErrorMsg("");
      setSuccessMsg("");
    }
  }, [urlTab]);

  const handleTabChange = (tabKey, subView = null) => {
    if (tabKey === "history") {
      setActiveTab("visitors");
      setVisitorsSubView("history");
      setErrorMsg("");
      setSuccessMsg("");
      setSearchParams({ tab: "visitors", view: "history" });
      return;
    }
    setActiveTab(tabKey);
    if (subView) setVisitorsSubView(subView);
    setErrorMsg("");
    setSuccessMsg("");
    setSearchParams(tabKey === "visitors" && subView ? { tab: "visitors", view: subView } : { tab: tabKey });
  };

  // Interactive Calendar State
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);

  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedDate, setSelectedDate] = useState(null); // null = full month view, or "YYYY-MM-DD"
  const [calendarViewDate, setCalendarViewDate] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const calendarRef = useRef(null);

  // Close calendar popover on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target)) {
        setIsCalendarOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Display label for the calendar trigger button
  const displayCalendarLabel = useMemo(() => {
    if (selectedDate) {
      const parts = selectedDate.split("-");
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
      }
    }
    const [y, m] = selectedMonth.split("-");
    const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }, [selectedDate, selectedMonth]);

  // Calendar Day Grid Computation
  const calendarDays = useMemo(() => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const days = [];

    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const prevDate = new Date(year, month - 1, d);
      const dateStr = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ day: d, dateStr, isCurrentMonth: false, fullDate: prevDate });
    }

    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const currDate = new Date(year, month, d);
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ day: d, dateStr, isCurrentMonth: true, fullDate: currDate });
    }

    const targetLength = days.length <= 35 ? 35 : 42;
    const remaining = targetLength - days.length;
    for (let d = 1; d <= remaining; d++) {
      const nextDate = new Date(year, month + 1, d);
      const dateStr = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push({ day: d, dateStr, isCurrentMonth: false, fullDate: nextDate });
    }

    return days;
  }, [calendarViewDate]);

  const handlePrevMonth = () => {
    setCalendarViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCalendarViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleSelectWholeMonth = () => {
    const y = calendarViewDate.getFullYear();
    const m = String(calendarViewDate.getMonth() + 1).padStart(2, "0");
    setSelectedMonth(`${y}-${m}`);
    setSelectedDate(null);
    setIsCalendarOpen(false);
  };

  const handleSelectToday = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    const full = `${y}-${m}-${d}`;
    setSelectedMonth(`${y}-${m}`);
    setSelectedDate(full);
    setCalendarViewDate(new Date(y, today.getMonth(), 1));
    setIsCalendarOpen(false);
  };

  const handleDateClick = (cell) => {
    setSelectedDate(cell.dateStr);
    const [y, m] = cell.dateStr.split("-");
    setSelectedMonth(`${y}-${m}`);
    if (!cell.isCurrentMonth) {
      setCalendarViewDate(new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1));
    }
    setIsCalendarOpen(false);
  };

  const handleResetToCurrent = () => {
    const t = new Date();
    setSelectedMonth(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`);
    setSelectedDate(null);
    setCalendarViewDate(new Date(t.getFullYear(), t.getMonth(), 1));
    setIsCalendarOpen(false);
  };

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [visitorStatusFilter, setVisitorStatusFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [visitTypeFilter, setVisitTypeFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("ALL");
  const [dashboardSettings, setDashboardSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("hrms_reception_dashboard_settings");
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      defaultBranch: "ALL",
      defaultAnalyticsView: "daily",
      showKpis: true,
      showCharts: true,
      showOperations: true,
      showWorkspaces: true
    };
  });
  const [selectedBranch, setSelectedBranch] = useState(() => dashboardSettings.defaultBranch || "ALL");
  const [receptionBranches, setReceptionBranches] = useState([]);
  const [overviewAnalyticsView, setOverviewAnalyticsView] = useState(() => dashboardSettings.defaultAnalyticsView || "daily"); // "daily" | "weekly" | "monthly"
  const companyDisplayName = useMemo(() => {
    try {
      return localStorage.getItem("selected_company_name") || "NIB Insurance";
    } catch {
      return "NIB Insurance";
    }
  }, []);

  // Primary Data State
  const [overviewStats, setOverviewStats] = useState({
    metrics: {
      totalVisitorsToday: 0,
      todayVisitors: 0,
      currentlyInside: 0,
      checkedOutVisitors: 0,
      expectedVisitors: 0,
      upcomingAppointments: 0,
      pendingCheckOuts: 0,
      totalVisitorsThisMonth: 0,
      pendingApprovals: 0,
      cancelledVisits: 0,
      averageVisitDuration: 45
    },
    analytics: {
      daily: [],
      weekly: [],
      monthly: [],
      categories: [],
      departments: []
    },
    recentVisitors: [],
    currentlyInsideVisitors: [],
    todayMeetings: [],
    pendingApprovalsList: [],
    upcomingAppointments: []
  });

  const [visitors, setVisitors] = useState([]);
  const [visitsList, setVisitsList] = useState([]);
  const [insideVisits, setInsideVisits] = useState([]);
  const [eligibleCheckins, setEligibleCheckins] = useState([]);
  const [attendanceDateFilter, setAttendanceDateFilter] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [emergencyList, setEmergencyList] = useState({ totalHeadcount: 0, visitors: [] });

  // Settings State
  const [categoriesList, setCategoriesList] = useState([]);
  const [purposesList, setPurposesList] = useState([]);
  const [passConfig, setPassConfig] = useState({ auto_print_pass: 0, validity_hours: 8, badge_template: "Modern Blue", require_id_proof: 1 });
  const [notificationConfig, setNotificationConfig] = useState({ notify_host_on_checkin: 1, host_sms_enabled: 0, host_email_enabled: 1 });
  const [activeSettingsSubtab, setActiveSettingsSubtab] = useState("module-reports");
  const [settingsReportModule, setSettingsReportModule] = useState("visitors"); // "visitors" | "attendance" | "appointments"
  const [settingsReportFilter, setSettingsReportFilter] = useState("this_month");
  const [settingsReportsData, setSettingsReportsData] = useState({ visitors: [], attendance: [], appointments: [] });
  const [correctionSearch, setCorrectionSearch] = useState("");
  const [correctionStatusFilter, setCorrectionStatusFilter] = useState("ALL");
  const [editVisitorForm, setEditVisitorForm] = useState({});

  // Reports State
  const [activeReportSubtab, setActiveReportSubtab] = useState("daily");
  const [reportDateFilter, setReportDateFilter] = useState("all");
  const [reportMonth, setReportMonth] = useState(defaultMonth);
  const [reportData, setReportData] = useState([]);
  const [reportSummary, setReportSummary] = useState({});

  // Modals State
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCheckOutModal, setShowCheckOutModal] = useState(false);
  const [showPrintPassModal, setShowPrintPassModal] = useState(false);
  const [showScheduleAppointmentModal, setShowScheduleAppointmentModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [showCancelAppointmentModal, setShowCancelAppointmentModal] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [showStartVisitModal, setShowStartVisitModal] = useState(false);
  const [showVisitorHistoryModal, setShowVisitorHistoryModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showPurposeModal, setShowPurposeModal] = useState(false);

  // Selected Entities
  const [selectedVisitor, setSelectedVisitor] = useState(null);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [activePassBadge, setActivePassBadge] = useState(null);
  const [visitorHistoryProfile, setVisitorHistoryProfile] = useState(null);

  // Form inputs for modals
  const [exitRemarks, setExitRemarks] = useState("Normal departure via front desk");
  const [exitRating, setExitRating] = useState(5);
  const [cancelReason, setCancelReason] = useState("");
  const [rescheduleData, setRescheduleData] = useState({ date: "", time: "", notes: "" });

  // Repeat Visitor & Blacklist Alerts
  const [repeatVisitorAlert, setRepeatVisitorAlert] = useState(null);
  const [isBlacklistedAlert, setIsBlacklistedAlert] = useState(null);

  // Selected Host Information for Display
  const [selectedHostInfo, setSelectedHostInfo] = useState(null);

  // Registration Form State
  const initialVisitorForm = {
    // Section A: Personal Information
    visitor_name: "",
    mobile_number: "",
    alternate_mobile: "",
    email: "",
    gender: "Male",
    photo: "",
    // Section B: Company Information
    organization: "",
    visitor_category: "Guest",
    designation: "",
    // Section C: Contact Information
    country: "India",
    state: "",
    city: "",
    address: "",
    pincode: "",
    // Section D: Visit Information
    person_to_meet: "",
    host_employee_id: "",
    department: "",
    visit_purpose: "Business Meeting",
    meeting_description: "",
    expected_visit_date: new Date().toISOString().split("T")[0],
    expected_visit_time: "10:00",
    expected_duration: 60,
    remarks: "",
    // Section E: Identity Information
    id_type: "Aadhaar",
    id_number: "",
    vehicle_number: "",
    // Mode
    check_in_now: false
  };
  const [visitorForm, setVisitorForm] = useState(initialVisitorForm);

  // Appointment Form State
  const initialAppointmentForm = {
    visitor_name: "",
    mobile_number: "",
    email: "",
    company_name: "",
    person_to_meet: "",
    host_employee_id: "",
    department: "",
    appointment_date: new Date().toISOString().split("T")[0],
    start_time: "11:00",
    end_time: "12:00",
    meeting_purpose: "Business Consultation",
    description: "",
    remarks: ""
  };
  const [appointmentForm, setAppointmentForm] = useState(initialAppointmentForm);

  // Category Modal Form State
  const [categoryForm, setCategoryForm] = useState({ id: null, category_name: "", description: "", badge_color: "indigo", is_active: 1 });
  // Purpose Modal Form State
  const [purposeForm, setPurposeForm] = useState({ id: null, purpose_name: "", description: "", allowed_duration_minutes: 60, is_active: 1 });
  // Start New Visit Form State
  const [newVisitForm, setNewVisitForm] = useState({
    visitor_id: "",
    visitor_name: "",
    person_to_meet: "",
    host_employee_id: "",
    department: "",
    visit_purpose: "Business Meeting",
    meeting_description: "",
    expected_visit_date: new Date().toISOString().split("T")[0],
    expected_visit_time: "10:00",
    expected_duration: 60,
    remarks: "",
    vehicle_number: "",
    check_in_now: false
  });

  // Desk settings (persisted locally)
  const [deskSettings, setDeskSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("hrms_reception_desk_settings");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      terminalId: "DESK-TERM-01",
      deskLocation: "Main Lobby - Ground Floor",
      defaultBranch: "Headquarters",
      openingTime: "08:30",
      closingTime: "18:30",
      autoPrintPassOnCheckin: false
    };
  });

  const handleSaveDeskSettings = (e) => {
    e?.preventDefault?.();
    try {
      localStorage.setItem("hrms_reception_desk_settings", JSON.stringify(deskSettings));
      setSuccessMsg("Front desk preferences & terminal configuration saved successfully.");
    } catch (err) {
      setErrorMsg("Failed to save settings to local storage.");
    }
  };

  const handleSaveDashboardSettings = (e) => {
    e?.preventDefault?.();
    try {
      localStorage.setItem("hrms_reception_dashboard_settings", JSON.stringify(dashboardSettings));
      setSelectedBranch(dashboardSettings.defaultBranch || "ALL");
      setOverviewAnalyticsView(dashboardSettings.defaultAnalyticsView || "daily");
      setSuccessMsg("Reception dashboard configuration updated and applied.");
    } catch (err) {
      setErrorMsg("Failed to save dashboard configuration.");
    }
  };

  const openEditVisitorModal = (visitor) => {
    if (!visitor) return;
    setSelectedVisitor(visitor);
    setEditVisitorForm({
      visitor_name: visitor.visitor_name || "",
      mobile_number: visitor.mobile_number || "",
      email: visitor.email || "",
      organization: visitor.organization || "",
      visitor_category: visitor.visitor_category || "Guest",
      person_to_meet: visitor.person_to_meet || "",
      department: visitor.department || "",
      branch: visitor.branch || (selectedBranch !== "ALL" ? selectedBranch : (receptionBranches[0]?.branch_name || "")),
      purpose_of_visit: visitor.purpose_of_visit || "Business Meeting",
      visitor_status: visitor.visitor_status || "Expected",
      expected_duration: visitor.expected_duration || 60,
      remarks: visitor.remarks || ""
    });
    setShowEditModal(true);
  };

  const handleUpdateVisitorSubmit = async (e) => {
    e?.preventDefault?.();
    if (!selectedVisitor?.id) return;
    try {
      const res = await updateVisitor(selectedVisitor.id, editVisitorForm);
      if (res?.success) {
        setSuccessMsg(`Updated record for ${editVisitorForm.visitor_name || selectedVisitor.visitor_name}.`);
        setShowEditModal(false);
        setSelectedVisitor(null);
        await loadOverviewAndVisitors();
      } else {
        setErrorMsg(res?.message || "Failed to update visitor record.");
      }
    } catch (err) {
      setErrorMsg(err?.message || "Failed to update visitor record.");
    }
  };

  const handleSavePassSettings = async (e) => {
    e?.preventDefault?.();
    try {
      const res = await updatePassSettings(passConfig);
      if (res?.success) {
        setSuccessMsg("Pass & badge configuration updated successfully.");
      } else {
        setErrorMsg(res?.message || "Failed to update pass settings.");
      }
    } catch (err) {
      setErrorMsg("Failed to update pass settings.");
    }
  };

  const handleSaveNotificationSettings = async (e) => {
    e?.preventDefault?.();
    try {
      const res = await updateNotificationSettings(notificationConfig);
      if (res?.success) {
        setSuccessMsg("Notification protocols saved successfully.");
      } else {
        setErrorMsg(res?.message || "Failed to update notification settings.");
      }
    } catch (err) {
      setErrorMsg("Failed to update notification settings.");
    }
  };

  const handleDeleteCategory = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete visitor category "${name}"?`)) return;
    try {
      const res = await deleteVisitorCategory(id);
      if (res?.success) {
        setSuccessMsg("Category deleted successfully.");
        fetchVisitorCategories().then((r) => r?.success && setCategoriesList(r.data));
      } else {
        setErrorMsg(res?.message || "Failed to delete category.");
      }
    } catch (e) {
      setErrorMsg("Failed to delete category.");
    }
  };

  const handleDeletePurpose = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete visit purpose "${name}"?`)) return;
    try {
      const res = await deleteVisitPurpose(id);
      if (res?.success) {
        setSuccessMsg("Purpose deleted successfully.");
        fetchVisitPurposes().then((r) => r?.success && setPurposesList(r.data));
      } else {
        setErrorMsg(res?.message || "Failed to delete purpose.");
      }
    } catch (e) {
      setErrorMsg("Failed to delete purpose.");
    }
  };

  // Unique lists for filter dropdowns
  const uniqueDepartments = useMemo(() => {
    const set = new Set();
    directory.forEach((e) => e.department && set.add(e.department));
    visitors.forEach((v) => v.department && set.add(v.department));
    return Array.from(set).sort();
  }, [directory, visitors]);

  const uniqueCities = useMemo(() => {
    const set = new Set();
    visitors.forEach((v) => v.city && set.add(v.city));
    return Array.from(set).sort();
  }, [visitors]);

  // ==============================================================
  // DATA LOADING
  // ==============================================================
  const loadOverviewAndVisitors = useCallback(async () => {
    try {
      setRefreshing(true);
      setErrorMsg("");

      const ovParams = {};
      if (selectedDate) {
        ovParams.date = selectedDate;
      } else {
        ovParams.month = selectedMonth;
      }
      if (selectedBranch !== "ALL") ovParams.branch = selectedBranch;

      const visParams = {};
      if (visitorStatusFilter && visitorStatusFilter !== "ALL") visParams.status = visitorStatusFilter;
      if (departmentFilter && departmentFilter !== "ALL") visParams.department = departmentFilter;
      if (categoryFilter && categoryFilter !== "ALL") visParams.category = categoryFilter;
      if (visitTypeFilter && visitTypeFilter !== "ALL") visParams.visitType = visitTypeFilter;
      if (cityFilter && cityFilter !== "ALL") visParams.city = cityFilter;
      if (selectedDate) {
        visParams.date = selectedDate;
      }
      if (selectedBranch !== "ALL") {
        visParams.branch = selectedBranch;
      }

      const [ovRes, visRes, dirRes, catRes, purpRes, branchRes] = await Promise.allSettled([
        fetchReceptionOverview(ovParams),
        fetchVisitors(visParams),
        fetchReceptionDirectory(),
        fetchVisitorCategories(),
        fetchVisitPurposes(),
        fetchReceptionBranches()
      ]);

      if (ovRes.status === "fulfilled" && ovRes.value?.success) {
        setOverviewStats(ovRes.value.data);
      }
      if (branchRes.status === "fulfilled" && Array.isArray(branchRes.value?.data)) {
        setReceptionBranches(branchRes.value.data);
      }
      if (visRes.status === "fulfilled" && Array.isArray(visRes.value?.data)) {
        setVisitors(visRes.value.data);
      }
      if (dirRes.status === "fulfilled" && Array.isArray(dirRes.value?.data)) {
        setDirectory(dirRes.value.data);
      }
      if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.data)) {
        setCategoriesList(catRes.value.data);
      }
      if (purpRes.status === "fulfilled" && Array.isArray(purpRes.value?.data)) {
        setPurposesList(purpRes.value.data);
      }
    } catch (err) {
      console.error("Reception data fetch error:", err);
      setErrorMsg("Failed to synchronize front desk data with server.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, selectedMonth, visitorStatusFilter, departmentFilter, categoryFilter, visitTypeFilter, cityFilter, selectedBranch]);

  // Load auxiliary data when tab switches
  useEffect(() => {
    loadOverviewAndVisitors();

    if (activeTab === "appointments") {
      fetchAppointments().then((res) => res?.success && setAppointments(res.data)).catch(() => {});
    } else if (activeTab === "history" || activeTab === "visitors") {
      fetchVisits().then((res) => res?.success && setVisitsList(res.data)).catch(() => {});
    } else if (activeTab === "checkin") {
      fetchEligibleCheckinVisits().then((res) => res?.success && setEligibleCheckins(res.data)).catch(() => {});
      fetchVisits().then((res) => res?.success && setVisitsList(res.data)).catch(() => {});
    } else if (activeTab === "checkout") {
      fetchCurrentlyInsideVisits().then((res) => res?.success && setInsideVisits(res.data)).catch(() => {});
      fetchVisits().then((res) => res?.success && setVisitsList(res.data)).catch(() => {});
    } else if (activeTab === "reports") {
      loadReportData(activeReportSubtab, reportDateFilter);
    } else if (activeTab === "settings") {
      fetchPassSettings().then((res) => res?.success && setPassConfig(res.data)).catch(() => {});
      fetchNotificationSettings().then((res) => res?.success && setNotificationConfig(res.data)).catch(() => {});
      fetchAppointments().then((res) => res?.success && setAppointments(res.data)).catch(() => {});
      loadSettingsModuleReports(settingsReportFilter);
    }
  }, [activeTab, loadOverviewAndVisitors]);

  const loadSettingsModuleReports = async (dateFilter = "this_month") => {
    try {
      const params = { dateFilter };
      if (selectedBranch !== "ALL") params.branch = selectedBranch;
      const [visRep, attRep, apptRep] = await Promise.allSettled([
        fetchDailyReceptionReports(params),
        fetchCheckinCheckoutReports(params),
        fetchAppointmentReports(params)
      ]);
      const extractList = (res) => {
        if (res.status !== "fulfilled" || !res.value?.success) return [];
        const d = res.value.data;
        if (Array.isArray(d)) return d;
        return d?.records || d?.appointments || d?.recentAppointments || [];
      };
      setSettingsReportsData({
        visitors: extractList(visRep),
        attendance: extractList(attRep),
        appointments: extractList(apptRep)
      });
    } catch (e) {
      console.warn("Settings module reports fetch failed:", e.message);
    }
  };

  // Build Receptionist Reports directly from dashboard records (visitors, visits, appointments)
  const buildLocalReceptionReport = (subtab, dateFilter, customMonthVal, srcVisitors = [], srcVisits = [], srcAppointments = []) => {
    const mergedVisits = (() => {
      const base = Array.isArray(srcVisits) && srcVisits.length > 0 ? [...srcVisits] : [];
      const seenCodes = new Set(base.map((v) => String(v.visit_code || v.visitor_code || v.id || "").toLowerCase()));
      (Array.isArray(srcVisitors) ? srcVisitors : []).forEach((v) => {
        const key = String(v.visit_code || v.visitor_code || v.id || "").toLowerCase();
        if (!key || !seenCodes.has(key)) {
          base.push({
            id: v.id,
            visit_code: v.visit_code || v.visitor_code || `VIS-${v.id}`,
            visitor_name: v.visitor_name || "Visitor",
            mobile_number: v.mobile_number || v.phone || "—",
            company_name: v.company_name || v.organization || "—",
            person_to_meet: v.person_to_meet || "—",
            department: v.department || "General",
            visit_purpose: v.visit_purpose || v.purpose_of_visit || v.visit_type || "Meeting",
            visitor_category: v.visitor_category || "Guest",
            check_in_at: v.check_in_at || v.check_in_time || null,
            check_out_at: v.check_out_at || v.check_out_time || null,
            total_duration_minutes: v.total_duration_minutes || 0,
            visit_status: v.visit_status || v.visitor_status || "Registered",
            pass_number: v.pass_number || "—",
            branch_name: v.branch_name || v.branch || "",
            created_at: v.created_at
          });
        }
      });
      return base;
    })();

    const matchesBranch = (rec) => {
      if (selectedBranch === "ALL") return true;
      const b = String(rec.branch_name || rec.branch || "").toLowerCase();
      return !b || b === String(selectedBranch).toLowerCase();
    };

    const matchesDate = (rawDate) => {
      if (!dateFilter || dateFilter === "all") return true;
      if (!rawDate) return false;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return false;
      const now = new Date();
      const dStr = d.toISOString().split("T")[0];
      const todayStr = now.toISOString().split("T")[0];
      if (dateFilter === "today") return dStr === todayStr;
      if (dateFilter === "yesterday") {
        const y = new Date(now);
        y.setDate(y.getDate() - 1);
        return dStr === y.toISOString().split("T")[0];
      }
      if (dateFilter === "this_week") {
        const diffDays = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
        return diffDays >= -1 && diffDays <= 7;
      }
      if (dateFilter === "this_month") {
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      }
      if (dateFilter === "previous_month") {
        const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return d.getFullYear() === pm.getFullYear() && d.getMonth() === pm.getMonth();
      }
      if (dateFilter === "custom_month" && customMonthVal && String(customMonthVal).includes("-")) {
        const [yr, mo] = String(customMonthVal).split("-").map(Number);
        return d.getFullYear() === yr && d.getMonth() + 1 === mo;
      }
      return true;
    };

    const fmtDate = (val) => {
      if (!val) return "—";
      const d = new Date(val);
      return isNaN(d.getTime()) ? String(val) : d.toISOString().split("T")[0];
    };
    const fmtTime = (val) => {
      if (!val) return "—";
      const d = new Date(val);
      return isNaN(d.getTime()) ? String(val) : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    };

    const filteredVisits = mergedVisits.filter((v) => matchesBranch(v) && matchesDate(v.check_in_at || v.created_at));
    const filteredAppts = (Array.isArray(srcAppointments) ? srcAppointments : []).filter((a) => matchesBranch(a) && matchesDate(a.appointment_date || a.created_at));

    if (subtab === "daily" || subtab === "monthly") {
      return filteredVisits.map((v) => ({
        visit_code: v.visit_code || `VIS-${v.id}`,
        visitor_name: v.visitor_name || "Visitor",
        mobile_number: v.mobile_number || "—",
        company_name: v.company_name || "—",
        person_to_meet: v.person_to_meet || "—",
        department: v.department || "General",
        visit_purpose: v.visit_purpose || "—",
        visit_date: fmtDate(v.check_in_at || v.created_at),
        check_in_time: fmtTime(v.check_in_at),
        check_out_time: fmtTime(v.check_out_at),
        duration: v.total_duration_minutes > 0 ? `${v.total_duration_minutes} mins` : "—",
        status: v.visit_status || "Registered",
        pass_number: v.pass_number || "—"
      }));
    }

    if (subtab === "department") {
      const map = {};
      filteredVisits.forEach((v) => {
        const dept = v.department || "Administration";
        if (!map[dept]) map[dept] = { department_name: dept, total_visitors: 0, active_visitors: 0, completed_visits: 0 };
        map[dept].total_visitors += 1;
        const st = String(v.visit_status || "").toLowerCase();
        if (st === "inside" || st === "checked in") map[dept].active_visitors += 1;
        if (st === "checked out") map[dept].completed_visits += 1;
      });
      return Object.values(map).sort((a, b) => b.total_visitors - a.total_visitors);
    }

    if (subtab === "employee") {
      const map = {};
      filteredVisits.forEach((v) => {
        const emp = v.person_to_meet || "Unassigned";
        const dept = v.department || "General";
        const key = `${emp}__${dept}`;
        if (!map[key]) map[key] = { employee_name: emp, department: dept, total_visitors_received: 0, last_visit_date: "—" };
        map[key].total_visitors_received += 1;
        const dt = fmtDate(v.check_in_at || v.created_at);
        if (dt !== "—" && (map[key].last_visit_date === "—" || dt > map[key].last_visit_date)) {
          map[key].last_visit_date = dt;
        }
      });
      return Object.values(map).sort((a, b) => b.total_visitors_received - a.total_visitors_received);
    }

    if (subtab === "category") {
      const map = {};
      filteredVisits.forEach((v) => {
        const cat = v.visitor_category || "Guest";
        if (!map[cat]) map[cat] = { category_name: cat, total_count: 0, inside_count: 0, completed_count: 0 };
        map[cat].total_count += 1;
        const st = String(v.visit_status || "").toLowerCase();
        if (st === "inside" || st === "checked in") map[cat].inside_count += 1;
        if (st === "checked out") map[cat].completed_count += 1;
      });
      return Object.values(map).sort((a, b) => b.total_count - a.total_count);
    }

    if (subtab === "checkin-checkout") {
      return filteredVisits
        .filter((v) => v.check_in_at || ["inside", "checked in", "checked out"].includes(String(v.visit_status || "").toLowerCase()))
        .map((v) => ({
          visit_code: v.visit_code || `VIS-${v.id}`,
          visitor_name: v.visitor_name || "Visitor",
          company_name: v.company_name || "—",
          person_to_meet: v.person_to_meet || "—",
          department: v.department || "General",
          check_in_time: `${fmtDate(v.check_in_at || v.created_at)} ${fmtTime(v.check_in_at)}`,
          check_out_time: v.check_out_at ? `${fmtDate(v.check_out_at)} ${fmtTime(v.check_out_at)}` : "—",
          duration: v.total_duration_minutes > 0 ? `${v.total_duration_minutes} mins` : "—",
          visit_status: v.visit_status || "Inside",
          pass_number: v.pass_number || "—"
        }));
    }

    if (subtab === "pending-checkout") {
      return filteredVisits
        .filter((v) => ["inside", "checked in"].includes(String(v.visit_status || "").toLowerCase()) && !v.check_out_at)
        .map((v) => ({
          visit_code: v.visit_code || `VIS-${v.id}`,
          visitor_name: v.visitor_name || "Visitor",
          mobile_number: v.mobile_number || "—",
          company_name: v.company_name || "—",
          person_to_meet: v.person_to_meet || "—",
          department: v.department || "General",
          check_in_at: `${fmtDate(v.check_in_at || v.created_at)} ${fmtTime(v.check_in_at)}`,
          pass_number: v.pass_number || "—",
          status: v.visit_status || "Inside"
        }));
    }

    if (subtab === "appointments") {
      return filteredAppts.map((a) => ({
        appointment_code: a.appointment_code || `APT-${a.id}`,
        visitor_name: a.visitor_name || "Visitor",
        mobile_number: a.mobile_number || "—",
        company_name: a.company_name || a.organization || "—",
        person_to_meet: a.person_to_meet || a.host_employee_name || "—",
        department: a.department || "General",
        appointment_date: fmtDate(a.appointment_date),
        appointment_time: a.appointment_time || "—",
        purpose: a.purpose || a.visit_purpose || "—",
        status: a.status || "Scheduled"
      }));
    }

    return [];
  };

  // Load Reports Helper
  const loadReportData = async (subtab, dateFilter, customMonthVal = null) => {
    const activeMonth = customMonthVal || (dateFilter === "custom_month" ? reportMonth : null);
    let currentVisitors = visitors;
    let currentVisits = visitsList;
    let currentAppts = appointments;

    try {
      if (currentVisits.length === 0) {
        const vRes = await fetchVisits().catch(() => null);
        if (vRes?.success && Array.isArray(vRes.data)) {
          currentVisits = vRes.data;
          setVisitsList(vRes.data);
        }
      }
      if (subtab === "appointments" && currentAppts.length === 0) {
        const aRes = await fetchAppointments().catch(() => null);
        if (aRes?.success && Array.isArray(aRes.data)) {
          currentAppts = aRes.data;
          setAppointments(aRes.data);
        }
      }

      if (dateFilter && dateFilter !== "all") {
        const params = { dateFilter };
        if (selectedBranch !== "ALL") params.branch = selectedBranch;
        if (activeMonth) {
          params.customMonth = activeMonth;
          params.month = activeMonth;
        }
        let res;
        if (subtab === "daily") res = await fetchDailyReceptionReports(params);
        else if (subtab === "monthly") res = await fetchMonthlyReceptionReports(params);
        else if (subtab === "department") res = await fetchDepartmentReports(params);
        else if (subtab === "employee") res = await fetchEmployeeReports(params);
        else if (subtab === "category") res = await fetchCategoryReports(params);
        else if (subtab === "checkin-checkout") res = await fetchCheckinCheckoutReports(params);
        else if (subtab === "pending-checkout") res = await fetchPendingCheckoutReports(params);
        else if (subtab === "appointments") res = await fetchAppointmentReports(params);

        if (res?.success) {
          const list = Array.isArray(res.data)
            ? res.data
            : (res.data?.records || res.data?.appointments || res.data?.recentAppointments || res.data?.departmentBreakdown || []);
          if (list.length > 0) {
            setReportData(list);
            setReportSummary(res.data?.summary || res.data?.metrics || {});
            return;
          }
        }
      }
    } catch (e) {
      console.warn("Report fetch failed, using dashboard data:", e.message);
    }

    const localList = buildLocalReceptionReport(subtab, dateFilter, activeMonth, currentVisitors, currentVisits, currentAppts);
    setReportData(localList);
    setReportSummary({});
  };

  // Repeat Visitor Lookup via Mobile Number
  const handleMobileLookup = async (mobile) => {
    if (!mobile || mobile.trim().length < 10) return;
    try {
      const res = await lookupRepeatVisitor(mobile.trim());
      if (res?.success && res.data?.found) {
        const { profile, totalVisits, isBlacklisted, blacklistReason } = res.data;
        if (isBlacklisted) {
          setIsBlacklistedAlert(blacklistReason || "Restricted entry by administration");
          setRepeatVisitorAlert(null);
        } else {
          setIsBlacklistedAlert(null);
          setRepeatVisitorAlert(`Repeat visitor identified! Visited ${totalVisits} time(s) previously. Details auto-populated.`);
          setVisitorForm((prev) => ({
            ...prev,
            visitor_name: profile.visitor_name || prev.visitor_name,
            alternate_mobile: profile.alternate_mobile || prev.alternate_mobile,
            email: profile.email || prev.email,
            gender: profile.gender || prev.gender,
            organization: profile.organization || prev.organization,
            visitor_category: profile.visitor_category || prev.visitor_category,
            designation: profile.designation || prev.designation,
            photo: profile.photo || prev.photo,
            id_type: profile.id_type || prev.id_type,
            id_number: profile.id_number || prev.id_number,
            country: profile.country || prev.country,
            state: profile.state || prev.state,
            city: profile.city || prev.city,
            address: profile.address || prev.address,
            pincode: profile.pincode || prev.pincode,
            department: profile.default_department || prev.department,
            person_to_meet: profile.last_person_met || prev.person_to_meet,
            vehicle_number: profile.vehicle_number || prev.vehicle_number
          }));
        }
      } else {
        setRepeatVisitorAlert(null);
        setIsBlacklistedAlert(null);
      }
    } catch (err) {
      console.warn("Mobile lookup error:", err.message);
    }
  };

  // Person to Meet selection handler in Registration Form
  const handleHostEmployeeSelect = (selName) => {
    const emp = directory.find(
      (item) =>
        `${item.firstName || ""} ${item.lastName || ""}`.trim() === selName ||
        item.employee_name === selName ||
        `${item.first_name || ""} ${item.last_name || ""}`.trim() === selName
    );

    if (emp) {
      setSelectedHostInfo({
        name: selName,
        id: emp.id || emp.employeeCode || emp.employee_id || "EMP-000",
        department: emp.department || "General",
        designation: emp.designation || "Staff",
        email: emp.email || "staff@nib.com",
        phone: emp.phone || emp.mobileNumber || "—"
      });
      setVisitorForm((prev) => ({
        ...prev,
        person_to_meet: selName,
        host_employee_id: emp.id || emp.employeeCode || "",
        department: emp.department || prev.department
      }));
    } else {
      setSelectedHostInfo(null);
      setVisitorForm((prev) => ({
        ...prev,
        person_to_meet: selName
      }));
    }
  };

  // Register Visitor Action (All fields stored in database)
  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (isBlacklistedAlert) {
      setErrorMsg(`Cannot register visitor: This individual is blacklisted (${isBlacklistedAlert}).`);
      return;
    }

    try {
      const res = await registerVisitor(visitorForm);
      if (res?.success) {
        const created = res.data;

        if (visitorForm.check_in_now) {
          setActivePassBadge({
            passNumber: created.pass_number,
            visitorName: created.visitor_name,
            organization: visitorForm.organization,
            personToMeet: visitorForm.person_to_meet,
            department: visitorForm.department,
            branch: created.branch || "Headquarters",
            visitDate: new Date().toISOString().split("T")[0],
            entryTime: new Date().toLocaleTimeString(),
            qrCodeDataUrl: created.qrCodeDataUrl,
            photo: visitorForm.photo
          });
          setShowPrintPassModal(true);
        }

        setVisitorForm(initialVisitorForm);
        setSelectedHostInfo(null);
        setRepeatVisitorAlert(null);
        setIsBlacklistedAlert(null);
        await loadOverviewAndVisitors();
        fetchVisits().then((r) => r?.success && setVisitsList(r.data)).catch(() => {});
        handleTabChange("visitors");
      } else {
        setErrorMsg(res?.message || "Registration failed.");
      }
    } catch (err) {
      setErrorMsg(err?.message || "Failed to submit visitor registration.");
    }
  };

  // Check In Visitor Action
  const handleCheckIn = async (item) => {
    try {
      setErrorMsg("");
      const isVisit = !!item.visit_code;
      const res = isVisit ? await checkInVisit(item.id) : await checkInVisitor(item.id);
      if (res?.success) {
        setSuccessMsg("Visitor checked in successfully. Pass badge generated.");
        setActivePassBadge({
          passNumber: res.data.pass_number,
          visitorName: item.visitor_name,
          organization: item.organization || item.company_name || "Guest",
          personToMeet: item.person_to_meet,
          department: item.department,
          branch: item.branch || "Main Branch",
          visitDate: new Date().toISOString().split("T")[0],
          entryTime: new Date().toLocaleTimeString(),
          qrCodeDataUrl: res.data.qrCodeDataUrl,
          photo: item.photo || item.visitor_photo
        });
        if (deskSettings.autoPrintPassOnCheckin) {
          setShowPrintPassModal(true);
        }
        loadOverviewAndVisitors();
        if (activeTab === "checkin") {
          fetchEligibleCheckinVisits().then((r) => r?.success && setEligibleCheckins(r.data));
          fetchVisits().then((r) => r?.success && setVisitsList(r.data));
        }
      } else {
        setErrorMsg(res?.message || "Failed to check in visitor.");
      }
    } catch (err) {
      setErrorMsg(err?.message || "Check-in failed.");
    }
  };

  // Check Out Visitor Action
  const handleCheckOutSubmit = async (e) => {
    e?.preventDefault?.();
    if (!selectedVisitor && !selectedVisit) return;
    try {
      setErrorMsg("");
      const targetId = selectedVisit?.id || selectedVisitor?.id;
      const isVisit = !!selectedVisit?.visit_code;

      const payload = {
        remarks: exitRemarks,
        visitor_feedback: exitRating
      };

      const res = isVisit ? await checkOutVisit(targetId, payload) : await checkOutVisitor(targetId, payload);
      if (res?.success) {
        setSuccessMsg(`Visitor checked out successfully. Duration: ${res.data?.total_duration_minutes || res.data?.visit_duration_minutes || 0} minutes.`);
        setShowCheckOutModal(false);
        setSelectedVisitor(null);
        setSelectedVisit(null);
        setExitRemarks("Normal departure via front desk");
        setExitRating(5);
        loadOverviewAndVisitors();
        if (activeTab === "checkout") {
          fetchCurrentlyInsideVisits().then((r) => r?.success && setInsideVisits(r.data));
          fetchVisits().then((r) => r?.success && setVisitsList(r.data));
        }
      } else {
        setErrorMsg(res?.message || "Failed to check out visitor.");
      }
    } catch (err) {
      setErrorMsg(err?.message || "Check-out failed.");
    }
  };

  // Delete Visitor Record Action
  const handleDeleteVisitor = async (id) => {
    if (!window.confirm("Are you sure you want to delete this visitor profile and associated visits?")) return;
    try {
      const res = await deleteVisitor(id);
      if (res?.success) {
        setSuccessMsg("Visitor record deleted successfully.");
        loadOverviewAndVisitors();
      } else {
        setErrorMsg(res?.message || "Failed to delete visitor.");
      }
    } catch (e) {
      setErrorMsg(e?.message || "Delete failed.");
    }
  };

  // Start New Visit for Existing Visitor
  const handleStartNewVisitSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await createVisit(newVisitForm);
      if (res?.success) {
        setSuccessMsg(`New visit created successfully! (Code: ${res.data?.visit_code})`);
        setShowStartVisitModal(false);
        loadOverviewAndVisitors();
        if (newVisitForm.check_in_now) {
          handleTabChange("checkout");
        } else {
          handleTabChange("history");
        }
      } else {
        setErrorMsg(res?.message || "Failed to create new visit.");
      }
    } catch (e) {
      setErrorMsg(e?.message || "Failed to create new visit.");
    }
  };

  // View Complete Visitor History
  const handleViewVisitorHistory = async (visitor) => {
    try {
      const res = await fetchVisitorById(visitor.id);
      if (res?.success) {
        setVisitorHistoryProfile(res.data);
        setShowVisitorHistoryModal(true);
      }
    } catch (e) {
      setErrorMsg("Failed to load visitor history.");
    }
  };

  // Appointment Actions
  const handleConfirmAppointment = async (id) => {
    try {
      const res = await confirmAppointment(id);
      if (res?.success) {
        setSuccessMsg("Appointment confirmed successfully.");
        fetchAppointments().then((r) => r?.success && setAppointments(r.data));
      }
    } catch (e) {
      setErrorMsg(e?.message || "Confirmation failed.");
    }
  };

  const handleMarkNoShow = async (id) => {
    try {
      const res = await markAppointmentNoShow(id);
      if (res?.success) {
        setSuccessMsg("Appointment marked as No Show.");
        fetchAppointments().then((r) => r?.success && setAppointments(r.data));
      }
    } catch (e) {
      setErrorMsg(e?.message || "Update failed.");
    }
  };

  const handleAppointmentCheckIn = async (appointment) => {
    try {
      const res = await checkInAppointment(appointment.id);
      if (res?.success) {
        setSuccessMsg(`Visitor checked in for appointment! Visit Code: ${res.data?.visit_code}`);
        fetchAppointments().then((r) => r?.success && setAppointments(r.data));
        loadOverviewAndVisitors();
        handleTabChange("checkout");
      }
    } catch (e) {
      setErrorMsg(e?.message || "Appointment check-in failed.");
    }
  };

  // Export CSV Helper
  const exportToCSV = (data, filename) => {
    if (!data || data.length === 0) {
      alert("No data available to export.");
      return;
    }
    const headers = Object.keys(data[0]).filter((k) => !["photo", "visitor_photo", "qrCodeDataUrl"].includes(k));
    const csvRows = [];
    csvRows.push(headers.join(","));
    for (const row of data) {
      const values = headers.map((header) => {
        const val = row[header];
        const escaped = ("" + (val ?? "")).replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(","));
    }
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.setAttribute("hidden", "");
    a.setAttribute("href", url);
    a.setAttribute("download", `${filename}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Print helper
  const handlePrint = () => {
    window.print();
  };

  // Filtered Visitors
  const filteredVisitors = useMemo(() => {
    return visitors.filter((v) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matches =
          (v.visitor_name && v.visitor_name.toLowerCase().includes(q)) ||
          (v.visitor_code && v.visitor_code.toLowerCase().includes(q)) ||
          (v.mobile_number && v.mobile_number.includes(q)) ||
          (v.organization && v.organization.toLowerCase().includes(q)) ||
          (v.person_to_meet && v.person_to_meet.toLowerCase().includes(q)) ||
          (v.department && v.department.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [visitors, searchQuery]);

  return (
    <div className="space-y-3 w-full pb-6 overflow-visible">
      {/* ============================================================== */}
      {/* 1. COMPACT ANALYTICAL HEADER, BRANCH & CALENDAR FILTER */}
      {/* ============================================================== */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl px-4 py-3 border border-slate-200/80 shadow-xs overflow-visible">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {/* Branch Selector */}
          <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
            <BuildingOffice2Icon className="w-4 h-4 text-indigo-600 flex-shrink-0" />
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              aria-label="Filter by Branch"
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer pr-1"
            >
              <option value="ALL">All Branches ({receptionBranches.length || 0})</option>
              {receptionBranches.map((b) => (
                <option key={b.id || b.branch_name} value={b.branch_name}>
                  {b.branch_name} ({b.visitor_count ?? 0})
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shadow-xs">
                <PresentationChartBarIcon className="w-4 h-4" />
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-tight whitespace-nowrap">
                {activeTab === "overview" && "Receptionist Dashboard Overview"}
                {activeTab === "leads" && "Lead & Enquiry Management"}
                {activeTab === "meetings" && "Meeting Management"}
                {activeTab === "mails" && "Mail Management"}
                {activeTab === "calls" && "Call Management"}
                {activeTab === "hr-reports" && "HR Reports"}
                {activeTab === "requests-renewals" && "Employee Requests — Renewals"}
                {activeTab === "requests-claims" && "Employee Requests — Claims"}
                {activeTab === "requests-tickets" && "Employee Requests — Tickets"}
                {activeTab === "dept-updates" && "Department-wise Updates"}
                {activeTab === "register" && "New Visitor Registration"}
                {(activeTab === "visitors" || activeTab === "history") && (visitorsSubView === "history" ? "Walk-in / Visitor History" : "Walk-in / Visitor Management")}
                {activeTab === "checkin" && "Visitor Check-In"}
                {activeTab === "checkout" && "Visitor Check-Out"}
                {activeTab === "appointments" && "Appointments"}
                {activeTab === "reports" && "Reports"}
                {activeTab === "settings" && "Settings"}
              </h1>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 whitespace-normal">
              <span className="font-semibold text-slate-700">{companyDisplayName}</span>
              {" • "}
              {selectedBranch === "ALL" ? `${receptionBranches.length || 0} Active Branches` : selectedBranch}
              {" • "}
              {displayCalendarLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Interactive Calendar Popover Filter */}
          <div className="relative" ref={calendarRef}>
            <button
              type="button"
              onClick={() => setIsCalendarOpen(!isCalendarOpen)}
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-xs px-3.5 py-2 rounded-xl shadow-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
            >
              <CalendarDaysIcon className="w-4 h-4 text-indigo-600" />
              <span>{displayCalendarLabel}</span>
              <ChevronDownIcon className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isCalendarOpen ? "rotate-180" : ""}`} />
            </button>

            {isCalendarOpen && (
              <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 z-50 animate-in fade-in zoom-in-95 duration-100">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <button type="button" onClick={handlePrevMonth} className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer">
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                  <div className="text-center font-bold text-slate-800 text-sm">
                    {calendarViewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                  </div>
                  <button type="button" onClick={handleNextMonth} className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer">
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl my-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={handleSelectWholeMonth}
                    className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                      !selectedDate ? "bg-white text-indigo-600 shadow-xs font-bold" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    All {calendarViewDate.toLocaleDateString("en-US", { month: "short" })}
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectToday}
                    className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                      selectedDate === todayStr ? "bg-white text-indigo-600 shadow-xs font-bold" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Today
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-1">
                  <span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {calendarDays.map((cell, idx) => {
                    const isSelected = selectedDate === cell.dateStr;
                    const isToday = cell.dateStr === todayStr;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleDateClick(cell)}
                        className={`h-8 w-8 mx-auto flex items-center justify-center rounded-lg text-xs transition-colors cursor-pointer ${
                          !cell.isCurrentMonth
                            ? "text-slate-300 hover:bg-slate-50"
                            : isSelected
                            ? "bg-indigo-600 text-white font-bold shadow-xs"
                            : isToday
                            ? "bg-indigo-50 text-indigo-700 font-bold ring-1 ring-indigo-300"
                            : "text-slate-700 hover:bg-indigo-50 hover:text-indigo-600"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Viewing: <strong className="text-slate-700">{displayCalendarLabel}</strong></span>
                  <button type="button" onClick={handleResetToCurrent} className="text-indigo-600 font-semibold hover:underline cursor-pointer">
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sync Button */}
          <button
            onClick={loadOverviewAndVisitors}
            disabled={refreshing}
            title="Refresh Data"
            className="p-2 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-200 text-slate-600 rounded-xl shadow-xs transition-all cursor-pointer"
          >
            <ArrowPathIcon className={`w-4 h-4 ${refreshing ? "animate-spin text-indigo-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 bg-red-50 border-l-4 border-red-500 text-red-800 rounded-xl flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2 text-sm font-medium">
            <ExclamationTriangleIcon className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg("")} className="text-red-600 font-bold text-sm cursor-pointer">✕</button>
        </div>
      )}
      {successMsg && (
        <div className="p-4 bg-emerald-50 border-l-4 border-emerald-500 text-emerald-800 rounded-xl flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2 text-sm font-medium">
            <CheckCircleIcon className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg("")} className="text-emerald-600 font-bold text-sm cursor-pointer">✕</button>
        </div>
      )}

      {/* Back navigation shortcut when viewing registration portal */}
      {activeTab === "register" && (
        <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
          <button
            onClick={() => handleTabChange("visitors", "directory")}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-2xs transition cursor-pointer"
          >
            ← Back to All Visitors
          </button>
        </div>
      )}

      {/* Attendance Sub-Navigation (Check-In, Check-Out) */}
      {["checkin", "checkout"].includes(activeTab) && (
        <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
          <button
            onClick={() => handleTabChange("checkin")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "checkin" ? "bg-indigo-600 text-white shadow-xs" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/70"
            }`}
          >
            <ClockIcon className="w-4 h-4" />
            <span>Visitor Check-In</span>
          </button>
          <button
            onClick={() => handleTabChange("checkout")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "checkout" ? "bg-indigo-600 text-white shadow-xs" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/70"
            }`}
          >
            <ArrowRightOnRectangleIcon className="w-4 h-4" />
            <span>Visitor Check-Out</span>
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. TAB: DASHBOARD (ANALYTICAL OVERVIEW) */}
      {/* ============================================================== */}
      {activeTab === "overview" && (() => {
        const metrics = overviewStats.metrics || {};
        const totalPeriod = Number(metrics.totalVisitorsToday ?? metrics.todayVisitors ?? 0);
        const insideNow = Number(metrics.currentlyInside ?? 0);
        const checkedOutNow = Number(metrics.checkedOutVisitors ?? 0);
        const upcomingApptCount = Number(metrics.upcomingAppointments ?? 0);
        const pendingOutCount = Number(metrics.pendingCheckOuts ?? insideNow);
        const monthlyTotal = Number(metrics.totalVisitorsThisMonth ?? totalPeriod);
        const avgStayMins = Number(metrics.averageVisitDuration ?? 45);

        const trendData = overviewAnalyticsView === "daily"
          ? (overviewStats.analytics?.daily || [])
          : overviewAnalyticsView === "weekly"
          ? (overviewStats.analytics?.weekly || [])
          : (overviewStats.analytics?.monthly || []);

        const categoryData = (overviewStats.analytics?.categories || []).map((c) => ({
          name: c.name || "Guest",
          value: Number(c.value || 0)
        }));
        const categorySum = categoryData.reduce((acc, item) => acc + item.value, 0);

        const deptData = (overviewStats.analytics?.departments || []).map((d) => ({
          department: d.department || "General",
          count: Number(d.count || 0)
        }));

        const calcBarPct = (val, denom) => {
          if (!val) return 0;
          const base = denom > 0 ? denom : val;
          return Math.min(100, Math.max(18, Math.round((val / base) * 100)));
        };

        const kpiCards = [
          {
            label: "Total Visitors",
            value: totalPeriod,
            sub: `${checkedOutNow + insideNow} Checked In • ${selectedDate ? "Selected Day" : "This Period"}`,
            badge: displayCalendarLabel,
            badgeCls: "bg-[#2685FF]/10 text-[#2685FF]",
            grad: "bg-white border-[#E5E7EB] hover:border-[#2685FF]/40",
            iconBg: "bg-[#2685FF] text-white rounded-full",
            barCls: "bg-[#2685FF]",
            pct: calcBarPct(totalPeriod, monthlyTotal),
            icon: UserGroupIcon,
            onClick: () => handleTabChange("visitors")
          },
          {
            label: "Currently Inside",
            value: insideNow,
            sub: `Active on premises`,
            badge: insideNow > 0 ? "Live" : "Clear",
            badgeCls: insideNow > 0 ? "bg-[#00C875]/10 text-[#00C875]" : "bg-[#F5F6F8] text-[#718096]",
            grad: "bg-white border-[#E5E7EB] hover:border-[#00C875]/40",
            iconBg: "bg-[#00C875] text-white rounded-full",
            barCls: "bg-[#00C875]",
            pct: calcBarPct(insideNow, totalPeriod || 1),
            icon: CheckCircleIcon,
            onClick: () => handleTabChange("checkout")
          },
          {
            label: "Checked Out",
            value: checkedOutNow,
            sub: `Avg ${avgStayMins}m visit stay`,
            badge: totalPeriod > 0 ? `${Math.round((checkedOutNow / totalPeriod) * 100)}%` : "0%",
            badgeCls: "bg-[#0E5268]/10 text-[#0E5268]",
            grad: "bg-white border-[#E5E7EB] hover:border-[#0E5268]/40",
            iconBg: "bg-[#0E5268] text-white rounded-full",
            barCls: "bg-[#0E5268]",
            pct: calcBarPct(checkedOutNow, totalPeriod || 1),
            icon: ArrowRightOnRectangleIcon,
            onClick: () => handleTabChange("visitors")
          },
          {
            label: "Appointments",
            value: upcomingApptCount,
            sub: `Scheduled & Confirmed`,
            badge: "Queue",
            badgeCls: "bg-[#A947C5]/10 text-[#A947C5]",
            grad: "bg-white border-[#E5E7EB] hover:border-[#A947C5]/40",
            iconBg: "bg-[#A947C5] text-white rounded-full",
            barCls: "bg-[#A947C5]",
            pct: calcBarPct(upcomingApptCount, Math.max(totalPeriod, upcomingApptCount, 1)),
            icon: CalendarDaysIcon,
            onClick: () => handleTabChange("appointments")
          },
          {
            label: "Pending Check-Outs",
            value: pendingOutCount,
            sub: `Awaiting departure`,
            badge: pendingOutCount > 0 ? "Action" : "Done",
            badgeCls: pendingOutCount > 0 ? "bg-[#FF783E]/12 text-[#FF783E]" : "bg-[#00C875]/10 text-[#00C875]",
            grad: "bg-white border-[#E5E7EB] hover:border-[#FF783E]/40",
            iconBg: "bg-[#FF783E] text-white rounded-full",
            barCls: "bg-[#FF783E]",
            pct: calcBarPct(pendingOutCount, totalPeriod || 1),
            icon: ClockIcon,
            onClick: () => handleTabChange("checkout")
          },
          {
            label: "Monthly Volume",
            value: monthlyTotal,
            sub: `${deptData.length} Active Depts`,
            badge: "Month",
            badgeCls: "bg-[#F73591]/10 text-[#F73591]",
            grad: "bg-white border-[#E5E7EB] hover:border-[#F73591]/40",
            iconBg: "bg-[#F73591] text-white rounded-full",
            barCls: "bg-[#F73591]",
            pct: monthlyTotal > 0 ? 100 : 0,
            icon: ChartBarIcon,
            onClick: () => handleTabChange("reports")
          }
        ];

        const quickWorkspaces = [
          { title: "Register Visitor", sub: "Walk-in entry & pass", tab: "register", grad: "from-indigo-50 to-blue-50/80 border-indigo-100", iconBg: "bg-indigo-600 text-white", icon: UserPlusIcon },
          { title: "All Visitors", sub: "Live log & directory", tab: "visitors", grad: "from-blue-50 to-cyan-50/80 border-blue-100", iconBg: "bg-blue-600 text-white", icon: UserGroupIcon },
          { title: "Check-In Desk", sub: "Verify arrival & badge", tab: "checkin", grad: "from-emerald-50 to-teal-50/80 border-emerald-100", iconBg: "bg-emerald-600 text-white", icon: QrCodeIcon },
          { title: "Check-Out Desk", sub: "Complete exit & rating", tab: "checkout", grad: "from-amber-50 to-orange-50/80 border-amber-100", iconBg: "bg-amber-500 text-white", icon: ArrowRightOnRectangleIcon },
          { title: "Appointments", sub: "Scheduled pre-visits", tab: "appointments", grad: "from-purple-50 to-violet-50/80 border-purple-100", iconBg: "bg-purple-600 text-white", icon: CalendarDaysIcon },
          { title: "Desk Reports", sub: "Dept & daily analytics", tab: "reports", grad: "from-rose-50 to-pink-50/80 border-rose-100", iconBg: "bg-rose-600 text-white", icon: ChartBarIcon }
        ];

        return (
          <div className="space-y-4">
            {/* Live Receptionist Summary Strip (Backend Data) */}
            {dashboardSummary && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
                  {[
                    { label: "Today's Visitors", val: dashboardSummary.todaysVisitors ?? totalPeriod, color: "bg-[#2685FF]", tab: "visitors" },
                    { label: "Today's Meetings", val: dashboardSummary.todaysMeetings ?? 0, color: "bg-[#0E5268]", tab: "meetings" },
                    { label: "Total Leads", val: dashboardSummary.totalLeads ?? 0, color: "bg-[#FF783E]", tab: "leads" },
                    { label: "Pending Enquiries", val: dashboardSummary.pendingEnquiries ?? 0, color: "bg-[#EF2525]", tab: "leads" },
                    { label: "Today's Calls", val: dashboardSummary.todaysCalls ?? 0, color: "bg-[#A947C5]", tab: "calls" },
                    { label: "In / Out Mails", val: `${dashboardSummary.incomingMails ?? 0} / ${dashboardSummary.outgoingMails ?? 0}`, color: "bg-[#00C875]", tab: "mails" },
                    { label: "Pending Requests", val: dashboardSummary.pendingEmployeeRequests ?? 0, color: "bg-[#F73591]", tab: "requests-renewals" }
                  ].map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleTabChange(s.tab)}
                      className="bg-white rounded-[10px] border border-[#E5E7EB] p-3.5 text-left hover:shadow-sm transition cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${s.color}`} />
                      <div>
                        <span className="text-[11px] font-medium text-[#718096] block truncate">{s.label}</span>
                        <span className="text-lg font-bold text-[#172B4D]">{s.val}</span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                      <h3 className="text-sm font-bold text-[#172B4D]">Upcoming Meetings</h3>
                      <button type="button" onClick={() => handleTabChange("meetings")} className="text-xs font-semibold text-[#2685FF] hover:underline cursor-pointer">View All</button>
                    </div>
                    {(dashboardSummary.upcomingMeetings || []).length === 0 ? (
                      <p className="text-xs text-[#718096] py-3">No upcoming meetings scheduled.</p>
                    ) : (
                      <div className="space-y-2">
                        {dashboardSummary.upcomingMeetings.slice(0, 4).map((m) => (
                          <div key={m.id} className="flex items-center justify-between text-xs p-2 rounded-[6px] bg-[#F5F6F8] border border-[#E5E7EB]">
                            <div>
                              <p className="font-bold text-[#172B4D]">{m.meeting_title}</p>
                              <p className="text-[11px] text-[#718096]">{m.guest_name || m.host_employee_name} • {m.location || "Office"}</p>
                            </div>
                            <span className="text-[11px] font-semibold text-[#123B5D]">{String(m.meeting_date || "").split("T")[0]} {String(m.start_time || "").slice(0, 5)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-4 space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                      <h3 className="text-sm font-bold text-[#172B4D]">Recent Activities</h3>
                    </div>
                    {(dashboardSummary.recentActivities || []).length === 0 ? (
                      <p className="text-xs text-[#718096] py-3">No recent activities recorded yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {dashboardSummary.recentActivities.slice(0, 4).map((a, idx) => (
                          <div key={a.id || idx} className="flex items-center justify-between text-xs p-2 rounded-[6px] bg-[#F5F6F8] border border-[#E5E7EB]">
                            <div>
                              <p className="font-bold text-[#172B4D]">{a.title}</p>
                              <p className="text-[11px] text-[#718096]">{a.subtitle}</p>
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#123B5D]/10 text-[#123B5D]">{a.type}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Row 1: 6 Pastel Gradient KPI Cards */}
            {dashboardSettings.showKpis !== false && (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
              {kpiCards.map((card) => {
                const IconComp = card.icon;
                return (
                  <button
                    key={card.label}
                    type="button"
                    onClick={card.onClick}
                    className={`text-left bg-gradient-to-br ${card.grad} rounded-2xl p-3.5 border shadow-2xs hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-8 h-8 rounded-xl ${card.iconBg} flex items-center justify-center shadow-xs flex-shrink-0`}>
                        <IconComp className="w-4 h-4" />
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${card.badgeCls} truncate max-w-[90px]`}>
                        {card.badge}
                      </span>
                    </div>
                    <div className="mt-2.5">
                      <div className="text-[11px] font-semibold text-slate-500">{card.label}</div>
                      <div className="text-xl font-extrabold text-slate-900 leading-tight mt-0.5">{card.value}</div>
                      <div className="text-[10px] text-slate-500 truncate mt-0.5">{card.sub}</div>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full bg-white/80 rounded-full overflow-hidden border border-slate-200/50">
                      <div className={`h-full rounded-full transition-all duration-500 ${card.barCls}`} style={{ width: `${card.pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
            )}

            {/* Row 2: 3 Analytical Charts Side-by-Side */}
            {dashboardSettings.showCharts !== false && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {/* Chart 1: Visitor Footfall Trend */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Visitor Footfall Trend</h3>
                    <p className="text-[11px] text-slate-400">Live desk check-ins & entries</p>
                  </div>
                  <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg text-[11px] font-semibold">
                    {[
                      { k: "daily", label: "Daily" },
                      { k: "weekly", label: "Weekly" },
                      { k: "monthly", label: "Monthly" }
                    ].map((opt) => (
                      <button
                        key={opt.k}
                        type="button"
                        onClick={() => setOverviewAnalyticsView(opt.k)}
                        className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                          overviewAnalyticsView === opt.k ? "bg-white text-indigo-600 shadow-2xs" : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="h-52">
                  {trendData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="visitorTrendGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis
                          dataKey={overviewAnalyticsView === "daily" ? "display_date" : overviewAnalyticsView === "weekly" ? "week" : "month"}
                          tick={{ fontSize: 10, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                          formatter={(value) => [`${value} visitors`, "Footfall"]}
                        />
                        <Area type="monotone" dataKey="visitor_count" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#visitorTrendGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No trend records in selected window.
                    </div>
                  )}
                </div>
              </div>

              {/* Chart 2: Visitor Category Mix Donut */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Visitor Category Mix</h3>
                    <p className="text-[11px] text-slate-400">Classification breakdown</p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {categorySum} Total
                  </span>
                </div>
                {categoryData.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 h-52">
                    <div className="sm:col-span-6 h-48 relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={42}
                            outerRadius={66}
                            paddingAngle={3}
                          >
                            {categoryData.map((entry, index) => (
                              <Cell key={`cat-${entry.name}-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                            formatter={(v, n) => [`${v} visits`, n]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-lg font-extrabold text-slate-900 leading-none">{categorySum}</span>
                        <span className="text-[10px] font-semibold text-slate-400 mt-0.5">Visitors</span>
                      </div>
                    </div>
                    <div className="sm:col-span-6 space-y-2 pr-1 overflow-y-auto max-h-48">
                      {categoryData.slice(0, 6).map((c, idx) => {
                        const pct = categorySum > 0 ? ((c.value / categorySum) * 100).toFixed(1) : "0.0";
                        return (
                          <div key={c.name} className="flex items-center justify-between text-xs gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                              <span className="text-slate-700 font-medium truncate">{c.name}</span>
                            </div>
                            <span className="font-bold text-slate-900 whitespace-nowrap">
                              {c.value} <span className="text-[10px] font-medium text-slate-400">({pct}%)</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                    No category data recorded.
                  </div>
                )}
              </div>

              {/* Chart 3: Department-Wise Visits */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Department-Wise Visits</h3>
                    <p className="text-[11px] text-slate-400">Host department traffic</p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    {deptData.length} Depts
                  </span>
                </div>
                <div className="h-52">
                  {deptData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={deptData} margin={{ top: 18, right: 8, left: -22, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis
                          dataKey="department"
                          tick={{ fontSize: 10, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(val) => (String(val).length > 11 ? `${String(val).slice(0, 10)}…` : val)}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                        <Tooltip
                          contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: "12px" }}
                          formatter={(value) => [`${value} visitors`, "Visits"]}
                        />
                        <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={36}>
                          <LabelList dataKey="count" position="top" style={{ fill: "#334155", fontSize: "10px", fontWeight: 700 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No department visits recorded.
                    </div>
                  )}
                </div>
              </div>
            </div>
            )}

            {/* Row 3: Desk Operations Split Grid */}
            {dashboardSettings.showOperations !== false && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
              {/* Recent Visitor Activity Table */}
              <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">Recent Visitor Activity</h3>
                    <p className="text-[11px] text-slate-400">Latest front desk arrivals & exits</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTabChange("visitors")}
                    className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                  >
                    View All →
                  </button>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/80 border-b border-slate-100 text-[10px] text-slate-500 uppercase font-bold">
                      <tr>
                        <th className="py-2.5 px-3">Visitor</th>
                        <th className="py-2.5 px-3">Host & Dept</th>
                        <th className="py-2.5 px-3">Purpose</th>
                        <th className="py-2.5 px-3">In / Out</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {(overviewStats.recentVisitors || []).slice(0, 6).map((v) => (
                        <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 leading-tight">{v.visitor_name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {v.visitor_code}{v.organization ? ` • ${v.organization}` : ""}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-slate-800 leading-tight">{v.person_to_meet || "—"}</div>
                            <div className="text-[10px] text-slate-400">{v.department || "General"}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px]">
                              {v.purpose_of_visit || "Meeting"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            <div>{v.check_in_time ? new Date(v.check_in_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</div>
                            {v.check_out_time && (
                              <div className="text-[10px] text-slate-400">
                                Out {new Date(v.check_out_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                              ["Checked In", "Inside"].includes(v.visitor_status)
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : v.visitor_status === "Checked Out"
                                ? "bg-slate-100 text-slate-700 border border-slate-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}>
                              {v.visitor_status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {(overviewStats.recentVisitors || []).length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                            No recent visitor activity for selected branch/period.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Upcoming Appointments Feed */}
              <div className="xl:col-span-3 bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 mb-2">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                      <CalendarDaysIcon className="w-4 h-4 text-indigo-600" />
                      <span>Appointments</span>
                    </h3>
                    <button type="button" onClick={() => handleTabChange("appointments")} className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer">
                      View All →
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(overviewStats.upcomingAppointments || []).slice(0, 4).map((apt) => (
                      <div key={apt.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">{apt.visitor_name}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {apt.company_name || apt.organization || "Guest"} • {apt.person_to_meet || apt.host_employee_name || "Host"}
                          </div>
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded font-mono text-[10px] bg-indigo-50 text-indigo-700 font-semibold">
                            {apt.start_time || apt.appointment_time || "Scheduled"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAppointmentCheckIn(apt)}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer flex-shrink-0"
                        >
                          Check In
                        </button>
                      </div>
                    ))}
                    {(overviewStats.upcomingAppointments || []).length === 0 && (
                      <div className="py-8 text-center text-xs text-slate-400">No upcoming appointments.</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Currently Inside Visitors Feed */}
              <div className="xl:col-span-3 bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 mb-2">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                      <ClockIcon className="w-4 h-4 text-emerald-600" />
                      <span>Currently Inside</span>
                    </h3>
                    <button type="button" onClick={() => handleTabChange("checkout")} className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer">
                      Desk →
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(overviewStats.currentlyInsideVisitors || []).slice(0, 4).map((inside) => (
                      <div key={inside.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">{inside.visitor_name}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            Host: <strong className="text-slate-600">{inside.person_to_meet || "—"}</strong>
                          </div>
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px]">
                            {inside.live_duration_mins || 1}m elapsed
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedVisitor(inside);
                            setShowCheckOutModal(true);
                          }}
                          className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-semibold cursor-pointer flex-shrink-0"
                        >
                          Check-Out
                        </button>
                      </div>
                    ))}
                    {(overviewStats.currentlyInsideVisitors || []).length === 0 && (
                      <div className="py-8 text-center text-xs text-slate-400">No visitors currently inside.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
            )}

            {/* Row 4: Quick Workspaces Strip */}
            {dashboardSettings.showWorkspaces !== false && (
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between mb-2.5 px-0.5">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Quick Workspaces</h3>
                <span className="text-[11px] text-slate-400">Front desk operations</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {quickWorkspaces.map((ws) => {
                  const WsIcon = ws.icon;
                  return (
                    <button
                      key={ws.tab}
                      type="button"
                      onClick={() => handleTabChange(ws.tab)}
                      className={`group bg-gradient-to-br ${ws.grad} border rounded-xl p-3 text-left hover:shadow-sm transition-all cursor-pointer flex items-center justify-between gap-2`}
                    >
                      <div className="min-w-0">
                        <div className={`w-7 h-7 rounded-lg ${ws.iconBg} flex items-center justify-center mb-2 shadow-2xs`}>
                          <WsIcon className="w-4 h-4" />
                        </div>
                        <div className="text-xs font-bold text-slate-900 truncate">{ws.title}</div>
                        <div className="text-[10px] text-slate-500 truncate">{ws.sub}</div>
                      </div>
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
            )}
          </div>
        );
      })()}

      {/* ============================================================== */}
      {/* 3. TAB: NEW VISITOR REGISTRATION */}
      {/* ============================================================== */}
      {activeTab === "register" && (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 max-w-5xl mx-auto space-y-6">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">New Visitor Registration Portal</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter visitor credentials, employee host parameter routing, and ID verification. All records are persisted to database.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleTabChange("visitors", "directory")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              ← Back to All Visitors
            </button>
          </div>

          {/* Repeat Visitor Quick Lookup Bar */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-slate-800 block">Existing Visitor Search (Repeat Visit)</span>
              <span className="text-[11px] text-slate-400">Enter mobile number, visitor name, or ID to auto-populate existing profile</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Enter 10-digit mobile number"
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white w-56"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleMobileLookup(e.target.value);
                  }
                }}
              />
              <button
                type="button"
                onClick={(e) => {
                  const input = e.currentTarget.previousSibling;
                  if (input && input.value) handleMobileLookup(input.value);
                }}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                Lookup
              </button>
            </div>
          </div>

          {repeatVisitorAlert && (
            <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <SparklesIcon className="w-5 h-5 text-purple-600 flex-shrink-0" />
                <span>{repeatVisitorAlert}</span>
              </div>
              <button onClick={() => setRepeatVisitorAlert(null)} className="text-purple-700 font-bold hover:underline">Dismiss</button>
            </div>
          )}

          {isBlacklistedAlert && (
            <div className="p-4 rounded-xl bg-red-100 border-2 border-red-500 text-red-900 flex items-center gap-3 text-xs font-semibold">
              <ExclamationTriangleIcon className="w-6 h-6 text-red-700 flex-shrink-0" />
              <div>
                <div className="font-bold uppercase tracking-wider text-red-800">Security Blacklist Alert</div>
                <p>This individual is blacklisted: {isBlacklistedAlert}. Entry cannot be processed.</p>
              </div>
            </div>
          )}

          <form onSubmit={handleRegisterSubmit} className="space-y-8">
            {/* 1. PERSONAL INFORMATION */}
            <div>
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 mb-4">
                <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">1</span>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Personal Information</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={visitorForm.visitor_name}
                    onChange={(e) => setVisitorForm({ ...visitorForm, visitor_name: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit mobile"
                    value={visitorForm.mobile_number}
                    onChange={(e) => setVisitorForm({ ...visitorForm, mobile_number: e.target.value })}
                    onBlur={(e) => handleMobileLookup(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="visitor@example.com"
                    value={visitorForm.email}
                    onChange={(e) => setVisitorForm({ ...visitorForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Gender (optional)</label>
                  <select
                    value={visitorForm.gender}
                    onChange={(e) => setVisitorForm({ ...visitorForm, gender: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Visitor Photo (optional)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      placeholder="Paste image URL or upload below"
                      value={visitorForm.photo}
                      onChange={(e) => setVisitorForm({ ...visitorForm, photo: e.target.value })}
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl"
                    />
                    <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5">
                      <CameraIcon className="w-4 h-4 text-indigo-600" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (ev) => setVisitorForm((prev) => ({ ...prev, photo: ev.target?.result }));
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. COMPANY INFORMATION */}
            <div>
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 mb-4">
                <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">2</span>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Company Information</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Organization Name</label>
                  <input
                    type="text"
                    placeholder="e.g. TCS / Infosys / Independent"
                    value={visitorForm.organization}
                    onChange={(e) => setVisitorForm({ ...visitorForm, organization: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Visitor Category</label>
                  <select
                    value={visitorForm.visitor_category}
                    onChange={(e) => setVisitorForm({ ...visitorForm, visitor_category: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-medium"
                  >
                    <option value="Guest">Guest</option>
                    <option value="Client">Client</option>
                    <option value="Vendor">Vendor</option>
                    <option value="Interview Candidate">Interview Candidate</option>
                    <option value="Delivery / Courier">Delivery / Courier</option>
                    <option value="Other">Other</option>
                    {categoriesList.map((c) => (
                      <option key={c.id} value={c.category_name}>{c.category_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Designation (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Project Lead / Consultant"
                    value={visitorForm.designation}
                    onChange={(e) => setVisitorForm({ ...visitorForm, designation: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* 3. CONTACT INFORMATION */}
            <div>
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 mb-4">
                <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">3</span>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Contact Information</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                  <input
                    type="text"
                    placeholder="Street / Office address"
                    value={visitorForm.address}
                    onChange={(e) => setVisitorForm({ ...visitorForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    placeholder="e.g. Mumbai"
                    value={visitorForm.city}
                    onChange={(e) => setVisitorForm({ ...visitorForm, city: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    placeholder="e.g. Maharashtra"
                    value={visitorForm.state}
                    onChange={(e) => setVisitorForm({ ...visitorForm, state: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                  <input
                    type="text"
                    value={visitorForm.country}
                    onChange={(e) => setVisitorForm({ ...visitorForm, country: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
                  <input
                    type="text"
                    placeholder="6-digit PIN"
                    value={visitorForm.pincode}
                    onChange={(e) => setVisitorForm({ ...visitorForm, pincode: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* 4. VISIT INFORMATION & ACTIVE EMPLOYEE DIRECTORY LOOKUP */}
            <div>
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 mb-4">
                <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">4</span>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Visit Information (Host Directory Lookup)</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Person to Meet */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Person to Meet (Select from Active Employee Directory) <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={visitorForm.person_to_meet}
                    onChange={(e) => handleHostEmployeeSelect(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-medium"
                  >
                    <option value="">Select Employee Host</option>
                    {directory.map((emp) => {
                      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employee_name || emp.name;
                      return (
                        <option key={emp.id} value={name}>
                          {name} — {emp.designation || "Staff"} ({emp.department || "General"}) [ID: {emp.employeeCode || emp.id}]
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Department */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    readOnly
                    placeholder="Auto-populated from employee"
                    value={visitorForm.department}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-slate-50 text-slate-600 font-medium"
                  />
                </div>

                {/* Host Info Box */}
                {selectedHostInfo && (
                  <div className="col-span-full p-3.5 bg-indigo-50/60 border border-indigo-100 rounded-xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-sm">
                        {selectedHostInfo.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">{selectedHostInfo.name}</div>
                        <div className="text-slate-500 text-[11px]">
                          Employee ID: <span className="font-mono font-semibold text-indigo-700">{selectedHostInfo.id}</span> • Designation: <strong>{selectedHostInfo.designation}</strong> • Department: <strong>{selectedHostInfo.department}</strong>
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-bold">Active Employee</span>
                  </div>
                )}

                {/* Visit Purpose */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Visit Purpose</label>
                    {visitorForm.isCustomPurpose && (
                      <button
                        type="button"
                        onClick={() => setVisitorForm({ ...visitorForm, isCustomPurpose: false, visit_purpose: "Business Meeting" })}
                        className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                      >
                        Choose from list
                      </button>
                    )}
                  </div>
                  {visitorForm.isCustomPurpose ? (
                    <input
                      type="text"
                      placeholder="Enter custom visit purpose..."
                      value={visitorForm.visit_purpose}
                      onChange={(e) => setVisitorForm({ ...visitorForm, visit_purpose: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-indigo-400 rounded-xl bg-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  ) : (
                    <select
                      value={visitorForm.visit_purpose}
                      onChange={(e) => {
                        if (e.target.value === "__CUSTOM__") {
                          setVisitorForm({ ...visitorForm, isCustomPurpose: true, visit_purpose: "" });
                        } else {
                          setVisitorForm({ ...visitorForm, isCustomPurpose: false, visit_purpose: e.target.value });
                        }
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white font-medium"
                    >
                      <option value="Business Meeting">Business Meeting</option>
                      <option value="Client Consultation">Client Consultation</option>
                      <option value="Interview">Interview</option>
                      <option value="Vendor Demo">Vendor Demo</option>
                      <option value="Maintenance / Service">Maintenance / Service</option>
                      <option value="Delivery / Pickup">Delivery / Pickup</option>
                      <option value="Other">Other</option>
                      {purposesList.map((p) => (
                        <option key={p.id} value={p.purpose_name}>{p.purpose_name}</option>
                      ))}
                      <option value="__CUSTOM__">+ Add Custom Visit Purpose...</option>
                    </select>
                  )}
                </div>

                {/* Expected Visit Date */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Visit Date</label>
                  <input
                    type="date"
                    value={visitorForm.expected_visit_date}
                    onChange={(e) => setVisitorForm({ ...visitorForm, expected_visit_date: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>

                {/* Expected Visit Time */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Visit Time</label>
                  <input
                    type="time"
                    value={visitorForm.expected_visit_time}
                    onChange={(e) => setVisitorForm({ ...visitorForm, expected_visit_time: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>

                {/* Meeting Description */}
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Description</label>
                  <textarea
                    rows={2}
                    placeholder="Details about meeting agenda..."
                    value={visitorForm.meeting_description}
                    onChange={(e) => setVisitorForm({ ...visitorForm, meeting_description: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* Form Actions */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={visitorForm.check_in_now}
                  onChange={(e) => setVisitorForm({ ...visitorForm, check_in_now: e.target.checked })}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span>Direct Check-In Now (Generate security pass immediately)</span>
              </label>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setVisitorForm(initialVisitorForm);
                    setSelectedHostInfo(null);
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Clear Form
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow transition-all cursor-pointer"
                >
                  Save Visitor Registration
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. TAB: ALL VISITORS (with Integrated Visitor History) */}
      {/* ============================================================== */}
      {(activeTab === "visitors" || activeTab === "history") && (
        <div className="space-y-4">
          {/* Sub-view switcher: All Visitors Directory vs Complete Visitor History */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl p-3 border border-slate-200/70 shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setVisitorsSubView("directory");
                  setSearchParams({ tab: "visitors", view: "directory" });
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  visitorsSubView === "directory"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                <UserGroupIcon className="w-4 h-4" />
                <span>All Visitors ({filteredVisitors.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setVisitorsSubView("history");
                  setSearchParams({ tab: "visitors", view: "history" });
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  visitorsSubView === "history"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                <ClockIcon className="w-4 h-4" />
                <span>Visitor History ({visitsList.length})</span>
              </button>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleTabChange("register")}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap active:scale-95"
              >
                <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                <span>Register Visitor</span>
              </button>
            </div>
          </div>

          {visitorsSubView === "directory" ? (
            <>
          {/* Filters Bar */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-xs space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Search</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search by Visitor ID, Name, Mobile, Company, Host..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-3 py-1.5 pl-8 text-xs border border-slate-300 rounded-xl"
                  />
                  <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Status</label>
                <select
                  value={visitorStatusFilter}
                  onChange={(e) => setVisitorStatusFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Registered">Registered</option>
                  <option value="Inside">Inside / Checked In</option>
                  <option value="Checked Out">Checked Out</option>
                  <option value="Expected">Expected</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Category</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="ALL">All Categories</option>
                  <option value="Guest">Guest</option>
                  <option value="Client">Client</option>
                  <option value="Vendor">Vendor</option>
                  <option value="Interview Candidate">Interview Candidate</option>
                  <option value="Delivery / Courier">Delivery / Courier</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Department</label>
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="ALL">All Departments</option>
                  {uniqueDepartments.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Found <strong className="text-slate-800">{filteredVisitors.length}</strong> matching visitors
              </span>
              <button
                onClick={() => exportToCSV(filteredVisitors, "All_Visitors_Register")}
                className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium cursor-pointer"
              >
                <ArrowDownTrayIcon className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Visitors Management Table */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Visitor ID</th>
                    <th className="py-3 px-4">Visitor Name</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Company Name</th>
                    <th className="py-3 px-4">Visitor Category</th>
                    <th className="py-3 px-4">Person to Meet</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Visit Purpose</th>
                    <th className="py-3 px-4">Registration Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredVisitors.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-600">{v.visitor_code}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{v.visitor_name}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{v.mobile_number || "—"}</td>
                      <td className="py-3 px-4 text-slate-500">{v.email || "—"}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{v.organization || "Independent"}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                          {v.visitor_category || "Guest"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{v.person_to_meet}</td>
                      <td className="py-3 px-4 text-slate-600">{v.department || "General"}</td>
                      <td className="py-3 px-4 text-slate-700">{v.purpose_of_visit || "Meeting"}</td>
                      <td className="py-3 px-4 text-slate-500">{new Date(v.created_at).toLocaleDateString()}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          v.visitor_status === "Checked In" || v.visitor_status === "Inside" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                          v.visitor_status === "Checked Out" ? "bg-slate-100 text-slate-700 border border-slate-200" :
                          "bg-blue-50 text-blue-700 border border-blue-200"
                        }`}>
                          {v.visitor_status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* View details */}
                          <button
                            onClick={() => {
                              setSelectedVisitor(v);
                              setShowDetailsModal(true);
                            }}
                            title="View Details"
                            className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                          >
                            <EyeIcon className="w-4 h-4" />
                          </button>

                          {/* Edit details */}
                          <button
                            onClick={() => openEditVisitorModal(v)}
                            title="Edit / Correct Details"
                            className="p-1 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg cursor-pointer"
                          >
                            <PencilSquareIcon className="w-4 h-4" />
                          </button>

                          {/* Start new visit for this visitor */}
                          <button
                            onClick={() => {
                              setNewVisitForm({
                                visitor_id: v.id,
                                visitor_name: v.visitor_name,
                                person_to_meet: v.person_to_meet || "",
                                host_employee_id: v.host_employee_id || "",
                                department: v.department || "",
                                visit_purpose: "Business Meeting",
                                meeting_description: "",
                                expected_visit_date: new Date().toISOString().split("T")[0],
                                expected_visit_time: "10:00",
                                expected_duration: 60,
                                remarks: "",
                                vehicle_number: v.vehicle_number || "",
                                check_in_now: false
                              });
                              setShowStartVisitModal(true);
                            }}
                            title="Start New Visit"
                            className="p-1 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg cursor-pointer"
                          >
                            <UserPlusIcon className="w-4 h-4" />
                          </button>

                          {/* View complete history */}
                          <button
                            onClick={() => handleViewVisitorHistory(v)}
                            title="View Complete Visit History"
                            className="p-1 text-purple-600 hover:text-purple-800 hover:bg-purple-50 rounded-lg cursor-pointer"
                          >
                            <ClockIcon className="w-4 h-4" />
                          </button>

                          {/* Delete visitor */}
                          <button
                            onClick={() => handleDeleteVisitor(v.id)}
                            title="Delete Visitor Record"
                            className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredVisitors.length === 0 && (
                    <tr>
                      <td colSpan={12} className="py-8 text-center text-slate-400">No matching visitors found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
            </>
          ) : (
            <>
              {/* Visitor History */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-800 uppercase tracking-wider">Visitor History</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => exportToCSV(visitsList, "Visitor_Visits_History")}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    <ArrowDownTrayIcon className="w-4 h-4" />
                    <span>Export to Excel/CSV</span>
                  </button>
                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
                  >
                    <PrinterIcon className="w-4 h-4" />
                    <span>Print PDF View</span>
                  </button>
                </div>
              </div>

              {/* Visits Table */}
              <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                      <tr>
                        <th className="py-3 px-4">Visitor ID</th>
                        <th className="py-3 px-4">Visitor Name</th>
                        <th className="py-3 px-4">Visit Date</th>
                        <th className="py-3 px-4">Person to Meet</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Visit Purpose</th>
                        <th className="py-3 px-4">Check-In Time</th>
                        <th className="py-3 px-4">Check-Out Time</th>
                        <th className="py-3 px-4">Total Visit Duration</th>
                        <th className="py-3 px-4">Visit Status</th>
                        <th className="py-3 px-4">Receptionist Name</th>
                        <th className="py-3 px-4">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {visitsList.map((vst) => (
                        <tr key={vst.id} className="hover:bg-slate-50/50">
                          <td className="py-3 px-4 font-mono font-bold text-indigo-600">{vst.visit_code || vst.visitor_code}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{vst.visitor_name}</td>
                          <td className="py-3 px-4 text-slate-600">{vst.expected_visit_date || new Date(vst.created_at).toLocaleDateString()}</td>
                          <td className="py-3 px-4 font-medium text-slate-800">{vst.person_to_meet}</td>
                          <td className="py-3 px-4 text-slate-600">{vst.department || "General"}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">{vst.visit_purpose}</span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {vst.check_in_at ? new Date(vst.check_in_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {vst.check_out_at ? new Date(vst.check_out_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                          </td>
                          <td className="py-3 px-4 font-semibold text-indigo-600">
                            {vst.total_duration_minutes ? `${vst.total_duration_minutes} mins` : "—"}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                              vst.visit_status === "Inside" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                              vst.visit_status === "Checked Out" ? "bg-slate-100 text-slate-700 border border-slate-200" :
                              "bg-blue-50 text-blue-700 border border-blue-200"
                            }`}>
                              {vst.visit_status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600">{vst.check_in_by || "Front Desk"}</td>
                          <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{vst.check_in_remarks || vst.check_out_remarks || "—"}</td>
                        </tr>
                      ))}
                      {visitsList.length === 0 && (
                        <tr>
                          <td colSpan={12} className="py-8 text-center text-slate-400">No visit history records found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. TAB: ATTENDANCE — VISITOR CHECK-IN */}
      {/* ============================================================== */}
      {activeTab === "checkin" && (() => {
        const toIsoDate = (val) => {
          if (!val) return "";
          const s = String(val);
          if (/^\d{4}-\d{2}-\d{2}$/.test(s.trim())) return s.trim();
          const d = new Date(val);
          if (isNaN(d.getTime())) return "";
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        };
        const filteredCheckins = (attendanceDateFilter
          ? eligibleCheckins.filter((item) => toIsoDate(item.expected_visit_date || item.created_at) === attendanceDateFilter)
          : eligibleCheckins
        ).slice().sort((a, b) => new Date(b.expected_visit_date || b.created_at || 0) - new Date(a.expected_visit_date || a.created_at || 0));

        const checkedInHistory = (visitsList || [])
          .filter((v) => v.check_in_at || v.check_in_time || ["Checked In", "Inside", "Checked Out", "Completed"].includes(v.visit_status || v.visitor_status))
          .filter((v) => !attendanceDateFilter || toIsoDate(v.check_in_at || v.check_in_time || v.expected_visit_date || v.created_at) === attendanceDateFilter)
          .slice()
          .sort((a, b) => new Date(b.check_in_at || b.check_in_time || b.created_at || 0) - new Date(a.check_in_at || a.check_in_time || a.created_at || 0));

        return (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-800 uppercase tracking-wider">Visitor Check-In</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={attendanceDateFilter}
                onChange={(e) => setAttendanceDateFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setAttendanceDateFilter(new Date().toISOString().split("T")[0])}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  attendanceDateFilter === new Date().toISOString().split("T")[0]
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setAttendanceDateFilter("")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  attendanceDateFilter === ""
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All Dates
              </button>
              <span className="px-3 py-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold">
                {filteredCheckins.length} Eligible Guests
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCheckins.map((item) => (
              <div key={item.id} className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <span className="font-mono font-bold text-indigo-600 text-xs">{item.visit_code || item.visitor_code}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      {item.visit_status || item.visitor_status}
                    </span>
                  </div>
                  <div className="mt-3">
                    <h4 className="text-sm font-bold text-slate-900">{item.visitor_name}</h4>
                    <p className="text-xs text-slate-500">{item.company_name || item.organization || "Guest"} • {item.mobile_number || "—"}</p>
                  </div>
                  <div className="mt-3 bg-slate-50 p-2.5 rounded-xl text-xs space-y-1">
                    <div>Date: <strong className="text-slate-800">{toIsoDate(item.expected_visit_date || item.created_at) || "—"}</strong></div>
                    <div>Host: <strong className="text-slate-800">{item.person_to_meet}</strong></div>
                    <div>Department: <span className="text-slate-600">{item.department || "General"}</span></div>
                    <div>Purpose: <span className="text-slate-600">{item.visit_purpose || "Meeting"}</span></div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    onClick={() => {
                      setSelectedVisitor(item);
                      setShowDetailsModal(true);
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    View Details
                  </button>
                  <button
                    onClick={() => handleCheckIn(item)}
                    className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <CheckCircleIcon className="w-4 h-4" />
                    <span>Check-In & Issue Pass</span>
                  </button>
                </div>
              </div>
            ))}
            {filteredCheckins.length === 0 && checkedInHistory.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200/70">
                No registered or expected visitors pending check-in{attendanceDateFilter ? ` for ${attendanceDateFilter}` : ""}.
              </div>
            )}
          </div>

          {/* Checked-In Visitors Listing (Date-Wise) */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">Check-In Listing</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {checkedInHistory.length} Records
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Visitor ID</th>
                    <th className="py-3 px-4">Visitor Name</th>
                    <th className="py-3 px-4">Mobile</th>
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Purpose</th>
                    <th className="py-3 px-4">Check-In Date &amp; Time</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {checkedInHistory.map((v) => {
                    const dt = v.check_in_at || v.check_in_time || v.created_at;
                    const dObj = dt ? new Date(dt) : null;
                    const st = v.visit_status || v.visitor_status || "Checked In";
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-mono font-bold text-indigo-600">{v.pass_number || v.visit_code || v.visitor_code || "—"}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{v.visitor_name}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{v.mobile_number || "—"}</td>
                        <td className="py-3 px-4 font-medium text-slate-800">{v.person_to_meet || "—"}</td>
                        <td className="py-3 px-4 text-slate-600">{v.department || "General"}</td>
                        <td className="py-3 px-4 text-slate-600">{v.visit_purpose || "Meeting"}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {dObj && !isNaN(dObj.getTime()) ? `${dObj.toLocaleDateString()} • ${dObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "—"}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            ["Checked Out", "Completed"].includes(st)
                              ? "bg-slate-100 text-slate-700 border-slate-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}>
                            {st}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {checkedInHistory.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No check-in records found{attendanceDateFilter ? ` for ${attendanceDateFilter}` : ""}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ============================================================== */}
      {/* 7. TAB: ATTENDANCE — VISITOR CHECK-OUT */}
      {/* ============================================================== */}
      {activeTab === "checkout" && (() => {
        const toIsoDate = (val) => {
          if (!val) return "";
          const s = String(val);
          if (/^\d{4}-\d{2}-\d{2}$/.test(s.trim())) return s.trim();
          const d = new Date(val);
          if (isNaN(d.getTime())) return "";
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        };
        const filteredCheckouts = (attendanceDateFilter
          ? insideVisits.filter((item) => toIsoDate(item.check_in_at || item.check_in_time || item.expected_visit_date || item.created_at) === attendanceDateFilter)
          : insideVisits
        ).slice().sort((a, b) => new Date(b.check_in_at || b.check_in_time || b.created_at || 0) - new Date(a.check_in_at || a.check_in_time || a.created_at || 0));

        const checkedOutHistory = (visitsList || [])
          .filter((v) => v.check_out_at || v.check_out_time || ["Checked Out", "Completed"].includes(v.visit_status || v.visitor_status))
          .filter((v) => !attendanceDateFilter || toIsoDate(v.check_out_at || v.check_out_time || v.check_in_at || v.created_at) === attendanceDateFilter)
          .slice()
          .sort((a, b) => new Date(b.check_out_at || b.check_out_time || b.created_at || 0) - new Date(a.check_out_at || a.check_out_time || a.created_at || 0));

        return (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-800 uppercase tracking-wider">Visitor Check-Out</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={attendanceDateFilter}
                onChange={(e) => setAttendanceDateFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => setAttendanceDateFilter(new Date().toISOString().split("T")[0])}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  attendanceDateFilter === new Date().toISOString().split("T")[0]
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setAttendanceDateFilter("")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  attendanceDateFilter === ""
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All Dates
              </button>
              <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold">
                {filteredCheckouts.length} Currently Inside
              </span>
            </div>
          </div>

          {/* Table View matching Section 8 requirements */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Visitor ID</th>
                    <th className="py-3 px-4">Visitor Name</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">Person to Meet</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Check-In Date &amp; Time</th>
                    <th className="py-3 px-4">Time Spent</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredCheckouts.map((item) => {
                    const checkInDate = new Date(item.check_in_at || item.check_in_time);
                    const elapsedMins = Math.max(1, Math.round((Date.now() - checkInDate.getTime()) / 60000));
                    const isOverstay = item.expected_duration && elapsedMins > item.expected_duration;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-mono font-bold text-indigo-600">{item.pass_number || item.visit_code || item.visitor_code}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{item.visitor_name}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{item.mobile_number || "—"}</td>
                        <td className="py-3 px-4 font-medium text-slate-800">{item.person_to_meet}</td>
                        <td className="py-3 px-4 text-slate-600">{item.department || "General"}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{checkInDate.toLocaleDateString()} • {checkInDate.toLocaleTimeString()}</td>
                        <td className="py-3 px-4">
                          <span className={`font-bold ${isOverstay ? "text-red-600" : "text-emerald-700"}`}>
                            {elapsedMins} mins {isOverstay && "(Overstay)"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Inside
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => {
                              setSelectedVisit(item);
                              setSelectedVisitor(item);
                              setShowCheckOutModal(true);
                            }}
                            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                          >
                            Check-Out
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredCheckouts.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">
                        No visitors currently inside the facility{attendanceDateFilter ? ` for ${attendanceDateFilter}` : ""}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Completed Check-Outs Listing (Date-Wise) */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">Completed Check-Out Listing</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                {checkedOutHistory.length} Checked Out
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Visitor ID</th>
                    <th className="py-3 px-4">Visitor Name</th>
                    <th className="py-3 px-4">Mobile</th>
                    <th className="py-3 px-4">Host</th>
                    <th className="py-3 px-4">Check-In</th>
                    <th className="py-3 px-4">Check-Out Date &amp; Time</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {checkedOutHistory.map((v) => {
                    const inDt = v.check_in_at || v.check_in_time ? new Date(v.check_in_at || v.check_in_time) : null;
                    const outDt = v.check_out_at || v.check_out_time ? new Date(v.check_out_at || v.check_out_time) : null;
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 font-mono font-bold text-indigo-600">{v.pass_number || v.visit_code || v.visitor_code || "—"}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{v.visitor_name}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{v.mobile_number || "—"}</td>
                        <td className="py-3 px-4 font-medium text-slate-800">{v.person_to_meet || "—"}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {inDt && !isNaN(inDt.getTime()) ? `${inDt.toLocaleDateString()} • ${inDt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "—"}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {outDt && !isNaN(outDt.getTime()) ? `${outDt.toLocaleDateString()} • ${outDt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "—"}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {v.visit_status || v.visitor_status || "Checked Out"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {checkedOutHistory.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No completed check-out records found{attendanceDateFilter ? ` for ${attendanceDateFilter}` : ""}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ============================================================== */}
      {/* 8. TAB: APPOINTMENTS MANAGEMENT */}
      {/* ============================================================== */}
      {activeTab === "appointments" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-800 uppercase tracking-wider">Appointments</h2>
            </div>
            <button
              onClick={() => setShowScheduleAppointmentModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer"
            >
              <CalendarDaysIcon className="w-4 h-4" />
              <span>Schedule Appointment</span>
            </button>
          </div>

          {/* Appointments Table */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Appointment ID</th>
                    <th className="py-3 px-4">Visitor Name</th>
                    <th className="py-3 px-4">Mobile & Company</th>
                    <th className="py-3 px-4">Person to Meet</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Purpose</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {appointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-mono font-bold text-indigo-600">{apt.appointment_code}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{apt.visitor_name}</td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">{apt.company_name || apt.organization || "Guest"}</div>
                        <div className="text-slate-400 text-[11px] font-mono">{apt.mobile_number || "—"}</div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{apt.person_to_meet || apt.host_employee_name || "—"}</td>
                      <td className="py-3 px-4 text-slate-600">{apt.department || "General"}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {apt.appointment_date} {(apt.start_time || apt.appointment_time) ? `at ${apt.start_time || apt.appointment_time}` : ""}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{apt.meeting_purpose || apt.purpose || "Meeting"}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          apt.status === "Confirmed" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                          apt.status === "Scheduled" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                          apt.status === "Completed" ? "bg-purple-50 text-purple-700 border border-purple-200" :
                          apt.status === "No Show" ? "bg-amber-50 text-amber-700 border border-amber-200" :
                          "bg-red-50 text-red-700 border border-red-200"
                        }`}>
                          {apt.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {apt.status !== "Completed" && apt.status !== "Cancelled" && (
                            <>
                              <button
                                onClick={() => handleAppointmentCheckIn(apt)}
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                Check-In
                              </button>
                              {apt.status === "Scheduled" && (
                                <button
                                  onClick={() => handleConfirmAppointment(apt.id)}
                                  className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                              )}
                              <button
                                onClick={() => handleMarkNoShow(apt.id)}
                                title="Mark as No Show"
                                className="px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                No Show
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {appointments.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">No appointments scheduled.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 9. TAB: REPORTS — COMPLETE ANALYTICS (8 Report Categories) */}
      {/* ============================================================== */}
      {activeTab === "reports" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-800 uppercase tracking-wider">Reports</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportToCSV(reportData, `Report_${activeReportSubtab}`)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
              >
                <ArrowDownTrayIcon className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer"
              >
                <PrinterIcon className="w-4 h-4" />
                <span>Print Report</span>
              </button>
            </div>
          </div>

          {/* 8 Report Sub-Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 text-xs font-semibold">
            {[
              { key: "daily", label: "A. Daily Visitor" },
              { key: "monthly", label: "B. Monthly Visitor" },
              { key: "department", label: "C. Department-Wise" },
              { key: "employee", label: "D. Employee-Wise" },
              { key: "category", label: "E. Visitor Category" },
              { key: "checkin-checkout", label: "F. Check-In / Out" },
              { key: "pending-checkout", label: "G. Pending Check-Out" },
              { key: "appointments", label: "H. Appointments" }
            ].map((sub) => (
              <button
                key={sub.key}
                onClick={() => {
                  setActiveReportSubtab(sub.key);
                  loadReportData(sub.key, reportDateFilter);
                }}
                className={`px-3.5 py-2 rounded-xl whitespace-nowrap transition-colors cursor-pointer ${
                  activeReportSubtab === sub.key
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {/* Quick Date Filters & Single Month Calendar Picker */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {["all", "today", "yesterday", "this_week", "this_month", "previous_month"].map((f) => (
                <button
                  key={f}
                  onClick={() => {
                    setReportDateFilter(f);
                    loadReportData(activeReportSubtab, f);
                  }}
                  className={`px-3 py-1.5 rounded-xl font-semibold capitalize transition-all cursor-pointer ${
                    reportDateFilter === f
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {f === "all" ? "All Records" : f.replace("_", " ")}
                </button>
              ))}
            </div>

            {/* Single Month Calendar Picker */}
            <div className="flex items-center gap-2 text-xs">
              <div className={`flex items-center gap-2 border rounded-xl px-3 py-1.5 transition-all ${
                reportDateFilter === "custom_month"
                  ? "bg-indigo-50/70 border-indigo-300 ring-2 ring-indigo-500/20"
                  : "bg-slate-50 border-slate-200/90"
              }`}>
                <CalendarDaysIcon className={`w-4 h-4 shrink-0 ${reportDateFilter === "custom_month" ? "text-indigo-600" : "text-slate-500"}`} />
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">Month:</span>
                <input
                  type="month"
                  value={reportMonth}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      setReportMonth(val);
                      setReportDateFilter("custom_month");
                      loadReportData(activeReportSubtab, "custom_month", val);
                    }
                  }}
                  className="px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-none cursor-pointer shadow-2xs"
                />
              </div>

              {reportDateFilter === "custom_month" && (
                <button
                  type="button"
                  onClick={() => {
                    setReportDateFilter("today");
                    loadReportData(activeReportSubtab, "today");
                  }}
                  className="px-2.5 py-1.5 text-xs text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl font-semibold transition cursor-pointer"
                  title="Reset to Today"
                >
                  ✕ Reset
                </button>
              )}
            </div>
          </div>

          {/* Report Data Display */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {activeReportSubtab.replace("-", " ")} Report Results
              </span>
              <span className="text-xs text-slate-500">Total Entries: <strong>{reportData.length}</strong></span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    {reportData.length > 0 &&
                      Object.keys(reportData[0])
                        .filter((k) => !["id", "photo", "visitor_photo", "qrCodeDataUrl"].includes(k))
                        .map((header) => (
                          <th key={header} className="py-3 px-4 capitalize">
                            {header.replace(/_/g, " ")}
                          </th>
                        ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {reportData.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      {Object.keys(row)
                        .filter((k) => !["id", "photo", "visitor_photo", "qrCodeDataUrl"].includes(k))
                        .map((k) => (
                          <td key={k} className="py-3 px-4">
                            {"" + (row[k] ?? "—")}
                          </td>
                        ))}
                    </tr>
                  ))}
                  {reportData.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">No records found for the selected timeframe.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 10. TAB: SETTINGS */}
      {/* ============================================================== */}
      {activeTab === "settings" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 w-full space-y-5">
          <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Reception Settings, Module Reports & Dashboard Controls</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Access All Visitors, Attendance & Appointments reports, update dashboard layout/work records, and configure front desk rules.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleTabChange("overview")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              <span>View Dashboard</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Subtabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 text-xs font-semibold">
            {[
              { key: "module-reports", label: "Sidebar Module Reports" },
              { key: "dashboard-fix", label: "Dashboard & Work Corrections" },
              { key: "categories", label: "Visitor Categories" },
              { key: "purposes", label: "Visit Purposes" }
            ].map((sub) => (
              <button
                key={sub.key}
                type="button"
                onClick={() => setActiveSettingsSubtab(sub.key)}
                className={`px-3.5 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeSettingsSubtab === sub.key
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {/* Subtab A: Sidebar Module Reports (All Visitors, Attendance, Appointments) */}
          {activeSettingsSubtab === "module-reports" && (() => {
            const visitorRows = settingsReportsData.visitors?.length ? settingsReportsData.visitors : visitors;
            const attendanceRows = settingsReportsData.attendance?.length
              ? settingsReportsData.attendance
              : visitors.filter((v) => v.check_in_time || ["Checked In", "Inside", "Checked Out"].includes(v.visitor_status));
            const appointmentRows = settingsReportsData.appointments?.length ? settingsReportsData.appointments : appointments;

            const activeRows =
              settingsReportModule === "visitors"
                ? visitorRows
                : settingsReportModule === "attendance"
                ? attendanceRows
                : appointmentRows;

            const moduleCards = [
              {
                key: "visitors",
                title: "All Visitors Report",
                sub: "Directory, categories & visit history",
                count: visitorRows.length,
                badge: `${visitorRows.filter((v) => (v.visitor_status || v.visit_status) === "Checked Out").length} Completed`,
                grad: "from-blue-50 via-indigo-50/70 to-white border-blue-200",
                iconBg: "bg-blue-600 text-white",
                icon: UserGroupIcon,
                fullTab: "daily"
              },
              {
                key: "attendance",
                title: "Attendance Report",
                sub: "Visitor Check-In, Check-Out & pending exits",
                count: attendanceRows.length,
                badge: `${attendanceRows.filter((v) => ["Checked In", "Inside"].includes(v.visitor_status || v.visit_status)).length} Inside`,
                grad: "from-emerald-50 via-teal-50/70 to-white border-emerald-200",
                iconBg: "bg-emerald-600 text-white",
                icon: ClockIcon,
                fullTab: "checkin-checkout"
              },
              {
                key: "appointments",
                title: "Appointments Report",
                sub: "Scheduled, confirmed & check-in conversions",
                count: appointmentRows.length,
                badge: `${appointmentRows.filter((a) => ["Scheduled", "Confirmed"].includes(a.status)).length} Upcoming`,
                grad: "from-purple-50 via-violet-50/70 to-white border-purple-200",
                iconBg: "bg-purple-600 text-white",
                icon: CalendarDaysIcon,
                fullTab: "appointments"
              }
            ];

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                    {[
                      { k: "today", label: "Today" },
                      { k: "this_week", label: "This Week" },
                      { k: "this_month", label: "This Month" }
                    ].map((tf) => (
                      <button
                        key={tf.k}
                        type="button"
                        onClick={() => {
                          setSettingsReportFilter(tf.k);
                          loadSettingsModuleReports(tf.k);
                        }}
                        className={`px-3 py-1.5 rounded-xl cursor-pointer transition-colors ${
                          settingsReportFilter === tf.k
                            ? "bg-slate-900 text-white shadow-2xs"
                            : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {tf.label}
                      </button>
                    ))}
                    <span className="ml-2 text-[11px] text-slate-500">
                      Branch: <strong className="text-slate-700">{selectedBranch === "ALL" ? "All Branches" : selectedBranch}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportToCSV(activeRows, `Reception_${settingsReportModule}_Report`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <ArrowDownTrayIcon className="w-4 h-4" />
                      <span>Export {settingsReportModule === "visitors" ? "Visitors" : settingsReportModule === "attendance" ? "Attendance" : "Appointments"} CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePrint}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <PrinterIcon className="w-4 h-4" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>

                {/* 3 Sidebar Module Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {moduleCards.map((mc) => {
                    const McIcon = mc.icon;
                    const isSelected = settingsReportModule === mc.key;
                    return (
                      <div
                        key={mc.key}
                        onClick={() => setSettingsReportModule(mc.key)}
                        className={`bg-gradient-to-br ${mc.grad} rounded-2xl p-4 border transition-all cursor-pointer ${
                          isSelected ? "ring-2 ring-indigo-500 shadow-sm" : "hover:shadow-xs"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className={`w-9 h-9 rounded-xl ${mc.iconBg} flex items-center justify-center shadow-2xs`}>
                            <McIcon className="w-4 h-4" />
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 text-slate-700 border border-slate-200/70">
                            {mc.badge}
                          </span>
                        </div>
                        <div className="mt-3 flex items-end justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">{mc.title}</h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">{mc.sub}</p>
                          </div>
                          <div className="text-2xl font-extrabold text-slate-900">{mc.count}</div>
                        </div>
                        <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-semibold">
                          <span className={isSelected ? "text-indigo-700" : "text-slate-500"}>
                            {isSelected ? "Showing Preview Below" : "Click to Preview"}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveReportSubtab(mc.fullTab);
                              handleTabChange("reports");
                            }}
                            className="text-indigo-600 hover:underline cursor-pointer"
                          >
                            Full Report Desk →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Module Report Table Preview */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      {settingsReportModule === "visitors" && "All Visitors Report Preview"}
                      {settingsReportModule === "attendance" && "Attendance (Check-In / Check-Out) Report Preview"}
                      {settingsReportModule === "appointments" && "Appointments Report Preview"}
                    </div>
                    <span className="text-xs text-slate-500">Records: <strong>{activeRows.length}</strong></span>
                  </div>
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-500 uppercase font-bold">
                        <tr>
                          <th className="py-2.5 px-3">Name / Code</th>
                          <th className="py-2.5 px-3">Host & Dept</th>
                          <th className="py-2.5 px-3">Branch</th>
                          <th className="py-2.5 px-3">
                            {settingsReportModule === "appointments" ? "Appointment Slot" : "Check-In / Out"}
                          </th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {activeRows.slice(0, 25).map((row, i) => (
                          <tr key={row.id || i} className="hover:bg-slate-50/60">
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">{row.visitor_name || "Guest"}</div>
                              <div className="text-[10px] font-mono text-indigo-600">
                                {row.visitor_code || row.visit_code || row.appointment_code || "—"}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-slate-800">{row.person_to_meet || row.host_employee_name || "—"}</div>
                              <div className="text-[10px] text-slate-400">{row.department || "General"}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{row.branch || "Corporate HQ"}</td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                              {settingsReportModule === "appointments"
                                ? `${row.appointment_date ? formatDate(row.appointment_date) : "—"} ${row.start_time || ""}`
                                : `${(row.check_in_time || row.check_in_at) ? new Date(row.check_in_time || row.check_in_at).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Not In"} ${(row.check_out_time || row.check_out_at) ? `→ ${new Date(row.check_out_time || row.check_out_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`
                              }
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                                {row.visitor_status || row.visit_status || row.status || "Recorded"}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {activeRows.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400">
                              No report records found for the selected timeframe/branch.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Subtab B: Dashboard Configuration & Work Corrections */}
          {activeSettingsSubtab === "dashboard-fix" && (() => {
            const filteredCorrectionVisitors = visitors.filter((v) => {
              if (correctionStatusFilter === "INSIDE" && !["Checked In", "Inside"].includes(v.visitor_status)) return false;
              if (correctionStatusFilter === "EXPECTED" && v.visitor_status !== "Expected") return false;
              if (correctionSearch.trim()) {
                const q = correctionSearch.toLowerCase();
                return (
                  (v.visitor_name && v.visitor_name.toLowerCase().includes(q)) ||
                  (v.visitor_code && v.visitor_code.toLowerCase().includes(q)) ||
                  (v.mobile_number && v.mobile_number.includes(q)) ||
                  (v.person_to_meet && v.person_to_meet.toLowerCase().includes(q)) ||
                  (v.department && v.department.toLowerCase().includes(q))
                );
              }
              return true;
            });

            return (
              <div className="space-y-5 text-xs">
                {/* Part 1: Dashboard Display & Filter Settings */}
                <form onSubmit={handleSaveDashboardSettings} className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <PresentationChartBarIcon className="w-4 h-4 text-indigo-600" />
                        <span>Dashboard Display & Default Scope</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Configure which branch, chart mode, and dashboard sections appear by default on the Reception Analytical Dashboard.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const defaults = {
                          defaultBranch: "ALL",
                          defaultAnalyticsView: "daily",
                          showKpis: true,
                          showCharts: true,
                          showOperations: true,
                          showWorkspaces: true
                        };
                        setDashboardSettings(defaults);
                        localStorage.setItem("hrms_reception_dashboard_settings", JSON.stringify(defaults));
                        setSelectedBranch("ALL");
                        setOverviewAnalyticsView("daily");
                        setSuccessMsg("Dashboard settings reset to default.");
                      }}
                      className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 rounded-xl font-semibold text-slate-600 cursor-pointer"
                    >
                      Reset Defaults
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Default Dashboard Branch Filter</label>
                      <select
                        value={dashboardSettings.defaultBranch || "ALL"}
                        onChange={(e) => setDashboardSettings({ ...dashboardSettings, defaultBranch: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                      >
                        <option value="ALL">All Branches ({receptionBranches.length || 0})</option>
                        {receptionBranches.map((b) => (
                          <option key={b.id || b.branch_name} value={b.branch_name}>
                            {b.branch_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Default Footfall Trend Graph</label>
                      <select
                        value={dashboardSettings.defaultAnalyticsView || "daily"}
                        onChange={(e) => setDashboardSettings({ ...dashboardSettings, defaultAnalyticsView: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                      >
                        <option value="daily">Daily Graph (Last 30 Days)</option>
                        <option value="weekly">Weekly Graph (Last 4 Weeks)</option>
                        <option value="monthly">Monthly Graph (Last 6 Months)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                    {[
                      { k: "showKpis", label: "KPI Summary Strip (6 Cards)" },
                      { k: "showCharts", label: "Analytical Charts (Trend / Mix / Dept)" },
                      { k: "showOperations", label: "Desk Operations Feed & Tables" },
                      { k: "showWorkspaces", label: "Quick Workspaces Strip" }
                    ].map((opt) => (
                      <label key={opt.k} className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={dashboardSettings[opt.k] !== false}
                          onChange={(e) => setDashboardSettings({ ...dashboardSettings, [opt.k]: e.target.checked })}
                          className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                        />
                        <span className="font-semibold text-slate-700">{opt.label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer flex items-center gap-1.5 shadow-xs"
                    >
                      <CheckIcon className="w-4 h-4" />
                      <span>Save & Apply to Dashboard</span>
                    </button>
                  </div>
                </form>

                {/* Part 2: Receptionist Desk Record & Work Corrections */}
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <PencilSquareIcon className="w-4 h-4 text-amber-600" />
                        <span>Fix / Update Receptionist Desk Work (Live Records)</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Correct wrong visitor details, fix department/branch/host assignment, complete missed check-outs, or adjust visit status directly.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTabChange("appointments")}
                        className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl font-semibold cursor-pointer"
                      >
                        Fix Appointments →
                      </button>
                    </div>
                  </div>

                  <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={correctionSearch}
                      onChange={(e) => setCorrectionSearch(e.target.value)}
                      placeholder="Search visitor name, code, mobile, host, department..."
                      className="flex-1 min-w-[220px] px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      {[
                        { k: "ALL", label: "All Records" },
                        { k: "INSIDE", label: "Currently Inside" },
                        { k: "EXPECTED", label: "Expected / Pending" }
                      ].map((st) => (
                        <button
                          key={st.k}
                          type="button"
                          onClick={() => setCorrectionStatusFilter(st.k)}
                          className={`px-3 py-1.5 rounded-xl font-semibold cursor-pointer ${
                            correctionStatusFilter === st.k
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="overflow-x-auto max-h-80">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-500 uppercase font-bold">
                        <tr>
                          <th className="py-2.5 px-3">Visitor</th>
                          <th className="py-2.5 px-3">Host & Dept</th>
                          <th className="py-2.5 px-3">Branch</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Correction Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {filteredCorrectionVisitors.slice(0, 20).map((v) => (
                          <tr key={v.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900">{v.visitor_name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{v.visitor_code} • {v.mobile_number}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-medium text-slate-800">{v.person_to_meet || "—"}</div>
                              <div className="text-[10px] text-slate-400">{v.department || "General"}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{v.branch || "Corporate HQ"}</td>
                            <td className="py-2.5 px-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                ["Checked In", "Inside"].includes(v.visitor_status)
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : v.visitor_status === "Checked Out"
                                  ? "bg-slate-100 text-slate-700"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}>
                                {v.visitor_status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => openEditVisitorModal(v)}
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                              >
                                Edit / Fix
                              </button>
                              {["Checked In", "Inside"].includes(v.visitor_status) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedVisitor(v);
                                    setShowCheckOutModal(true);
                                  }}
                                  className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                                >
                                  Check-Out
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                        {filteredCorrectionVisitors.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400">
                              No visitor records match your search/filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Subtab 1: Categories */}
          {activeSettingsSubtab === "categories" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Custom Visitor Categories</h3>
                  <p className="text-xs text-slate-500">Configure classification categories for visitors (e.g., VIP, Vendor, Client, Interviewee).</p>
                </div>
                <button
                  onClick={() => {
                    setCategoryForm({ id: null, name: "", category_name: "", description: "", badge_color: "indigo", is_active: 1 });
                    setShowCategoryModal(true);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <PlusIcon className="w-4 h-4" /> Add Category
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                {categoriesList && categoriesList.length > 0 ? (
                  categoriesList.map((c) => (
                    <div key={c.id} className="p-4 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center font-bold text-indigo-700 text-sm">
                          {(c.name || c.category_name || "C")[0].toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{c.name || c.category_name}</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              c.is_active !== 0 ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-slate-100 text-slate-500"
                            }`}>
                              {c.is_active !== 0 ? "Active" : "Inactive"}
                            </span>
                          </div>
                          <p className="text-slate-500 text-xs mt-0.5">{c.description || "General visitor category"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setCategoryForm({
                              id: c.id,
                              name: c.name || c.category_name,
                              category_name: c.name || c.category_name,
                              description: c.description || "",
                              badge_color: c.badge_color || "indigo",
                              is_active: c.is_active !== undefined ? c.is_active : 1
                            });
                            setShowCategoryModal(true);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer transition-colors"
                          title="Edit Category"
                        >
                          <PencilSquareIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(c.id, c.name || c.category_name)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200 cursor-pointer transition-colors"
                          title="Delete Category"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-slate-400 text-xs">No visitor categories defined yet.</div>
                )}
              </div>
            </div>
          )}

          {/* Subtab 2: Purposes */}
          {activeSettingsSubtab === "purposes" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Visit Purpose Master</h3>
                  <p className="text-xs text-slate-500">Define meeting purposes, permissible durations, and operational rules.</p>
                </div>
                <button
                  onClick={() => {
                    setPurposeForm({ id: null, name: "", purpose_name: "", description: "", allowed_duration_minutes: 60, is_active: 1 });
                    setShowPurposeModal(true);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <PlusIcon className="w-4 h-4" /> Add Purpose
                </button>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                {purposesList && purposesList.length > 0 ? (
                  purposesList.map((p) => (
                    <div key={p.id} className="p-4 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center font-bold text-purple-700 text-sm">
                          {(p.name || p.purpose_name || "P")[0].toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{p.name || p.purpose_name}</span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              <ClockIcon className="w-3 h-3 text-slate-500" />
                              {p.allowed_duration_minutes || p.duration || 60} mins
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              p.is_active !== 0 ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-slate-100 text-slate-500"
                            }`}>
                              {p.is_active !== 0 ? "Active" : "Inactive"}
                            </span>
                          </div>
                          <p className="text-slate-500 text-xs mt-0.5">{p.description || "Standard appointment & visit purpose"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setPurposeForm({
                              id: p.id,
                              name: p.name || p.purpose_name,
                              purpose_name: p.name || p.purpose_name,
                              description: p.description || "",
                              allowed_duration_minutes: p.allowed_duration_minutes || p.duration || 60,
                              is_active: p.is_active !== undefined ? p.is_active : 1
                            });
                            setShowPurposeModal(true);
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-indigo-600 cursor-pointer transition-colors"
                          title="Edit Purpose"
                        >
                          <PencilSquareIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeletePurpose(p.id, p.name || p.purpose_name)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200 cursor-pointer transition-colors"
                          title="Delete Purpose"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-slate-400 text-xs">No visit purposes defined yet.</div>
                )}
              </div>
            </div>
          )}

          {/* Subtab 3: Pass & Badge Settings */}
          {activeSettingsSubtab === "pass" && (
            <form onSubmit={handleSavePassSettings} className="space-y-5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Badge Formatting Card */}
                <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <IdentificationIcon className="w-4 h-4 text-indigo-600" />
                    Badge Layout & Identification
                  </h3>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Pass Number Format</label>
                    <select
                      value={passConfig.pass_format || "PASS-YYYY-XXXX"}
                      onChange={(e) => setPassConfig({ ...passConfig, pass_format: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="PASS-YYYY-XXXX">PASS-YYYY-XXXX (e.g. PASS-2026-0042)</option>
                      <option value="GP-[DDMM]-XXXX">GP-[DDMM]-XXXX (Daily Gate Pass e.g. GP-2811-0012)</option>
                      <option value="NIB-VIS-[NUM]">NIB-VIS-[NUM] (Company Prefixed e.g. NIB-VIS-1089)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Organization Name on Badge</label>
                    <input
                      type="text"
                      value={passConfig.company_name || "NIB Insurance"}
                      onChange={(e) => setPassConfig({ ...passConfig, company_name: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      placeholder="e.g. NIB Insurance"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Validity Window (Hours)</label>
                      <input
                        type="number"
                        min="1"
                        max="72"
                        value={passConfig.validity_hours || 8}
                        onChange={(e) => setPassConfig({ ...passConfig, validity_hours: parseInt(e.target.value, 10) || 8 })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Badge Color Theme</label>
                      <select
                        value={passConfig.badge_template || "Modern Indigo"}
                        onChange={(e) => setPassConfig({ ...passConfig, badge_template: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      >
                        <option value="Modern Indigo">Modern Indigo</option>
                        <option value="Corporate Slate">Corporate Slate</option>
                        <option value="Emerald Green">Emerald Green</option>
                        <option value="Minimalist Light">Minimalist Light</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Security Requirements Card */}
                <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <ShieldCheckIcon className="w-4 h-4 text-emerald-600" />
                    Security & Verification Protocols
                  </h3>
                  <div className="space-y-3 pt-1">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passConfig.show_qr_code !== 0}
                        onChange={(e) => setPassConfig({ ...passConfig, show_qr_code: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Verification QR Code on Pass</span>
                        <p className="text-[11px] text-slate-500">Prints an encrypted QR barcode for fast turnstile or guard gate scanning.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passConfig.show_photo !== 0}
                        onChange={(e) => setPassConfig({ ...passConfig, show_photo: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Visitor Photo on Badge</span>
                        <p className="text-[11px] text-slate-500">Prints live captured photo on the physical badge badge card.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passConfig.require_id_proof !== 0}
                        onChange={(e) => setPassConfig({ ...passConfig, require_id_proof: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Mandatory ID Document Check</span>
                        <p className="text-[11px] text-slate-500">Requires receptionist to record and verify Aadhaar/Govt ID before pass issuance.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passConfig.auto_print_badge !== 0 || deskSettings.autoPrintPassOnCheckin}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setPassConfig({ ...passConfig, auto_print_badge: checked ? 1 : 0 });
                          setDeskSettings({ ...deskSettings, autoPrintPassOnCheckin: checked });
                          localStorage.setItem("hrms_reception_desk_settings", JSON.stringify({ ...deskSettings, autoPrintPassOnCheckin: checked }));
                        }}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Auto-Print Badge on Check-In</span>
                        <p className="text-[11px] text-slate-500">Instantly opens the system badge print preview dialog upon successful visitor arrival.</p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <CheckIcon className="w-4 h-4" /> Save Pass & Badge Settings
                </button>
              </div>
            </form>
          )}

          {/* Subtab 4: Notifications */}
          {activeSettingsSubtab === "notifications" && (
            <form onSubmit={handleSaveNotificationSettings} className="space-y-5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Host & Meeting Alerts */}
                <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <BellIcon className="w-4 h-4 text-indigo-600" />
                    Host Arrival & Meeting Alerts
                  </h3>
                  <div className="space-y-3 pt-1">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notificationConfig.notify_on_checkin !== 0}
                        onChange={(e) => setNotificationConfig({ ...notificationConfig, notify_on_checkin: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Host In-App Arrival Prompt</span>
                        <p className="text-[11px] text-slate-500">Send instant dashboard notification to host employee upon visitor check-in.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notificationConfig.notify_host_arrival !== 0}
                        onChange={(e) => setNotificationConfig({ ...notificationConfig, notify_host_arrival: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Host Mobile SMS / WhatsApp Alert</span>
                        <p className="text-[11px] text-slate-500">Dispatches direct SMS alert with visitor details to the host employee's phone.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notificationConfig.notify_on_registration !== 0}
                        onChange={(e) => setNotificationConfig({ ...notificationConfig, notify_on_registration: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Email Calendar & Pre-Registration Invite</span>
                        <p className="text-[11px] text-slate-500">Sends formal email confirmation with meeting schedule and location directions.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notificationConfig.notify_on_appointment !== 0}
                        onChange={(e) => setNotificationConfig({ ...notificationConfig, notify_on_appointment: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Appointment Reminder (15 mins prior)</span>
                        <p className="text-[11px] text-slate-500">Alerts both host employee and front desk 15 minutes before scheduled appointments.</p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Desk Operations & Security Protocols */}
                <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <ExclamationTriangleIcon className="w-4 h-4 text-amber-600" />
                    Security & Front Desk Chimes
                  </h3>
                  <div className="space-y-3 pt-1">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={notificationConfig.notify_on_checkout !== 0}
                        onChange={(e) => setNotificationConfig({ ...notificationConfig, notify_on_checkout: e.target.checked ? 1 : 0 })}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Overstay Security Alert</span>
                        <p className="text-[11px] text-slate-500">Notifies security desk if a visitor remains inside past the authorized duration.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deskSettings.audioChimeEnabled ?? true}
                        onChange={(e) => {
                          const updated = { ...deskSettings, audioChimeEnabled: e.target.checked };
                          setDeskSettings(updated);
                          localStorage.setItem("hrms_reception_desk_settings", JSON.stringify(updated));
                        }}
                        className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Front Desk Audio Arrival Chime</span>
                        <p className="text-[11px] text-slate-500">Plays an audio chime on the receptionist terminal when a visitor checks in.</p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <CheckIcon className="w-4 h-4" /> Save Notification Protocols
                </button>
              </div>
            </form>
          )}

          {/* Subtab 5: Terminal Preferences */}
          {activeSettingsSubtab === "terminal" && (
            <form onSubmit={handleSaveDeskSettings} className="space-y-5 text-xs">
              <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Cog6ToothIcon className="w-4 h-4 text-indigo-600" />
                  Reception Terminal Station Preferences
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Terminal ID</label>
                    <input
                      type="text"
                      value={deskSettings.terminalId || "DESK-TERM-01"}
                      onChange={(e) => setDeskSettings({ ...deskSettings, terminalId: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Desk / Station Location</label>
                    <input
                      type="text"
                      value={deskSettings.deskLocation || "Main Lobby - Ground Floor / Counter A"}
                      onChange={(e) => setDeskSettings({ ...deskSettings, deskLocation: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Assigned Facility Branch</label>
                    <select
                      value={deskSettings.defaultBranch || (receptionBranches[0]?.branch_name || "ALL")}
                      onChange={(e) => setDeskSettings({ ...deskSettings, defaultBranch: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="ALL">All Branches ({receptionBranches.length || 0})</option>
                      {receptionBranches.map((b) => (
                        <option key={b.id || b.branch_name} value={b.branch_name}>
                          {b.branch_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Desk Opening Time</label>
                    <input
                      type="time"
                      value={deskSettings.openingTime || "08:30"}
                      onChange={(e) => setDeskSettings({ ...deskSettings, openingTime: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Desk Closing Time</label>
                    <input
                      type="time"
                      value={deskSettings.closingTime || "18:30"}
                      onChange={(e) => setDeskSettings({ ...deskSettings, closingTime: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    />
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deskSettings.fastScanMode ?? false}
                        onChange={(e) => setDeskSettings({ ...deskSettings, fastScanMode: e.target.checked })}
                        className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                      />
                      <span className="font-semibold text-slate-800">Express Scanner Priority Mode</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <CheckIcon className="w-4 h-4" /> Save Station Preferences
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODALS */}
      {/* ============================================================== */}

      {/* 1. PRINT PASS BADGE MODAL */}
      {showPrintPassModal && activePassBadge && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full overflow-hidden border border-slate-100">
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-5 text-center relative">
              <button
                onClick={() => setShowPrintPassModal(false)}
                className="absolute right-4 top-4 text-white/80 hover:text-white font-bold cursor-pointer"
              >
                ✕
              </button>
              <h3 className="text-base font-bold uppercase tracking-wider">Visitor Gate Pass</h3>
              <p className="text-xs text-white/80 mt-0.5">{activePassBadge.branch || "Headquarters"}</p>
            </div>
            <div className="p-6 text-center space-y-4">
              {activePassBadge.photo ? (
                <img
                  src={activePassBadge.photo}
                  alt={activePassBadge.visitorName}
                  className="w-20 h-20 rounded-2xl mx-auto object-cover border-2 border-indigo-200 shadow-xs"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl mx-auto bg-indigo-50 border-2 border-indigo-200 flex items-center justify-center text-indigo-600 font-bold text-2xl">
                  {activePassBadge.visitorName?.charAt(0) || "V"}
                </div>
              )}
              <div>
                <h4 className="text-lg font-bold text-slate-900">{activePassBadge.visitorName}</h4>
                <p className="text-xs text-slate-500">{activePassBadge.organization || "Guest"}</p>
              </div>

              {activePassBadge.qrCodeDataUrl && (
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 inline-block mx-auto">
                  <img src={activePassBadge.qrCodeDataUrl} alt="Gate Pass QR" className="w-36 h-36 mx-auto" />
                  <span className="text-[10px] text-slate-500 font-mono mt-1 block">Scan for Gate Verification</span>
                </div>
              )}

              <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1 text-left">
                <div>Pass #: <strong className="font-mono text-indigo-600">{activePassBadge.passNumber}</strong></div>
                <div>Host: <strong className="text-slate-800">{activePassBadge.personToMeet}</strong> ({activePassBadge.department || "General"})</div>
                <div>Date & Time: <span className="font-mono text-slate-600">{activePassBadge.visitDate} {activePassBadge.entryTime}</span></div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => setShowPrintPassModal(false)}
                  className="flex-1 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={handlePrint}
                  className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <PrinterIcon className="w-4 h-4" />
                  <span>Print Pass</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. VISITOR DETAILS MODAL */}
      {showDetailsModal && selectedVisitor && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Visitor Profile Details</h3>
              <button onClick={() => setShowDetailsModal(false)} className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3">
                {selectedVisitor.photo || selectedVisitor.visitor_photo ? (
                  <img src={selectedVisitor.photo || selectedVisitor.visitor_photo} alt={selectedVisitor.visitor_name} className="w-16 h-16 rounded-xl object-cover border" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-indigo-50 border flex items-center justify-center text-indigo-600 font-bold text-xl">
                    {selectedVisitor.visitor_name?.charAt(0) || "V"}
                  </div>
                )}
                <div>
                  <h4 className="text-base font-bold text-slate-900">{selectedVisitor.visitor_name}</h4>
                  <p className="text-slate-500">{selectedVisitor.organization || selectedVisitor.company_name || "Guest"} • {selectedVisitor.visitor_category || "General"}</p>
                  <span className="font-mono text-indigo-600 font-bold">{selectedVisitor.visitor_code || selectedVisitor.visit_code}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl">
                <div><strong>Mobile:</strong> {selectedVisitor.mobile_number || "—"}</div>
                <div><strong>Email:</strong> {selectedVisitor.email || "—"}</div>
                <div><strong>Host to Meet:</strong> {selectedVisitor.person_to_meet}</div>
                <div><strong>Department:</strong> {selectedVisitor.department || "General"}</div>
                <div><strong>Purpose:</strong> {selectedVisitor.purpose_of_visit || selectedVisitor.visit_purpose || "Meeting"}</div>
                <div><strong>Status:</strong> {selectedVisitor.visitor_status || selectedVisitor.visit_status}</div>
                <div><strong>ID Proof:</strong> {selectedVisitor.id_type || "Aadhaar"} ({selectedVisitor.id_number || "—"})</div>
                <div><strong>Vehicle #:</strong> {selectedVisitor.vehicle_number || "—"}</div>
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDetailsModal(false);
                  openEditVisitorModal(selectedVisitor);
                }}
                className="px-4 py-2 border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Edit / Correct Details
              </button>
              <button onClick={() => setShowDetailsModal(false)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2B. EDIT / CORRECT VISITOR DETAILS MODAL */}
      {showEditModal && selectedVisitor && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit & Correct Visitor Record</h3>
                <p className="text-[11px] text-slate-500">
                  Update incorrect host, branch, department, status, or visitor info ({selectedVisitor.visitor_code})
                </p>
              </div>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleUpdateVisitorSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Visitor Name</label>
                  <input
                    type="text"
                    required
                    value={editVisitorForm.visitor_name || ""}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, visitor_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="text"
                    value={editVisitorForm.mobile_number || ""}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, mobile_number: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Organization / Company</label>
                  <input
                    type="text"
                    value={editVisitorForm.organization || ""}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, organization: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Visitor Category</label>
                  <select
                    value={editVisitorForm.visitor_category || "Guest"}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, visitor_category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {["Guest", "Vendor", "Client", "Interview Candidate", "VIP", "Government Official", "Contractor"].map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Person to Meet (Host)</label>
                  <input
                    type="text"
                    value={editVisitorForm.person_to_meet || ""}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, person_to_meet: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={editVisitorForm.department || ""}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branch</label>
                  <select
                    value={editVisitorForm.branch || ""}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, branch: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="">Select Branch</option>
                    {receptionBranches.map((b) => (
                      <option key={b.id || b.branch_name} value={b.branch_name}>{b.branch_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Visit Status</label>
                  <select
                    value={editVisitorForm.visitor_status || "Expected"}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, visitor_status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-semibold"
                  >
                    <option value="Expected">Expected</option>
                    <option value="Checked In">Checked In</option>
                    <option value="Checked Out">Checked Out</option>
                    <option value="Pending Approval">Pending Approval</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Visit Purpose</label>
                  <input
                    type="text"
                    value={editVisitorForm.purpose_of_visit || ""}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, purpose_of_visit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expected Duration (mins)</label>
                  <input
                    type="number"
                    min="10"
                    max="720"
                    value={editVisitorForm.expected_duration || 60}
                    onChange={(e) => setEditVisitorForm({ ...editVisitorForm, expected_duration: parseInt(e.target.value, 10) || 60 })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Correction Remarks / Notes</label>
                <input
                  type="text"
                  value={editVisitorForm.remarks || ""}
                  onChange={(e) => setEditVisitorForm({ ...editVisitorForm, remarks: e.target.value })}
                  placeholder="Reason for edit or front desk notes"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <CheckIcon className="w-4 h-4" />
                  <span>Save Correction</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. CHECK-OUT CONFIRMATION MODAL */}
      {showCheckOutModal && (selectedVisitor || selectedVisit) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Confirm Visitor Check-Out</h3>
              <button onClick={() => setShowCheckOutModal(false)} className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>
            <div className="space-y-3 text-xs">
              <p className="text-slate-600">
                Are you sure you want to check out <strong>{(selectedVisit || selectedVisitor).visitor_name}</strong>? Server timestamp will be captured.
              </p>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Check-Out Remarks</label>
                <input
                  type="text"
                  value={exitRemarks}
                  onChange={(e) => setExitRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Visitor Feedback Rating (1 to 5 Stars)</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setExitRating(star)}
                      className="cursor-pointer"
                    >
                      <StarIcon className={`w-6 h-6 ${star <= exitRating ? "text-amber-400 fill-amber-400" : "text-slate-300"}`} />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-700 ml-2">{exitRating} / 5 Stars</span>
                </div>
              </div>
            </div>
            <div className="pt-2 flex items-center justify-end gap-3">
              <button onClick={() => setShowCheckOutModal(false)} className="px-4 py-2 border rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button onClick={handleCheckOutSubmit} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer">
                Confirm Check-Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. START NEW VISIT MODAL FOR EXISTING VISITOR */}
      {showStartVisitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Start New Visit for {newVisitForm.visitor_name}</h3>
              <button onClick={() => setShowStartVisitModal(false)} className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleStartNewVisitSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Person to Meet (Host) *</label>
                  <select
                    required
                    value={newVisitForm.person_to_meet}
                    onChange={(e) => {
                      const sel = e.target.value;
                      const emp = directory.find((d) => `${d.firstName || ""} ${d.lastName || ""}`.trim() === sel || d.employee_name === sel);
                      setNewVisitForm({
                        ...newVisitForm,
                        person_to_meet: sel,
                        host_employee_id: emp?.id || emp?.employeeCode || "",
                        department: emp?.department || newVisitForm.department
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
                  >
                    <option value="">Select Host Employee</option>
                    {directory.map((emp) => {
                      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employee_name;
                      return <option key={emp.id} value={name}>{name} ({emp.department})</option>;
                    })}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={newVisitForm.department}
                    onChange={(e) => setNewVisitForm({ ...newVisitForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Visit Purpose</label>
                  <input
                    type="text"
                    value={newVisitForm.visit_purpose}
                    onChange={(e) => setNewVisitForm({ ...newVisitForm, visit_purpose: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    value={newVisitForm.vehicle_number}
                    onChange={(e) => setNewVisitForm({ ...newVisitForm, vehicle_number: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={newVisitForm.check_in_now}
                      onChange={(e) => setNewVisitForm({ ...newVisitForm, check_in_now: e.target.checked })}
                      className="rounded text-indigo-600"
                    />
                    <span>Direct Check-In Now</span>
                  </label>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setShowStartVisitModal(false)} className="px-4 py-2 border rounded-xl font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer">
                  Create Visit Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. INDIVIDUAL VISITOR HISTORY MODAL */}
      {showVisitorHistoryModal && visitorHistoryProfile && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-6 border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Visit History: {visitorHistoryProfile.visitor?.visitor_name}</h3>
                <p className="text-xs text-slate-400">Total visits recorded: {visitorHistoryProfile.totalVisits || 0}</p>
              </div>
              <button onClick={() => setShowVisitorHistoryModal(false)} className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 text-xs">
              {(visitorHistoryProfile.visits || []).map((vst) => (
                <div key={vst.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">{vst.visit_purpose} with {vst.person_to_meet}</div>
                    <div className="text-slate-400 text-[11px]">
                      Date: {vst.expected_visit_date || new Date(vst.created_at).toLocaleDateString()} • In: {vst.check_in_at ? new Date(vst.check_in_at).toLocaleTimeString() : "—"} • Out: {vst.check_out_at ? new Date(vst.check_out_at).toLocaleTimeString() : "—"}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold text-indigo-600">{vst.total_duration_minutes ? `${vst.total_duration_minutes}m` : "—"}</span>
                    <div className="text-[10px] text-slate-400">{vst.visit_status}</div>
                  </div>
                </div>
              ))}
              {(visitorHistoryProfile.visits || []).length === 0 && (
                <div className="py-8 text-center text-slate-400">No visits recorded yet for this visitor.</div>
              )}
            </div>
            <div className="pt-2 flex justify-end">
              <button onClick={() => setShowVisitorHistoryModal(false)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. SCHEDULE APPOINTMENT MODAL */}
      {showScheduleAppointmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Schedule Visitor Appointment</h3>
              <button onClick={() => setShowScheduleAppointmentModal(false)} className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer">✕</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const res = await createAppointment({
                    ...appointmentForm,
                    host_employee_name: appointmentForm.person_to_meet,
                    appointment_time: appointmentForm.start_time,
                    purpose: appointmentForm.meeting_purpose
                  });
                  if (res?.success) {
                    setSuccessMsg("Appointment scheduled successfully!");
                    setShowScheduleAppointmentModal(false);
                    setAppointmentForm(initialAppointmentForm);
                    fetchAppointments().then((r) => r?.success && setAppointments(r.data));
                  }
                } catch (err) {
                  setErrorMsg(err?.message || "Failed to schedule appointment.");
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Visitor Name *</label>
                  <input
                    type="text"
                    required
                    value={appointmentForm.visitor_name}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, visitor_name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={appointmentForm.mobile_number}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, mobile_number: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Host Employee *</label>
                  <select
                    required
                    value={appointmentForm.person_to_meet}
                    onChange={(e) => {
                      const sel = e.target.value;
                      const emp = directory.find((d) => `${d.firstName || ""} ${d.lastName || ""}`.trim() === sel || d.employee_name === sel);
                      setAppointmentForm({
                        ...appointmentForm,
                        person_to_meet: sel,
                        host_employee_id: emp?.id || emp?.employeeCode || "",
                        department: emp?.department || appointmentForm.department
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl bg-white"
                  >
                    <option value="">Select Host</option>
                    {directory.map((emp) => {
                      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employee_name;
                      return <option key={emp.id} value={name}>{name}</option>;
                    })}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={appointmentForm.department}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, department: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={appointmentForm.appointment_date}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, appointment_date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
                  <input
                    type="time"
                    value={appointmentForm.start_time}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, start_time: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Meeting Purpose</label>
                  <input
                    type="text"
                    value={appointmentForm.meeting_purpose}
                    onChange={(e) => setAppointmentForm({ ...appointmentForm, meeting_purpose: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setShowScheduleAppointmentModal(false)} className="px-4 py-2 border rounded-xl font-semibold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer">
                  Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. ADD / EDIT CATEGORY MODAL */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 border border-slate-100 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">
              {categoryForm.id ? "Edit Visitor Category" : "Add Visitor Category"}
            </h3>
            <div>
              <label className="block font-semibold mb-1 text-slate-700">Category Name *</label>
              <input
                type="text"
                placeholder="e.g. VIP, Client, Vendor, Interviewee"
                value={categoryForm.name || categoryForm.category_name || ""}
                onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value, category_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700">Description</label>
              <input
                type="text"
                placeholder="Category details or security tier"
                value={categoryForm.description || ""}
                onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="cat_active"
                checked={categoryForm.is_active !== 0}
                onChange={(e) => setCategoryForm({ ...categoryForm, is_active: e.target.checked ? 1 : 0 })}
                className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
              />
              <label htmlFor="cat_active" className="font-semibold text-slate-700 cursor-pointer">Active Category</label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCategoryModal(false)}
                className="px-3.5 py-1.5 border border-slate-200 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const catName = categoryForm.name || categoryForm.category_name;
                  if (!catName?.trim()) {
                    setErrorMsg("Please enter category name.");
                    return;
                  }
                  try {
                    const payload = {
                      name: catName.trim(),
                      description: categoryForm.description || "",
                      is_active: categoryForm.is_active !== 0 ? 1 : 0
                    };
                    let res;
                    if (categoryForm.id) {
                      res = await updateVisitorCategory(categoryForm.id, payload);
                    } else {
                      res = await createVisitorCategory(payload);
                    }
                    if (res?.success) {
                      setSuccessMsg(categoryForm.id ? "Category updated successfully." : "Category created successfully.");
                      setShowCategoryModal(false);
                      fetchVisitorCategories().then((r) => r?.success && setCategoriesList(r.data));
                    } else {
                      setErrorMsg(res?.message || "Failed to save category.");
                    }
                  } catch (err) {
                    setErrorMsg("Failed to save category.");
                  }
                }}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer"
              >
                {categoryForm.id ? "Update Category" : "Save Category"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. ADD / EDIT PURPOSE MODAL */}
      {showPurposeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 border border-slate-100 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">
              {purposeForm.id ? "Edit Visit Purpose" : "Add Visit Purpose"}
            </h3>
            <div>
              <label className="block font-semibold mb-1 text-slate-700">Purpose Name *</label>
              <input
                type="text"
                placeholder="e.g. Vendor Delivery, Job Interview"
                value={purposeForm.name || purposeForm.purpose_name || ""}
                onChange={(e) => setPurposeForm({ ...purposeForm, name: e.target.value, purpose_name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700">Description</label>
              <input
                type="text"
                placeholder="Brief purpose context"
                value={purposeForm.description || ""}
                onChange={(e) => setPurposeForm({ ...purposeForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 text-slate-700">Default Duration (Minutes)</label>
              <input
                type="number"
                min="10"
                max="720"
                value={purposeForm.allowed_duration_minutes || 60}
                onChange={(e) => setPurposeForm({ ...purposeForm, allowed_duration_minutes: parseInt(e.target.value, 10) || 60 })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="purp_active"
                checked={purposeForm.is_active !== 0}
                onChange={(e) => setPurposeForm({ ...purposeForm, is_active: e.target.checked ? 1 : 0 })}
                className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
              />
              <label htmlFor="purp_active" className="font-semibold text-slate-700 cursor-pointer">Active Purpose</label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPurposeModal(false)}
                className="px-3.5 py-1.5 border border-slate-200 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const pName = purposeForm.name || purposeForm.purpose_name;
                  if (!pName?.trim()) {
                    setErrorMsg("Please enter purpose name.");
                    return;
                  }
                  try {
                    const payload = {
                      name: pName.trim(),
                      description: purposeForm.description || "",
                      allowed_duration_minutes: purposeForm.allowed_duration_minutes || 60,
                      is_active: purposeForm.is_active !== 0 ? 1 : 0
                    };
                    let res;
                    if (purposeForm.id) {
                      res = await updateVisitPurpose(purposeForm.id, payload);
                    } else {
                      res = await createVisitPurpose(payload);
                    }
                    if (res?.success) {
                      setSuccessMsg(purposeForm.id ? "Purpose updated successfully." : "Purpose created successfully.");
                      setShowPurposeModal(false);
                      fetchVisitPurposes().then((r) => r?.success && setPurposesList(r.data));
                    } else {
                      setErrorMsg(res?.message || "Failed to save purpose.");
                    }
                  } catch (err) {
                    setErrorMsg("Failed to save purpose.");
                  }
                }}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer"
              >
                {purposeForm.id ? "Update Purpose" : "Save Purpose"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* RECEPTIONIST EXTENDED MODULES (LEADS, MEETINGS, MAILS, CALLS, HR REPORTS, REQUESTS, UPDATES) */}
      {/* ============================================================== */}
      {activeTab === "leads" && <ReceptionistLeadsTab onNotify={handleModuleNotify} />}
      {activeTab === "meetings" && <ReceptionistMeetingsTab onNotify={handleModuleNotify} />}
      {activeTab === "mails" && <ReceptionistMailsTab onNotify={handleModuleNotify} />}
      {activeTab === "calls" && <ReceptionistCallsTab onNotify={handleModuleNotify} />}
      {activeTab === "hr-reports" && <ReceptionistHrReportsTab onNotify={handleModuleNotify} />}
      {activeTab.startsWith("requests-") && (
        <ReceptionistRequestsTab
          subTab={activeTab.replace("requests-", "")}
          onChangeSubTab={(st) => handleTabChange(`requests-${st}`)}
          onNotify={handleModuleNotify}
        />
      )}
      {activeTab === "dept-updates" && (
        <ReceptionistDeptUpdatesTab
          selectedBranch={selectedBranch}
          canAddUpdate={["admin", "superadmin", "hr", "hradmin", "departmenthead", "manager"].includes(
            String(typeof user?.role === "object" ? user?.role?.name : user?.role || "").toLowerCase().trim()
          )}
          onNotify={handleModuleNotify}
        />
      )}
    </div>
  );
}
