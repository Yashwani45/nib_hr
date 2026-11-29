import React, { useState, useMemo, useEffect } from "react";
import {
  CalendarDaysIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ArrowDownTrayIcon,
  TrashIcon,
  PencilSquareIcon,
  EyeIcon,
  CheckCircleIcon,
  SparklesIcon,
  BuildingOfficeIcon,
  XMarkIcon,
  CalendarIcon,
  PrinterIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  ArrowPathIcon,
  TagIcon,
  ChartBarIcon
} from "@heroicons/react/24/outline";
import { apiFetch } from "../../services/hrApi";

// Helper to format date into DD-MM-YYYY
const formatDate = (dateStr) => {
  if (!dateStr || dateStr === "—") return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return dateStr;
  }
};

// Helper to get Day of Week
const getDayOfWeek = (dateStr) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", { weekday: "short" });
  } catch {
    return "";
  }
};

// Helper for Holiday Emoji / Icon
const getHolidayEmoji = (name = "") => {
  const n = name.toLowerCase();
  if (n.includes("republic") || n.includes("independence") || n.includes("gandhi") || n.includes("ambedkar")) return "🇮🇳";
  if (n.includes("diwali") || n.includes("deepavali")) return "🪔";
  if (n.includes("holi")) return "🎨";
  if (n.includes("eid")) return "🌙";
  if (n.includes("christmas")) return "🎄";
  if (n.includes("new year")) return "🎆";
  if (n.includes("good friday") || n.includes("easter")) return "✝️";
  if (n.includes("raksha")) return "🧵";
  if (n.includes("janmashtami") || n.includes("krishna")) return "🪈";
  if (n.includes("ganesh")) return "🐘";
  if (n.includes("guru nanak")) return "🙏";
  if (n.includes("mahashivratri") || n.includes("shiv")) return "🔱";
  if (n.includes("dussehra") || n.includes("navratri")) return "🏹";
  if (n.includes("maharashtra") || n.includes("labour")) return "🚩";
  return "📅";
};

// Default seed fallback for 2026 Indian Corporate Holidays
const INITIAL_2026_HOLIDAYS = [
  { id: "h-1", holidayName: "New Year's Day", holidayDate: "2026-01-01", holidayType: "Public", branch: "All Branches", description: "Global New Year Celebration", status: "Active", is_working_day: 0 },
  { id: "h-2", holidayName: "Republic Day", holidayDate: "2026-01-26", holidayType: "National", branch: "All Branches", description: "National Holiday celebrating the Constitution of India", status: "Active", is_working_day: 0 },
  { id: "h-3", holidayName: "Maha Shivratri", holidayDate: "2026-03-04", holidayType: "Restricted", branch: "All Branches", description: "Hindu festival honoring Lord Shiva", status: "Active", is_working_day: 0 },
  { id: "h-4", holidayName: "Eid-ul-Fitr", holidayDate: "2026-03-20", holidayType: "Public", branch: "All Branches", description: "Islamic festival marking the end of Ramadan", status: "Active", is_working_day: 0 },
  { id: "h-5", holidayName: "Holi", holidayDate: "2026-03-25", holidayType: "Public", branch: "All Branches", description: "Festival of colors and spring celebration", status: "Active", is_working_day: 0 },
  { id: "h-6", holidayName: "Good Friday", holidayDate: "2026-04-03", holidayType: "Public", branch: "All Branches", description: "Christian holiday commemorating the passion of Jesus", status: "Active", is_working_day: 0 },
  { id: "h-7", holidayName: "Dr. B.R. Ambedkar Jayanti", holidayDate: "2026-04-14", holidayType: "National", branch: "All Branches", description: "Birthday of Dr. Bhimrao Ambedkar", status: "Active", is_working_day: 0 },
  { id: "h-8", holidayName: "Maharashtra Day", holidayDate: "2026-05-01", holidayType: "Public", branch: "HQ - Mumbai", description: "Formation of Maharashtra state & International Labour Day", status: "Active", is_working_day: 0 },
  { id: "h-9", holidayName: "Bakri Eid (Eid al-Adha)", holidayDate: "2026-05-27", holidayType: "Public", branch: "All Branches", description: "Feast of the Sacrifice", status: "Active", is_working_day: 0 },
  { id: "h-10", holidayName: "Independence Day", holidayDate: "2026-08-15", holidayType: "National", branch: "All Branches", description: "Celebration of Indian Independence", status: "Active", is_working_day: 0 },
  { id: "h-11", holidayName: "Raksha Bandhan", holidayDate: "2026-08-27", holidayType: "Restricted", branch: "All Branches", description: "Festival honoring sibling bonds", status: "Active", is_working_day: 0 },
  { id: "h-12", holidayName: "Janmashtami", holidayDate: "2026-09-04", holidayType: "Public", branch: "All Branches", description: "Birth of Lord Krishna", status: "Active", is_working_day: 0 },
  { id: "h-13", holidayName: "Ganesh Chaturthi", holidayDate: "2026-09-15", holidayType: "Public", branch: "HQ - Mumbai", description: "Celebration of Lord Ganesha", status: "Active", is_working_day: 0 },
  { id: "h-14", holidayName: "Mahatma Gandhi Jayanti", holidayDate: "2026-10-02", holidayType: "National", branch: "All Branches", description: "National Holiday honoring Mahatma Gandhi", status: "Active", is_working_day: 0 },
  { id: "h-15", holidayName: "Dussehra (Vijayadashami)", holidayDate: "2026-10-20", holidayType: "National", branch: "All Branches", description: "Victory of good over evil", status: "Active", is_working_day: 0 },
  { id: "h-16", holidayName: "Diwali (Deepavali)", holidayDate: "2026-11-08", holidayType: "Company Mandatory", branch: "All Branches", description: "Festival of Lights", status: "Active", is_working_day: 0 },
  { id: "h-17", holidayName: "Diwali Balipratipada", holidayDate: "2026-11-09", holidayType: "Company Mandatory", branch: "All Branches", description: "New Year celebration and Annakut", status: "Active", is_working_day: 0 },
  { id: "h-18", holidayName: "Guru Nanak Jayanti", holidayDate: "2026-11-24", holidayType: "Public", branch: "All Branches", description: "Birth of Guru Nanak Dev Ji", status: "Active", is_working_day: 0 },
  { id: "h-19", holidayName: "Christmas Day", holidayDate: "2026-12-25", holidayType: "Public", branch: "All Branches", description: "Annual commemoration of the birth of Jesus Christ", status: "Active", is_working_day: 0 }
];

