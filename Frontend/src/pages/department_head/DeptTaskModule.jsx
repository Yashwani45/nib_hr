import React, { useState, useEffect, useMemo } from "react";
import {
  BriefcaseIcon,
  CheckCircleIcon,
  ClockIcon,
  PlusIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  MagnifyingGlassIcon,
  EyeIcon,
  PencilSquareIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, postDepartmentHeadEndpoint } from "../../services/hrApi";

export default function DeptTaskModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "create-tasks");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [tasks, setTasks] = useState([]);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  // Forms
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    assigned_to_name: "",
    assigned_to_id: "",
    priority: "Medium",
    due_date: new Date().toISOString().split("T")[0]
  });

  const [reviewForm, setReviewForm] = useState({
    status: "Completed",
    progress: 100,
    review_notes: ""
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
      const res = await fetchDepartmentHeadEndpoint("tasks");
      if (res?.success && Array.isArray(res?.data)) {
        setTasks(res.data);
      }
    } catch (e) {
      console.error("Task fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveTask = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("tasks", taskForm);
      onShowToast?.("Task created and assigned successfully in database!", "success");
      setShowCreateModal(false);
      setTaskForm({ title: "", description: "", assigned_to_name: "", assigned_to_id: "", priority: "Medium", due_date: new Date().toISOString().split("T")[0] });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to create task.", "error");
    }
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;
    try {
      await postDepartmentHeadEndpoint(`tasks/${selectedTask.id}`, reviewForm);
      onShowToast?.("Task status & progress updated successfully!", "success");
      setShowReviewModal(false);
      setSelectedTask(null);
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to update task.", "error");
    }
  };

  // Filtered
  const pendingTasks = useMemo(() => tasks.filter(t => (t.status || "").toLowerCase() === "pending"), [tasks]);
  const inProgressTasks = useMemo(() => tasks.filter(t => (t.status || "").toLowerCase() === "in progress" || (t.status || "").toLowerCase() === "in-progress"), [tasks]);
  const completedTasks = useMemo(() => tasks.filter(t => (t.status || "").toLowerCase() === "completed"), [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return tasks;
    return tasks.filter(t =>
      String(t.title || "").toLowerCase().includes(q) ||
      String(t.assigned_to_name || "").toLowerCase().includes(q) ||
      String(t.task_code || "").toLowerCase().includes(q)
    );
  }, [tasks, search]);

  const subpoints = [
    {
      id: "create-tasks",
      title: "Create Tasks",
      subtitle: "New departmental task",
      icon: PlusIcon
    },
    {
      id: "assign-tasks",
      title: "Assign Tasks",
      subtitle: "Sprint delegator & roster",
      icon: BriefcaseIcon,
      count: pendingTasks.length
    },
    {
      id: "track-tasks",
      title: "Track Tasks",
      subtitle: "Live progress tracking",
      icon: ClockIcon,
      count: inProgressTasks.length
    },
    {
      id: "review-tasks",
      title: "Review Tasks",
      subtitle: "Sign-off & deliverables",
      icon: CheckCircleIcon,
      count: completedTasks.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              TASK SUITE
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
              Team & Task Management
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Create, delegate, track milestone completion, and review technical deliverables.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
            >
              + Create & Assign Task
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Tasks"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Tasks</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{tasks.length}</div>
            <div className="text-[11px] text-blue-600 font-bold mt-1">Sprint items</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Pending Start</span>
            <div className="text-2xl font-black text-amber-600 mt-1">{pendingTasks.length}</div>
            <div className="text-[11px] text-amber-600 font-semibold mt-1">Awaiting staff pickup</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">In Progress</span>
            <div className="text-2xl font-black text-blue-600 mt-1">{inProgressTasks.length}</div>
            <div className="text-[11px] text-blue-600 font-semibold mt-1">Active execution</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Completed</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">{completedTasks.length}</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">Reviewed & delivered</div>
          </div>
        </div>

        {/* TASK LIST TABLE */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search tasks by code, title, assignee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                <tr>
                  <th className="p-3.5">Task Code</th>
                  <th className="p-3.5">Title</th>
                  <th className="p-3.5">Assigned To</th>
                  <th className="p-3.5">Priority</th>
                  <th className="p-3.5">Due Date</th>
                  <th className="p-3.5">Progress</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredTasks.length === 0 ? (
                  <tr><td colSpan="8" className="p-8 text-center text-slate-400">No tasks found. Click '+ Create & Assign Task' to add one.</td></tr>
                ) : (
                  filteredTasks.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/60 transition">
                      <td className="p-3.5 font-mono font-bold text-slate-900">{t.task_code || `TSK-${String(t.id).slice(0, 5)}`}</td>
                      <td className="p-3.5 font-bold text-slate-900">{t.title}</td>
                      <td className="p-3.5 font-semibold text-slate-800">{t.assigned_to_name}</td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.priority === "High" ? "bg-rose-50 text-rose-700 border border-rose-200" :
                          t.priority === "Low" ? "bg-slate-50 text-slate-700 border border-slate-200" :
                          "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-500">{t.due_date || "—"}</td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-blue-600 rounded-full" style={{ width: `${t.progress || 0}%` }} />
                          </div>
                          <span className="font-semibold text-slate-700">{t.progress || 0}%</span>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          (t.status || "").toLowerCase() === "completed" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                          (t.status || "").toLowerCase() === "in progress" ? "bg-blue-50 text-blue-700 border border-blue-200" :
                          "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}>
                          {t.status || "Pending"}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => {
                            setSelectedTask(t);
                            setReviewForm({
                              status: t.status || "Completed",
                              progress: t.progress || 100,
                              review_notes: t.review_notes || ""
                            });
                            setShowReviewModal(true);
                          }}
                          className="px-2.5 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg font-bold text-[11px] cursor-pointer"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Create & Assign Task</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveTask} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Implement Zero Trust Access on VPN"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assignee Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Anand Mehta"
                  value={taskForm.assigned_to_name}
                  onChange={(e) => setTaskForm({ ...taskForm, assigned_to_name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="High">High Priority</option>
                    <option value="Medium">Medium Priority</option>
                    <option value="Low">Low Priority</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={taskForm.due_date}
                    onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description / Acceptance Criteria</label>
                <textarea
                  rows="3"
                  placeholder="Specifications, deliverables, and requirements..."
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Assign Task</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW MODAL */}
      {showReviewModal && selectedTask && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Review & Update Task</h3>
              <button onClick={() => setShowReviewModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <div className="p-3 bg-slate-50 rounded-2xl text-xs space-y-1">
              <div><span className="font-semibold text-slate-500">Task:</span> <span className="font-bold text-slate-800">{selectedTask.title}</span></div>
              <div><span className="font-semibold text-slate-500">Assignee:</span> <span className="font-semibold text-slate-700">{selectedTask.assigned_to_name}</span></div>
            </div>
            <form onSubmit={handleSaveReview} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={reviewForm.status}
                    onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="Completed">Completed</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Pending">Pending</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Progress (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={reviewForm.progress}
                    onChange={(e) => setReviewForm({ ...reviewForm, progress: parseInt(e.target.value) || 0 })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Review Notes / Sign-Off Remarks</label>
                <textarea
                  rows="2"
                  value={reviewForm.review_notes}
                  onChange={(e) => setReviewForm({ ...reviewForm, review_notes: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowReviewModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Save Review</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
