import React, { useState, useEffect, useMemo } from "react";
import {
  ArchiveBoxIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  PlusIcon,
  ArrowDownTrayIcon,
  ArrowsRightLeftIcon,
  TruckIcon,
  ShoppingBagIcon,
  CubeIcon,
  TagIcon
} from "@heroicons/react/24/outline";
import { fetchFinanceEndpoint, postFinanceEndpoint } from "../../services/hrApi";

const normalizeInventoryTab = (tab) => (!tab || tab === "purchase" ? "items" : tab);

export default function FinanceInventory({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => normalizeInventoryTab(subTab));
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  // Data states
  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [purchases, setPurchases] = useState([]);

  // Modal states
  const [showItemModal, setShowItemModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);

  // Forms
  const [itemForm, setItemForm] = useState({
    item_name: "",
    item_code: "",
    category: "IT Equipment",
    unit: "Pcs",
    unit_price: "",
    reorder_level: "5"
  });

  const [movementForm, setMovementForm] = useState({
    item_name: "",
    movement_type: "Inward",
    quantity: "1",
    location: "Main Warehouse",
    date: new Date().toISOString().split("T")[0],
    remarks: ""
  });

  const [transferForm, setTransferForm] = useState({
    item_name: "",
    quantity: "1",
    from_location: "Main Warehouse",
    to_location: "Branch Office",
    date: new Date().toISOString().split("T")[0],
    remarks: ""
  });

  const [vendorForm, setVendorForm] = useState({
    vendor_name: "",
    vendor_code: "",
    contact_person: "",
    phone: "",
    email: "",
    category: "Hardware",
    address: ""
  });

  const [purchaseForm, setPurchaseForm] = useState({
    po_number: `PO-${Date.now().toString().slice(-6)}`,
    vendor_name: "",
    items_count: "1",
    total_amount: "",
    order_date: new Date().toISOString().split("T")[0],
    status: "Received",
    payment_status: "Paid"
  });

  useEffect(() => {
    if (subTab) setCurrentView(normalizeInventoryTab(subTab));
  }, [subTab]);

  const handleSubChange = (id) => {
    setCurrentView(id);
    onNavigate?.(id);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [itRes, mvRes, vnRes, pcRes] = await Promise.allSettled([
        fetchFinanceEndpoint("inventory/items"),
        fetchFinanceEndpoint("inventory/movements"),
        fetchFinanceEndpoint("inventory/vendors"),
        fetchFinanceEndpoint("inventory/purchases")
      ]);

      if (itRes.status === "fulfilled" && Array.isArray(itRes.value?.data)) {
        setItems(itRes.value.data);
      }
      if (mvRes.status === "fulfilled" && Array.isArray(mvRes.value?.data)) {
        setMovements(mvRes.value.data);
      }
      if (vnRes.status === "fulfilled" && Array.isArray(vnRes.value?.data)) {
        setVendors(vnRes.value.data);
      }
      if (pcRes.status === "fulfilled" && Array.isArray(pcRes.value?.data)) {
        setPurchases(pcRes.value.data);
      }
    } catch (e) {
      console.error("Inventory data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Save Handlers
  const handleSaveItem = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("inventory/items", itemForm);
      onShowToast?.("Inventory item registered in database successfully!", "success");
      setShowItemModal(false);
      setItemForm({ item_name: "", item_code: "", category: "IT Equipment", unit: "Pcs", unit_price: "", reorder_level: "5" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save inventory item.", "error");
    }
  };

  const handleSaveMovement = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("inventory/movements", movementForm);
      onShowToast?.(`Stock ${movementForm.movement_type} movement logged successfully!`, "success");
      setShowMovementModal(false);
      setMovementForm({ item_name: "", movement_type: "Inward", quantity: "1", location: "Main Warehouse", date: new Date().toISOString().split("T")[0], remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to log movement.", "error");
    }
  };

  const handleSaveTransfer = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("inventory/movements", {
        ...transferForm,
        movement_type: "Transfer"
      });
      onShowToast?.("Stock transfer executed successfully!", "success");
      setShowTransferModal(false);
      setTransferForm({ item_name: "", quantity: "1", from_location: "Main Warehouse", to_location: "Branch Office", date: new Date().toISOString().split("T")[0], remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to execute transfer.", "error");
    }
  };

  const handleSaveVendor = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("inventory/vendors", vendorForm);
      onShowToast?.("Vendor added to database successfully!", "success");
      setShowVendorModal(false);
      setVendorForm({ vendor_name: "", vendor_code: "", contact_person: "", phone: "", email: "", category: "Hardware", address: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to add vendor.", "error");
    }
  };

  const handleSavePurchase = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("inventory/purchases", purchaseForm);
      onShowToast?.("Purchase order recorded in database successfully!", "success");
      setShowPurchaseModal(false);
      setPurchaseForm({ po_number: `PO-${Date.now().toString().slice(-6)}`, vendor_name: "", items_count: "1", total_amount: "", order_date: new Date().toISOString().split("T")[0], status: "Received", payment_status: "Paid" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to record purchase.", "error");
    }
  };

  // Filtered Lists
  const stockInOutList = useMemo(() => {
    return movements.filter(m => (m.movement_type || "").toLowerCase() !== "transfer");
  }, [movements]);

  const stockTransferList = useMemo(() => {
    return movements.filter(m => (m.movement_type || "").toLowerCase() === "transfer");
  }, [movements]);

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return items;
    return items.filter(it =>
      String(it.item_name || it.name || "").toLowerCase().includes(q) ||
      String(it.item_code || it.code || "").toLowerCase().includes(q) ||
      String(it.category || "").toLowerCase().includes(q)
    );
  }, [items, search]);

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
      id: "items",
      title: "Items",
      subtitle: "Stock SKU registry",
      icon: CubeIcon,
      count: items.length
    },
    {
      id: "stock-in-out",
      title: "Stock In/Out",
      subtitle: "Inward & outward log",
      icon: ArchiveBoxIcon,
      count: stockInOutList.length
    },
    {
      id: "stock-transfer",
      title: "Stock Transfer",
      subtitle: "Inter-location transfers",
      icon: ArrowsRightLeftIcon,
      count: stockTransferList.length
    },
    {
      id: "vendors",
      title: "Vendors",
      subtitle: "Supplier contacts ledger",
      icon: TruckIcon,
      count: vendors.length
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
              05 INVENTORY SUITE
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
              Inventory & Supply Chain
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live stock SKU master, inward/outward tracking, inter-branch transfers, and vendor purchases.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "items" && (
              <button
                onClick={() => setShowItemModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Inventory Item
              </button>
            )}
            {currentView === "stock-in-out" && (
              <button
                onClick={() => setShowMovementModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Log Inward/Outward
              </button>
            )}
            {currentView === "stock-transfer" && (
              <button
                onClick={() => setShowTransferModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Inter-Branch Transfer
              </button>
            )}
            {currentView === "vendors" && (
              <button
                onClick={() => setShowVendorModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Vendor
              </button>
            )}
            {currentView === "purchase" && (
              <button
                onClick={() => setShowPurchaseModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + New Purchase Order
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
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock SKUs</span>
            <div className="text-lg font-black text-slate-900 mt-0.5 leading-tight">{items.length}</div>
            <div className="text-[11px] text-blue-600 font-bold">Catalog items tracked</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock Movements</span>
            <div className="text-lg font-black text-emerald-600 mt-0.5 leading-tight">{movements.length}</div>
            <div className="text-[11px] text-emerald-600 font-semibold">In/Out & transfers</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Registered Vendors</span>
            <div className="text-lg font-black text-purple-600 mt-0.5 leading-tight">{vendors.length}</div>
            <div className="text-[11px] text-purple-600 font-semibold">Active suppliers</div>
          </div>
          <div className="bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-sm">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total PO Spend</span>
            <div className="text-lg font-black text-slate-900 mt-0.5 leading-tight">
              ₹{purchases.reduce((s, p) => s + (parseFloat(p.total_amount) || 0), 0).toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-500 font-semibold">{purchases.length} purchase orders</div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* SUBVIEW 1: ITEMS */}
        {/* ============================================================== */}
        {currentView === "items" && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="relative flex-1 max-w-sm">
                <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search inventory items by name, code..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <button
                onClick={() => exportCSV(filteredItems, "Inventory_Items")}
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
                    <th className="py-2 px-3">Item Name</th>
                    <th className="py-2 px-3">Code / SKU</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Unit</th>
                    <th className="py-2 px-3">Unit Price</th>
                    <th className="py-2 px-3">Reorder Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">No inventory items found in database.</td>
                    </tr>
                  ) : (
                    filteredItems.map((it) => (
                      <tr key={it.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-bold text-slate-900">{it.item_name || it.name}</td>
                        <td className="py-2 px-3 font-mono text-slate-600">{it.item_code || it.code || "—"}</td>
                        <td className="py-2 px-3 text-slate-600">{it.category || "General"}</td>
                        <td className="py-2 px-3 text-slate-600">{it.unit || "Pcs"}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">₹{parseFloat(it.unit_price || 0).toLocaleString()}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Min {it.reorder_level || 5}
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
        {/* SUBVIEW 2: STOCK IN / OUT */}
        {/* ============================================================== */}
        {currentView === "stock-in-out" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Inward & Outward Movements</h3>
              <button
                onClick={() => setShowMovementModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Log Movement
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Item Name</th>
                    <th className="py-2 px-3">Movement Type</th>
                    <th className="py-2 px-3">Quantity</th>
                    <th className="py-2 px-3">Location</th>
                    <th className="py-2 px-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {stockInOutList.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">No stock in/out movements logged.</td>
                    </tr>
                  ) : (
                    stockInOutList.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 text-slate-500">{m.date}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{m.item_name}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            (m.movement_type || "").toLowerCase() === "inward"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}>
                            {m.movement_type}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">{m.quantity}</td>
                        <td className="py-2 px-3 text-slate-600">{m.location || m.to_location || "Main Warehouse"}</td>
                        <td className="py-2 px-3 text-slate-500">{m.remarks || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 3: STOCK TRANSFER */}
        {/* ============================================================== */}
        {currentView === "stock-transfer" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Inter-Location Stock Transfers</h3>
              <button
                onClick={() => setShowTransferModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + New Transfer
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Item Name</th>
                    <th className="py-2 px-3">Quantity</th>
                    <th className="py-2 px-3">From Location</th>
                    <th className="py-2 px-3">To Location</th>
                    <th className="py-2 px-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {stockTransferList.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">No inter-location transfers recorded.</td>
                    </tr>
                  ) : (
                    stockTransferList.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 text-slate-500">{t.date}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{t.item_name}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{t.quantity}</td>
                        <td className="py-2 px-3 text-slate-600">{t.from_location}</td>
                        <td className="py-2 px-3 text-slate-600 font-semibold">{t.to_location}</td>
                        <td className="py-2 px-3 text-slate-500">{t.remarks || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* SUBVIEW 4: VENDORS */}
        {/* ============================================================== */}
        {currentView === "vendors" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Registered Vendors & Suppliers</h3>
              <button
                onClick={() => setShowVendorModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Add Vendor
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">Vendor Name</th>
                    <th className="py-2 px-3">Code</th>
                    <th className="py-2 px-3">Contact Person</th>
                    <th className="py-2 px-3">Phone</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {vendors.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-400">No vendors registered in database.</td>
                    </tr>
                  ) : (
                    vendors.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-bold text-slate-900">{v.vendor_name}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{v.vendor_code || "—"}</td>
                        <td className="py-2 px-3 text-slate-700">{v.contact_person || "—"}</td>
                        <td className="py-2 px-3 text-slate-600">{v.phone || "—"}</td>
                        <td className="py-2 px-3 text-slate-600">{v.category || "General"}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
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
        {/* SUBVIEW 5: PURCHASE */}
        {/* ============================================================== */}
        {currentView === "purchase" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Purchase Orders & Invoices</h3>
              <button
                onClick={() => setShowPurchaseModal(true)}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + New Purchase Order
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold border-b border-slate-100">
                  <tr>
                    <th className="py-2 px-3">PO Number</th>
                    <th className="py-2 px-3">Vendor</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Items</th>
                    <th className="py-2 px-3">Total Amount</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {purchases.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="p-8 text-center text-slate-400">No purchase records found in database.</td>
                    </tr>
                  ) : (
                    purchases.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60 transition">
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{p.po_number}</td>
                        <td className="py-2 px-3 font-semibold text-slate-800">{p.vendor_name}</td>
                        <td className="py-2 px-3 text-slate-500">{p.order_date}</td>
                        <td className="py-2 px-3 text-slate-700">{p.items_count}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">₹{parseFloat(p.total_amount || 0).toLocaleString()}</td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {p.status || "Received"}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            {p.payment_status || "Paid"}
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

      {/* ============================================================== */}
      {/* MODAL 1: ADD INVENTORY ITEM */}
      {/* ============================================================== */}
      {showItemModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Inventory SKU</h3>
              <button onClick={() => setShowItemModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveItem} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item / Product Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dell Latitude 3420 Laptop"
                  value={itemForm.item_name}
                  onChange={(e) => setItemForm({ ...itemForm, item_name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">SKU / Code</label>
                  <input
                    type="text"
                    placeholder="e.g. SKU-DELL-342"
                    value={itemForm.item_code}
                    onChange={(e) => setItemForm({ ...itemForm, item_code: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={itemForm.category}
                    onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="IT Equipment">IT Equipment</option>
                    <option value="Office Stationery">Office Stationery</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Consumables">Consumables</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={itemForm.unit}
                    onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit Price (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 45000"
                    value={itemForm.unit_price}
                    onChange={(e) => setItemForm({ ...itemForm, unit_price: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reorder Level</label>
                  <input
                    type="number"
                    value={itemForm.reorder_level}
                    onChange={(e) => setItemForm({ ...itemForm, reorder_level: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowItemModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Register Item</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: LOG MOVEMENT */}
      {/* ============================================================== */}
      {showMovementModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Log Inward / Outward Movement</h3>
              <button onClick={() => setShowMovementModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveMovement} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Wireless Mouse"
                  value={movementForm.item_name}
                  onChange={(e) => setMovementForm({ ...movementForm, item_name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Movement Type</label>
                  <select
                    value={movementForm.movement_type}
                    onChange={(e) => setMovementForm({ ...movementForm, movement_type: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="Inward">Inward (Stock Received)</option>
                    <option value="Outward">Outward (Stock Dispatched)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantity</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={movementForm.quantity}
                    onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Location / Warehouse</label>
                  <input
                    type="text"
                    value={movementForm.location}
                    onChange={(e) => setMovementForm({ ...movementForm, location: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={movementForm.date}
                    onChange={(e) => setMovementForm({ ...movementForm, date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                <textarea
                  rows="2"
                  value={movementForm.remarks}
                  onChange={(e) => setMovementForm({ ...movementForm, remarks: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowMovementModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Log Movement</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: STOCK TRANSFER */}
      {/* ============================================================== */}
      {showTransferModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Inter-Branch Stock Transfer</h3>
              <button onClick={() => setShowTransferModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveTransfer} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Item Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ergonomic Office Chair"
                  value={transferForm.item_name}
                  onChange={(e) => setTransferForm({ ...transferForm, item_name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Transfer Quantity</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={transferForm.quantity}
                    onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={transferForm.date}
                    onChange={(e) => setTransferForm({ ...transferForm, date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">From Location</label>
                  <input
                    type="text"
                    required
                    value={transferForm.from_location}
                    onChange={(e) => setTransferForm({ ...transferForm, from_location: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">To Location / Branch</label>
                  <input
                    type="text"
                    required
                    value={transferForm.to_location}
                    onChange={(e) => setTransferForm({ ...transferForm, to_location: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowTransferModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Execute Transfer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: ADD VENDOR */}
      {/* ============================================================== */}
      {showVendorModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Supplier / Vendor</h3>
              <button onClick={() => setShowVendorModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveVendor} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vendor Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Infotech Solutions Pvt Ltd"
                  value={vendorForm.vendor_name}
                  onChange={(e) => setVendorForm({ ...vendorForm, vendor_name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vendor Code</label>
                  <input
                    type="text"
                    placeholder="e.g. VND-APEX"
                    value={vendorForm.vendor_code}
                    onChange={(e) => setVendorForm({ ...vendorForm, vendor_code: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Anand Mehta"
                    value={vendorForm.contact_person}
                    onChange={(e) => setVendorForm({ ...vendorForm, contact_person: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    placeholder="e.g. +91 98201 12345"
                    value={vendorForm.phone}
                    onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={vendorForm.category}
                    onChange={(e) => setVendorForm({ ...vendorForm, category: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowVendorModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Register Vendor</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: NEW PURCHASE ORDER */}
      {/* ============================================================== */}
      {showPurchaseModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">New Purchase Order</h3>
              <button onClick={() => setShowPurchaseModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSavePurchase} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PO Number</label>
                  <input
                    type="text"
                    required
                    value={purchaseForm.po_number}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, po_number: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vendor Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Apex Infotech"
                    value={purchaseForm.vendor_name}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, vendor_name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Total Items Count</label>
                  <input
                    type="number"
                    min="1"
                    value={purchaseForm.items_count}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, items_count: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Total Bill Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="e.g. 78000"
                    value={purchaseForm.total_amount}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, total_amount: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Order Date</label>
                  <input
                    type="date"
                    required
                    value={purchaseForm.order_date}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, order_date: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Status</label>
                  <select
                    value={purchaseForm.payment_status}
                    onChange={(e) => setPurchaseForm({ ...purchaseForm, payment_status: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending Payment</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowPurchaseModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Save Purchase</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