const HolidayMaster = ({ records: propRecords = [], dbData, onAdd, onUpdate, onDelete, onRefreshData }) => {
  const [internalList, setInternalList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [branchFilter, setBranchFilter] = useState("ALL");
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [activeView, setActiveView] = useState("list"); // 'list' | 'calendar' | 'matrix' | 'analytics'

  // Interactive Calendar State
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const initialForm = {
    holidayName: "",
    holidayDate: new Date().toISOString().split("T")[0],
    holidayType: "Public",
    branch: "All Branches",
    location: "All Locations",
    company: "All Companies",
    employee_applicability: "All Employees",
    is_working_day: 0,
    description: "",
    status: "Active"
  };
  const [formData, setFormData] = useState(initialForm);

  // Load from backend API or props
  const fetchHolidays = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/table/holidays");
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        const normalized = res.data.map(h => ({
          id: h.id || String(Math.random()),
          holidayName: h.holiday_name || h.holidayName || "Holiday",
          holidayDate: h.holiday_date ? String(h.holiday_date).split("T")[0] : (h.holidayDate ? String(h.holidayDate).split("T")[0] : "2026-01-01"),
          holidayType: h.holiday_type || h.holidayType || "Public",
          branch: h.branch || "All Branches",
          description: h.description || "",
          status: h.status || "Active",
          is_working_day: h.is_working_day ? 1 : 0,
          location: h.location || "All Locations"
        }));
        setInternalList(normalized);
      } else if (propRecords && propRecords.length > 0) {
        setInternalList(propRecords);
      } else {
        setInternalList(INITIAL_2026_HOLIDAYS);
      }
    } catch (err) {
      console.warn("Using default holidays:", err.message);
      if (propRecords && propRecords.length > 0) {
        setInternalList(propRecords);
      } else {
        setInternalList(INITIAL_2026_HOLIDAYS);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHolidays();
  }, []);

  const showToast = (text, type = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Extract all distinct branches
  const branchOptions = useMemo(() => {
    const set = new Set(["All Branches"]);
    internalList.forEach(h => {
      if (h.branch) set.add(h.branch);
    });
    // Add known branches
    ["HQ - Mumbai", "Main Branch", "Andheri East, Mumbai"].forEach(b => set.add(b));
    return Array.from(set);
  }, [internalList]);

  // Filtered Holidays based on year, search, type, branch, month
  const filteredHolidays = useMemo(() => {
    return internalList.filter(item => {
      const d = item.holidayDate || "";
      const itemYear = d ? new Date(d).getFullYear() : 2026;
      if (selectedYear !== "ALL" && itemYear !== Number(selectedYear)) return false;

      // Search match
      const q = searchTerm.toLowerCase().trim();
      if (q) {
        const nameMatch = (item.holidayName || "").toLowerCase().includes(q);
        const descMatch = (item.description || "").toLowerCase().includes(q);
        const branchMatch = (item.branch || "").toLowerCase().includes(q);
        const dateMatch = d.includes(q);
        if (!nameMatch && !descMatch && !branchMatch && !dateMatch) return false;
      }

      // Type match
      if (typeFilter !== "ALL") {
        if (item.holidayType !== typeFilter) return false;
      }

      // Branch match
      if (branchFilter !== "ALL") {
        if (item.branch !== "All Branches" && item.branch !== branchFilter) return false;
      }

      // Month match
      if (monthFilter !== "ALL") {
        const m = d ? new Date(d).getMonth() : -1;
        if (m !== Number(monthFilter)) return false;
      }

      return true;
    }).sort((a, b) => new Date(a.holidayDate || 0) - new Date(b.holidayDate || 0));
  }, [internalList, selectedYear, searchTerm, typeFilter, branchFilter, monthFilter]);

  // Executive Metric Statistics
  const stats = useMemo(() => {
    const list = internalList.filter(h => {
      const y = h.holidayDate ? new Date(h.holidayDate).getFullYear() : 2026;
      return selectedYear === "ALL" || y === Number(selectedYear);
    });

    const total = list.length;
    const national = list.filter(h => h.holidayType === "National").length;
    const publicHolidays = list.filter(h => h.holidayType === "Public").length;
    const restricted = list.filter(h => h.holidayType === "Restricted").length;
    const mandatory = list.filter(h => h.holidayType === "Company Mandatory").length;

    // Find next upcoming holiday
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const futureHolidays = list
      .map(h => ({ ...h, dObj: new Date(h.holidayDate) }))
      .filter(h => h.dObj >= now)
      .sort((a, b) => a.dObj - b.dObj);

    const nextHoliday = futureHolidays[0] || null;
    let daysUntilNext = null;
    if (nextHoliday) {
      const diffTime = nextHoliday.dObj.getTime() - now.getTime();
      daysUntilNext = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    return { total, national, publicHolidays, restricted, mandatory, nextHoliday, daysUntilNext };
  }, [internalList, selectedYear]);

  // CRUD Handlers
  const handleOpenAdd = () => {
    setEditingRecord(null);
    setFormData(initialForm);
    setShowAddModal(true);
  };

  const handleOpenEdit = (item) => {
    setEditingRecord(item);
    setFormData({
      holidayName: item.holidayName || "",
      holidayDate: item.holidayDate || new Date().toISOString().split("T")[0],
      holidayType: item.holidayType || "Public",
      branch: item.branch || "All Branches",
      location: item.location || "All Locations",
      company: item.company || "All Companies",
      employee_applicability: item.employee_applicability || "All Employees",
      is_working_day: item.is_working_day ? 1 : 0,
      description: item.description || "",
      status: item.status || "Active"
    });
    setShowAddModal(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingRecord) {
        const payload = {
          holiday_name: formData.holidayName,
          holidayName: formData.holidayName,
          holiday_date: formData.holidayDate,
          holidayDate: formData.holidayDate,
          holiday_type: formData.holidayType,
          holidayType: formData.holidayType,
          branch: formData.branch,
          description: formData.description,
          is_working_day: formData.is_working_day ? 1 : 0,
          status: formData.status
        };
        await apiFetch(`/api/table/holidays/${editingRecord.id}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
        setInternalList(prev => prev.map(h => h.id === editingRecord.id ? { ...h, ...formData } : h));
        showToast(`Holiday '${formData.holidayName}' updated successfully!`);
      } else {
        const payload = {
          holiday_name: formData.holidayName,
          holidayName: formData.holidayName,
          holiday_date: formData.holidayDate,
          holidayDate: formData.holidayDate,
          holiday_type: formData.holidayType,
          holidayType: formData.holidayType,
          branch: formData.branch,
          description: formData.description,
          is_working_day: formData.is_working_day ? 1 : 0,
          status: "Active"
        };
        const res = await apiFetch("/api/table/holidays", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        const newId = res?.data?.id || `h-${Date.now()}`;
        setInternalList(prev => [...prev, { id: newId, ...formData }]);
        showToast(`Holiday '${formData.holidayName}' added successfully!`);
      }
      setShowAddModal(false);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      // Local fallback
      if (editingRecord) {
        setInternalList(prev => prev.map(h => h.id === editingRecord.id ? { ...h, ...formData } : h));
        showToast(`Holiday '${formData.holidayName}' updated.`);
      } else {
        const newId = `h-${Date.now()}`;
        setInternalList(prev => [...prev, { id: newId, ...formData }]);
        showToast(`Holiday '${formData.holidayName}' added.`);
      }
      setShowAddModal(false);
    }
  };

  const handleDelete = async (item) => {
    try {
      await apiFetch(`/api/table/holidays/${item.id}`, { method: "DELETE" });
      setInternalList(prev => prev.filter(h => h.id !== item.id));
      showToast(`Holiday '${item.holidayName}' removed.`);
      setDeletingRecord(null);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      setInternalList(prev => prev.filter(h => h.id !== item.id));
      showToast(`Holiday '${item.holidayName}' removed.`);
      setDeletingRecord(null);
    }
  };

  // Export holidays to CSV
  const handleExportCSV = () => {
    const headers = ["Holiday Name", "Date", "Day", "Type", "Branch", "Working Day", "Description", "Status"];
    const rows = filteredHolidays.map(h => [
      `"${h.holidayName || ""}"`,
      `"${h.holidayDate || ""}"`,
      `"${getDayOfWeek(h.holidayDate)}"`,
      `"${h.holidayType || ""}"`,
      `"${h.branch || ""}"`,
      h.is_working_day ? "Yes" : "No",
      `"${(h.description || "").replace(/"/g, '""')}"`,
      `"${h.status || "Active"}"`
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Holidays_Schedule_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Calendar Month Days computation
  const calendarDays = useMemo(() => {
    const year = Number(selectedYear === "ALL" ? 2026 : selectedYear);
    const firstDay = new Date(year, calendarMonth, 1).getDay();
    const totalDays = new Date(year, calendarMonth + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(calendarMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const holiday = internalList.find(h => (h.holidayDate || "").startsWith(dateStr));
      cells.push({ dayNumber: d, dateStr, holiday });
    }
    return cells;
  }, [selectedYear, calendarMonth, internalList]);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-md transition-all animate-fadeIn ${
          toastMessage.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"
        }`}>
          <div className="flex items-center gap-2">
            <span>{toastMessage.type === "success" ? "✅" : "⚠️"}</span>
            <span>{toastMessage.text}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-700 font-bold px-2 cursor-pointer">✕</button>
        </div>
      )}

      {/* 1. EXECUTIVE HEADER BANNER */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-950 text-white p-6 sm:p-8 shadow-xl border border-white/10">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-white shrink-0">
              <CalendarDaysIcon className="w-8 h-8 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-2.5 py-0.5 bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider">
                  Corporate Calendar
                </span>
                <span className="px-2.5 py-0.5 bg-white/10 text-emerald-100 rounded-full text-[10px] font-bold">
                  {selectedYear} Official Calendar
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white mt-1">
                Holiday Master Dashboard
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/80 font-medium max-w-xl mt-1">
                Configure corporate holiday lists, gazetted leaves, branch-specific festival closures, and employee schedules.
              </p>
            </div>
          </div>

          {/* Right Header Controls: Year Switcher & Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap self-stretch lg:self-auto justify-end">
            {/* Year Switcher */}
            <div className="flex items-center bg-black/30 backdrop-blur-md p-1 rounded-2xl border border-white/15 text-xs font-bold">
              {[2025, 2026, 2027].map(yr => (
                <button
                  key={yr}
                  onClick={() => setSelectedYear(yr)}
                  className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                    selectedYear === yr
                      ? "bg-emerald-500 text-white font-black shadow-sm"
                      : "text-emerald-100 hover:text-white"
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>

            {/* Refresh Button */}
            <button
              onClick={fetchHolidays}
              disabled={loading}
              title="Sync with Database"
              className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-white transition cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {/* Export CSV Button */}
            <button
              onClick={handleExportCSV}
              title="Export Current Schedule to CSV"
              className="p-2.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl text-white transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            >
              <ArrowDownTrayIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Export</span>
            </button>

            {/* Add Holiday Button */}
            <button
              onClick={handleOpenAdd}
              className="px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white rounded-xl text-xs font-black shadow-lg shadow-emerald-500/25 transition active:scale-95 flex items-center gap-2 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4 stroke-[3]" />
              <span>Add Holiday</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. EXECUTIVE METRIC KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Total Holidays Card */}
        <div className="bg-white p-4 rounded-2xl border-l-4 border-l-emerald-600 border border-slate-200/80 shadow-xs flex items-center gap-3 hover:shadow-sm transition">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-base shrink-0 shadow-inner">
            <CalendarDaysIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Total Holidays</span>
            <span className="text-xl font-black text-slate-900 block leading-tight">{stats.total} Days</span>
            <span className="text-[10px] text-emerald-600 font-bold block">{selectedYear} Annual Roster</span>
          </div>
        </div>

        {/* National Holidays Card */}
        <div className="bg-white p-4 rounded-2xl border-l-4 border-l-amber-500 border border-slate-200/80 shadow-xs flex items-center gap-3 hover:shadow-sm transition">
          <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-base shrink-0 shadow-inner">
            <CheckCircleIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">National</span>
            <span className="text-xl font-black text-amber-700 block leading-tight">{stats.national} Days</span>
            <span className="text-[10px] text-amber-600 font-bold block">Mandatory Gazetted</span>
          </div>
        </div>

        {/* Public Holidays Card */}
        <div className="bg-white p-4 rounded-2xl border-l-4 border-l-teal-500 border border-slate-200/80 shadow-xs flex items-center gap-3 hover:shadow-sm transition">
          <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold text-base shrink-0 shadow-inner">
            <SparklesIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Public / Festive</span>
            <span className="text-xl font-black text-teal-700 block leading-tight">{stats.publicHolidays} Days</span>
            <span className="text-[10px] text-teal-600 font-bold block">Cultural Closures</span>
          </div>
        </div>

        {/* Restricted / Optional Card */}
        <div className="bg-white p-4 rounded-2xl border-l-4 border-l-purple-500 border border-slate-200/80 shadow-xs flex items-center gap-3 hover:shadow-sm transition">
          <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-base shrink-0 shadow-inner">
            <TagIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Restricted</span>
            <span className="text-xl font-black text-purple-700 block leading-tight">{stats.restricted} Days</span>
            <span className="text-[10px] text-purple-600 font-bold block">Optional Floaters</span>
          </div>
        </div>

        {/* Company Mandatory Card */}
        <div className="bg-white p-4 rounded-2xl border-l-4 border-l-indigo-500 border border-slate-200/80 shadow-xs flex items-center gap-3 hover:shadow-sm transition">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-base shrink-0 shadow-inner">
            <BuildingOfficeIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider block">Mandatory</span>
            <span className="text-xl font-black text-indigo-700 block leading-tight">{stats.mandatory} Days</span>
            <span className="text-[10px] text-indigo-600 font-bold block">Office Shutdown</span>
          </div>
        </div>

        {/* Next Upcoming Holiday Countdown Card */}
        <div className="bg-gradient-to-br from-emerald-500 to-teal-700 text-white p-4 rounded-2xl shadow-sm flex items-center gap-3 hover:shadow-md transition">
          <div className="h-10 w-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-lg shrink-0">
            {stats.nextHoliday ? getHolidayEmoji(stats.nextHoliday.holidayName) : "🎉"}
          </div>
          <div className="overflow-hidden">
            <span className="text-[9px] uppercase font-black text-emerald-100 tracking-wider block">Upcoming Next</span>
            <span className="text-xs font-black text-white truncate block" title={stats.nextHoliday?.holidayName || "None upcoming"}>
              {stats.nextHoliday ? stats.nextHoliday.holidayName : "All Observed"}
            </span>
            <span className="text-[10px] text-emerald-200 font-bold block">
              {stats.daysUntilNext !== null ? `In ${stats.daysUntilNext} days (${getDayOfWeek(stats.nextHoliday.holidayDate)})` : "Year Complete"}
            </span>
          </div>
        </div>
      </div>

      {/* 3. MULTI-VIEW SUBTABS BAR */}
      <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
          <button
            onClick={() => setActiveView("list")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeView === "list"
                ? "bg-white text-emerald-700 shadow-xs font-black"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>📋</span>
            <span>Holiday List View</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 font-bold">
              {filteredHolidays.length}
            </span>
          </button>

          <button
            onClick={() => setActiveView("calendar")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeView === "calendar"
                ? "bg-white text-emerald-700 shadow-xs font-black"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>📅</span>
            <span>Monthly Calendar</span>
          </button>

          <button
            onClick={() => setActiveView("matrix")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeView === "matrix"
                ? "bg-white text-emerald-700 shadow-xs font-black"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>🏢</span>
            <span>Branch Matrix</span>
          </button>

          <button
            onClick={() => setActiveView("analytics")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeView === "analytics"
                ? "bg-white text-emerald-700 shadow-xs font-black"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>📊</span>
            <span>Policy Analytics</span>
          </button>
        </div>

        <div className="text-xs text-slate-400 font-bold px-3">
          Showing {filteredHolidays.length} of {internalList.length} total holiday records
        </div>
      </div>

      {/* 4. ADVANCED FILTERS TOOLBAR */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FunnelIcon className="w-4 h-4 text-emerald-600" />
            <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
              Filter Holiday Records
            </h4>
          </div>
          {(searchTerm || typeFilter !== "ALL" || branchFilter !== "ALL" || monthFilter !== "ALL") && (
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Filters Active
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {/* Search Bar */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Search Holiday</label>
            <div className="relative">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search name, description, date..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500 transition shadow-inner"
              />
            </div>
          </div>

          {/* Type Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Holiday Type</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
            >
              <option value="ALL">All Types</option>
              <option value="National">National (Gazetted)</option>
              <option value="Public">Public (Festive)</option>
              <option value="Restricted">Restricted (Optional)</option>
              <option value="Company Mandatory">Company Mandatory</option>
            </select>
          </div>

          {/* Branch Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Branch / Location</label>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
            >
              <option value="ALL">All Branches</option>
              {branchOptions.filter(b => b !== "All Branches").map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Month Filter */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block">Month</label>
            <div className="flex items-center gap-2">
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
              >
                <option value="ALL">All Months</option>
                {monthNames.map((m, idx) => (
                  <option key={m} value={idx}>{m}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setTypeFilter("ALL");
                  setBranchFilter("ALL");
                  setMonthFilter("ALL");
                }}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer border border-slate-200 shrink-0"
                title="Reset Filters"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: DETAILED HOLIDAY LIST VIEW                                         */}
      {/* ========================================================================= */}
      {activeView === "list" && (
        <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-4">Holiday Date</th>
                  <th className="px-4 py-4">Day</th>
                  <th className="px-5 py-4">Holiday Name</th>
                  <th className="px-4 py-4">Category / Type</th>
                  <th className="px-4 py-4">Applicable Branch</th>
                  <th className="px-4 py-4">Working Status</th>
                  <th className="px-5 py-4">Description</th>
                  <th className="px-4 py-4 text-center">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                {filteredHolidays.map((item) => {
                  const day = getDayOfWeek(item.holidayDate);
                  const isWeekend = day === "Sat" || day === "Sun";
                  return (
                    <tr key={item.id} className="hover:bg-emerald-50/40 transition">
                      {/* Date */}
                      <td className="px-5 py-4 font-mono font-bold text-slate-900">
                        {formatDate(item.holidayDate)}
                      </td>

                      {/* Day of Week */}
                      <td className="px-4 py-4">
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          isWeekend ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-slate-100 text-slate-700"
                        }`}>
                          {day}
                        </span>
                      </td>

                      {/* Name */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{getHolidayEmoji(item.holidayName)}</span>
                          <span className="font-bold text-slate-900">{item.holidayName}</span>
                        </div>
                      </td>

                      {/* Type */}
                      <td className="px-4 py-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                          item.holidayType === "National"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : item.holidayType === "Company Mandatory"
                            ? "bg-indigo-50 text-indigo-800 border-indigo-200"
                            : item.holidayType === "Restricted"
                            ? "bg-purple-50 text-purple-800 border-purple-200"
                            : "bg-emerald-50 text-emerald-800 border-emerald-200"
                        }`}>
                          {item.holidayType}
                        </span>
                      </td>

                      {/* Branch */}
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1 text-slate-600 font-bold">
                          <span>🏢</span>
                          <span>{item.branch || "All Branches"}</span>
                        </span>
                      </td>

                      {/* Working Status */}
                      <td className="px-4 py-4">
                        {item.is_working_day ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            Working Event
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Paid Holiday
                          </span>
                        )}
                      </td>

                      {/* Description */}
                      <td className="px-5 py-4 text-slate-500 max-w-xs truncate" title={item.description}>
                        {item.description || "—"}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4 text-center">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {item.status || "Active"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewingRecord(item)}
                            title="View Details"
                            className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 transition cursor-pointer"
                          >
                            <EyeIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(item)}
                            title="Edit Holiday"
                            className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition cursor-pointer"
                          >
                            <PencilSquareIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeletingRecord(item)}
                            title="Delete Holiday"
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredHolidays.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center py-12 text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span className="text-3xl">📅</span>
                        <p className="font-bold text-slate-600">No holidays found matching your filter criteria.</p>
                        <p className="text-xs text-slate-400">Try adjusting your search query, type filter, or branch selection.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: INTERACTIVE MONTHLY CALENDAR GRID                                 */}
      {/* ========================================================================= */}
      {activeView === "calendar" && (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-5">
          {/* Month Switcher Header */}
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b pb-4 border-slate-100">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                {monthNames[calendarMonth]} {selectedYear}
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {calendarDays.filter(c => c && c.holiday).length} Holidays this month
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCalendarMonth(prev => Math.max(0, prev - 1))}
                disabled={calendarMonth === 0}
                className="p-2 border rounded-xl hover:bg-slate-50 disabled:opacity-30 transition cursor-pointer"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCalendarMonth(new Date().getMonth())}
                className="px-3 py-1.5 border rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Current Month
              </button>
              <button
                onClick={() => setCalendarMonth(prev => Math.min(11, prev + 1))}
                disabled={calendarMonth === 11}
                className="p-2 border rounded-xl hover:bg-slate-50 disabled:opacity-30 transition cursor-pointer"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => (
              <div key={day} className={`text-center py-2 text-xs font-black uppercase tracking-wider rounded-xl ${
                i === 0 || i === 6 ? "bg-rose-50 text-rose-700" : "bg-slate-50 text-slate-600"
              }`}>
                {day}
              </div>
            ))}

            {calendarDays.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-24 bg-slate-50/40 rounded-2xl border border-slate-100" />;
              }

              const hasHoliday = !!cell.holiday;
              return (
                <div
                  key={cell.dateStr}
                  onClick={() => hasHoliday && setViewingRecord(cell.holiday)}
                  className={`h-24 p-2 rounded-2xl border transition flex flex-col justify-between ${
                    hasHoliday
                      ? "bg-gradient-to-br from-emerald-50 to-teal-50/80 border-emerald-300 shadow-xs cursor-pointer hover:shadow-md hover:scale-[1.02]"
                      : "bg-white border-slate-100 hover:bg-slate-50/80"
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <span className={`text-xs font-mono font-bold ${hasHoliday ? "text-emerald-800 font-black" : "text-slate-700"}`}>
                      {cell.dayNumber}
                    </span>
                    {hasHoliday && (
                      <span className="text-base">{getHolidayEmoji(cell.holiday.holidayName)}</span>
                    )}
                  </div>

                  {hasHoliday ? (
                    <div className="mt-1">
                      <span className="text-[10px] font-black text-emerald-900 block truncate" title={cell.holiday.holidayName}>
                        {cell.holiday.holidayName}
                      </span>
                      <span className="text-[9px] font-bold text-emerald-700 block truncate">
                        {cell.holiday.holidayType}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[10px] text-slate-300 font-semibold block text-right">Work Day</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: BRANCH MATRIX BREAKDOWN                                            */}
      {/* ========================================================================= */}
      {activeView === "matrix" && (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-black text-slate-900 tracking-tight">Branch-Wise Holiday Applicability Matrix</h3>
            <p className="text-xs text-slate-400 mt-0.5">Overview of holiday distribution across operational branches.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {branchOptions.map(branchName => {
              const bHolidays = internalList.filter(h => {
                const y = h.holidayDate ? new Date(h.holidayDate).getFullYear() : 2026;
                if (selectedYear !== "ALL" && y !== Number(selectedYear)) return false;
                if (branchName === "All Branches") return true;
                return h.branch === "All Branches" || h.branch === branchName;
              });

              return (
                <div key={branchName} className="p-5 rounded-2xl border border-slate-200/90 bg-slate-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                      <span>🏢</span>
                      <span>{branchName}</span>
                    </h4>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                      {bHolidays.length} Days
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1 text-xs">
                    {bHolidays.map(h => (
                      <div key={h.id} className="p-2 bg-white rounded-xl border border-slate-200/60 flex items-center justify-between">
                        <div className="overflow-hidden">
                          <span className="font-bold text-slate-800 block truncate">{h.holidayName}</span>
                          <span className="text-[10px] text-slate-400 font-mono block">{formatDate(h.holidayDate)}</span>
                        </div>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                          {h.holidayType}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 4: HOLIDAY POLICY & ANALYTICS                                         */}
      {/* ========================================================================= */}
      {activeView === "analytics" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Monthly Distribution Bar View */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
              <ChartBarIcon className="w-4 h-4 text-emerald-600" />
              <span>Holidays Distribution by Month ({selectedYear})</span>
            </h3>
            <div className="space-y-2.5">
              {monthNames.map((m, idx) => {
                const count = internalList.filter(h => {
                  const d = h.holidayDate ? new Date(h.holidayDate) : null;
                  if (!d) return false;
                  if (selectedYear !== "ALL" && d.getFullYear() !== Number(selectedYear)) return false;
                  return d.getMonth() === idx;
                }).length;

                const max = 5;
                const pct = Math.min(100, Math.round((count / max) * 100));
                return (
                  <div key={m} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>{m}</span>
                      <span className="font-mono text-emerald-700">{count} {count === 1 ? "Day" : "Days"}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekend vs Weekday Analysis */}
          <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
              <ClockIcon className="w-4 h-4 text-emerald-600" />
              <span>Weekday vs Weekend Falling Analysis</span>
            </h3>
            <p className="text-xs text-slate-400">
              Assists HR in calculating net paid working days and compensation leaves.
            </p>

            {(() => {
              const list = internalList.filter(h => {
                const y = h.holidayDate ? new Date(h.holidayDate).getFullYear() : 2026;
                return selectedYear === "ALL" || y === Number(selectedYear);
              });
              const weekendHolidays = list.filter(h => {
                const dow = getDayOfWeek(h.holidayDate);
                return dow === "Sat" || dow === "Sun";
              });
              const weekdayHolidays = list.filter(h => {
                const dow = getDayOfWeek(h.holidayDate);
                return dow !== "Sat" && dow !== "Sun";
              });

              return (
                <div className="space-y-4 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center">
                      <span className="text-[10px] uppercase font-bold text-emerald-800 block">Weekday Holidays</span>
                      <span className="text-2xl font-black text-emerald-700 block mt-1">{weekdayHolidays.length}</span>
                      <span className="text-[10px] text-emerald-600 block">Actual Days Off</span>
                    </div>
                    <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-center">
                      <span className="text-[10px] uppercase font-bold text-rose-800 block">Weekend Holidays</span>
                      <span className="text-2xl font-black text-rose-700 block mt-1">{weekendHolidays.length}</span>
                      <span className="text-[10px] text-rose-600 block">Falls on Sat / Sun</span>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">Weekend Falling Holidays:</h4>
                    {weekendHolidays.length > 0 ? (
                      weekendHolidays.map(h => (
                        <div key={h.id} className="p-2.5 bg-slate-50 border rounded-xl flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800">{h.holidayName}</span>
                          <span className="font-mono text-rose-600 font-bold">{formatDate(h.holidayDate)} ({getDayOfWeek(h.holidayDate)})</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400">All holidays fall on working weekdays!</p>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. ADD / EDIT HOLIDAY MODAL                                                */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">📅</span>
                <h3 className="text-base font-black text-slate-900">
                  {editingRecord ? "Edit Holiday Record" : "Add New Official Holiday"}
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="h-8 w-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                  Holiday Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Independence Day, Diwali, Eid..."
                  value={formData.holidayName}
                  onChange={(e) => setFormData({ ...formData, holidayName: e.target.value })}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 transition shadow-inner"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Holiday Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.holidayDate}
                    onChange={(e) => setFormData({ ...formData, holidayDate: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Holiday Category *
                  </label>
                  <select
                    value={formData.holidayType}
                    onChange={(e) => setFormData({ ...formData, holidayType: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
                  >
                    <option value="National">National (Gazetted)</option>
                    <option value="Public">Public (Festive)</option>
                    <option value="Restricted">Restricted (Optional)</option>
                    <option value="Company Mandatory">Company Mandatory</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Applicable Branch
                  </label>
                  <select
                    value={formData.branch}
                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
                  >
                    {branchOptions.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 transition shadow-inner cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200/70">
                <input
                  type="checkbox"
                  id="chk_working_day"
                  checked={!!formData.is_working_day}
                  onChange={(e) => setFormData({ ...formData, is_working_day: e.target.checked ? 1 : 0 })}
                  className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                />
                <label htmlFor="chk_working_day" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                  Is Working Event? (Office remains open, special celebration/dress code)
                </label>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                  Description / Significance
                </label>
                <textarea
                  rows="2"
                  placeholder="Optional details or instructions regarding the holiday..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-500 transition shadow-inner"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md transition active:scale-95 cursor-pointer"
                >
                  {editingRecord ? "Save Changes" : "Create Holiday"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. VIEW DETAILS MODAL                                                      */}
      {/* ========================================================================= */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{getHolidayEmoji(viewingRecord.holidayName)}</span>
                <div>
                  <h3 className="text-base font-black text-slate-900">{viewingRecord.holidayName}</h3>
                  <span className="text-xs font-mono font-bold text-emerald-700">
                    {formatDate(viewingRecord.holidayDate)} ({getDayOfWeek(viewingRecord.holidayDate)})
                  </span>
                </div>
              </div>
              <button onClick={() => setViewingRecord(null)} className="h-8 w-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 font-bold transition">✕</button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Category</span>
                  <span className="font-bold text-slate-800">{viewingRecord.holidayType}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Applicable Branch</span>
                  <span className="font-bold text-slate-800">{viewingRecord.branch || "All Branches"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Day Type</span>
                  <span className="font-bold text-emerald-700">{viewingRecord.is_working_day ? "Working Event" : "Paid Holiday"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold uppercase text-[10px]">Status</span>
                  <span className="font-bold text-slate-800">{viewingRecord.status || "Active"}</span>
                </div>
              </div>

              <div>
                <span className="text-slate-400 font-bold uppercase text-[10px] block mb-1">Description</span>
                <p className="p-3 bg-slate-50 rounded-xl text-slate-700 font-medium">
                  {viewingRecord.description || "Official company holiday observance."}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t">
              <button
                onClick={() => setViewingRecord(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. DELETE CONFIRMATION MODAL                                              */}
      {/* ========================================================================= */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-center">
            <div className="h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl">
              🗑️
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">Delete Holiday?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to remove <strong>{deletingRecord.holidayName}</strong> ({formatDate(deletingRecord.holidayDate)}) from the calendar?
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deletingRecord)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-md cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HolidayMaster;
