// Frontend/src/components/CoreSetup/SuperAdminRbacMatrix.jsx
import React, { useState, useEffect } from "react";
import {
  ShieldCheckIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  LockClosedIcon,
  SparklesIcon
} from "@heroicons/react/24/outline";
import { useAuth } from "../../auth/AuthProvider";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

const MODULES_LIST = [
  "Company Profile",
  "Department Master",
  "Designation Master",
  "Branch Master",
  "Employee Management",
  "Attendance",
  "Leave Management",
  "Payroll",
  "Asset Management",
  "Expense Claims",
  "Exit Management",
  "Helpdesk",
  "Reports",
  "Dynamic Calendar",
  "Audit Logs",
  "Settings"
];

const ACTIONS_LIST = ["View", "Create", "Edit", "Delete", "Approve", "Export"];

const SuperAdminRbacMatrix = ({ targetRole = "Admin" }) => {
  const { fetchWithAuth } = useAuth();
  const [matrix, setMatrix] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  const loadPermissions = async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/core/rbac/permissions?role=${targetRole}`);
      const data = await res.json();
      if (res.ok && data.success && data.data?.matrix) {
        setMatrix(data.data.matrix);
      } else {
        // Initialize default all true
        const initial = {};
        MODULES_LIST.forEach(m => {
          initial[m] = {};
          ACTIONS_LIST.forEach(a => {
            initial[m][a] = true;
          });
        });
        setMatrix(initial);
      }
    } catch (e) {
      console.warn("Could not load permissions matrix:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPermissions();
  }, [targetRole]);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3500);
  };

  const handleToggle = (module, action) => {
    setMatrix(prev => {
      const modObj = prev[module] || {};
      return {
        ...prev,
        [module]: {
          ...modObj,
          [action]: !modObj[action]
        }
      };
    });
  };

  const handleToggleAllForModule = (module, state) => {
    setMatrix(prev => {
      const updatedMod = {};
      ACTIONS_LIST.forEach(a => {
        updatedMod[a] = state;
      });
      return {
        ...prev,
        [module]: updatedMod
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/core/rbac/permissions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole, matrix })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Permissions for ${targetRole} updated successfully!`);
      } else {
        throw new Error(data.message || "Failed to save permissions.");
      }
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold border border-amber-200">
            <ShieldCheckIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black text-slate-900 tracking-tight">Role Permission Matrix (RBAC)</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Target Role: {targetRole}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">Configure granular module capabilities across 16 core enterprise subsystems</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <CheckCircleIcon className="w-4 h-4" />}
          <span>Save Permissions Matrix</span>
        </button>
      </div>

      {/* Matrix Table */}
      {loading ? (
        <div className="p-12 text-center text-slate-400">
          <ArrowPathIcon className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
          <p className="text-xs font-bold">Loading role permissions...</p>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-2xl overflow-hidden overflow-x-auto shadow-2xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4 min-w-[200px]">Enterprise Module (16)</th>
                {ACTIONS_LIST.map(act => (
                  <th key={act} className="py-3.5 px-4 text-center min-w-[90px]">{act}</th>
                ))}
                <th className="py-3.5 px-4 text-right">Quick Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MODULES_LIST.map(mod => {
                const modPerms = matrix[mod] || {};
                const allSelected = ACTIONS_LIST.every(a => Boolean(modPerms[a]));

                return (
                  <tr key={mod} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                      <span>{mod}</span>
                    </td>
                    {ACTIONS_LIST.map(act => {
                      const isChecked = Boolean(modPerms[act]);
                      return (
                        <td key={act} className="py-3 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggle(mod, act)}
                            className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                          />
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleAllForModule(mod, !allSelected)}
                        className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                      >
                        {allSelected ? "Clear All" : "Select All"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default SuperAdminRbacMatrix;
