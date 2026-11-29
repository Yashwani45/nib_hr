import React, { useState, useEffect } from "react";
import {
  SparklesIcon,
  ChartBarIcon,
  DocumentCheckIcon,
  UserGroupIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  PlusIcon,
  CheckCircleIcon,
  TrophyIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, postDepartmentHeadEndpoint } from "../../services/hrApi";

export default function DeptPerformanceModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "goals");
  const [loading, setLoading] = useState(false);

  // Data states
  const [goals, setGoals] = useState([]);
  const [kpis, setKpis] = useState([]);
  const [selfAssessments, setSelfAssessments] = useState([]);
  const [reviews, setReviews] = useState([]);

  // Modals
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showAssessmentModal, setShowAssessmentModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Forms
  const [goalForm, setGoalForm] = useState({
    goal_title: "",
    target_metric: "100%",
    current_metric: "0%",
    due_date: new Date().toISOString().split("T")[0],
    weightage: 20,
    remarks: ""
  });

  const [assessmentForm, setAssessmentForm] = useState({
    assessment_period: "FY 2026-Q4",
    achievements: "",
    challenges: "",
    training_needs: "",
    rating: 4.5
  });

  const [reviewForm, setReviewForm] = useState({
    employee_name: "",
    emp_id: "",
    review_cycle: "Q4 2026",
    rating: 4.0,
    feedback: ""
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
      const res = await fetchDepartmentHeadEndpoint("performance");
      if (res?.success && res?.data) {
        setGoals(res.data.goals || []);
        setKpis(res.data.kpis || []);
        setSelfAssessments(res.data.selfAssessments || []);
        setReviews(res.data.reviews || []);
      }
    } catch (e) {
      console.error("Performance data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handlers
  const handleSaveGoal = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("goals", goalForm);
      onShowToast?.("Department goal saved to database successfully!", "success");
      setShowGoalModal(false);
      setGoalForm({ goal_title: "", target_metric: "100%", current_metric: "0%", due_date: new Date().toISOString().split("T")[0], weightage: 20, remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save goal.", "error");
    }
  };

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("self-assessments", assessmentForm);
      onShowToast?.("Executive self-assessment submitted to database!", "success");
      setShowAssessmentModal(false);
      setAssessmentForm({ assessment_period: "FY 2026-Q4", achievements: "", challenges: "", training_needs: "", rating: 4.5 });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to submit assessment.", "error");
    }
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("reviews", reviewForm);
      onShowToast?.("Team performance review saved in database successfully!", "success");
      setShowReviewModal(false);
      setReviewForm({ employee_name: "", emp_id: "", review_cycle: "Q4 2026", rating: 4.0, feedback: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save review.", "error");
    }
  };

  const subpoints = [
    {
      id: "goals",
      title: "Goals",
      subtitle: "Strategic department targets",
      icon: TrophyIcon,
      count: goals.length
    },
    {
      id: "kpis",
      title: "KPIs",
      subtitle: "Key Performance Indicators",
      icon: ChartBarIcon,
      count: kpis.length
    },
    {
      id: "self-assessment",
      title: "Self Assessment",
      subtitle: "Executive self evaluation",
      icon: DocumentCheckIcon,
      count: selfAssessments.length
    },
    {
      id: "reviews",
      title: "Reviews",
      subtitle: "Staff performance appraisals",
      icon: UserGroupIcon,
      count: reviews.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              PERFORMANCE SUITE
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
              Department Performance & Evaluation
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage strategic goals, track objective KPI scores, document self-evaluations, and review direct reports.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "goals" && (
              <button
                onClick={() => setShowGoalModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + New Goal
              </button>
            )}
            {currentView === "self-assessment" && (
              <button
                onClick={() => setShowAssessmentModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Submit Self Assessment
              </button>
            )}
            {currentView === "reviews" && (
              <button
                onClick={() => setShowReviewModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Evaluate Team Member
              </button>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh Data"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Goals</span>
            <div className="text-2xl font-black text-slate-900 mt-1">{goals.length}</div>
            <div className="text-[11px] text-blue-600 font-bold mt-1">Targets in progress</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Core KPIs</span>
            <div className="text-2xl font-black text-emerald-600 mt-1">{kpis.length}</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">Quarterly benchmarks</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Self Assessments</span>
            <div className="text-2xl font-black text-purple-600 mt-1">{selfAssessments.length}</div>
            <div className="text-[11px] text-purple-600 font-semibold mt-1">Submitted cycles</div>
          </div>
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-sm">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Completed Reviews</span>
            <div className="text-2xl font-black text-amber-600 mt-1">{reviews.length}</div>
            <div className="text-[11px] text-amber-600 font-semibold mt-1">Staff appraisals</div>
          </div>
        </div>

        {/* SUBVIEW 1: GOALS */}
        {currentView === "goals" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Strategic Goals Registry</h3>
              <button onClick={() => setShowGoalModal(true)} className="px-3 py-1.5 bg-blue-600 text-white font-bold rounded-xl text-xs cursor-pointer">+ Add Goal</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Goal Title</th>
                    <th className="p-3.5">Target Metric</th>
                    <th className="p-3.5">Current Progress</th>
                    <th className="p-3.5">Weightage</th>
                    <th className="p-3.5">Due Date</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {goals.length === 0 ? (
                    <tr><td colSpan="6" className="p-8 text-center text-slate-400">No goals added in database yet.</td></tr>
                  ) : (
                    goals.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{g.goal_title}</td>
                        <td className="p-3.5 text-slate-600">{g.target_metric}</td>
                        <td className="p-3.5 font-bold text-blue-600">{g.current_metric}</td>
                        <td className="p-3.5 font-semibold text-slate-800">{g.weightage}%</td>
                        <td className="p-3.5 text-slate-500">{g.due_date || "—"}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {g.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUBVIEW 2: KPIS */}
        {currentView === "kpis" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Departmental Key Performance Indicators</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">KPI Name</th>
                    <th className="p-3.5">Benchmark Target</th>
                    <th className="p-3.5">Current Achieved</th>
                    <th className="p-3.5">HOD Score (Out of 5)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {kpis.map((k) => (
                    <tr key={k.id} className="hover:bg-slate-50/60 transition">
                      <td className="p-3.5 font-bold text-slate-900">{k.name}</td>
                      <td className="p-3.5 text-slate-600">{k.target}</td>
                      <td className="p-3.5 font-bold text-emerald-600">{k.achieved}</td>
                      <td className="p-3.5 font-bold text-blue-600">{k.score} ★</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUBVIEW 3: SELF ASSESSMENT */}
        {currentView === "self-assessment" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Executive Self Assessments</h3>
              <button onClick={() => setShowAssessmentModal(true)} className="px-3 py-1.5 bg-blue-600 text-white font-bold rounded-xl text-xs cursor-pointer">+ Submit Self Assessment</button>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {selfAssessments.length === 0 ? (
                <div className="p-8 text-center text-slate-400">No self assessments submitted yet.</div>
              ) : (
                selfAssessments.map((sa) => (
                  <div key={sa.id} className="p-4 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-slate-900 text-sm">{sa.assessment_period}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Rating: {sa.rating} / 5.0
                      </span>
                    </div>
                    <div><span className="font-semibold text-slate-500">Key Achievements:</span> <p className="text-slate-800 mt-0.5">{sa.achievements}</p></div>
                    {sa.challenges && <div><span className="font-semibold text-slate-500">Challenges:</span> <p className="text-slate-700 mt-0.5">{sa.challenges}</p></div>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* SUBVIEW 4: REVIEWS */}
        {currentView === "reviews" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Team Member Appraisals</h3>
              <button onClick={() => setShowReviewModal(true)} className="px-3 py-1.5 bg-blue-600 text-white font-bold rounded-xl text-xs cursor-pointer">+ Evaluate Team Member</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="p-3.5">Employee Name</th>
                    <th className="p-3.5">Review Cycle</th>
                    <th className="p-3.5">Rating</th>
                    <th className="p-3.5">Manager Feedback</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {reviews.length === 0 ? (
                    <tr><td colSpan="5" className="p-8 text-center text-slate-400">No staff reviews recorded.</td></tr>
                  ) : (
                    reviews.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/60 transition">
                        <td className="p-3.5 font-bold text-slate-900">{r.employee_name}</td>
                        <td className="p-3.5 text-slate-500">{r.review_cycle}</td>
                        <td className="p-3.5 font-bold text-blue-600">{r.rating} ★</td>
                        <td className="p-3.5 text-slate-700 max-w-xs truncate">{r.feedback}</td>
                        <td className="p-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: ADD GOAL */}
      {showGoalModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Department Goal</h3>
              <button onClick={() => setShowGoalModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveGoal} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Goal Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Migrate Cloud DB to Multi-Region"
                  value={goalForm.goal_title}
                  onChange={(e) => setGoalForm({ ...goalForm, goal_title: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Metric</label>
                  <input
                    type="text"
                    required
                    value={goalForm.target_metric}
                    onChange={(e) => setGoalForm({ ...goalForm, target_metric: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Weightage (%)</label>
                  <input
                    type="number"
                    value={goalForm.weightage}
                    onChange={(e) => setGoalForm({ ...goalForm, weightage: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Due Date</label>
                <input
                  type="date"
                  required
                  value={goalForm.due_date}
                  onChange={(e) => setGoalForm({ ...goalForm, due_date: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowGoalModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Save Goal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: SELF ASSESSMENT */}
      {showAssessmentModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Submit Self Assessment</h3>
              <button onClick={() => setShowAssessmentModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveAssessment} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assessment Period</label>
                <input
                  type="text"
                  required
                  value={assessmentForm.assessment_period}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, assessment_period: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Key Achievements & Highlights</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Detail primary achievements..."
                  value={assessmentForm.achievements}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, achievements: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Challenges & Mitigation</label>
                <textarea
                  rows="2"
                  placeholder="Operational bottlenecks..."
                  value={assessmentForm.challenges}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, challenges: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Self Rating (out of 5.0)</label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  max="5"
                  value={assessmentForm.rating}
                  onChange={(e) => setAssessmentForm({ ...assessmentForm, rating: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowAssessmentModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Submit Assessment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: EVALUATE TEAM MEMBER */}
      {showReviewModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Evaluate Team Member</h3>
              <button onClick={() => setShowReviewModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveReview} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Priya Sharma"
                    value={reviewForm.employee_name}
                    onChange={(e) => setReviewForm({ ...reviewForm, employee_name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Code</label>
                  <input
                    type="text"
                    placeholder="e.g. EMP-104"
                    value={reviewForm.emp_id}
                    onChange={(e) => setReviewForm({ ...reviewForm, emp_id: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Review Cycle</label>
                  <input
                    type="text"
                    value={reviewForm.review_cycle}
                    onChange={(e) => setReviewForm({ ...reviewForm, review_cycle: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Rating (out of 5)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm({ ...reviewForm, rating: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Appraisal Feedback & Comments</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Manager observations and feedback..."
                  value={reviewForm.feedback}
                  onChange={(e) => setReviewForm({ ...reviewForm, feedback: e.target.value })}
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
