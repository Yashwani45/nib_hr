import React, { useState, useEffect, useMemo } from "react";
import {
  ChatBubbleLeftRightIcon,
  MagnifyingGlassIcon,
  CheckCircleIcon,
  ClockIcon,
  ArrowPathIcon
} from "@heroicons/react/24/outline";
import {
  fetchHrHelpdesk,
  updateHrHelpdeskStatus
} from "../../services/hrApi";

export default function HrHelpdeskModule({ subTab, onNavigate, onShowToast }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Status update modal state
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("In Progress");
  const [resolutionRemarks, setResolutionRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = async () => {
    try {
      setLoading(true);
      let status = "ALL";
      if (subTab === "new-tickets") status = "New";
      if (subTab === "pending-tickets") status = "Open";
      if (subTab === "inprogress-tickets") status = "In Progress";
      if (subTab === "resolved-tickets") status = "Resolved";
      if (subTab === "closed-tickets") status = "Closed";

      const res = await fetchHrHelpdesk({ status, search });
      if (res?.success) {
        setTickets(res.data || []);
      }
    } catch (e) {
      onShowToast?.(e.message || "Failed to load tickets.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [subTab]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!selectedTicket) return;
    try {
      setSubmitting(true);
      const res = await updateHrHelpdeskStatus(selectedTicket.id, {
        status: newStatus,
        remarks: resolutionRemarks
      });
      if (res?.success) {
        onShowToast?.(`Ticket status updated to ${newStatus}!`, "success");
        setIsModalOpen(false);
        loadTickets();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to update ticket.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTickets = useMemo(() => {
    return (Array.isArray(tickets) ? tickets : []).filter((t) => {
      const subj = String(t?.subject || "").toLowerCase();
      const name = String(t?.employee_name || "").toLowerCase();
      const code = String(t?.ticket_code || t?.id || "").toLowerCase();
      const q = String(search || "").toLowerCase().trim();
      return !q || subj.includes(q) || name.includes(q) || code.includes(q);
    });
  }, [tickets, search]);

  return (
    <div className="smarthr-page-layout space-y-4">
      <div className="smarthr-card bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ChatBubbleLeftRightIcon className="w-5 h-5 text-indigo-600" />
              Employee Helpdesk & Support Requests
            </h2>
            <p className="text-xs text-slate-500">
              Manage internal queries regarding payroll, attendance discrepancies, asset requests, and benefits.
            </p>
          </div>
          <button
            onClick={loadTickets}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="w-full sm:w-80 relative">
          <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tickets by subject, staff..."
            className="w-full text-xs pl-9 pr-3 py-2 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F26522]/20 bg-[#F8F9FA]"
          />
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-md border border-[#EDEDED]">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
              <tr>
                <th className="py-3 px-3">Ticket ID</th>
                <th className="py-3 px-3">Employee</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Subject</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Created Date</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredTickets.length > 0 ? (
                filteredTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-indigo-600">
                      {t.ticket_code || `TICK-${String(t.id).padStart(4, "0")}`}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{t.employee_name || "Employee"}</td>
                    <td className="py-2.5 px-3">{t.category || "General HR Query"}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 max-w-xs truncate">{t.subject}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        t.priority === "High" || t.priority === "Urgent"
                          ? "bg-rose-50 text-rose-700"
                          : t.priority === "Medium"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-700"
                      }`}>
                        {t.priority || "Medium"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">{t.created_at?.slice(0, 10)}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        t.status === "Resolved" || t.status === "Closed"
                          ? "bg-emerald-50 text-emerald-700"
                          : t.status === "In Progress"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-blue-50 text-blue-700"
                      }`}>
                        {t.status || "Open"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => {
                          setSelectedTicket(t);
                          setNewStatus(t.status === "Open" ? "In Progress" : "Resolved");
                          setResolutionRemarks(t.remarks || "");
                          setIsModalOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold transition cursor-pointer"
                      >
                        Update
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {loading ? "Loading helpdesk tickets..." : "No helpdesk requests found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Update Ticket */}
      {isModalOpen && selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <h3 className="text-sm font-bold text-slate-900">
              Update Ticket: {selectedTicket.subject}
            </h3>
            <p className="text-xs text-slate-500">
              Raised by {selectedTicket.employee_name} ({selectedTicket.category})
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                >
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                  <option value="Pending Employee Response">Pending Employee Response</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">HR Resolution Remarks</label>
                <textarea
                  value={resolutionRemarks}
                  onChange={(e) => setResolutionRemarks(e.target.value)}
                  placeholder="Notes on action taken..."
                  rows={3}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdateStatus}
                disabled={submitting}
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
              >
                {submitting ? "Saving..." : "Save Status"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
