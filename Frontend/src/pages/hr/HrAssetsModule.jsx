import React, { useState, useEffect, useMemo } from "react";
import {
  BriefcaseIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  ArrowDownTrayIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ArrowUturnLeftIcon,
  UserPlusIcon,
  ClockIcon,
  ChevronRightIcon,
  BuildingOffice2Icon,
  TagIcon,
  ComputerDesktopIcon,
  DevicePhoneMobileIcon,
  PrinterIcon,
  ShieldCheckIcon,
  UserIcon
} from "@heroicons/react/24/outline";
import {
  fetchHrAssets,
  createHrAsset,
  assignHrAsset,
  returnHrAsset,
  fetchHrAssetHistory,
  fetchHrEmployees,
  getTableData
} from "../../services/hrApi";

export default function HrAssetsModule({ subTab, onNavigate, onShowToast }) {
  // Normalize subTab to one of the 5 operations
  const getInitialView = (tab) => {
    switch (tab) {
      case "add-asset":
        return "add-asset";
      case "assign-asset":
        return "assign-asset";
      case "return-asset":
        return "return-asset";
      case "asset-history":
        return "asset-history";
      case "all-assets":
      default:
        return "all-assets";
    }
  };

  const [currentView, setCurrentView] = useState(() => getInitialView(subTab));

  useEffect(() => {
    if (subTab) {
      setCurrentView(getInitialView(subTab));
    }
  }, [subTab]);

  const handleViewChange = (newView) => {
    setCurrentView(newView);
    onNavigate?.(newView);
  };

  // State
  const [assets, setAssets] = useState([]);
  const [history, setHistory] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [submitting, setSubmitting] = useState(false);

  // Add Asset Form State (matching database columns)
  const [newAsset, setNewAsset] = useState({
    brand: "Dell",
    model: "",
    category: "Laptops & Computers",
    serialNo: "",
    department: "Operations",
    vendor: "Authorized Corporate Supplies",
    cost: "",
    condition: "New",
    remarks: ""
  });

  // Department filters for Assign & Return views
  const [assignDeptFilter, setAssignDeptFilter] = useState("ALL");
  const [returnDeptFilter, setReturnDeptFilter] = useState("ALL");

  // Assign Asset Form State
  const [assignForm, setAssignForm] = useState({
    employeeId: "",
    assetId: "",
    condition: "Good",
    remarks: ""
  });

  // Return Asset Form State
  const [returnForm, setReturnForm] = useState({
    assetId: "",
    condition: "Good",
    remarks: ""
  });

  // Load Assets
  const loadAssets = async () => {
    try {
      setLoading(true);
      const res = await fetchHrAssets({ search, status: statusFilter, category: categoryFilter });
      if (res?.success) {
        setAssets(res.data || []);
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to load assets.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Load Asset History
  const loadHistory = async () => {
    try {
      setLoading(true);
      const res = await fetchHrAssetHistory();
      if (res?.success) {
        setHistory(res.data || []);
      }
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  // Load Employees (all branches/departments)
  const loadEmployees = async () => {
    try {
      const [hrRes, tableRows] = await Promise.all([
        fetchHrEmployees({ status: "Active", limit: 500, branch: "ALL" }).catch(() => null),
        getTableData("employees", false, "ALL").catch(() => [])
      ]);
      const hrList = hrRes?.success && Array.isArray(hrRes.data) ? hrRes.data : [];
      const activeTable = Array.isArray(tableRows)
        ? tableRows.filter((e) => String(e.employeeStatus || e.status || "Active").toLowerCase() === "active")
        : [];
      const merged = activeTable.length >= hrList.length ? activeTable : hrList;
      if (merged.length > 0) {
        setEmployees(merged);
        if (!assignForm.employeeId) {
          setAssignForm((p) => ({ ...p, employeeId: merged[0].employeeCode || merged[0].id }));
        }
      }
    } catch (e) {}
  };

  useEffect(() => {
    loadAssets();
    loadHistory();
    loadEmployees();
  }, []);

  useEffect(() => {
    if (currentView === "asset-history") {
      loadHistory();
    } else {
      loadAssets();
    }
  }, [currentView, statusFilter, categoryFilter]);

  // Derived lists
  const availableAssets = useMemo(() => {
    return assets.filter(
      (a) => (a.status || "").toLowerCase() === "available" || (a.status || "").toLowerCase() === "in stock" || !a.status
    );
  }, [assets]);

  const assignedAssets = useMemo(() => {
    return assets.filter((a) => (a.status || "").toLowerCase() === "assigned");
  }, [assets]);

  // Unique departments across employees and assets
  const departmentList = useMemo(() => {
    const set = new Set();
    employees.forEach((e) => e.department && set.add(String(e.department).trim()));
    assets.forEach((a) => a.department && set.add(String(a.department).trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [employees, assets]);

  // Helper to resolve employee's department for any asset
  const resolveAssetDept = (asset) => {
    if (asset.department && asset.department !== "General") return asset.department;
    const emp = employees.find(
      (e) =>
        (asset.empId && (e.employeeCode === asset.empId || String(e.id) === String(asset.empId))) ||
        (asset.employee && String(e.employee_name || e.employeeName || "").toLowerCase() === String(asset.employee).toLowerCase())
    );
    return emp?.department || asset.department || "General";
  };

  // Auto-set default available asset for assign form
  useEffect(() => {
    if (availableAssets.length > 0 && !assignForm.assetId) {
      setAssignForm((p) => ({ ...p, assetId: availableAssets[0].id || availableAssets[0].assetCode }));
    }
  }, [availableAssets, assignForm.assetId]);

  // Auto-set default assigned asset for return form
  useEffect(() => {
    if (assignedAssets.length > 0 && !returnForm.assetId) {
      setReturnForm((p) => ({ ...p, assetId: assignedAssets[0].id || assignedAssets[0].assetCode }));
    }
  }, [assignedAssets, returnForm.assetId]);

  // KPI Statistics
  const stats = useMemo(() => {
    const total = assets.length;
    const assigned = assignedAssets.length;
    const available = availableAssets.length;
    const depts = new Set(assets.map((a) => a.department).filter(Boolean)).size || 1;
    return { total, assigned, available, depts };
  }, [assets, assignedAssets, availableAssets]);

  // Filtered Assets list
  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      const name = String(a.brand || "" + " " + a.model || "").toLowerCase();
      const code = String(a.assetCode || a.asset_code || a.id || "").toLowerCase();
      const emp = String(a.employee || "").toLowerCase();
      const sn = String(a.serialNo || a.serial_no || "").toLowerCase();
      const q = String(search || "").toLowerCase().trim();
      return !q || name.includes(q) || code.includes(q) || emp.includes(q) || sn.includes(q);
    });
  }, [assets, search]);

  // Handle Add Asset Submit
  const handleAddAsset = async (e) => {
    e.preventDefault();
    if (!newAsset.brand) {
      onShowToast?.("Asset Brand / Manufacturer is required.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await createHrAsset(newAsset);
      if (res?.success) {
        onShowToast?.(`Asset ${res.data?.assetCode || ''} registered successfully in database!`, "success");
        setNewAsset({
          brand: "Dell",
          model: "",
          category: "Laptops & Computers",
          serialNo: "",
          department: "Operations",
          vendor: "Authorized Corporate Supplies",
          cost: "",
          condition: "New",
          remarks: ""
        });
        handleViewChange("all-assets");
        loadAssets();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to create asset.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Assign Asset Submit
  const handleAssignAsset = async (e) => {
    e.preventDefault();
    if (!assignForm.assetId || !assignForm.employeeId) {
      onShowToast?.("Please select both an employee and an available asset.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await assignHrAsset(assignForm);
      if (res?.success) {
        onShowToast?.("Asset assigned to employee and recorded in database!", "success");
        handleViewChange("all-assets");
        loadAssets();
        loadHistory();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to assign asset.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Return Asset Submit
  const handleReturnAsset = async (e) => {
    e.preventDefault();
    if (!returnForm.assetId) {
      onShowToast?.("Please select an assigned asset to return.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await returnHrAsset(returnForm);
      if (res?.success) {
        onShowToast?.("Asset returned and marked as Available in inventory!", "success");
        handleViewChange("all-assets");
        loadAssets();
        loadHistory();
      }
    } catch (err) {
      onShowToast?.(err.message || "Failed to process return.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    const headers = ["Asset Code,Category,Brand,Model,Serial Number,Assigned Employee,Department,Status\n"];
    const rows = assets.map((a) =>
      `"${a.assetCode || a.asset_code || ""}","${a.category || ""}","${a.brand || ""}","${a.model || ""}","${a.serialNo || a.serial_no || ""}","${a.employee || "Unassigned"}","${a.department || ""}","${a.status || "Available"}"`
    );
    const blob = new Blob([...headers, ...rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Assets_Inventory_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
  };

  // Subpoints Configuration matching target UI
  const subpoints = [
    {
      id: "all-assets",
      title: "All Assets",
      subtitle: "Complete hardware inventory",
      icon: BriefcaseIcon,
      count: assets.length
    },
    {
      id: "add-asset",
      title: "Add New Asset",
      subtitle: "Register hardware & computers",
      icon: PlusIcon
    },
    {
      id: "assign-asset",
      title: "Assign Asset",
      subtitle: "Allocate asset to employee",
      icon: UserPlusIcon,
      count: availableAssets.length
    },
    {
      id: "return-asset",
      title: "Return Asset",
      subtitle: "Process hardware check-in",
      icon: ArrowUturnLeftIcon,
      count: assignedAssets.length
    },
    {
      id: "asset-history",
      title: "Asset History",
      subtitle: "Allocation & lifecycle logs",
      icon: ClockIcon,
      count: history.length
    }
  ];

  return (
    <div className="smarthr-page-layout flex flex-col lg:flex-row items-start gap-4">
      {/* ------------------------------------------------------------ */}
      {/* LEFT VERTICAL SUBPOINTS MENU (ASSET SUITE) */}
      {/* ------------------------------------------------------------ */}
      <div className="smarthr-card w-full lg:w-64 xl:w-68 bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm shrink-0 space-y-2.5 lg:sticky lg:top-[84px]">
        <div className="border-b border-slate-100 pb-2 px-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
            ASSET SUITE
          </span>
          <p className="text-xs font-bold text-slate-800">Module Operations</p>
        </div>

        <div className="space-y-1">
          {subpoints.map((sp) => {
            const Icon = sp.icon;
            const isActive = currentView === sp.id;
            return (
              <button
                key={sp.id}
                onClick={() => handleViewChange(sp.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-left transition-all duration-150 cursor-pointer ${
                  isActive
                    ? "bg-[#F26522] text-white font-bold shadow-md shadow-[#F26522]/20 ring-1 ring-[#F26522]"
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
                    <span className={`block text-xs font-bold truncate leading-tight ${isActive ? "text-white" : "text-slate-800"}`}>
                      {sp.title}
                    </span>
                    <span className={`block text-[10px] truncate leading-tight mt-0.5 ${isActive ? "text-blue-100" : "text-slate-400"}`}>
                      {sp.subtitle}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                  {sp.count !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold min-w-[20px] text-center ${
                        isActive ? "bg-white text-[#F26522] font-black shadow-2xs" : "bg-slate-100 text-slate-600 border border-slate-200/80"
                      }`}
                    >
                      {sp.count}
                    </span>
                  )}
                  <ChevronRightIcon className={`w-3.5 h-3.5 ${isActive ? "text-white" : "text-slate-300"}`} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ------------------------------------------------------------ */}
      {/* RIGHT WORKBENCH CONTENT AREA */}
      {/* ------------------------------------------------------------ */}
      <div className="flex-1 min-w-0 w-full space-y-5">
        {/* 4 Pastel KPI Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Sky Blue */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-10 h-10">
              <ComputerDesktopIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                TOTAL ASSETS
              </span>
              <span className="text-sm font-black text-slate-900">{stats.total} Units</span>
            </div>
          </div>

          {/* Card 2: Soft Purple */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-10 h-10">
              <UserIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                ASSIGNED
              </span>
              <span className="text-sm font-black text-slate-900">{stats.assigned} In Use</span>
            </div>
          </div>

          {/* Card 3: Warm Amber */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-10 h-10">
              <ShieldCheckIcon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                AVAILABLE
              </span>
              <span className="text-sm font-black text-slate-900">{stats.available} In Stock</span>
            </div>
          </div>

          {/* Card 4: Mint Green */}
          <div className="smarthr-kpi-card p-4 flex items-center gap-3">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-10 h-10">
              <BuildingOffice2Icon className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                DEPARTMENTS
              </span>
              <span className="text-sm font-black text-slate-900">{stats.depts} Allocated</span>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* VIEW 1: ALL ASSETS INVENTORY ROSTER */}
        {/* ============================================================== */}
        {currentView === "all-assets" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <BriefcaseIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Company Asset & Hardware Inventory
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Full corporate inventory with real-time employee assignment status and serial routing.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportCsv}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
                >
                  <ArrowDownTrayIcon className="w-4 h-4 text-slate-600" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() => handleViewChange("add-asset")}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <PlusIcon className="w-4 h-4" />
                  <span>Add Asset</span>
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by asset code, model, employee, or serial..."
                  className="w-full text-xs pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Categories</option>
                <option value="Laptops & Computers">Laptops & Computers</option>
                <option value="Mobile Devices">Mobile Devices</option>
                <option value="Monitors & Displays">Monitors & Displays</option>
                <option value="Printers & Scanners">Printers & Scanners</option>
                <option value="Office Equipment">Office Equipment</option>
                <option value="IT Equipment">IT Equipment</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="Available">Available (In Stock)</option>
                <option value="Assigned">Assigned (In Use)</option>
                <option value="Under Maintenance">Under Maintenance</option>
              </select>
              <button
                onClick={loadAssets}
                disabled={loading}
                className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                title="Refresh Inventory"
              >
                <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
              </button>
            </div>

            {/* Asset Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Asset Code</th>
                    <th className="py-3 px-3">Device / Hardware</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Serial / Service Tag</th>
                    <th className="py-3 px-3">Assigned Employee</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredAssets.length > 0 ? (
                    filteredAssets.map((a) => {
                      const isAssigned = (a.status || "").toLowerCase() === "assigned";
                      return (
                        <tr key={a.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                            {a.assetCode || a.asset_code || `AST-${String(a.id || "").slice(0, 8)}`}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-slate-900 block">{a.brand}</span>
                            <span className="text-[11px] text-slate-500 font-medium">{a.model || "—"}</span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{a.category || "IT Equipment"}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{a.serialNo || a.serial_no || "—"}</td>
                          <td className="py-2.5 px-3">
                            {a.employee ? (
                              <div>
                                <span className="font-semibold text-slate-900 block">{a.employee}</span>
                                <span className="text-[10px] font-mono text-blue-600">{a.empId || a.emp_id || ""}</span>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Unassigned</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{a.department || "General"}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                isAssigned
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {a.status || "Available"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isAssigned ? (
                              <button
                                onClick={() => {
                                  setReturnForm((p) => ({ ...p, assetId: a.id || a.assetCode }));
                                  handleViewChange("return-asset");
                                }}
                                className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                              >
                                Return
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  setAssignForm((p) => ({ ...p, assetId: a.id || a.assetCode }));
                                  handleViewChange("assign-asset");
                                }}
                                className="px-3 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition cursor-pointer"
                              >
                                Assign
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {loading ? "Loading assets from database..." : "No assets found in inventory."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 2: ADD NEW ASSET FORM */}
        {/* ============================================================== */}
        {currentView === "add-asset" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <PlusIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Add Asset to Inventory
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Register new laptops, mobile devices, or peripherals with automated serial tracking and department tagging.
                </p>
              </div>
              <button
                onClick={() => handleViewChange("all-assets")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <BriefcaseIcon className="w-4 h-4 text-blue-600" />
                <span>View Inventory ({assets.length})</span>
              </button>
            </div>

            <form onSubmit={handleAddAsset} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={newAsset.category}
                    onChange={(e) => setNewAsset((p) => ({ ...p, category: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="Laptops & Computers">Laptops & Computers</option>
                    <option value="Mobile Devices">Mobile Devices</option>
                    <option value="Monitors & Displays">Monitors & Displays</option>
                    <option value="Printers & Scanners">Printers & Scanners</option>
                    <option value="Office Equipment">Office Equipment</option>
                    <option value="IT Equipment">IT Equipment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand / Manufacturer <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newAsset.brand}
                    onChange={(e) => setNewAsset((p) => ({ ...p, brand: e.target.value }))}
                    placeholder="e.g. Dell, Apple, HP, Lenovo"
                    required
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Model & Specification
                  </label>
                  <input
                    type="text"
                    value={newAsset.model}
                    onChange={(e) => setNewAsset((p) => ({ ...p, model: e.target.value }))}
                    placeholder="e.g. Latitude 5540 i7 16GB"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Serial Number / Service Tag <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newAsset.serialNo}
                    onChange={(e) => setNewAsset((p) => ({ ...p, serialNo: e.target.value }))}
                    placeholder="e.g. SN-DELL-89123"
                    required
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    value={newAsset.department}
                    onChange={(e) => setNewAsset((p) => ({ ...p, department: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="Operations">Operations</option>
                    <option value="Human Resources">Human Resources</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Underwriting">Underwriting</option>
                    <option value="Finance & Accounts">Finance & Accounts</option>
                    <option value="Claims">Claims</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor / Supplier</label>
                  <input
                    type="text"
                    value={newAsset.vendor}
                    onChange={(e) => setNewAsset((p) => ({ ...p, vendor: e.target.value }))}
                    placeholder="Supplier name..."
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Cost (₹)</label>
                  <input
                    type="number"
                    value={newAsset.cost}
                    onChange={(e) => setNewAsset((p) => ({ ...p, cost: e.target.value }))}
                    placeholder="e.g. 65000"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Condition</label>
                  <select
                    value={newAsset.condition}
                    onChange={(e) => setNewAsset((p) => ({ ...p, condition: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="New">Brand New</option>
                    <option value="Good">Good Working Condition</option>
                    <option value="Refurbished">Refurbished / Certified</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks / Notes</label>
                  <input
                    type="text"
                    value={newAsset.remarks}
                    onChange={(e) => setNewAsset((p) => ({ ...p, remarks: e.target.value }))}
                    placeholder="Warranty info, PO #..."
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleViewChange("all-assets")}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2"
                >
                  {submitting ? "Saving to Database..." : "Save Asset"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 3: ASSIGN ASSET TO EMPLOYEE */}
        {/* ============================================================== */}
        {currentView === "assign-asset" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <UserPlusIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Assign Asset to Employee
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Select available hardware from inventory and link it to an enrolled employee profile.
                </p>
              </div>
              <button
                onClick={() => handleViewChange("all-assets")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <BriefcaseIcon className="w-4 h-4 text-blue-600" />
                <span>View Inventory</span>
              </button>
            </div>

            {(() => {
              const deptFilteredEmployees = assignDeptFilter === "ALL"
                ? employees
                : employees.filter((emp) => String(emp.department || "General").trim() === assignDeptFilter);
              const deptAssignedList = assignDeptFilter === "ALL"
                ? assignedAssets
                : assignedAssets.filter((a) => resolveAssetDept(a) === assignDeptFilter);

              return (
                <div className="space-y-6">
                  {availableAssets.length > 0 ? (
                    <form onSubmit={handleAssignAsset} className="space-y-5 max-w-2xl">
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Filter by Department
                            </label>
                            <select
                              value={assignDeptFilter}
                              onChange={(e) => {
                                const nextDept = e.target.value;
                                setAssignDeptFilter(nextDept);
                                const list = nextDept === "ALL"
                                  ? employees
                                  : employees.filter((emp) => String(emp.department || "General").trim() === nextDept);
                                if (list.length > 0) {
                                  setAssignForm((p) => ({ ...p, employeeId: list[0].employeeCode || list[0].id }));
                                }
                              }}
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-semibold"
                            >
                              <option value="ALL">All Departments ({employees.length} Staff)</option>
                              {departmentList.map((dept) => {
                                const cnt = employees.filter((e) => String(e.department || "General").trim() === dept).length;
                                return (
                                  <option key={dept} value={dept}>
                                    {dept} ({cnt} Staff)
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Assign to Employee <span className="text-rose-500">*</span>
                            </label>
                            <select
                              value={assignForm.employeeId}
                              onChange={(e) => setAssignForm((p) => ({ ...p, employeeId: e.target.value }))}
                              required
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            >
                              {deptFilteredEmployees.map((emp) => (
                                <option key={emp.id} value={emp.employeeCode || emp.id}>
                                  {emp.employee_name || emp.employeeName} ({emp.employeeCode || emp.id}) — {emp.department || "General"}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Select Available Asset <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={assignForm.assetId}
                            onChange={(e) => setAssignForm((p) => ({ ...p, assetId: e.target.value }))}
                            required
                            className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-mono"
                          >
                            {availableAssets.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.assetCode || a.asset_code} — {a.brand} {a.model || ''} ({a.category}) [SN: {a.serialNo || a.serial_no || 'N/A'}]
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Condition at Issue</label>
                            <select
                              value={assignForm.condition}
                              onChange={(e) => setAssignForm((p) => ({ ...p, condition: e.target.value }))}
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            >
                              <option value="Good">Good / Working</option>
                              <option value="New">Brand New</option>
                              <option value="Fair">Fair</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Allocation Remarks</label>
                            <input
                              type="text"
                              value={assignForm.remarks}
                              onChange={(e) => setAssignForm((p) => ({ ...p, remarks: e.target.value }))}
                              placeholder="e.g. Work laptop allocated"
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleViewChange("all-assets")}
                          className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                        >
                          {submitting ? "Allocating..." : "Confirm & Assign Asset"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="py-8 text-center text-slate-400">
                      <p>No available assets in stock to assign.</p>
                      <button
                        onClick={() => handleViewChange("add-asset")}
                        className="mt-3 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Register New Asset
                      </button>
                    </div>
                  )}

                  {/* Department-Wise Assigned Assets Detail Table */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                        Department-Wise Employee Asset Assignments ({deptAssignedList.length})
                      </h3>
                    </div>
                    <div className="overflow-x-auto rounded-2xl border border-slate-100">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                          <tr>
                            <th className="py-2.5 px-3">Department</th>
                            <th className="py-2.5 px-3">Employee</th>
                            <th className="py-2.5 px-3">Asset</th>
                            <th className="py-2.5 px-3">Serial No</th>
                            <th className="py-2.5 px-3">Condition</th>
                            <th className="py-2.5 px-3">Assigned Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {deptAssignedList.length > 0 ? (
                            deptAssignedList.map((a) => (
                              <tr key={a.id} className="hover:bg-slate-50/70 transition">
                                <td className="py-2.5 px-3 font-semibold text-blue-700">{resolveAssetDept(a)}</td>
                                <td className="py-2.5 px-3">
                                  <div className="font-bold text-slate-900">{a.employee || "—"}</div>
                                  <div className="text-[10px] font-mono text-slate-400">{a.empId || ""}</div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="font-bold">{a.brand} {a.model || ""}</div>
                                  <div className="text-[10px] font-mono text-slate-400">{a.assetCode || a.asset_code}</div>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-500">{a.serialNo || a.serial_no || "—"}</td>
                                <td className="py-2.5 px-3">{a.condition || "Good"}</td>
                                <td className="py-2.5 px-3 font-mono text-slate-500">{a.assignedDate ? String(a.assignedDate).slice(0, 10) : "—"}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-slate-400">
                                No assets assigned in this department.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 4: RETURN ASSET */}
        {/* ============================================================== */}
        {currentView === "return-asset" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <ArrowUturnLeftIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Return Asset Check-In
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Process hardware return from employees and return asset status back to Available stock.
                </p>
              </div>
              <button
                onClick={() => handleViewChange("all-assets")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <BriefcaseIcon className="w-4 h-4 text-blue-600" />
                <span>View Inventory</span>
              </button>
            </div>

            {(() => {
              const deptAssigned = returnDeptFilter === "ALL"
                ? assignedAssets
                : assignedAssets.filter((a) => resolveAssetDept(a) === returnDeptFilter);
              const deptReturned = history.filter((h) => {
                const isReturned = String(h.status || "").toLowerCase() === "returned";
                if (!isReturned) return false;
                if (returnDeptFilter === "ALL") return true;
                return resolveAssetDept(h) === returnDeptFilter;
              });

              return (
                <div className="space-y-6">
                  {assignedAssets.length > 0 ? (
                    <form onSubmit={handleReturnAsset} className="space-y-5 max-w-2xl">
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Filter by Department
                            </label>
                            <select
                              value={returnDeptFilter}
                              onChange={(e) => {
                                const nextDept = e.target.value;
                                setReturnDeptFilter(nextDept);
                                const list = nextDept === "ALL"
                                  ? assignedAssets
                                  : assignedAssets.filter((a) => resolveAssetDept(a) === nextDept);
                                if (list.length > 0) {
                                  setReturnForm((p) => ({ ...p, assetId: list[0].id }));
                                }
                              }}
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-semibold"
                            >
                              <option value="ALL">All Departments ({assignedAssets.length} Assigned)</option>
                              {departmentList.map((dept) => {
                                const cnt = assignedAssets.filter((a) => resolveAssetDept(a) === dept).length;
                                return (
                                  <option key={dept} value={dept}>
                                    {dept} ({cnt} Assigned)
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Select Assigned Asset <span className="text-rose-500">*</span>
                            </label>
                            <select
                              value={returnForm.assetId}
                              onChange={(e) => setReturnForm((p) => ({ ...p, assetId: e.target.value }))}
                              required
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            >
                              {deptAssigned.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.assetCode || a.asset_code} — {a.brand} {a.model || ''} [{a.employee} • {resolveAssetDept(a)}]
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Return Condition</label>
                            <select
                              value={returnForm.condition}
                              onChange={(e) => setReturnForm((p) => ({ ...p, condition: e.target.value }))}
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            >
                              <option value="Good">Good / Undamaged</option>
                              <option value="Minor Wear">Minor Wear & Tear</option>
                              <option value="Damaged">Damaged / Needs Servicing</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">Return Remarks</label>
                            <input
                              type="text"
                              value={returnForm.remarks}
                              onChange={(e) => setReturnForm((p) => ({ ...p, remarks: e.target.value }))}
                              placeholder="e.g. Exit handover / upgrade"
                              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleViewChange("all-assets")}
                          className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                        >
                          {submitting ? "Processing Return..." : "Confirm & Return Asset"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="py-8 text-center text-slate-400">
                      <p>No assets are currently assigned to employees.</p>
                    </div>
                  )}

                  {/* Department-Wise Active Assigned & Returned Details */}
                  <div className="pt-4 border-t border-slate-100 space-y-4">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                      Department-Wise Held &amp; Returned Asset Details ({deptAssigned.length} Held • {deptReturned.length} Returned)
                    </h3>
                    <div className="overflow-x-auto rounded-2xl border border-slate-100">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                          <tr>
                            <th className="py-2.5 px-3">Department</th>
                            <th className="py-2.5 px-3">Employee</th>
                            <th className="py-2.5 px-3">Asset</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Condition / Remarks</th>
                            <th className="py-2.5 px-3 text-center">Quick Select</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {deptAssigned.map((a) => (
                            <tr key={`held-${a.id}`} className="hover:bg-slate-50/70 transition">
                              <td className="py-2.5 px-3 font-semibold text-blue-700">{resolveAssetDept(a)}</td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{a.employee || "—"}</div>
                                <div className="text-[10px] font-mono text-slate-400">{a.empId || ""}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold">{a.brand} {a.model || ""}</div>
                                <div className="text-[10px] font-mono text-slate-400">{a.assetCode || a.asset_code}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  Assigned
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-500">{a.assignedDate ? String(a.assignedDate).slice(0, 10) : "—"}</td>
                              <td className="py-2.5 px-3 text-slate-600">{a.condition || "Good"}</td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => setReturnForm((p) => ({ ...p, assetId: a.id }))}
                                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Select to Return
                                </button>
                              </td>
                            </tr>
                          ))}
                          {deptReturned.map((h) => (
                            <tr key={`ret-${h.id}`} className="bg-emerald-50/20 hover:bg-emerald-50/40 transition">
                              <td className="py-2.5 px-3 font-semibold text-slate-700">{resolveAssetDept(h)}</td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold text-slate-900">{h.employee || h.employeeName || "—"}</div>
                                <div className="text-[10px] font-mono text-slate-400">{h.empId || ""}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-bold">{h.brand || ""} {h.model || h.assetName || ""}</div>
                                <div className="text-[10px] font-mono text-slate-400">{h.assetCode || ""}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Returned
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-500">{h.returnDate ? String(h.returnDate).slice(0, 10) : "—"}</td>
                              <td className="py-2.5 px-3 text-slate-600">{h.condition || "Good"} {h.remarks ? `• ${h.remarks}` : ""}</td>
                              <td className="py-2.5 px-3 text-center text-[10px] text-slate-400">Completed</td>
                            </tr>
                          ))}
                          {deptAssigned.length === 0 && deptReturned.length === 0 && (
                            <tr>
                              <td colSpan={7} className="py-6 text-center text-slate-400">
                                No held or returned assets found for this department.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ============================================================== */}
        {/* VIEW 5: ASSET HISTORY & LIFECYCLE AUDIT */}
        {/* ============================================================== */}
        {currentView === "asset-history" && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-1.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                    <ClockIcon className="w-5 h-5 text-blue-600" />
                  </span>
                  <h2 className="text-lg font-black text-slate-900 tracking-tight">
                    Asset Allocation & Lifecycle History
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  Chronological audit logs of hardware issuances, transfers, and returns across company departments.
                </p>
              </div>
              <button
                onClick={loadHistory}
                disabled={loading}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
                <span>Refresh Logs</span>
              </button>
            </div>

            {/* History Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Allocation ID</th>
                    <th className="py-3 px-3">Asset Code</th>
                    <th className="py-3 px-3">Device Name</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Employee</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Issue Date</th>
                    <th className="py-3 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {history.length > 0 ? (
                    history.map((h) => (
                      <tr key={h.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-600">
                          {h.allocationId || h.allocation_id || String(h.id || "").slice(0, 8)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{h.assetCode || "—"}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{h.assetName || "Hardware Device"}</td>
                        <td className="py-2.5 px-3">{h.assetCategory || "IT Equipment"}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-900 block">{h.employee || "Staff"}</span>
                          <span className="text-[10px] font-mono text-slate-400">{h.empId || ""}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{h.department || "General"}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">{h.issueDate ? String(h.issueDate).slice(0, 10) : "—"}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              h.status === "Assigned"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {h.status || "Assigned"}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {loading ? "Loading asset history..." : "No asset allocation history records found."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
