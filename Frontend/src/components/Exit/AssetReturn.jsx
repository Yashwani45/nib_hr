// Frontend/src/components/Exit/AssetReturn.jsx
import React, { useEffect, useState, useMemo } from "react";
import { apiFetch } from "../../services/hrApi";
import { useAuth } from "../../auth/AuthProvider";
import {
  MagnifyingGlassIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  ArrowDownTrayIcon,
  ComputerDesktopIcon,
  WrenchScrewdriverIcon,
  PaperClipIcon,
  BuildingOfficeIcon,
  FunnelIcon,
  ArrowPathIcon
} from "@heroicons/react/24/outline";
import { SAMPLE_ASSETS, getStatusBadgeClass } from "./exitData";

const STATUS_OPTIONS = ["All", "Pending", "Returned", "Damaged", "Lost", "Waived"];

const AssetReturn = ({ user: propUser, onViewEmployee, onRefreshData }) => {
  const auth = useAuth ? useAuth() : null;
  const user = propUser || auth?.user;

  // Resolve Department Head role & department scope
  const roleLower = String(user?.role?.name || user?.role?.roleName || user?.role || "").toLowerCase().trim();
  const isDeptHead = roleLower.includes("head") || roleLower === "hod" || roleLower === "departmenthead" || (roleLower.includes("manager") && !roleLower.includes("admin") && !roleLower.includes("hr")) || roleLower === "departmenthr";
  const userDept = (user?.department || user?.department_name || user?.dept_name || localStorage.getItem("user_department") || (isDeptHead ? "Information Technology" : "")).trim();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState("All");
  const [selectedDepartment, setSelectedDepartment] = useState(isDeptHead && userDept ? userDept : "All");

  // Keep department synced if Dept Head is detected
  useEffect(() => {
    if (isDeptHead && userDept) {
      setSelectedDepartment(userDept);
    }
  }, [isDeptHead, userDept]);

  // Asset Return Inspection Modal State
  const [returnModal, setReturnModal] = useState({
    isOpen: false,
    asset: null,
    returnDate: new Date().toISOString().split("T")[0],
    physicalCondition: "Good",
    accessoriesReturned: ["Charger", "Bag", "Mouse"],
    damageDescription: "",
    recoveryAmount: 0,
    receivedBy: user?.name || "IT Admin",
    verificationStatus: "Verified",
    remarks: ""
  });

  const fetchAssets = async () => {
    try {
      const res = await apiFetch("/api/exit/assets");
      if (res && res.success && res.data && res.data.length > 0) {
        const normalized = res.data.map(item => ({
          id: item.id || item.returnId,
          employee: item.employee || item.employeeName || item.employee_name || "Employee",
          employeeId: item.employeeId || item.empId || item.employee_id || item.emp_code || "—",
          department: item.department || item.dept_name || item.deptName || "Information Technology",
          assetId: item.assetId || item.asset_id || item.assetCode || item.asset_code || "AST-000",
          assetName: item.assetName || item.asset_name || "Hardware Asset",
          assetCategory: item.assetCategory || item.category || "General",
          serialNumber: item.serialNumber || item.serial_number || "—",
          issueDate: item.issueDate || item.issue_date || "—",
          expectedReturnDate: item.expectedReturnDate || item.expected_return_date || item.return_date || "—",
          returnDate: item.returnDate || item.returned_on || "—",
          condition: item.condition || item.condition_status || "Good",
          status: (item.status === "Return Pending" ? "Pending" : item.status) || "Pending",
          accessories: Array.isArray(item.accessories) ? item.accessories : ["Charger", "Bag"]
        }));
        setRecords(normalized);
      } else {
        setRecords(SAMPLE_ASSETS);
      }
    } catch (err) {
      console.warn("Using sample assets:", err);
      setRecords(SAMPLE_ASSETS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, []);

  // Compute all available departments for the filter dropdown
  const departmentOptions = useMemo(() => {
    const deptSet = new Set();
    records.forEach(r => {
      const d = String(r.department || "").trim();
      if (d) deptSet.add(d);
    });
    [
      "Information Technology",
      "Human Resources",
      "Finance & Accounts",
      "Sales & Marketing",
      "Operations",
      "Front Desk & Administration",
      "Software Engineering"
    ].forEach(d => deptSet.add(d));

    return ["All", ...Array.from(deptSet).sort()];
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const recDept = String(r.department || "").trim();

      // 1. Department Head Strict Scope
      if (isDeptHead && userDept) {
        const uDeptLower = userDept.toLowerCase();
        const rDeptLower = recDept.toLowerCase();
        if (rDeptLower !== uDeptLower && !rDeptLower.includes(uDeptLower) && !uDeptLower.includes(rDeptLower)) {
          return false;
        }
      }

      // 2. Department Filter Dropdown
      if (selectedDepartment !== "All") {
        const selLower = selectedDepartment.toLowerCase().trim();
        const rDeptLower = recDept.toLowerCase().trim();
        if (rDeptLower !== selLower && !rDeptLower.includes(selLower)) {
          return false;
        }
      }

      // 3. Status Tab Filter
      if (statusTab !== "All") {
        const s = String(r.status || "").toLowerCase();
        const tab = statusTab.toLowerCase();
        if (s !== tab && !(tab === "pending" && s.includes("pending"))) {
          return false;
        }
      }

      // 4. Search Query
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchSearch =
          (r.employee && r.employee.toLowerCase().includes(q)) ||
          (r.employeeId && r.employeeId.toLowerCase().includes(q)) ||
          (r.assetName && r.assetName.toLowerCase().includes(q)) ||
          (r.assetId && r.assetId.toLowerCase().includes(q)) ||
          (r.serialNumber && r.serialNumber.toLowerCase().includes(q)) ||
          (r.department && r.department.toLowerCase().includes(q)) ||
          (r.assetCategory && r.assetCategory.toLowerCase().includes(q));

        if (!matchSearch) return false;
      }

      return true;
    });
  }, [records, statusTab, search, selectedDepartment, isDeptHead, userDept]);

  const handleReturnSubmit = (e) => {
    e.preventDefault();
    if (!returnModal.asset) return;

    setRecords(prev => prev.map(a => {
      if (a.id === returnModal.asset.id) {
        return {
          ...a,
          status: returnModal.physicalCondition === "Damaged" ? "Damaged" : "Returned",
          returnDate: returnModal.returnDate,
          condition: returnModal.physicalCondition
        };
      }
      return a;
    }));

    alert(`Asset return recorded for ${returnModal.asset.assetName}.`);
    setReturnModal({ ...returnModal, isOpen: false, asset: null });
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header & Filter Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight">Asset Return Tracking</h2>
            <p className="text-xs text-slate-400 mt-0.5">Inspect physical condition, recover corporate hardware, and issue return waivers.</p>
          </div>
          <div className="flex items-center gap-2">
            {isDeptHead && userDept && (
              <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full">
                🏢 Head Scope: {userDept}
              </span>
            )}
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              Records: {filteredRecords.length} / {records.length}
            </span>
          </div>
        </div>

        {/* Filter Controls: Department Filter + Search Bar + Reset */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-slate-100 items-end">
          {/* Department Filter Dropdown */}
          <div className="sm:col-span-5 md:col-span-4">
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
              Filter by Department
            </label>
            {isDeptHead && userDept ? (
              <div className="w-full bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 text-xs font-bold text-indigo-800 flex items-center justify-between shadow-inner">
                <span className="truncate">🏢 {userDept}</span>
                <span className="text-[10px] px-1.5 py-0.5 bg-indigo-200 text-indigo-900 rounded font-black">LOCKED</span>
              </div>
            ) : (
              <div className="relative">
                <BuildingOfficeIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-indigo-500 transition shadow-inner cursor-pointer"
                >
                  <option value="All">All Departments</option>
                  {departmentOptions.filter(d => d !== "All").map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Search Bar */}
          <div className="sm:col-span-5 md:col-span-6">
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider block mb-1">
              Search Asset, Employee or S/N
            </label>
            <div className="relative">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by employee, emp ID, asset, S/N, or dept..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold focus:outline-indigo-500 transition shadow-inner"
              />
            </div>
          </div>

          {/* Reset Filters Button */}
          <div className="sm:col-span-2 md:col-span-2">
            <button
              type="button"
              onClick={() => {
                setSelectedDepartment(isDeptHead && userDept ? userDept : "All");
                setSearch("");
                setStatusTab("All");
              }}
              className="w-full px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200 shadow-2xs"
            >
              <ArrowPathIcon className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Status Filter Tabs with Counts */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
          {STATUS_OPTIONS.map((st) => {
            const count = records.filter(r => {
              const recDept = String(r.department || "").trim();
              if (isDeptHead && userDept) {
                const uDeptLower = userDept.toLowerCase();
                const rDeptLower = recDept.toLowerCase();
                if (rDeptLower !== uDeptLower && !rDeptLower.includes(uDeptLower) && !uDeptLower.includes(rDeptLower)) return false;
              }
              if (selectedDepartment !== "All") {
                const selLower = selectedDepartment.toLowerCase().trim();
                const rDeptLower = recDept.toLowerCase().trim();
                if (rDeptLower !== selLower && !rDeptLower.includes(selLower)) return false;
              }
              if (st !== "All") {
                if (String(r.status || "").toLowerCase() !== st.toLowerCase()) return false;
              }
              return true;
            }).length;

            const isSelected = statusTab === st;
            return (
              <button
                key={st}
                onClick={() => setStatusTab(st)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                  isSelected
                    ? "bg-slate-900 text-white shadow-xs font-black"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60"
                }`}
              >
                <span>{st}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isSelected ? "bg-slate-700 text-white" : "bg-slate-200 text-slate-600"
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Asset Data Table */}
      <div className="bg-white border border-slate-200/80 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-4">Employee</th>
                <th className="px-4 py-4">EMP ID</th>
                <th className="px-4 py-4">Department</th>
                <th className="px-4 py-4">Asset ID</th>
                <th className="px-4 py-4">Asset Name</th>
                <th className="px-4 py-4">Category</th>
                <th className="px-4 py-4">Serial Number</th>
                <th className="px-4 py-4">Issue Date</th>
                <th className="px-4 py-4">Expected Return</th>
                <th className="px-4 py-4">Return Date</th>
                <th className="px-4 py-4">Condition</th>
                <th className="px-4 py-4 text-center">Status</th>
                <th className="px-5 py-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-semibold">
              {filteredRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 transition">
                  <td className="px-5 py-4 font-bold text-slate-900">{r.employee}</td>
                  <td className="px-4 py-4 font-mono font-bold text-indigo-600">{r.employeeId}</td>
                  <td className="px-4 py-4">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50/70 text-indigo-800 border border-indigo-100 whitespace-nowrap">
                      <span>🏢</span>
                      <span>{r.department || "General"}</span>
                    </span>
                  </td>
                  <td className="px-4 py-4 font-mono font-bold text-slate-700">{r.assetId}</td>
                  <td className="px-4 py-4 font-bold text-slate-900">{r.assetName}</td>
                  <td className="px-4 py-4 text-slate-500">{r.assetCategory}</td>
                  <td className="px-4 py-4 font-mono text-slate-600">{r.serialNumber}</td>
                  <td className="px-4 py-4 text-slate-500">{r.issueDate}</td>
                  <td className="px-4 py-4 font-bold text-slate-700">{r.expectedReturnDate}</td>
                  <td className="px-4 py-4 text-slate-800 font-bold">{r.returnDate}</td>
                  <td className="px-4 py-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                      {r.condition || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border uppercase tracking-wider ${getStatusBadgeClass(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      {r.status === "Pending" ? (
                        <button
                          onClick={() => setReturnModal({
                            ...returnModal,
                            isOpen: true,
                            asset: r,
                            returnDate: new Date().toISOString().split("T")[0]
                          })}
                          className="px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
                        >
                          Receive
                        </button>
                      ) : (
                        <button
                          onClick={() => setReturnModal({
                            ...returnModal,
                            isOpen: true,
                            asset: r,
                            physicalCondition: r.condition || "Good"
                          })}
                          className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-200 transition cursor-pointer"
                        >
                          Inspect
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={13} className="text-center py-12 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="text-2xl">📦</span>
                      <p className="font-bold text-slate-600">No hardware assets found matching your filter criteria.</p>
                      <p className="text-xs text-slate-400">Try selecting a different department or clearing the filters.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Asset Return Inspection Modal */}
      {returnModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 w-full max-w-lg space-y-4">
            <h3 className="text-sm font-black text-slate-900 uppercase">
              Asset Return Inspection: {returnModal.asset?.assetName}
            </h3>
            <div className="p-3 bg-slate-50 border rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Asset ID</span>
                <span className="font-mono font-bold text-slate-800">{returnModal.asset?.assetId}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Employee</span>
                <span className="font-bold text-slate-800">{returnModal.asset?.employee}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Department</span>
                <span className="font-bold text-indigo-700 truncate block">{returnModal.asset?.department || "General"}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Serial No</span>
                <span className="font-mono text-slate-600">{returnModal.asset?.serialNumber}</span>
              </div>
            </div>

            <form onSubmit={handleReturnSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Return Date *</label>
                  <input
                    type="date"
                    value={returnModal.returnDate}
                    onChange={(e) => setReturnModal({ ...returnModal, returnDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Physical Condition *</label>
                  <select
                    value={returnModal.physicalCondition}
                    onChange={(e) => setReturnModal({ ...returnModal, physicalCondition: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-semibold focus:outline-indigo-500 cursor-pointer"
                  >
                    <option value="Good">Good (No Damage)</option>
                    <option value="Fair">Fair (Minor Wear)</option>
                    <option value="Damaged">Damaged (Requires Repair)</option>
                    <option value="Lost">Lost / Not Returned</option>
                    <option value="Scrap">Scrap / Depreciated</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Accessories Checklist</label>
                <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-xl border text-[11px]">
                  {["Charger / Adapter", "Laptop Bag", "Mouse", "HDMI Cable", "Power Cord"].map((acc) => (
                    <label key={acc} className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                      <input type="checkbox" defaultChecked className="rounded text-indigo-600" />
                      <span>{acc}</span>
                    </label>
                  ))}
                </div>
              </div>

              {returnModal.physicalCondition === "Damaged" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-rose-500 block mb-1">Damage Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Cracked screen / keyboard damage"
                      value={returnModal.damageDescription}
                      onChange={(e) => setReturnModal({ ...returnModal, damageDescription: e.target.value })}
                      className="w-full bg-rose-50 border border-rose-200 rounded-xl p-2 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-rose-500 block mb-1">Recovery Amount (₹)</label>
                    <input
                      type="number"
                      placeholder="₹ Amount to deduct"
                      value={returnModal.recoveryAmount}
                      onChange={(e) => setReturnModal({ ...returnModal, recoveryAmount: Number(e.target.value) })}
                      className="w-full bg-rose-50 border border-rose-200 rounded-xl p-2 text-xs font-semibold"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Received By</label>
                  <input
                    type="text"
                    value={returnModal.receivedBy}
                    onChange={(e) => setReturnModal({ ...returnModal, receivedBy: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Verification Status</label>
                  <select
                    value={returnModal.verificationStatus}
                    onChange={(e) => setReturnModal({ ...returnModal, verificationStatus: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-semibold cursor-pointer"
                  >
                    <option value="Verified">Verified & Cleared</option>
                    <option value="Under Inspection">Under Inspection</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Remarks</label>
                <textarea
                  value={returnModal.remarks}
                  onChange={(e) => setReturnModal({ ...returnModal, remarks: e.target.value })}
                  placeholder="Additional inspection remarks or diagnostic serial numbers..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-semibold h-16"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setReturnModal({ ...returnModal, isOpen: false, asset: null })}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 shadow-sm cursor-pointer"
                >
                  Submit Inspection Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssetReturn;
