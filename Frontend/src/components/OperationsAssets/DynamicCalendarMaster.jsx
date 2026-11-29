// Frontend/src/components/OperationsAssets/DynamicCalendarMaster.jsx
import React, { useState, useEffect, useMemo } from "react";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  XMarkIcon,
  ClockIcon,
  MapPinIcon,
  UserGroupIcon,
  SparklesIcon,
  TrashIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  FunnelIcon,
  ArrowPathIcon
} from "@heroicons/react/24/outline";
import { useAuth } from "../../auth/AuthProvider";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

const EVENT_TYPE_COLORS = {
  Holiday: {
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    badge: "bg-emerald-100 text-emerald-800"
  },
  Meeting: {
    bg: "bg-blue-50 text-blue-700 border-blue-200",
    dot: "bg-blue-500",
    badge: "bg-blue-100 text-blue-800"
  },
  Event: {
    bg: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dot: "bg-indigo-500",
    badge: "bg-indigo-100 text-indigo-800"
  },
  Birthday: {
    bg: "bg-purple-50 text-purple-700 border-purple-200",
    dot: "bg-purple-500",
    badge: "bg-purple-100 text-purple-800"
  },
  Leave: {
    bg: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-800"
  }
};

const DynamicCalendarMaster = ({ branchId = "ALL", departmentId = "ALL" }) => {
  const { fetchWithAuth, user } = useAuth();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState("month"); // 'month', 'week', 'day'
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState("ALL");
  const [selectedBranchFilter, setSelectedBranchFilter] = useState(branchId || "ALL");

  // Create Event Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: "",
    event_type: "Event",
    branch_id: "",
    department_id: "",
    start_date: new Date().toISOString().slice(0, 16),
    end_date: new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 16),
    description: ""
  });
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  // Selected Event View Modal
  const [viewingEvent, setViewingEvent] = useState(null);

  // Load calendar events
  const loadEvents = async () => {
    setLoading(true);
    try {
      const qBranch = selectedBranchFilter !== "ALL" ? `&branchId=${selectedBranchFilter}` : "";
      const qDept = departmentId !== "ALL" ? `&departmentId=${departmentId}` : "";
      const res = await fetchWithAuth(`${API_BASE}/api/operations/calendar/events?year=${currentDate.getFullYear()}&month=${currentDate.getMonth() + 1}${qBranch}${qDept}`);
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        setEvents(data.data);
      }
    } catch (err) {
      console.warn("Could not load calendar events:", err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [currentDate, selectedBranchFilter, departmentId]);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3500);
  };

  // Month navigation
  const prevPeriod = () => {
    const d = new Date(currentDate);
    if (viewMode === "month") d.setMonth(d.getMonth() - 1);
    else if (viewMode === "week") d.setDate(d.getDate() - 7);
    else d.setDate(d.getDate() - 1);
    setCurrentDate(d);
  };

  const nextPeriod = () => {
    const d = new Date(currentDate);
    if (viewMode === "month") d.setMonth(d.getMonth() + 1);
    else if (viewMode === "week") d.setDate(d.getDate() + 7);
    else d.setDate(d.getDate() + 1);
    setCurrentDate(d);
  };

  const todayPeriod = () => {
    setCurrentDate(new Date());
  };

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      if (selectedTypeFilter !== "ALL" && e.type !== selectedTypeFilter) return false;
      return true;
    });
  }, [events, selectedTypeFilter]);

  // Calendar matrix computation
  const daysInMonth = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const matrix = [];
    let week = [];

    // Empty lead cells
    for (let i = 0; i < firstDay; i++) {
      week.push(null);
    }

    for (let day = 1; day <= totalDays; day++) {
      week.push(new Date(year, month, day));
      if (week.length === 7) {
        matrix.push(week);
        week = [];
      }
    }

    if (week.length > 0) {
      while (week.length < 7) {
        week.push(null);
      }
      matrix.push(week);
    }

    return matrix;
  }, [currentDate]);

  // Helpers to get events on a given day
  const getEventsForDay = (date) => {
    if (!date) return [];
    const dateStr = date.toISOString().split("T")[0];
    return filteredEvents.filter(e => {
      const eDate = String(e.startDate).slice(0, 10);
      return eDate === dateStr;
    });
  };

  // Submit New Calendar Event
  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setModalError("");
    setModalLoading(true);

    try {
      const res = await fetchWithAuth(`${API_BASE}/api/operations/calendar/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newEvent)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Calendar event created successfully!");
        setIsAddModalOpen(false);
        loadEvents();
      } else {
        throw new Error(data.message || data.error || "Failed to create event.");
      }
    } catch (err) {
      setModalError(err.message || "Error creating calendar event.");
    } finally {
      setModalLoading(false);
    }
  };

  // Delete Calendar Event
  const handleDeleteEvent = async (ev) => {
    if (!ev.isCustom || !ev.dbId) {
      showToast("System-generated holidays and leave records cannot be deleted here.", "error");
      return;
    }
    if (!window.confirm(`Delete calendar event '${ev.title}'?`)) return;

    try {
      const res = await fetchWithAuth(`${API_BASE}/api/operations/calendar/events/${ev.dbId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        showToast("Event deleted successfully.");
        setViewingEvent(null);
        loadEvents();
      }
    } catch (e) {
      showToast("Failed to delete event.", "error");
    }
  };

  const periodTitle = useMemo(() => {
    if (viewMode === "month") {
      return currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    }
    if (viewMode === "week") {
      return `Week of ${currentDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
    }
    return currentDate.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" });
  }, [currentDate, viewMode]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs p-6 space-y-5 font-sans">
      {/* Toast Alert */}
      {toast.show && (
        <div className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between shadow-sm animate-fade-in ${
          toast.type === "success" 
            ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
            : "bg-rose-50 border-rose-200 text-rose-800"
        }`}>
          <span>{toast.message}</span>
          <button onClick={() => setToast({ show: false, message: "", type: "success" })}>✕</button>
        </div>
      )}

      {/* 1. Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold border border-indigo-100">
            <CalendarDaysIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">Organization Dynamic Calendar</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {filteredEvents.length} Events
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">Holidays, corporate events, employee birthdays & leave schedules</p>
          </div>
        </div>

        {/* View Switcher, Navigation & Add Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Buttons */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl text-xs font-bold text-slate-600">
            {["month", "week", "day"].map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-lg capitalize transition cursor-pointer ${
                  viewMode === mode ? "bg-white text-indigo-600 shadow-2xs" : "hover:text-slate-900"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
            <button
              onClick={prevPeriod}
              className="p-1.5 hover:bg-white text-slate-600 rounded-lg transition cursor-pointer"
            >
              <ChevronLeftIcon className="w-4 h-4" />
            </button>
            <button
              onClick={todayPeriod}
              className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-white rounded-lg transition cursor-pointer"
            >
              Today
            </button>
            <button
              onClick={nextPeriod}
              className="p-1.5 hover:bg-white text-slate-600 rounded-lg transition cursor-pointer"
            >
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs font-extrabold text-slate-800 min-w-[130px] text-center">
            {periodTitle}
          </span>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* 2. Event Type Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Filter Type:</span>
        {["ALL", "Holiday", "Meeting", "Event", "Birthday", "Leave"].map(t => (
          <button
            key={t}
            onClick={() => setSelectedTypeFilter(t)}
            className={`px-3 py-1 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${
              selectedTypeFilter === t
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            {t !== "ALL" && (
              <span className={`w-2 h-2 rounded-full ${EVENT_TYPE_COLORS[t]?.dot || "bg-indigo-500"}`} />
            )}
            <span>{t === "ALL" ? "All Types" : t}</span>
          </button>
        ))}
      </div>

      {/* 3. Month Grid View */}
      {viewMode === "month" && (
        <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-center py-2.5 text-xs font-black uppercase tracking-wider text-slate-500">
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          {/* Days Grid */}
          <div className="divide-y divide-slate-100">
            {daysInMonth.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-cols-7 divide-x divide-slate-100 min-h-[105px]">
                {week.map((day, dIdx) => {
                  if (!day) {
                    return <div key={dIdx} className="bg-slate-50/40 p-2" />;
                  }

                  const dayEvents = getEventsForDay(day);
                  const isToday = day.toDateString() === new Date().toDateString();

                  return (
                    <div
                      key={dIdx}
                      className={`p-2 transition hover:bg-slate-50/80 flex flex-col justify-between ${
                        isToday ? "bg-indigo-50/30" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday ? "bg-indigo-600 text-white shadow-2xs" : "text-slate-700"
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-bold text-slate-400">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      {/* Event list for day */}
                      <div className="mt-1.5 space-y-1 overflow-y-auto max-h-[75px]">
                        {dayEvents.slice(0, 3).map((ev) => {
                          const styling = EVENT_TYPE_COLORS[ev.type] || EVENT_TYPE_COLORS.Event;
                          return (
                            <button
                              key={ev.id}
                              onClick={() => setViewingEvent(ev)}
                              className={`w-full text-left px-2 py-0.5 rounded-lg border text-[11px] font-bold truncate block transition hover:opacity-80 cursor-pointer ${styling.bg}`}
                              title={`${ev.title} (${ev.type})`}
                            >
                              <span className="truncate">{ev.title}</span>
                            </button>
                          );
                        })}
                        {dayEvents.length > 3 && (
                          <span className="text-[10px] font-bold text-indigo-600 block pl-1">
                            +{dayEvents.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Week or Day List View */}
      {viewMode !== "month" && (
        <div className="space-y-3">
          {filteredEvents.length === 0 ? (
            <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-2xl">
              No calendar events found for this period.
            </div>
          ) : (
            filteredEvents.map(ev => {
              const styling = EVENT_TYPE_COLORS[ev.type] || EVENT_TYPE_COLORS.Event;
              return (
                <div
                  key={ev.id}
                  onClick={() => setViewingEvent(ev)}
                  className={`p-4 rounded-2xl border transition flex items-center justify-between cursor-pointer hover:shadow-sm ${styling.bg}`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-3 h-3 rounded-full ${styling.dot}`} />
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{ev.title}</h4>
                      <p className="text-xs text-slate-500 font-medium">
                        {new Date(ev.startDate).toLocaleString()} • {ev.type}
                      </p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${styling.badge}`}>
                    {ev.type}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* =========================================================================
          MODAL: CREATE NEW CALENDAR EVENT
          ========================================================================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 font-sans">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CalendarDaysIcon className="w-5 h-5 text-indigo-600" />
                <h3 className="font-black text-slate-900 text-base">Schedule Calendar Event</h3>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateEvent} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Event Title *</label>
                <input
                  type="text"
                  required
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  placeholder="e.g. Q4 Financial Review / Strategic Townhall"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Event Type *</label>
                  <select
                    value={newEvent.event_type}
                    onChange={(e) => setNewEvent({ ...newEvent, event_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium bg-white"
                  >
                    <option value="Event">Corporate Event</option>
                    <option value="Meeting">Executive Meeting</option>
                    <option value="Holiday">Organization Holiday</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Applicable Branch</label>
                  <input
                    type="text"
                    value={newEvent.branch_id}
                    onChange={(e) => setNewEvent({ ...newEvent, branch_id: e.target.value })}
                    placeholder="All Branches (Blank for All)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Start Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={newEvent.start_date}
                    onChange={(e) => setNewEvent({ ...newEvent, start_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">End Date & Time</label>
                  <input
                    type="datetime-local"
                    value={newEvent.end_date}
                    onChange={(e) => setNewEvent({ ...newEvent, end_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Description / Agenda</label>
                <textarea
                  rows="3"
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  placeholder="Details, location link, and agenda items..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-md flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {modalLoading ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <CheckCircleIcon className="w-4 h-4" />}
                  <span>Save Event</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: VIEW EVENT DETAILS
          ========================================================================= */}
      {viewingEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn font-sans">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${EVENT_TYPE_COLORS[viewingEvent.type]?.bg}`}>
                  {viewingEvent.type}
                </span>
                <h3 className="font-black text-slate-900 text-base mt-1.5">{viewingEvent.title}</h3>
              </div>
              <button onClick={() => setViewingEvent(null)} className="text-slate-400 hover:text-slate-600">
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2 text-slate-600">
                <ClockIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>{new Date(viewingEvent.startDate).toLocaleString()} to {new Date(viewingEvent.endDate).toLocaleString()}</span>
              </div>
              {viewingEvent.branchName && (
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPinIcon className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Facility: {viewingEvent.branchName}</span>
                </div>
              )}
              {viewingEvent.description && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-slate-700 mt-2 leading-relaxed">
                  {viewingEvent.description}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              {viewingEvent.isCustom ? (
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(viewingEvent)}
                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <TrashIcon className="w-4 h-4" />
                  <span>Delete Event</span>
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">System Record</span>
              )}
              <button
                type="button"
                onClick={() => setViewingEvent(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DynamicCalendarMaster;
