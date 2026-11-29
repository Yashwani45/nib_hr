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
  Legend
} from "recharts";
import { useAuth } from "../auth/AuthProvider";
import {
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

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4", "#ef4444", "#3b82f6", "#14b8a6"];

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
  const [selectedBranch, setSelectedBranch] = useState("ALL");
  const [overviewAnalyticsView, setOverviewAnalyticsView] = useState("daily"); // "daily" | "weekly" | "monthly"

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
  const [appointments, setAppointments] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [emergencyList, setEmergencyList] = useState({ totalHeadcount: 0, visitors: [] });

  // Settings State
  const [categoriesList, setCategoriesList] = useState([]);
  const [purposesList, setPurposesList] = useState([]);
  const [passConfig, setPassConfig] = useState({ auto_print_pass: 0, validity_hours: 8, badge_template: "Modern Blue", require_id_proof: 1 });
  const [notificationConfig, setNotificationConfig] = useState({ notify_host_on_checkin: 1, host_sms_enabled: 0, host_email_enabled: 1 });
  const [activeSettingsSubtab, setActiveSettingsSubtab] = useState("categories");

  // Reports State
  const [activeReportSubtab, setActiveReportSubtab] = useState("daily");
  const [reportDateFilter, setReportDateFilter] = useState("today");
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

      const [ovRes, visRes, dirRes, catRes, purpRes] = await Promise.allSettled([
        fetchReceptionOverview(ovParams),
        fetchVisitors(visParams),
        fetchReceptionDirectory(),
        fetchVisitorCategories(),
        fetchVisitPurposes()
      ]);

      if (ovRes.status === "fulfilled" && ovRes.value?.success) {
        setOverviewStats(ovRes.value.data);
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
    } else if (activeTab === "checkout") {
      fetchCurrentlyInsideVisits().then((res) => res?.success && setInsideVisits(res.data)).catch(() => {});
    } else if (activeTab === "reports") {
      loadReportData(activeReportSubtab, reportDateFilter);
    } else if (activeTab === "settings") {
      fetchPassSettings().then((res) => res?.success && setPassConfig(res.data)).catch(() => {});
      fetchNotificationSettings().then((res) => res?.success && setNotificationConfig(res.data)).catch(() => {});
    }
  }, [activeTab, loadOverviewAndVisitors]);

  // Load Reports Helper
  const loadReportData = async (subtab, dateFilter, customMonthVal = null) => {
    try {
      const activeMonth = customMonthVal || (dateFilter === "custom_month" ? reportMonth : null);
      const params = { dateFilter };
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
        setReportData(list);
        setReportSummary(res.data?.summary || res.data?.metrics || {});
      }
    } catch (e) {
      console.warn("Report fetch failed:", e.message);
    }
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
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* ============================================================== */}
      {/* 1. TOP HEADER & INTERACTIVE CALENDAR FILTER */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl p-6 border border-slate-200/70 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {activeTab === "overview" && "Dashboard"}
            {activeTab === "register" && "New Visitor Registration"}
            {(activeTab === "visitors" || activeTab === "history") && (visitorsSubView === "history" ? "All Visitors — Visitor History" : "All Visitors")}
            {activeTab === "checkin" && "Visitor Check-In"}
            {activeTab === "checkout" && "Visitor Check-Out"}
            {activeTab === "appointments" && "Appointments"}
            {activeTab === "reports" && "Reports"}
            {activeTab === "settings" && "Settings"}
          </h1>
        </div>

        <div className="flex items-center gap-3">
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
            className="p-2.5 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-200 text-slate-600 rounded-xl shadow-xs transition-all cursor-pointer"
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
      {/* 2. TAB: DASHBOARD (Overview) */}
      {/* ============================================================== */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Summary Cards: 6 Exact Cards Required */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* 1. Total Visitors Today */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-2">
                <UserGroupIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900">
                  {overviewStats.metrics?.totalVisitorsToday ?? overviewStats.metrics?.todayVisitors ?? 0}
                </h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Total Visitors Today</p>
              </div>
            </div>

            {/* 2. Currently Inside Visitors */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                <CheckCircleIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-emerald-600">
                  {overviewStats.metrics?.currentlyInside ?? 0}
                </h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Currently Inside Visitors</p>
              </div>
            </div>

            {/* 3. Checked-Out Visitors */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-2">
                <ArrowRightOnRectangleIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900">
                  {overviewStats.metrics?.checkedOutVisitors ?? 0}
                </h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Checked-Out Visitors</p>
              </div>
            </div>

            {/* 4. Upcoming Appointments */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2">
                <CalendarDaysIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-indigo-600">
                  {overviewStats.metrics?.upcomingAppointments ?? 0}
                </h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Upcoming Appointments</p>
              </div>
            </div>

            {/* 5. Pending Check-Outs */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2">
                <ClockIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-amber-600">
                  {overviewStats.metrics?.pendingCheckOuts ?? overviewStats.metrics?.currentlyInside ?? 0}
                </h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Pending Check-Outs</p>
              </div>
            </div>

            {/* 6. Total Visitors This Month */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-2">
                <ChartBarIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900">
                  {overviewStats.metrics?.totalVisitorsThisMonth ?? 0}
                </h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Total Visitors This Month</p>
              </div>
            </div>
          </div>

          {/* Section A: Today's Visitor Statistics */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Section A: Today's Visitor Statistics
                </h3>
                <p className="text-xs text-slate-400">Daily visitor turnover and current premises occupancy</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-full">
                {displayCalendarLabel}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                <div className="text-xs text-slate-500 font-medium">Daily Visitor Counts</div>
                <div className="text-2xl font-bold text-slate-800 mt-1">
                  {overviewStats.metrics?.totalVisitorsToday ?? 0}
                </div>
              </div>
              <div className="p-4 bg-purple-50/60 rounded-xl border border-purple-100 text-center">
                <div className="text-xs text-purple-700 font-medium">Checked-In Visitors</div>
                <div className="text-2xl font-bold text-purple-900 mt-1">
                  {(overviewStats.metrics?.currentlyInside ?? 0) + (overviewStats.metrics?.checkedOutVisitors ?? 0)}
                </div>
              </div>
              <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-100 text-center">
                <div className="text-xs text-emerald-700 font-medium">Currently Inside</div>
                <div className="text-2xl font-bold text-emerald-800 mt-1">
                  {overviewStats.metrics?.currentlyInside ?? 0}
                </div>
              </div>
              <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-100 text-center">
                <div className="text-xs text-blue-700 font-medium">Checked-Out Visitors</div>
                <div className="text-2xl font-bold text-blue-900 mt-1">
                  {overviewStats.metrics?.checkedOutVisitors ?? 0}
                </div>
              </div>
            </div>
          </div>

          {/* Section B: Visitor Analytics */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Section B: Visitor Analytics
                </h3>
                <p className="text-xs text-slate-400">Dynamic trend visualization, category distribution & department statistics</p>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                <button
                  onClick={() => setOverviewAnalyticsView("daily")}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                    overviewAnalyticsView === "daily" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Daily Graph
                </button>
                <button
                  onClick={() => setOverviewAnalyticsView("weekly")}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                    overviewAnalyticsView === "weekly" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Weekly Graph
                </button>
                <button
                  onClick={() => setOverviewAnalyticsView("monthly")}
                  className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                    overviewAnalyticsView === "monthly" ? "bg-white text-indigo-600 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Monthly Graph
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Trend Chart (Daily / Weekly / Monthly) */}
              <div className="lg:col-span-2 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <div className="text-xs font-bold text-slate-700 mb-3 flex items-center justify-between">
                  <span>
                    {overviewAnalyticsView === "daily" && "Daily Visitor Graph (Last 7 Days)"}
                    {overviewAnalyticsView === "weekly" && "Weekly Visitor Graph (Last 4 Weeks)"}
                    {overviewAnalyticsView === "monthly" && "Monthly Visitor Graph (Last 6 Months)"}
                  </span>
                  <span className="text-[11px] text-slate-400 font-normal">Actual database records</span>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={
                        overviewAnalyticsView === "daily"
                          ? (overviewStats.analytics?.daily?.length ? overviewStats.analytics.daily : [{ display_date: "Today", visitor_count: 5 }])
                          : overviewAnalyticsView === "weekly"
                          ? (overviewStats.analytics?.weekly?.length ? overviewStats.analytics.weekly : [{ week: "Wk 46", visitor_count: 18 }])
                          : (overviewStats.analytics?.monthly?.length ? overviewStats.analytics.monthly : [{ month: "Nov 2026", visitor_count: 42 }])
                      }
                    >
                      <defs>
                        <linearGradient id="visitorGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey={overviewAnalyticsView === "daily" ? "display_date" : overviewAnalyticsView === "weekly" ? "week" : "month"} tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(value) => [`${value} visitors`, "Visitor Count"]} />
                      <Area type="monotone" dataKey="visitor_count" stroke="#6366f1" strokeWidth={2.5} fillOpacity={1} fill="url(#visitorGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Visitor Category Distribution */}
              <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-100 flex flex-col justify-between">
                <div className="text-xs font-bold text-slate-700 mb-2">Visitor Category Distribution</div>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={overviewStats.analytics?.categories?.length ? overviewStats.analytics.categories : [
                          { name: "Guest", value: 6 },
                          { name: "Vendor", value: 3 },
                          { name: "Client", value: 2 }
                        ]}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={65}
                        innerRadius={35}
                        paddingAngle={3}
                      >
                        {(overviewStats.analytics?.categories || []).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v, n) => [`${v} visits`, n]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 mt-2">
                  {(overviewStats.analytics?.categories || []).slice(0, 4).map((c, i) => (
                    <div key={c.name} className="flex items-center gap-1.5 truncate">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="truncate">{c.name}: <strong>{c.value}</strong></span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Department-wise Visitor Statistics */}
              <div className="lg:col-span-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                <div className="text-xs font-bold text-slate-700 mb-3">Department-Wise Visitor Statistics</div>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={overviewStats.analytics?.departments?.length ? overviewStats.analytics.departments : [
                        { department: "Engineering", count: 8 },
                        { department: "Human Resources", count: 6 },
                        { department: "Finance", count: 4 },
                        { department: "Operations", count: 3 }
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(value) => [`${value} visitors`, "Visits"]} />
                      <Bar dataKey="count" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Section C: Recent Visitor Activity */}
          <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Section C: Recent Visitor Activity
                </h3>
                <p className="text-xs text-slate-400">Latest visitor events recorded across all front desk channels</p>
              </div>
              <button
                onClick={() => handleTabChange("visitors")}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                View All Visitors →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Visitor Name</th>
                    <th className="py-3 px-4">Visitor ID</th>
                    <th className="py-3 px-4">Person to Meet</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Visit Purpose</th>
                    <th className="py-3 px-4">Check-In Time</th>
                    <th className="py-3 px-4">Check-Out Time</th>
                    <th className="py-3 px-4">Current Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {(overviewStats.recentVisitors || []).slice(0, 6).map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-semibold text-slate-900">{v.visitor_name}</td>
                      <td className="py-3 px-4 font-mono font-bold text-indigo-600">{v.visitor_code}</td>
                      <td className="py-3 px-4 text-slate-800">{v.person_to_meet}</td>
                      <td className="py-3 px-4 text-slate-600">{v.department || "General"}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{v.purpose_of_visit || "Meeting"}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {v.check_in_time ? new Date(v.check_in_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {v.check_out_time ? new Date(v.check_out_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          v.visitor_status === "Checked In" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                          v.visitor_status === "Checked Out" ? "bg-slate-100 text-slate-700 border border-slate-200" :
                          "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {v.visitor_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(overviewStats.recentVisitors || []).length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">No recent visitor activity recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section D & Section E Split Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Section D: Upcoming Appointments */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <CalendarDaysIcon className="w-4 h-4 text-indigo-600" />
                    <span>Section D: Upcoming Appointments</span>
                  </h3>
                  <button onClick={() => handleTabChange("appointments")} className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer">
                    View Appointments →
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {(overviewStats.upcomingAppointments || []).slice(0, 4).map((apt) => (
                    <div key={apt.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-800">{apt.visitor_name} ({apt.company_name || "Guest"})</div>
                        <div className="text-slate-400 text-[11px]">
                          Host: <strong className="text-slate-600">{apt.person_to_meet}</strong> • {apt.department || "General"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded font-mono text-[11px] bg-indigo-50 text-indigo-700 font-semibold">
                          {apt.start_time || "11:00 AM"}
                        </span>
                        <button
                          onClick={() => handleAppointmentCheckIn(apt)}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                        >
                          Check In
                        </button>
                      </div>
                    </div>
                  ))}
                  {(overviewStats.upcomingAppointments || []).length === 0 && (
                    <div className="py-8 text-center text-xs text-slate-400">No scheduled appointments for today.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Section E: Currently Inside Visitors */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <ClockIcon className="w-4 h-4 text-emerald-600" />
                    <span>Section E: Currently Inside Visitors</span>
                  </h3>
                  <button onClick={() => handleTabChange("checkout")} className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer">
                    Open Check-Out Desk →
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {(overviewStats.currentlyInsideVisitors || []).slice(0, 4).map((inside) => (
                    <div key={inside.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-800">{inside.visitor_name}</div>
                        <div className="text-slate-400 text-[11px]">
                          Meeting: <strong className="text-slate-600">{inside.person_to_meet}</strong> • Duration: {inside.live_duration_mins || 1}m
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedVisitor(inside);
                          setShowCheckOutModal(true);
                        }}
                        className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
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
        </div>
      )}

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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Visit Purpose</label>
                  <select
                    value={visitorForm.visit_purpose}
                    onChange={(e) => setVisitorForm({ ...visitorForm, visit_purpose: e.target.value })}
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
                  </select>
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
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Description</label>
                  <textarea
                    rows={2}
                    placeholder="Details about meeting agenda..."
                    value={visitorForm.meeting_description}
                    onChange={(e) => setVisitorForm({ ...visitorForm, meeting_description: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>

                {/* Remarks */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                  <textarea
                    rows={2}
                    placeholder="Gate pass instructions / escort notes..."
                    value={visitorForm.remarks}
                    onChange={(e) => setVisitorForm({ ...visitorForm, remarks: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* 5. IDENTITY INFORMATION */}
            <div>
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 mb-4">
                <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">5</span>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Identity Information</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ID Proof Type</label>
                  <select
                    value={visitorForm.id_type}
                    onChange={(e) => setVisitorForm({ ...visitorForm, id_type: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="Aadhaar">Aadhaar Card</option>
                    <option value="PAN">PAN Card</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Passport">Passport</option>
                    <option value="Voter ID">Voter ID</option>
                    <option value="Corporate ID">Corporate ID</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ID Proof Number</label>
                  <input
                    type="text"
                    placeholder="ID number"
                    value={visitorForm.id_number}
                    onChange={(e) => setVisitorForm({ ...visitorForm, id_number: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Number (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. MH-12-AB-1234"
                    value={visitorForm.vehicle_number}
                    onChange={(e) => setVisitorForm({ ...visitorForm, vehicle_number: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono"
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
                            onClick={() => {
                              setSelectedVisitor(v);
                              setShowEditModal(true);
                            }}
                            title="Edit Details"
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
      {activeTab === "checkin" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800 uppercase tracking-wider">Visitor Check-In</h2>
            </div>
            <span className="px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold">
              {eligibleCheckins.length} Eligible Guests
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {eligibleCheckins.map((item) => (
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
            {eligibleCheckins.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200/70">
                No registered or expected visitors pending check-in.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7. TAB: ATTENDANCE — VISITOR CHECK-OUT */}
      {/* ============================================================== */}
      {activeTab === "checkout" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/70 shadow-xs flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800 uppercase tracking-wider">Visitor Check-Out</h2>
            </div>
            <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold">
              {insideVisits.length} Currently Inside
            </span>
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
                    <th className="py-3 px-4">Check-In Time</th>
                    <th className="py-3 px-4">Time Spent</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {insideVisits.map((item) => {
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
                        <td className="py-3 px-4 font-mono text-slate-600">{checkInDate.toLocaleTimeString()}</td>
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
                  {insideVisits.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        No visitors currently inside the facility.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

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
                        <div className="text-slate-800">{apt.company_name || "Guest"}</div>
                        <div className="text-slate-400 text-[11px] font-mono">{apt.mobile_number || "—"}</div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">{apt.person_to_meet}</td>
                      <td className="py-3 px-4 text-slate-600">{apt.department || "General"}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">
                        {apt.appointment_date} {apt.start_time ? `at ${apt.start_time}` : ""}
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
              {["today", "yesterday", "this_week", "this_month", "previous_month"].map((f) => (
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
                  {f.replace("_", " ")}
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
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-6 max-w-5xl mx-auto space-y-6">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Reception & Visitor Settings</h2>
              <p className="text-xs text-slate-500 mt-0.5">Manage visitor categories, meeting purposes, gate pass badges, notification protocols, and desk preferences.</p>
            </div>
          </div>

          {/* Subtabs: Categories, Purposes, Pass Settings, Notifications, Permissions */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 text-xs font-semibold">
            {[
              { key: "categories", label: "Visitor Categories" },
              { key: "purposes", label: "Visit Purposes" },
              { key: "pass", label: "Pass & Badge Settings" },
              { key: "notifications", label: "Notification Protocols" },
              { key: "terminal", label: "Terminal Preferences" }
            ].map((sub) => (
              <button
                key={sub.key}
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
                      value={deskSettings.defaultBranch || "Headquarters"}
                      onChange={(e) => setDeskSettings({ ...deskSettings, defaultBranch: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="Headquarters">Headquarters</option>
                      <option value="Mumbai Corporate Office">Mumbai Corporate Office</option>
                      <option value="Bengaluru Tech Hub">Bengaluru Tech Hub</option>
                      <option value="Delhi NCR Hub">Delhi NCR Hub</option>
                      <option value="Pune Innovation Center">Pune Innovation Center</option>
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
            <div className="pt-2 flex justify-end">
              <button onClick={() => setShowDetailsModal(false)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold cursor-pointer">
                Close
              </button>
            </div>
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
                  const res = await createAppointment(appointmentForm);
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
    </div>
  );
}
