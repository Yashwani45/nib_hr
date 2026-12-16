import React, { useState, useEffect, useMemo } from "react";
import {
  UserPlusIcon,
  CalendarDaysIcon,
  InboxStackIcon,
  PhoneArrowDownLeftIcon,
  ChartBarIcon,
  DocumentCheckIcon,
  BellIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  ArrowDownTrayIcon,
  PaperAirplaneIcon,
  CheckCircleIcon,
  XMarkIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from "@heroicons/react/24/outline";
import { apiFetch } from "../../services/hrApi";

const PAGE_SIZE = 8;

const formatDateVal = (d) => {
  if (!d) return "--";
  try {
    return String(d).split("T")[0];
  } catch {
    return String(d);
  }
};

const PaginationBar = ({ total, page, setPage }) => {
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE) return null;
  return (
    <div className="flex items-center justify-between pt-3 border-t border-[#E5E7EB] text-xs text-[#718096]">
      <span>
        Showing {Math.min((page - 1) * PAGE_SIZE + 1, total)}–{Math.min(page * PAGE_SIZE, total)} of {total}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="p-1.5 rounded-[6px] border border-[#E5E7EB] bg-white hover:bg-[#F5F6F8] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeftIcon className="w-3.5 h-3.5" />
        </button>
        <span className="px-2 font-semibold text-[#172B4D]">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="p-1.5 rounded-[6px] border border-[#E5E7EB] bg-white hover:bg-[#F5F6F8] disabled:opacity-40 cursor-pointer"
        >
          <ChevronRightIcon className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
   1. LEAD & ENQUIRY MANAGEMENT
   ============================================================================ */
export function ReceptionistLeadsTab({ onNotify }) {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [sendingMailId, setSendingMailId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [historyItem, setHistoryItem] = useState(null);
  const [form, setForm] = useState({
    name: "",
    contact_number: "",
    email: "",
    enquiry_purpose: "",
    enquiry_details: "",
    status: "New",
    follow_up_date: "",
    remarks: ""
  });

  const loadLeads = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/reception/leads");
      setLeads(Array.isArray(res?.data) ? res.data : []);
    } catch (e) {
      onNotify?.(e.message || "Failed to load leads", true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
  }, []);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (statusFilter !== "ALL" && l.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(l.lead_number || "").toLowerCase().includes(q) ||
          String(l.name || "").toLowerCase().includes(q) ||
          String(l.contact_number || "").toLowerCase().includes(q) ||
          String(l.email || "").toLowerCase().includes(q) ||
          String(l.enquiry_purpose || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [leads, search, statusFilter]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      contact_number: "",
      email: "",
      enquiry_purpose: "",
      enquiry_details: "",
      status: "New",
      follow_up_date: "",
      remarks: ""
    });
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || "",
      contact_number: item.contact_number || "",
      email: item.email || "",
      enquiry_purpose: item.enquiry_purpose || "",
      enquiry_details: item.enquiry_details || "",
      status: item.status || "New",
      follow_up_date: formatDateVal(item.follow_up_date) === "--" ? "" : formatDateVal(item.follow_up_date),
      remarks: item.remarks || ""
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/api/reception/leads/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(form)
        });
        onNotify?.("Lead updated successfully.");
      } else {
        await apiFetch("/api/reception/leads", {
          method: "POST",
          body: JSON.stringify(form)
        });
        onNotify?.("Lead registered with unique Lead Number.");
      }
      setShowModal(false);
      loadLeads();
    } catch (err) {
      onNotify?.(err.message || "Error saving lead", true);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this lead record?")) return;
    try {
      await apiFetch(`/api/reception/leads/${id}`, { method: "DELETE" });
      onNotify?.("Lead deleted.");
      loadLeads();
    } catch (err) {
      onNotify?.(err.message || "Delete failed", true);
    }
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-base font-bold text-[#172B4D]">Lead &amp; Enquiry Management</h2>
          <p className="text-xs text-[#718096]">Register leads with auto-generated Lead Numbers, track follow-ups, and maintain enquiry history.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FF783E] hover:bg-[#e5632b] text-white text-xs font-semibold rounded-[6px] cursor-pointer shrink-0"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Register Lead</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <MagnifyingGlassIcon className="w-4 h-4 text-[#718096] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by Lead #, name, phone, email, purpose..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-[6px] bg-[#F5F6F8] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] bg-white text-[#172B4D]"
        >
          <option value="ALL">All Status</option>
          {["New", "Contacted", "In Progress", "Qualified", "Converted", "Closed"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#718096]">Loading leads...</div>
      ) : paged.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#718096]">No leads found.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                <th className="py-2.5 px-3">Lead #</th>
                <th className="py-2.5 px-3">Name &amp; Contact</th>
                <th className="py-2.5 px-3">Enquiry Purpose</th>
                <th className="py-2.5 px-3">Follow-up</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {paged.map((l) => (
                <tr key={l.id} className="hover:bg-[#F5F6F8]/60">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#123B5D]">{l.lead_number}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-[#172B4D]">{l.name}</div>
                    <div className="text-[11px] text-[#718096]">{l.contact_number} {l.email ? `• ${l.email}` : ""}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#172B4D]">{l.enquiry_purpose}</div>
                    {l.remarks && <div className="text-[11px] text-[#718096] truncate max-w-[200px]">{l.remarks}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-[#718096]">{formatDateVal(l.follow_up_date)}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      l.status === "Converted" || l.status === "Qualified" ? "bg-[#00C875]/15 text-[#00C875]" :
                      l.status === "Closed" ? "bg-[#718096]/15 text-[#718096]" :
                      "bg-[#FF783E]/15 text-[#FF783E]"
                    }`}>{l.status}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    <button type="button" onClick={() => setHistoryItem(l)} className="text-[#2685FF] hover:underline font-semibold cursor-pointer">History</button>
                    <button type="button" onClick={() => openEdit(l)} className="text-[#123B5D] hover:underline font-semibold cursor-pointer">Edit</button>
                    <button type="button" onClick={() => handleDelete(l.id)} className="text-[#EF2525] hover:underline font-semibold cursor-pointer">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationBar total={filtered.length} page={page} setPage={setPage} />

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-[10px] border border-[#E5E7EB] w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#172B4D]">{editing ? `Update Lead (${editing.lead_number})` : "Register New Lead"}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-[#718096] hover:text-[#172B4D] cursor-pointer"><XMarkIcon className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Full Name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Contact Number *</label>
                <input required value={form.contact_number} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Email</label>
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Enquiry Purpose *</label>
                <input required value={form.enquiry_purpose} onChange={(e) => setForm({ ...form, enquiry_purpose: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]">
                  {["New", "Contacted", "In Progress", "Qualified", "Converted", "Closed"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Follow-up Date</label>
                <input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-[#172B4D] mb-1">Enquiry Details</label>
              <textarea rows={2} value={form.enquiry_details} onChange={(e) => setForm({ ...form, enquiry_details: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-[#172B4D] mb-1">Remarks</label>
              <input value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FF783E] text-white rounded-[6px] cursor-pointer">Save Lead</button>
            </div>
          </form>
        </div>
      )}

      {historyItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[10px] border border-[#E5E7EB] w-full max-w-md p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#172B4D]">Enquiry History — {historyItem.lead_number}</h3>
              <button type="button" onClick={() => setHistoryItem(null)} className="text-[#718096] cursor-pointer"><XMarkIcon className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {(() => {
                let hist = [];
                try { hist = historyItem.history_json ? JSON.parse(historyItem.history_json) : []; } catch {}
                if (!hist.length) return <p className="text-[#718096]">No history entries recorded yet.</p>;
                return hist.map((h, i) => (
                  <div key={i} className="p-2.5 bg-[#F5F6F8] rounded-[6px] border border-[#E5E7EB]">
                    <div className="flex justify-between font-bold text-[#172B4D]">
                      <span>{h.status}</span>
                      <span className="text-[10px] text-[#718096]">{formatDateVal(h.date)}</span>
                    </div>
                    <p className="text-[#718096] mt-0.5">{h.remarks} • by {h.by}</p>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   2. MEETING MANAGEMENT
   ============================================================================ */
export function ReceptionistMeetingsTab({ departments = [], onNotify }) {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterScope, setFilterScope] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [sendingMailId, setSendingMailId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    meeting_title: "",
    guest_name: "",
    host_employee_name: "",
    department: "",
    meeting_date: new Date().toISOString().split("T")[0],
    start_time: "10:00",
    end_time: "11:00",
    location: "",
    purpose: "",
    meeting_status: "Scheduled"
  });

  const loadMeetings = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/reception/meetings");
      setMeetings(Array.isArray(res?.data) ? res.data : []);
    } catch (e) {
      onNotify?.(e.message || "Failed to load meetings", true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeetings();
  }, []);

  const todayStr = new Date().toISOString().split("T")[0];
  const filtered = useMemo(() => {
    return meetings.filter((m) => {
      const mDate = formatDateVal(m.meeting_date);
      if (filterScope === "TODAY" && mDate !== todayStr) return false;
      if (filterScope === "UPCOMING" && (mDate < todayStr || m.meeting_status === "Cancelled" || m.meeting_status === "Completed")) return false;
      if (filterScope === "HISTORY" && mDate >= todayStr && m.meeting_status === "Scheduled") return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(m.meeting_title || "").toLowerCase().includes(q) ||
          String(m.guest_name || "").toLowerCase().includes(q) ||
          String(m.host_employee_name || "").toLowerCase().includes(q) ||
          String(m.department || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [meetings, filterScope, search, todayStr]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setEditing(null);
    setForm({
      meeting_title: "",
      guest_name: "",
      host_employee_name: "",
      department: departments[0] || "",
      meeting_date: todayStr,
      start_time: "10:00",
      end_time: "11:00",
      location: "Conference Room",
      purpose: "",
      meeting_status: "Scheduled"
    });
    setShowModal(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    setForm({
      meeting_title: m.meeting_title || "",
      guest_name: m.guest_name || "",
      host_employee_name: m.host_employee_name || "",
      department: m.department || "",
      meeting_date: formatDateVal(m.meeting_date),
      start_time: String(m.start_time || "10:00").slice(0, 5),
      end_time: String(m.end_time || "11:00").slice(0, 5),
      location: m.location || m.room_name || "",
      purpose: m.purpose || m.agenda || "",
      meeting_status: m.meeting_status || "Scheduled"
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/api/reception/meetings/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(form)
        });
        onNotify?.("Meeting updated / rescheduled.");
      } else {
        await apiFetch("/api/reception/meetings", {
          method: "POST",
          body: JSON.stringify({ ...form, room_name: form.location, agenda: form.purpose })
        });
        onNotify?.("Meeting scheduled successfully.");
      }
      setShowModal(false);
      loadMeetings();
    } catch (err) {
      onNotify?.(err.message || "Error saving meeting", true);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await apiFetch(`/api/reception/meetings/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      onNotify?.(`Meeting marked ${status}.`);
      loadMeetings();
    } catch (err) {
      onNotify?.(err.message || "Failed to update status", true);
    }
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-base font-bold text-[#172B4D]">Meeting Management</h2>
          <p className="text-xs text-[#718096]">Schedule, reschedule, and track Scheduled, Completed, and Cancelled meetings.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2685FF] hover:bg-[#1a6fe0] text-white text-xs font-semibold rounded-[6px] cursor-pointer shrink-0"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Schedule Meeting</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <MagnifyingGlassIcon className="w-4 h-4 text-[#718096] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search meeting title, visitor/employee, department..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-[6px] bg-[#F5F6F8] focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5">
          {[["ALL", "All"], ["TODAY", "Today"], ["UPCOMING", "Upcoming"], ["HISTORY", "History"]].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => { setFilterScope(k); setPage(1); }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[6px] border cursor-pointer ${
                filterScope === k ? "bg-[#123B5D] text-white border-[#123B5D]" : "bg-white text-[#718096] border-[#E5E7EB]"
              }`}
            >{lbl}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#718096]">Loading meetings...</div>
      ) : paged.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#718096]">No meetings found.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                <th className="py-2.5 px-3">Title &amp; Purpose</th>
                <th className="py-2.5 px-3">Visitor / Employee</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Date &amp; Time</th>
                <th className="py-2.5 px-3">Location</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {paged.map((m) => (
                <tr key={m.id} className="hover:bg-[#F5F6F8]/60">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-[#172B4D]">{m.meeting_title}</div>
                    <div className="text-[11px] text-[#718096] truncate max-w-[180px]">{m.purpose || m.agenda || "--"}</div>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#172B4D]">
                    {m.guest_name || m.host_employee_name || "--"}
                  </td>
                  <td className="py-2.5 px-3 text-[#718096]">{m.department || "--"}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#172B4D]">{formatDateVal(m.meeting_date)}</div>
                    <div className="text-[11px] text-[#718096]">{String(m.start_time || "").slice(0, 5)} – {String(m.end_time || "").slice(0, 5)}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[#718096]">{m.location || m.room_name || "Main Office"}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      m.meeting_status === "Completed" ? "bg-[#00C875]/15 text-[#00C875]" :
                      m.meeting_status === "Cancelled" ? "bg-[#EF2525]/15 text-[#EF2525]" :
                      "bg-[#2685FF]/15 text-[#2685FF]"
                    }`}>{m.meeting_status}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    <button type="button" onClick={() => openEdit(m)} className="text-[#123B5D] hover:underline font-semibold cursor-pointer">Edit</button>
                    {m.meeting_status !== "Completed" && (
                      <button type="button" onClick={() => updateStatus(m.id, "Completed")} className="text-[#00C875] hover:underline font-semibold cursor-pointer">Complete</button>
                    )}
                    {m.meeting_status !== "Cancelled" && (
                      <button type="button" onClick={() => updateStatus(m.id, "Cancelled")} className="text-[#EF2525] hover:underline font-semibold cursor-pointer">Cancel</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationBar total={filtered.length} page={page} setPage={setPage} />

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-[10px] border border-[#E5E7EB] w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#172B4D]">{editing ? "Edit / Reschedule Meeting" : "Schedule New Meeting"}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-[#718096] cursor-pointer"><XMarkIcon className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#172B4D] mb-1">Meeting Title *</label>
                <input required value={form.meeting_title} onChange={(e) => setForm({ ...form, meeting_title: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Visitor / Employee Name</label>
                <input value={form.guest_name} onChange={(e) => setForm({ ...form, guest_name: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Host Employee</label>
                <input value={form.host_employee_name} onChange={(e) => setForm({ ...form, host_employee_name: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Department</label>
                <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Location</label>
                <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Date *</label>
                <input type="date" required value={form.meeting_date} onChange={(e) => setForm({ ...form, meeting_date: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[#172B4D] mb-1">Start *</label>
                  <input type="time" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="w-full px-2 py-2 border border-[#E5E7EB] rounded-[6px]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#172B4D] mb-1">End *</label>
                  <input type="time" required value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="w-full px-2 py-2 border border-[#E5E7EB] rounded-[6px]" />
                </div>
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-semibold text-[#172B4D] mb-1">Purpose</label>
              <textarea rows={2} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#2685FF] text-white rounded-[6px] cursor-pointer">Save Meeting</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   3. MAIL MANAGEMENT (INCOMING & OUTGOING)
   ============================================================================ */
export function ReceptionistMailsTab({ onNotify }) {
  const [mails, setMails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [sendingMailId, setSendingMailId] = useState(null);
  const [form, setForm] = useState({
    mail_type: "Outgoing",
    sender: "",
    receiver: "",
    receiver_email: "",
    subject: "",
    mail_date: new Date().toISOString().split("T")[0],
    department: "",
    purpose: "",
    message_body: "",
    send_email: true,
    status: "Dispatched",
    remarks: ""
  });

  const loadMails = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/reception/mails");
      setMails(Array.isArray(res?.data) ? res.data : []);
    } catch (e) {
      onNotify?.(e.message || "Failed to load mails", true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMails();
  }, []);

  const filtered = useMemo(() => {
    return mails.filter((m) => {
      if (typeFilter !== "ALL" && m.mail_type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(m.mail_ref_no || "").toLowerCase().includes(q) ||
          String(m.sender || "").toLowerCase().includes(q) ||
          String(m.receiver || "").toLowerCase().includes(q) ||
          String(m.subject || "").toLowerCase().includes(q) ||
          String(m.department || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [mails, search, typeFilter]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const sendViaWeb3Forms = async ({ to, subject, body, sender }) => {
    const wfRes = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "8e14b125-828c-4cf8-8af2-9f4079a45340",
        subject: subject || "HRMS Mail Notification",
        from_name: sender || "HRMS Front Desk",
        email: to,
        message: `Recipient: ${to}\n\n${body || ""}`
      })
    });
    const wfData = await wfRes.json().catch(() => ({}));
    if (!wfRes.ok || !wfData.success) {
      throw new Error(wfData.message || `Web3Forms error (${wfRes.status})`);
    }
    return wfData;
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      let emailSentOk = false;
      const targetEmail = (form.receiver_email || (String(form.receiver).includes("@") ? form.receiver : "")).trim();
      if (form.mail_type === "Outgoing" && form.send_email) {
        if (!targetEmail || !targetEmail.includes("@")) {
          onNotify?.("Please enter a valid Recipient Email to send email.", true);
          return;
        }
        await sendViaWeb3Forms({
          to: targetEmail,
          subject: form.subject,
          sender: form.sender,
          body: form.message_body || `Department: ${form.department || "-"}\nPurpose: ${form.purpose || "-"}`
        });
        emailSentOk = true;
      }

      await apiFetch("/api/reception/mails", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          send_email: false,
          status: emailSentOk ? "Delivered" : form.status,
          remarks: emailSentOk ? `Email sent via Web3Forms to ${targetEmail}` : form.remarks
        })
      });
      onNotify?.(emailSentOk ? `Mail recorded & email sent to ${targetEmail}!` : "Mail recorded with unique reference number.");
      setShowModal(false);
      loadMails();
    } catch (err) {
      onNotify?.(err.message || "Error saving mail", true);
    }
  };

  const handleSendEmailNow = async (mail) => {
    const rawTo = String(mail.receiver || "").includes("@")
      ? mail.receiver
      : window.prompt("Enter recipient email address:", "");
    if (rawTo === null) return;
    const to = String(rawTo || "").trim();
    if (!to || !to.includes("@")) {
      onNotify?.("Please enter a valid recipient email address.", true);
      return;
    }
    setSendingMailId(mail.id);
    try {
      await sendViaWeb3Forms({
        to,
        subject: `[${mail.mail_ref_no}] ${mail.subject}`,
        sender: mail.sender,
        body: `Department: ${mail.department || "-"}\nPurpose: ${mail.purpose || "-"}\n\n${mail.remarks || ""}`
      });
      await apiFetch(`/api/reception/mails/${mail.id}`, {
        method: "PUT",
        body: JSON.stringify({ status: "Delivered", remarks: `Email sent via Web3Forms to ${to}` })
      });
      onNotify?.(`Web3Forms submitted for ${to}! Note: Web3Forms delivers to the Web3Forms key owner's inbox (check inbox/spam).`);
      loadMails();
    } catch (err) {
      onNotify?.(err.message || "Email send failed", true);
    } finally {
      setSendingMailId(null);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await apiFetch(`/api/reception/mails/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status })
      });
      onNotify?.(`Mail status updated to ${status}.`);
      loadMails();
    } catch (err) {
      onNotify?.(err.message || "Update failed", true);
    }
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-base font-bold text-[#172B4D]">Mail Management</h2>
          <p className="text-xs text-[#718096]">Register incoming &amp; outgoing mails with unique reference numbers and status tracking.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0E5268] hover:bg-[#123B5D] text-white text-xs font-semibold rounded-[6px] cursor-pointer shrink-0"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Register Mail</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <MagnifyingGlassIcon className="w-4 h-4 text-[#718096] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search Ref #, sender, receiver, subject, department..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-[6px] bg-[#F5F6F8] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] bg-white text-[#172B4D]"
        >
          <option value="ALL">All Types</option>
          <option value="Incoming">Incoming</option>
          <option value="Outgoing">Outgoing</option>
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#718096]">Loading mails...</div>
      ) : paged.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#718096]">No mail records found.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                <th className="py-2.5 px-3">Ref #</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Sender &rarr; Receiver</th>
                <th className="py-2.5 px-3">Subject &amp; Dept</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Email</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {paged.map((m) => (
                <tr key={m.id} className="hover:bg-[#F5F6F8]/60">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#123B5D]">{m.mail_ref_no}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${m.mail_type === "Incoming" ? "bg-[#00C875]/15 text-[#00C875]" : "bg-[#2685FF]/15 text-[#2685FF]"}`}>
                      {m.mail_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#172B4D]">{m.sender} &rarr; {m.receiver}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#172B4D]">{m.subject}</div>
                    <div className="text-[11px] text-[#718096]">{m.department || "--"} • {m.purpose || "--"}</div>
                    {m.remarks && <div className="text-[10px] text-[#0E5268] mt-0.5">{m.remarks}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-[#718096]">{formatDateVal(m.mail_date)}</td>
                  <td className="py-2.5 px-3">
                    <select
                      value={m.status}
                      onChange={(e) => handleStatusChange(m.id, e.target.value)}
                      className="px-2 py-1 text-[11px] font-semibold border border-[#E5E7EB] rounded-[6px] bg-white text-[#172B4D]"
                    >
                      {["Received", "Dispatched", "Delivered", "Pending", "Returned"].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {m.mail_type === "Outgoing" && (
                      <button
                        type="button"
                        disabled={sendingMailId === m.id}
                        onClick={() => handleSendEmailNow(m)}
                        className="px-2.5 py-1 bg-[#FF783E] hover:bg-[#e5632b] disabled:opacity-50 text-white text-[11px] font-semibold rounded-[6px] cursor-pointer"
                      >
                        {sendingMailId === m.id ? "Sending..." : "Send Email"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationBar total={filtered.length} page={page} setPage={setPage} />

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-[10px] border border-[#E5E7EB] w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#172B4D]">Register Mail Record</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-[#718096] cursor-pointer"><XMarkIcon className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Mail Type</label>
                <select value={form.mail_type} onChange={(e) => setForm({ ...form, mail_type: e.target.value, status: e.target.value === "Outgoing" ? "Dispatched" : "Received" })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]">
                  <option value="Incoming">Incoming</option>
                  <option value="Outgoing">Outgoing</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Date</label>
                <input type="date" value={form.mail_date} onChange={(e) => setForm({ ...form, mail_date: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Sender *</label>
                <input required value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Receiver *</label>
                <input required value={form.receiver} onChange={(e) => setForm({ ...form, receiver: e.target.value })} placeholder="Name or email" className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              {form.mail_type === "Outgoing" && (
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#172B4D] mb-1">Recipient Email (to send real email)</label>
                  <input type="email" value={form.receiver_email} onChange={(e) => setForm({ ...form, receiver_email: e.target.value })} placeholder="recipient@example.com" className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#172B4D] mb-1">Subject *</label>
                <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Department</label>
                <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Purpose</label>
                <input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              {form.mail_type === "Outgoing" && (
                <div className="sm:col-span-2 space-y-2">
                  <label className="block font-semibold text-[#172B4D] mb-1">Email Message</label>
                  <textarea rows={3} value={form.message_body} onChange={(e) => setForm({ ...form, message_body: e.target.value })} placeholder="Write email content..." className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172B4D] cursor-pointer">
                    <input type="checkbox" checked={form.send_email} onChange={(e) => setForm({ ...form, send_email: e.target.checked })} />
                    <span>Send real email immediately via SMTP</span>
                  </label>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#0E5268] text-white rounded-[6px] cursor-pointer">Save Mail</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   4. CALL MANAGEMENT
   ============================================================================ */
export function ReceptionistCallsTab({ onNotify }) {
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [sendingMailId, setSendingMailId] = useState(null);
  const [form, setForm] = useState({
    caller_name: "",
    mobile_number: "",
    call_type: "Incoming",
    target_employee_name: "",
    department: "",
    purpose: "",
    call_status: "Connected",
    follow_up_date: "",
    remarks: ""
  });

  const loadCalls = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/reception/calls");
      setCalls(Array.isArray(res?.data) ? res.data : []);
    } catch (e) {
      onNotify?.(e.message || "Failed to load calls", true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalls();
  }, []);

  const filtered = useMemo(() => {
    return calls.filter((c) => {
      if (typeFilter !== "ALL" && c.call_type !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(c.caller_name || "").toLowerCase().includes(q) ||
          String(c.mobile_number || "").toLowerCase().includes(q) ||
          String(c.target_employee_name || "").toLowerCase().includes(q) ||
          String(c.department || "").toLowerCase().includes(q) ||
          String(c.purpose || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [calls, search, typeFilter]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/reception/calls", {
        method: "POST",
        body: JSON.stringify(form)
      });
      onNotify?.("Call recorded successfully.");
      setShowModal(false);
      loadCalls();
    } catch (err) {
      onNotify?.(err.message || "Error logging call", true);
    }
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-base font-bold text-[#172B4D]">Call Management</h2>
          <p className="text-xs text-[#718096]">Record incoming and outgoing calls, notes, follow-up dates, and searchable call history.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#A947C5] hover:bg-[#9338ae] text-white text-xs font-semibold rounded-[6px] cursor-pointer shrink-0"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Log Call</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <MagnifyingGlassIcon className="w-4 h-4 text-[#718096] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search caller, phone, employee, department, purpose..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-[6px] bg-[#F5F6F8] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
          className="px-3 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] bg-white text-[#172B4D]"
        >
          <option value="ALL">All Calls</option>
          <option value="Incoming">Incoming</option>
          <option value="Outgoing">Outgoing</option>
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#718096]">Loading call logs...</div>
      ) : paged.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#718096]">No call logs found.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                <th className="py-2.5 px-3">Caller</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Related Employee / Dept</th>
                <th className="py-2.5 px-3">Purpose &amp; Notes</th>
                <th className="py-2.5 px-3">Date / Time</th>
                <th className="py-2.5 px-3">Follow-up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {paged.map((c) => (
                <tr key={c.id} className="hover:bg-[#F5F6F8]/60">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-[#172B4D]">{c.caller_name}</div>
                    <div className="text-[11px] text-[#718096]">{c.mobile_number || "--"}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${c.call_type === "Incoming" ? "bg-[#00C875]/15 text-[#00C875]" : "bg-[#2685FF]/15 text-[#2685FF]"}`}>
                      {c.call_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#172B4D]">
                    {c.target_employee_name || "--"} <span className="text-[#718096]">({c.department || "General"})</span>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#172B4D]">{c.purpose || "--"}</div>
                    {c.remarks && <div className="text-[11px] text-[#718096] truncate max-w-[200px]">{c.remarks}</div>}
                  </td>
                  <td className="py-2.5 px-3 text-[#718096]">{formatDateVal(c.call_date)} {String(c.call_time || "").slice(0, 5)}</td>
                  <td className="py-2.5 px-3 text-[#FF783E] font-semibold">{formatDateVal(c.follow_up_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PaginationBar total={filtered.length} page={page} setPage={setPage} />

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-[10px] border border-[#E5E7EB] w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#172B4D]">Record New Call</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-[#718096] cursor-pointer"><XMarkIcon className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Caller Name *</label>
                <input required value={form.caller_name} onChange={(e) => setForm({ ...form, caller_name: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Contact Number</label>
                <input value={form.mobile_number} onChange={(e) => setForm({ ...form, mobile_number: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Call Type</label>
                <select value={form.call_type} onChange={(e) => setForm({ ...form, call_type: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]">
                  <option value="Incoming">Incoming</option>
                  <option value="Outgoing">Outgoing</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Follow-up Date</label>
                <input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Related Employee</label>
                <input value={form.target_employee_name} onChange={(e) => setForm({ ...form, target_employee_name: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Department</label>
                <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#172B4D] mb-1">Purpose</label>
                <input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#172B4D] mb-1">Call Notes</label>
                <textarea rows={2} value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#A947C5] text-white rounded-[6px] cursor-pointer">Save Call</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   5. HR REPORTS (LIMITED BASIC INFO ONLY — NO SALARY / BANK / CONFIDENTIAL)
   ============================================================================ */
export function ReceptionistHrReportsTab({ onNotify }) {
  const [employees, setEmployees] = useState([]);
  const [deptSummary, setDeptSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/reception/hr-reports");
      setEmployees(Array.isArray(res?.data?.employees) ? res.data.employees : []);
      setDeptSummary(Array.isArray(res?.data?.departmentSummary) ? res.data.departmentSummary : []);
    } catch (e) {
      onNotify?.(e.message || "Failed to load HR reports", true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const filtered = useMemo(() => {
    return employees.filter((e) => {
      if (deptFilter !== "ALL" && (e.department || "Unassigned") !== deptFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(e.name || "").toLowerCase().includes(q) ||
          String(e.employeeCode || "").toLowerCase().includes(q) ||
          String(e.department || "").toLowerCase().includes(q) ||
          String(e.designation || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [employees, deptFilter, search]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const exportCsv = () => {
    const headers = ["Employee Code", "Name", "Department", "Designation", "Branch", "Email", "Mobile", "Status"];
    const rows = filtered.map((e) => [
      e.employeeCode || "", e.name || "", e.department || "", e.designation || "",
      e.branch || "", e.email || "", e.mobileNumber || "", e.status || ""
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `HR_Basic_Directory_Report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {deptSummary.slice(0, 4).map((d) => (
          <div key={d.department} className="bg-white rounded-[10px] border border-[#E5E7EB] p-4">
            <span className="text-xs font-medium text-[#718096] block truncate">{d.department}</span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-bold text-[#172B4D]">{d.total}</span>
              <span className="text-[11px] font-semibold text-[#00C875]">{d.active} Active</span>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
          <div>
            <h2 className="text-base font-bold text-[#172B4D]">HR Reports (Basic Employee &amp; Department Info)</h2>
            <p className="text-xs text-[#718096]">Non-confidential employee directory &amp; department reports. Salary and bank details are restricted.</p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#123B5D] hover:bg-[#0E5268] text-white text-xs font-semibold rounded-[6px] cursor-pointer shrink-0"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <MagnifyingGlassIcon className="w-4 h-4 text-[#718096] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search employee code, name, department, designation..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-[6px] bg-[#F5F6F8] focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] bg-white text-[#172B4D]"
          >
            <option value="ALL">All Departments</option>
            {deptSummary.map((d) => <option key={d.department} value={d.department}>{d.department}</option>)}
          </select>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#718096]">Loading HR reports...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Employee Name</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Designation</th>
                  <th className="py-2.5 px-3">Contact</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {paged.map((e) => (
                  <tr key={e.id} className="hover:bg-[#F5F6F8]/60">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#123B5D]">{e.employeeCode || "--"}</td>
                    <td className="py-2.5 px-3 font-bold text-[#172B4D]">{e.name}</td>
                    <td className="py-2.5 px-3 text-[#718096]">{e.department || "--"}</td>
                    <td className="py-2.5 px-3 text-[#718096]">{e.designation || "--"}</td>
                    <td className="py-2.5 px-3 text-[#718096]">{e.email || e.mobileNumber || "--"}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00C875]/15 text-[#00C875]">{e.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar total={filtered.length} page={page} setPage={setPage} />
      </div>
    </div>
  );
}

/* ============================================================================
   6. EMPLOYEE REQUESTS (RENEWALS, CLAIMS, TICKETS — VIEW & FORWARD ONLY)
   ============================================================================ */
export function ReceptionistRequestsTab({ subTab = "renewals", onChangeSubTab, onNotify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketForm, setTicketForm] = useState({ employee_name: "", department: "", subject: "", priority: "Medium" });

  const loadItems = async () => {
    setLoading(true);
    try {
      const ep = subTab === "claims" ? "claims" : subTab === "tickets" ? "tickets" : "renewals";
      const res = await apiFetch(`/api/reception/requests/${ep}`);
      setItems(Array.isArray(res?.data) ? res.data : []);
    } catch (e) {
      onNotify?.(e.message || "Failed to load requests", true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    loadItems();
  }, [subTab]);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
  }, [items, search]);

  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleForward = async (id, defaultDept) => {
    try {
      const ep = subTab === "claims" ? "claims" : subTab === "tickets" ? "tickets" : "renewals";
      await apiFetch(`/api/reception/requests/${ep}/${id}/forward`, {
        method: "POST",
        body: JSON.stringify({ target_department: defaultDept })
      });
      onNotify?.(`Request forwarded to ${defaultDept}.`);
      loadItems();
    } catch (e) {
      onNotify?.(e.message || "Forward failed", true);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/reception/requests/tickets", {
        method: "POST",
        body: JSON.stringify(ticketForm)
      });
      onNotify?.("Ticket registered successfully.");
      setShowTicketModal(false);
      loadItems();
    } catch (err) {
      onNotify?.(err.message || "Failed to create ticket", true);
    }
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-base font-bold text-[#172B4D]">Employee Requests</h2>
          <p className="text-xs text-[#718096]">View &amp; forward Renewal, Claim, and Ticket requests to authorized departments (approval/resolution restricted).</p>
        </div>
        <div className="flex items-center gap-2">
          {[["renewals", "Renewal Requests"], ["claims", "Claim Requests"], ["tickets", "Ticket Management"]].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => onChangeSubTab?.(k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[6px] border cursor-pointer ${
                subTab === k ? "bg-[#FF783E] text-white border-[#FF783E]" : "bg-white text-[#718096] border-[#E5E7EB]"
              }`}
            >{lbl}</button>
          ))}
          {subTab === "tickets" && (
            <button
              type="button"
              onClick={() => setShowTicketModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#123B5D] text-white text-xs font-semibold rounded-[6px] cursor-pointer"
            >
              <PlusIcon className="w-3.5 h-3.5" /> Register Ticket
            </button>
          )}
        </div>
      </div>

      <div className="relative max-w-sm">
        <MagnifyingGlassIcon className="w-4 h-4 text-[#718096] absolute left-3 top-2.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search requests..."
          className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-[6px] bg-[#F5F6F8] focus:bg-white focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#718096]">Loading {subTab}...</div>
      ) : paged.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#718096]">No {subTab} records found.</div>
      ) : (
        <div className="overflow-x-auto">
          {subTab === "renewals" && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                  <th className="py-2.5 px-3">Renewal Type</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Expiry Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {paged.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 font-bold text-[#172B4D]">{r.renewal_type}</td>
                    <td className="py-2.5 px-3 text-[#172B4D]">{r.employee_name}</td>
                    <td className="py-2.5 px-3 text-[#718096]">{r.department || "--"}</td>
                    <td className="py-2.5 px-3 text-[#EF2525] font-semibold">{formatDateVal(r.expiry_date)}</td>
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF783E]/15 text-[#FF783E]">{r.status}</span></td>
                    <td className="py-2.5 px-3 text-right">
                      <button type="button" onClick={() => handleForward(r.id, r.department || "HR Department")} className="px-2.5 py-1 bg-[#123B5D] text-white text-[11px] font-semibold rounded-[6px] cursor-pointer">
                        Forward
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {subTab === "claims" && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                  <th className="py-2.5 px-3">Claim Ref #</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Claim Type</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Submitted</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {paged.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#123B5D]">{c.claim_ref_no}</td>
                    <td className="py-2.5 px-3 font-bold text-[#172B4D]">{c.employee_name}</td>
                    <td className="py-2.5 px-3 text-[#718096]">{c.claim_type || "--"}</td>
                    <td className="py-2.5 px-3 font-bold text-[#172B4D]">₹{Number(c.amount || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-[#718096]">{formatDateVal(c.submission_date)}</td>
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#2685FF]/15 text-[#2685FF]">{c.status}</span></td>
                    <td className="py-2.5 px-3 text-right">
                      {c.forwarded_to ? (
                        <span className="text-[11px] font-semibold text-[#00C875]">Forwarded ({c.forwarded_to})</span>
                      ) : (
                        <button type="button" onClick={() => handleForward(c.id, "Accounts & HR")} className="px-2.5 py-1 bg-[#123B5D] text-white text-[11px] font-semibold rounded-[6px] cursor-pointer">
                          Forward to HR/Accounts
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {subTab === "tickets" && (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase text-[#718096]">
                  <th className="py-2.5 px-3">Ticket #</th>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {paged.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#123B5D]">{t.ticket_number}</td>
                    <td className="py-2.5 px-3 font-bold text-[#172B4D]">{t.employee_name}</td>
                    <td className="py-2.5 px-3 text-[#718096]">{t.department || "--"}</td>
                    <td className="py-2.5 px-3 font-medium text-[#172B4D]">{t.subject}</td>
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F73591]/15 text-[#F73591]">{t.priority}</span></td>
                    <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#2685FF]/15 text-[#2685FF]">{t.status}</span></td>
                    <td className="py-2.5 px-3 text-right">
                      <button type="button" onClick={() => handleForward(t.id, t.department || "HR Support")} className="px-2.5 py-1 bg-[#123B5D] text-white text-[11px] font-semibold rounded-[6px] cursor-pointer">
                        Forward
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <PaginationBar total={filtered.length} page={page} setPage={setPage} />

      {showTicketModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateTicket} className="bg-white rounded-[10px] border border-[#E5E7EB] w-full max-w-md p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#172B4D]">Register Support Ticket</h3>
              <button type="button" onClick={() => setShowTicketModal(false)} className="text-[#718096] cursor-pointer"><XMarkIcon className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Employee Name *</label>
                <input required value={ticketForm.employee_name} onChange={(e) => setTicketForm({ ...ticketForm, employee_name: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Department</label>
                <input value={ticketForm.department} onChange={(e) => setTicketForm({ ...ticketForm, department: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Subject *</label>
                <input required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Priority</label>
                <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]">
                  {["Low", "Medium", "High", "Urgent"].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowTicketModal(false)} className="px-3.5 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#123B5D] text-white rounded-[6px] cursor-pointer">Submit Ticket</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   7. DEPARTMENT-WISE UPDATES
   ============================================================================ */
export function ReceptionistDeptUpdatesTab({ selectedBranch = "ALL", canAddUpdate = false, onNotify }) {
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [showModal, setShowModal] = useState(false);
  const [sendingMailId, setSendingMailId] = useState(null);
  const [form, setForm] = useState({ department: "", branch: selectedBranch !== "ALL" ? selectedBranch : "", title: "", description: "", update_date: new Date().toISOString().split("T")[0] });

  const loadUpdates = async () => {
    setLoading(true);
    try {
      const qs = selectedBranch && selectedBranch !== "ALL" ? `?branch=${encodeURIComponent(selectedBranch)}` : "";
      const res = await apiFetch(`/api/reception/department-updates${qs}`);
      setUpdates(Array.isArray(res?.data) ? res.data : []);
    } catch (e) {
      onNotify?.(e.message || "Failed to load updates", true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpdates();
  }, [selectedBranch]);

  const depts = useMemo(() => Array.from(new Set(updates.map((u) => u.department).filter(Boolean))), [updates]);
  const filtered = useMemo(() => {
    return updates.filter((u) => {
      if (deptFilter !== "ALL" && u.department !== deptFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          String(u.title || "").toLowerCase().includes(q) ||
          String(u.description || "").toLowerCase().includes(q) ||
          String(u.department || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [updates, deptFilter, search]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/api/reception/department-updates", {
        method: "POST",
        body: JSON.stringify(form)
      });
      onNotify?.("Department update published.");
      setShowModal(false);
      loadUpdates();
    } catch (err) {
      onNotify?.(err.message || "Permission denied or error", true);
    }
  };

  return (
    <div className="bg-white rounded-[10px] border border-[#E5E7EB] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-base font-bold text-[#172B4D]">Department-wise Updates</h2>
          <p className="text-xs text-[#718096]">View announcements and updates shared by departments across the organization.</p>
        </div>
        {canAddUpdate && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#123B5D] text-white text-xs font-semibold rounded-[6px] cursor-pointer shrink-0"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Update</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <MagnifyingGlassIcon className="w-4 h-4 text-[#718096] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search updates by title, description, department..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5E7EB] rounded-[6px] bg-[#F5F6F8] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="px-3 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] bg-white text-[#172B4D]"
        >
          <option value="ALL">All Departments</option>
          {depts.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#718096]">Loading department updates...</div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#718096]">No department updates posted yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((u) => (
            <div key={u.id} className="p-4 rounded-[8px] border border-[#E5E7EB] bg-[#F5F6F8]/50 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0E5268]/10 text-[#0E5268]">{u.department}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#2685FF]/10 text-[#2685FF]">{u.branch || "All Branches"}</span>
                </div>
                <span className="text-[11px] text-[#718096]">{formatDateVal(u.update_date)}</span>
              </div>
              <h4 className="text-sm font-bold text-[#172B4D]">{u.title}</h4>
              <p className="text-xs text-[#718096]">{u.description}</p>
              <div className="text-[10px] text-[#718096] pt-1 border-t border-[#E5E7EB]">Posted by: <b className="text-[#172B4D]">{u.created_by}</b></div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-[10px] border border-[#E5E7EB] w-full max-w-md p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#172B4D]">Post Department Update</h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-[#718096] cursor-pointer"><XMarkIcon className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Department *</label>
                <input required value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Title *</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Date</label>
                <input type="date" value={form.update_date} onChange={(e) => setForm({ ...form, update_date: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
              <div>
                <label className="block font-semibold text-[#172B4D] mb-1">Description *</label>
                <textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border border-[#E5E7EB] rounded-[6px]" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-3.5 py-2 text-xs font-semibold border border-[#E5E7EB] rounded-[6px] cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#123B5D] text-white rounded-[6px] cursor-pointer">Publish</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
