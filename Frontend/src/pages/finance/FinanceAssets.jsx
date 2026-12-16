import React, { useState, useEffect, useMemo } from "react";
import {
  ComputerDesktopIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  PlusIcon,
  ArrowDownTrayIcon,
  UserPlusIcon,
  ArrowUturnLeftIcon,
  WrenchScrewdriverIcon,
  CalculatorIcon,
  BuildingOffice2Icon
} from "@heroicons/react/24/outline";
import { fetchFinanceEndpoint, postFinanceEndpoint } from "../../services/hrApi";

const normalizeAssetTab = (tab) => (!tab || tab === "depreciation" ? "asset-master" : tab);

export default function FinanceAssets({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => normalizeAssetTab(subTab));
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Data states
  const [assets, setAssets] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [returns, setReturns] = useState([]);
  const [maintenanceList, setMaintenanceList] = useState([]);
  const [depreciations, setDepreciations] = useState([]);

  // Modal states
  const [showAssetModal, setShowAssetModal] = useState(false);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [showDepreciationModal, setShowDepreciationModal] = useState(false);

  // Forms
  const [assetForm, setAssetForm] = useState({
    item_name: "",
    item_code: "",
    category: "IT Hardware",
    unit_price: "",
    serial_number: "",
    branch: "Head Office"
  });

  const [allocateForm, setAllocateForm] = useState({
    asset_code: "",
    employee_name: "",
    emp_id: "",
    department: "Engineering",
    allocated_date: new Date().toISOString().split("T")[0]
  });

  const [returnForm, setReturnForm] = useState({
    asset_code: "",
    employee_name: "",
    return_date: new Date().toISOString().split("T")[0],
    condition_status: "Good",
    remarks: ""
  });

  const [maintenanceForm, setMaintenanceForm] = useState({
    asset_code: "",
    issue_description: "",
    vendor: "Dell Support Services",
    cost: "2500",
    maintenance_date: new Date().toISOString().split("T")[0],
    status: "Completed"
  });

  const [depreciationForm, setDepreciationForm] = useState({
    asset_code: "",
    original_cost: "",
    depreciation_rate: "15",
    financial_year: "2026-2027"
  });

  useEffect(() => {
    if (subTab) setCurrentView(normalizeAssetTab(subTab));
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [astRes, alcRes, mntRes, depRes] = await Promise.allSettled([
        fetchFinanceEndpoint("assets"),
        fetchFinanceEndpoint("assets/allocations"),
        fetchFinanceEndpoint("assets/maintenance"),
        fetchFinanceEndpoint("assets/depreciation")
      ]);

      if (astRes.status === "fulfilled" && Array.isArray(astRes.value?.data)) {
        setAssets(astRes.value.data);
      }
      if (alcRes.status === "fulfilled" && Array.isArray(alcRes.value?.data)) {
        setAllocations(alcRes.value.data);
      }
      if (mntRes.status === "fulfilled" && Array.isArray(mntRes.value?.data)) {
        setMaintenanceList(mntRes.value.data);
      }
      if (depRes.status === "fulfilled" && Array.isArray(depRes.value?.data)) {
        setDepreciations(depRes.value.data);
      }
    } catch (e) {
      console.error("Assets data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Save Handlers
  const handleSaveAsset = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("inventory/items", {
        item_name: assetForm.item_name,
        item_code: assetForm.item_code,
        category: assetForm.category,
        unit_price: assetForm.unit_price,
        unit: "Pcs"
      });
      onShowToast?.("Asset registered into master register successfully!", "success");
      setShowAssetModal(false);
      setAssetForm({ item_name: "", item_code: "", category: "IT Hardware", unit_price: "", serial_number: "", branch: "Head Office" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to register asset.", "error");
    }
  };

  const handleSaveAllocation = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("assets/allocate", allocateForm);
      onShowToast?.("Asset allocated to employee successfully!", "success");
      setShowAllocateModal(false);
      setAllocateForm({ asset_code: "", employee_name: "", emp_id: "", department: "Engineering", allocated_date: new Date().toISOString().split("T")[0] });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to allocate asset.", "error");
    }
  };

  const handleSaveReturn = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("assets/return", returnForm);
      onShowToast?.("Asset return recorded in database successfully!", "success");
      setShowReturnModal(false);
      setReturnForm({ asset_code: "", employee_name: "", return_date: new Date().toISOString().split("T")[0], condition_status: "Good", remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to record asset return.", "error");
    }
  };

  const handleSaveMaintenance = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("assets/maintenance", maintenanceForm);
      onShowToast?.("Maintenance ticket logged into database successfully!", "success");
      setShowMaintenanceModal(false);
      setMaintenanceForm({ asset_code: "", issue_description: "", vendor: "Dell Support Services", cost: "2500", maintenance_date: new Date().toISOString().split("T")[0], status: "Completed" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to log maintenance.", "error");
    }
  };

  const handleSaveDepreciation = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("assets/depreciation", depreciationForm);
      onShowToast?.("Asset depreciation calculated and written to books!", "success");
      setShowDepreciationModal(false);
      setDepreciationForm({ asset_code: "", original_cost: "", depreciation_rate: "15", financial_year: "2026-2027" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to calculate depreciation.", "error");
    }
  };

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return assets;
    return assets.filter(a =>
      String(a.asset_name || a.item_name || a.name || "").toLowerCase().includes(q) ||
      String(a.asset_code || a.item_code || a.code || "").toLowerCase().includes(q) ||
      String(a.category || "").toLowerCase().includes(q)
    );
  }, [assets, search]);

  const exportCSV = (data, filename) => {
    if (!data?.length) return;
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map(r => Object.values(r).map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
    const blob = new Blob([headers + "\n" + rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  // Subpoints Configuration
  const subpoints = [
    {
      id: "asset-master",
      title: "Asset Master",
      subtitle: "Capital assets registry",
      icon: ComputerDesktopIcon,
      count: assets.length
    },
    {
      id: "allocation",
      title: "Allocation",
      subtitle: "Employee asset assign",
      icon: UserPlusIcon,
      count: allocations.length
    },
    {
      id: "return",
      title: "Return",
      subtitle: "Handover & condition check",
      icon: ArrowUturnLeftIcon,
      count: returns.length
    },
    {
      id: "maintenance",
      title: "Maintenance",
      subtitle: "Service tickets & repairs",
      icon: WrenchScrewdriverIcon,
      count: maintenanceList.length
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-2.5">
      {/* ============================================================== */}
      {/* LEFT COLUMN: MODULE OPERATIONS MENU */}
      {/* ============================================================== */}
      <div className="w-full lg:w-56 xl:w-60 shrink-0 space-y-1.5">
        <div className="bg-white rounded-2xl p-2 border border-slate-200/90 shadow-sm space-y-1.5">
          <div className="border-b border-slate-100 pb-1.5 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              06 ASSET SUITE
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
                  className={`w-full flex items-center justify-between px-2 py-1.5 rounded-xl text-left transition-all duration-150 cursor-pointer ${
                    isActive
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-500/25 ring-1 ring-blue-600"
                      : "text-slate-600 hover:bg-slate-50 hover:text-blue-600"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                        {item.title}
                      </div>
                      <div className={`text-[10px] truncate leading-tight ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    {item.count !== undefined && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center ${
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

      {/* ============================================================== */}
      {/* RIGHT COLUMN: WORKBENCH */}
      {/* ============================================================== */}
      <div className="flex-1 min-w-0 w-full space-y-2">
        {/* Top Header & Action */}
        <div className="bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              Asset Lifecycle Management
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Capital asset registry, employee allocations, return condition logs, repairs, and depreciation schedules.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "asset-master" && (
              <button
                onClick={() => setShowAssetModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Register Asset
              </button>
            )}
            {currentView === "allocation" && (
              <button
                onClick={() => setShowAllocateModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Allocate Asset
              </button>
            )}
            {currentView === "return" && (
              <button
                onClick={() => setShowReturnModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Log Return
              </button>
            )}
            {currentView === "maintenance" && (
              <button
                onClick={() => setShowMaintenanceModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + New Maintenance Ticket
              </button>
            )}
            {currentView === "depreciation" && (
              <button
                onClick={() => setShowDepreciationModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Calculate Depreciation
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Assets</span>
            <div className="text-lg font-black text-slate-900 mt-0.5 leading-tight">{assets.length}</div>
            <div className="text-[11px] text-blue-600 font-bold">Capital items recorded</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Allocated to Staff</span>
            <div className="text-lg font-black text-emerald-600 mt-0.5 leading-tight">{allocations.length}</div>
            <div className="text-[11px] text-emerald-600 font-semibold">In active employee use</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Maintenance Tickets</span>
            <div className="text-lg font-black text-amber-600 mt-0.5 leading-tight">{maintenanceList.length}</div>
            <div className="text-[11px] text-amber-600 font-semibold">Service & repair logs</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Depreciated Book Val</span>
            <div className="text-lg font-black text-purple-600 mt-0.5 leading-tight">
              ₹{depreciations.reduce((s, d) => s + (parseFloat(d.current_value) || 0), 0).toLocaleString()}
            </div>
            <div className="text-[11px] text-purple-600 font-semibold">Amortized net worth</div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* SUBVIEW 1: ASSET MASTER */}
        {/* ============================================================== */}
        {currentView === "asset-master" && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="relative flex-1 max-w-sm">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search assets by code, model..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <button
                onClick={() => exportCSV(filteredAssets, "Asset_Master")}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowDownTrayIcon className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Asset Code</th>
                    <th className="py-2 px-3">Asset / Equipment Name</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Original Cost</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredAssets.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="p-8 text-center text-slate-400">No assets found in master register.</td>
                    </tr>
                  ) : (
                    filteredAssets.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{a.asset_code || a.item_code || `AST-${String(a.id).slice(0, 6)}`}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{a.asset_name || a.item_name || a.name}</td>
                        <td className="py-2 px-3 text-slate-600">{a.category || "IT Hardware"}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">₹{parseFloat(a.purchase_cost || a.unit_price || 0).toLocaleString()}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Available / Active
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

        {/* ============================================================== */}
        {/* SUBVIEW 2: ALLOCATION */}
        {/* ============================================================== */}
        {currentView === "allocation" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Asset Staff Allocations</h3>
              <button
                onClick={() => setShowAllocateModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Allocate Asset
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Asset Code</th>
                    <th className="py-2 px-3">Assigned Employee</th>
                    <th className="py-2 px-3">Employee ID</th>
                    <th className="py-2 px-3">Department</th>
                    <th className="py-2 px-3">Allocation Date</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {allocations.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">No active asset allocations found.</td>
                    </tr>
                  ) : (
                    allocations.map((al) => (
                      <tr key={al.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{al.asset_code}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{al.employee_name}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{al.emp_id || "—"}</td>
                        <td className="py-2 px-3 text-slate-600">{al.department || "Engineering"}</td>
                        <td className="py-2 px-3 text-slate-500">{al.allocated_date || "—"}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            Assigned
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

        {/* ============================================================== */}
        {/* SUBVIEW 3: RETURN */}
        {/* ============================================================== */}
        {currentView === "return" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Asset Returns & Handover Log</h3>
              <button
                onClick={() => setShowReturnModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Log Return
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Asset Code</th>
                    <th className="py-2 px-3">Returned By</th>
                    <th className="py-2 px-3">Return Date</th>
                    <th className="py-2 px-3">Condition</th>
                    <th className="py-2 px-3">Inspection Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {returns.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="p-8 text-center text-slate-400">No asset return records logged.</td>
                    </tr>
                  ) : (
                    returns.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{r.asset_code}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{r.employee_name}</td>
                        <td className="py-2 px-3 text-slate-500">{r.return_date}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {r.condition_status || "Good"}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-500">{r.remarks || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 4: MAINTENANCE */}
        {/* ============================================================== */}
        {currentView === "maintenance" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Asset Repairs & Maintenance Register</h3>
              <button
                onClick={() => setShowMaintenanceModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + New Service Ticket
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Asset Code</th>
                    <th className="py-2 px-3">Issue Description</th>
                    <th className="py-2 px-3">Vendor / Technician</th>
                    <th className="py-2 px-3">Cost</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {maintenanceList.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">No maintenance tickets recorded.</td>
                    </tr>
                  ) : (
                    maintenanceList.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{m.asset_code}</td>
                        <td className="py-2 px-3 font-semibold text-slate-800">{m.issue_description}</td>
                        <td className="py-2 px-3 text-slate-600">{m.vendor || "External Tech"}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">₹{parseFloat(m.cost || 0).toLocaleString()}</td>
                        <td className="py-2 px-3 text-slate-500">{m.maintenance_date}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {m.status || "Completed"}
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

        {/* ============================================================== */}
        {/* SUBVIEW 5: DEPRECIATION */}
        {/* ============================================================== */}
        {currentView === "depreciation" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Annual Asset Depreciation Schedules</h3>
              <button
                onClick={() => setShowDepreciationModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Calculate Depreciation
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Asset Code</th>
                    <th className="py-2 px-3">Original Cost</th>
                    <th className="py-2 px-3">Rate (%)</th>
                    <th className="py-2 px-3">Amortized Amount</th>
                    <th className="py-2 px-3">Current Book Value</th>
                    <th className="py-2 px-3">Financial Year</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {depreciations.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">No depreciation entries calculated yet.</td>
                    </tr>
                  ) : (
                    depreciations.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{d.asset_code}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">₹{parseFloat(d.original_cost || 0).toLocaleString()}</td>
                        <td className="py-2 px-3 text-slate-600">{d.depreciation_rate}%</td>
                        <td className="py-2 px-3 font-bold text-rose-600">₹{parseFloat(d.depreciation_amount || 0).toLocaleString()}</td>
                        <td className="py-2 px-3 font-bold text-emerald-600">₹{parseFloat(d.current_value || 0).toLocaleString()}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{d.financial_year}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: REGISTER ASSET */}
      {/* ============================================================== */}
      {showAssetModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Register Capital Asset</h3>
              <button onClick={() => setShowAssetModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveAsset} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Asset Name / Model</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MacBook Pro M3 16GB"
                  value={assetForm.item_name}
                  onChange={(e) => setAssetForm({ ...assetForm, item_name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asset Tag / Code</label>
                  <input
                    type="text"
                    placeholder="e.g. AST-MBP-019"
                    value={assetForm.item_code}
                    onChange={(e) => setAssetForm({ ...assetForm, item_code: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={assetForm.category}
                    onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="IT Hardware">IT Hardware</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Office Furniture">Office Furniture</option>
                    <option value="Vehicles">Vehicles</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Purchase Cost (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 185000"
                  value={assetForm.unit_price}
                  onChange={(e) => setAssetForm({ ...assetForm, unit_price: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowAssetModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Save Asset</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: ALLOCATE ASSET */}
      {/* ============================================================== */}
      {showAllocateModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Allocate Asset to Staff</h3>
              <button onClick={() => setShowAllocateModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveAllocation} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Asset Tag / Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AST-MBP-019"
                  value={allocateForm.asset_code}
                  onChange={(e) => setAllocateForm({ ...allocateForm, asset_code: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rohit Verma"
                    value={allocateForm.employee_name}
                    onChange={(e) => setAllocateForm({ ...allocateForm, employee_name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee Code</label>
                  <input
                    type="text"
                    placeholder="e.g. EMP-203"
                    value={allocateForm.emp_id}
                    onChange={(e) => setAllocateForm({ ...allocateForm, emp_id: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={allocateForm.department}
                    onChange={(e) => setAllocateForm({ ...allocateForm, department: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Allocation Date</label>
                  <input
                    type="date"
                    required
                    value={allocateForm.allocated_date}
                    onChange={(e) => setAllocateForm({ ...allocateForm, allocated_date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowAllocateModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Confirm Allocation</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: RETURN ASSET */}
      {/* ============================================================== */}
      {showReturnModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Record Asset Return</h3>
              <button onClick={() => setShowReturnModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveReturn} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asset Tag / Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. AST-MBP-019"
                    value={returnForm.asset_code}
                    onChange={(e) => setReturnForm({ ...returnForm, asset_code: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Returned By</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rohit Verma"
                    value={returnForm.employee_name}
                    onChange={(e) => setReturnForm({ ...returnForm, employee_name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Return Date</label>
                  <input
                    type="date"
                    required
                    value={returnForm.return_date}
                    onChange={(e) => setReturnForm({ ...returnForm, return_date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Condition Status</label>
                  <select
                    value={returnForm.condition_status}
                    onChange={(e) => setReturnForm({ ...returnForm, condition_status: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="Good">Good (Working fine)</option>
                    <option value="Needs Service">Needs Service / Cleaning</option>
                    <option value="Damaged">Damaged / Non-functional</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Inspection Remarks</label>
                <textarea
                  rows="2"
                  value={returnForm.remarks}
                  onChange={(e) => setReturnForm({ ...returnForm, remarks: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowReturnModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Record Return</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: MAINTENANCE */}
      {/* ============================================================== */}
      {showMaintenanceModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">New Service / Maintenance Ticket</h3>
              <button onClick={() => setShowMaintenanceModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveMaintenance} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asset Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. AST-MBP-019"
                    value={maintenanceForm.asset_code}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, asset_code: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vendor / Provider</label>
                  <input
                    type="text"
                    value={maintenanceForm.vendor}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, vendor: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Issue Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Keyboard replacement / Screen flickering"
                  value={maintenanceForm.issue_description}
                  onChange={(e) => setMaintenanceForm({ ...maintenanceForm, issue_description: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Repair Cost (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={maintenanceForm.cost}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, cost: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={maintenanceForm.maintenance_date}
                    onChange={(e) => setMaintenanceForm({ ...maintenanceForm, maintenance_date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowMaintenanceModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Save Ticket</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: DEPRECIATION */}
      {/* ============================================================== */}
      {showDepreciationModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Calculate Asset Depreciation</h3>
              <button onClick={() => setShowDepreciationModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveDepreciation} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Asset Tag / Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AST-MBP-019"
                  value={depreciationForm.asset_code}
                  onChange={(e) => setDepreciationForm({ ...depreciationForm, asset_code: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Original Cost (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="e.g. 185000"
                    value={depreciationForm.original_cost}
                    onChange={(e) => setDepreciationForm({ ...depreciationForm, original_cost: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Depreciation Rate (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={depreciationForm.depreciation_rate}
                    onChange={(e) => setDepreciationForm({ ...depreciationForm, depreciation_rate: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Financial Year</label>
                <input
                  type="text"
                  required
                  value={depreciationForm.financial_year}
                  onChange={(e) => setDepreciationForm({ ...depreciationForm, financial_year: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowDepreciationModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Calculate & Write</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
