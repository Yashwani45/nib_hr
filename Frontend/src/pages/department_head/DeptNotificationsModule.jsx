import React, { useState, useEffect } from "react";
import {
  BellIcon,
  MegaphoneIcon,
  ChatBubbleLeftRightIcon,
  PlusIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, postDepartmentHeadEndpoint } from "../../services/hrApi";

export default function DeptNotificationsModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "alerts");
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState({
    alerts: [],
    announcements: [],
    messages: []
  });

  const [showAnnouncementModal, setShowAnnouncementModal] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    message: "",
    audience: "All Department Staff",
    category: "General Alert",
    priority: "Normal"
  });

  useEffect(() => {
    if (subTab) setCurrentView(subTab);
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchDepartmentHeadEndpoint("notifications");
      if (res?.success && res?.data) {
        setNotifications({
          alerts: res.data.alerts || [],
          announcements: res.data.announcements || [],
          messages: res.data.messages || []
        });
      }
    } catch (e) {
      console.error("Notifications fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("announcements", announcementForm);
      onShowToast?.("Announcement published to database successfully!", "success");
      setShowAnnouncementModal(false);
      setAnnouncementForm({ title: "", message: "", audience: "All Department Staff", category: "General Alert", priority: "Normal" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to publish announcement.", "error");
    }
  };

  const subpoints = [
    {
      id: "alerts",
      title: "Alerts",
      subtitle: "System & audit triggers",
      icon: BellIcon,
      count: notifications.alerts.length
    },
    {
      id: "announcements",
      title: "Announcements",
      subtitle: "Department bulletins",
      icon: MegaphoneIcon,
      count: notifications.announcements.length
    },
    {
      id: "messages",
      title: "Messages",
      subtitle: "Direct leadership inbox",
      icon: ChatBubbleLeftRightIcon,
      count: notifications.messages.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              NOTIFICATIONS SUITE
            </span>
            <p className="text-xs font-bold text-slate-800">Module Operations</p>
          </div>

          <div className="space-y-1">
            {subpoints.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSubChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-2xl text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 ring-1 ring-blue-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div className={`text-[10px] truncate leading-tight mt-0.5 ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                    {item.count !== undefined && (
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center ${
                        isActive ? "bg-white text-blue-600 font-black shadow-2xs" : "bg-slate-100 text-slate-600 border border-slate-200/80"
                      }`}>
                        {item.count}
                      </span>
                    )}
                    <ChevronRightIcon className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-300"}`} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: WORKBENCH */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        {/* Top Header */}
        <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Communication Center
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Broadcast official departmental notices, audit warnings, and inter-department correspondence.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAnnouncementModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
            >
              + Post Announcement
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Center"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* SUBVIEW 1: ALERTS */}
        {currentView === "alerts" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden divide-y divide-slate-100 text-xs">
            {notifications.alerts.map((al) => (
              <div key={al.id} className="p-4 flex items-start gap-3 hover:bg-slate-50 transition">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  al.type === "warning" ? "bg-amber-50 text-amber-600" :
                  al.type === "success" ? "bg-emerald-50 text-emerald-600" :
                  "bg-blue-50 text-blue-600"
                }`}>
                  <BellIcon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{al.title}</span>
                    <span className="text-slate-400 text-[10px]">{al.time}</span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{al.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SUBVIEW 2: ANNOUNCEMENTS */}
        {currentView === "announcements" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Department Bulletins & Circulars</h3>
              <button onClick={() => setShowAnnouncementModal(true)} className="px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold cursor-pointer">+ Post</button>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {notifications.announcements.length === 0 ? (
                <div className="p-8 text-center text-slate-400">No announcements published yet.</div>
              ) : (
                notifications.announcements.map((an) => (
                  <div key={an.id} className="p-4 space-y-1 hover:bg-slate-50 transition">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-sm">{an.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        {an.category || "General Alert"}
                      </span>
                    </div>
                    <p className="text-slate-700">{an.message}</p>
                    <div className="text-[10px] text-slate-400 pt-1">Audience: {an.audience} • Published on {an.published_at ? new Date(an.published_at).toLocaleDateString() : "Today"}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SUBVIEW 3: MESSAGES */}
        {currentView === "messages" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden divide-y divide-slate-100 text-xs">
            {notifications.messages.map((m) => (
              <div key={m.id} className="p-4 flex items-start gap-3 hover:bg-slate-50 transition">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold shrink-0">
                  ✉
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{m.sender}</span>
                    <span className="text-slate-400 text-[10px]">{m.time}</span>
                  </div>
                  <div className="font-semibold text-slate-800 mt-0.5">{m.subject}</div>
                  <p className="text-slate-500 text-[11px] mt-0.5">{m.preview}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ANNOUNCEMENT MODAL */}
      {showAnnouncementModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Broadcast Announcement</h3>
              <button onClick={() => setShowAnnouncementModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveAnnouncement} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject / Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Code Freeze Schedule for Release 4.2"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={announcementForm.category}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, category: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="General Alert">General Alert</option>
                    <option value="Sprint Deadline">Sprint Deadline</option>
                    <option value="HR Circular">HR Circular</option>
                    <option value="System Maintenance">System Maintenance</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Audience</label>
                  <input
                    type="text"
                    value={announcementForm.audience}
                    onChange={(e) => setAnnouncementForm({ ...announcementForm, audience: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Message Body</label>
                <textarea
                  rows="4"
                  required
                  placeholder="Detailed circular text for department..."
                  value={announcementForm.message}
                  onChange={(e) => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowAnnouncementModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Broadcast Now</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
