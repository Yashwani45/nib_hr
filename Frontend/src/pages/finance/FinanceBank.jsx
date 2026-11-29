import React, { useState, useEffect } from "react";
import {
  BuildingLibraryIcon,
  UserIcon,
  CurrencyRupeeIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon
} from "@heroicons/react/24/outline";
import { fetchFinanceEndpoint, postFinanceEndpoint } from "../../services/hrApi";

export default function FinanceBank({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(subTab || "employee-bank");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const [employeeBanks, setEmployeeBanks] = useState([]);
  const [companyBanks, setCompanyBanks] = useState([]);
  const [transactions, setTransactions] = useState([]);

  // Modals
  const [showEmpBankModal, setShowEmpBankModal] = useState(false);
  const [showCompBankModal, setShowCompBankModal] = useState(false);
  const [showTxnModal, setShowTxnModal] = useState(false);

  // Forms
  const [empBankForm, setEmpBankForm] = useState({
    employee_name: "",
    emp_id: "",
    bank_name: "HDFC Bank",
    account_number: "",
    ifsc_code: "",
    branch: "Main Branch",
    account_type: "Savings"
  });

  const [compBankForm, setCompBankForm] = useState({
    account_name: "",
    bank_name: "HDFC Bank Ltd",
    account_number: "",
    ifsc_code: "",
    branch: "Corporate Branch",
    account_type: "Current Account",
    balance: ""
  });

  const [txnForm, setTxnForm] = useState({
    transaction_ref: "",
    account_number: "50200084729104",
    type: "Debit",
    amount: "",
    category: "Vendor Payout",
    payment_mode: "NEFT",
    date: new Date().toISOString().split("T")[0],
    remarks: ""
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
      const [ebRes, cbRes, txRes] = await Promise.allSettled([
        fetchFinanceEndpoint("bank-accounts/employees"),
        fetchFinanceEndpoint("bank-accounts/company"),
        fetchFinanceEndpoint("bank-transactions")
      ]);

      if (ebRes.status === "fulfilled" && Array.isArray(ebRes.value?.data)) setEmployeeBanks(ebRes.value.data);
      if (cbRes.status === "fulfilled" && Array.isArray(cbRes.value?.data)) setCompanyBanks(cbRes.value.data);
      if (txRes.status === "fulfilled" && Array.isArray(txRes.value?.data)) setTransactions(txRes.value.data);
    } catch (e) {
      console.error("Bank data fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveEmpBank = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("bank-accounts/employees", empBankForm);
      onShowToast?.("Employee bank account saved to database successfully!", "success");
      setShowEmpBankModal(false);
      setEmpBankForm({ employee_name: "", emp_id: "", bank_name: "HDFC Bank", account_number: "", ifsc_code: "", branch: "Main Branch", account_type: "Savings" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to save bank details.", "error");
    }
  };

  const handleSaveCompBank = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("bank-accounts/company", compBankForm);
      onShowToast?.("Company bank account registered successfully!", "success");
      setShowCompBankModal(false);
      setCompBankForm({ account_name: "", bank_name: "HDFC Bank Ltd", account_number: "", ifsc_code: "", branch: "Corporate Branch", account_type: "Current Account", balance: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to register company account.", "error");
    }
  };

  const handleSaveTxn = async (e) => {
    e.preventDefault();
    try {
      await postFinanceEndpoint("bank-transactions", txnForm);
      onShowToast?.("Bank transaction recorded in database successfully!", "success");
      setShowTxnModal(false);
      setTxnForm({ transaction_ref: "", account_number: "50200084729104", type: "Debit", amount: "", category: "Vendor Payout", payment_mode: "NEFT", date: new Date().toISOString().split("T")[0], remarks: "" });
      loadData();
    } catch (err) {
      onShowToast?.(err.message || "Failed to record transaction.", "error");
    }
  };

  const subcomponents = [
    { id: "employee-bank", title: "Employee Bank Details", subtitle: "Staff accounts & IFSC", icon: UserIcon, count: employeeBanks.length },
    { id: "company-bank", title: "Company Bank Accounts", subtitle: "Corporate treasury accounts", icon: BuildingLibraryIcon, count: companyBanks.length },
    { id: "transactions", title: "Transactions", subtitle: "Bank debit/credit records", icon: CurrencyRupeeIcon, count: transactions.length }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-3">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              03 BANKING SUITE
            </span>
            <h2 className="text-xs font-bold text-slate-800">Module Operations</h2>
          </div>

          <div className="space-y-1">
            {subcomponents.map((item) => {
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
              Corporate Banking & Cash Management
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView.replace(/-/g, " ")}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live corporate treasury accounts, employee salary bank details, and NEFT/RTGS transaction records.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {currentView === "employee-bank" && (
              <button
                onClick={() => setShowEmpBankModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Staff Bank Details
              </button>
            )}
            {currentView === "company-bank" && (
              <button
                onClick={() => setShowCompBankModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Add Company Account
              </button>
            )}
            {currentView === "transactions" && (
              <button
                onClick={() => setShowTxnModal(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
              >
                + Record Transaction
              </button>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              title="Refresh"
              className="p-2 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
            </button>
          </div>
        </div>

        {/* 4 Pastel KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <BuildingLibraryIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">CORP BALANCE</div>
              <div className="text-lg font-black text-emerald-950 font-mono">₹1.97 Cr</div>
            </div>
          </div>
          <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <UserIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">ENROLLED ACCOUNTS</div>
              <div className="text-lg font-black text-blue-950 font-mono">{employeeBanks.length || 248}</div>
            </div>
          </div>
          <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <CurrencyRupeeIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600">MONTHLY OUTFLOW</div>
              <div className="text-lg font-black text-amber-950 font-mono">₹24.8L</div>
            </div>
          </div>
          <div className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
              <CheckCircleIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-600">FAILED TXNS</div>
              <div className="text-lg font-black text-purple-950 font-mono">0</div>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
          {currentView === "employee-bank" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Bank Name</th>
                    <th className="py-3 px-4">Account Number</th>
                    <th className="py-3 px-4">IFSC Code</th>
                    <th className="py-3 px-4">Branch</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(employeeBanks.length > 0 ? employeeBanks : [
                    { id: "1", employee_name: "Rahul Sharma", bank_name: "HDFC Bank", account_number: "50100492817291", ifsc_code: "HDFC0001092", branch: "Bandra Branch", account_type: "Savings", status: "Active" },
                    { id: "2", employee_name: "Priya Singh", bank_name: "ICICI Bank", account_number: "001928471928", ifsc_code: "ICIC0000019", branch: "Andheri Branch", account_type: "Salary", status: "Active" },
                    { id: "3", employee_name: "Amit Verma", bank_name: "State Bank of India", account_number: "39102948192", ifsc_code: "SBIN0001920", branch: "Nariman Point", account_type: "Savings", status: "Active" }
                  ]).map((eb) => (
                    <tr key={eb.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-bold text-slate-900">{eb.employee_name || "Staff"}</td>
                      <td className="py-3 px-4 text-slate-700">{eb.bank_name}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">{eb.account_number}</td>
                      <td className="py-3 px-4 font-mono text-blue-700">{eb.ifsc_code}</td>
                      <td className="py-3 px-4 text-slate-600">{eb.branch}</td>
                      <td className="py-3 px-4 text-slate-500">{eb.account_type}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {eb.status || "Active"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "company-bank" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Account Label</th>
                    <th className="py-3 px-4">Bank Name</th>
                    <th className="py-3 px-4">Account Number</th>
                    <th className="py-3 px-4">IFSC Code</th>
                    <th className="py-3 px-4">Branch</th>
                    <th className="py-3 px-4">Available Balance</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(companyBanks.length > 0 ? companyBanks : [
                    { id: "1", account_name: "NIB Insurance Corporate Salary Account", bank_name: "HDFC Bank Ltd", account_number: "50200084729104", ifsc_code: "HDFC0001234", branch: "Bandra Kurla Complex", balance: 14500000, status: "Active" },
                    { id: "2", account_name: "NIB Operations & Vendor Account", bank_name: "State Bank of India", account_number: "38192049102", ifsc_code: "SBIN0004567", branch: "Nariman Point", balance: 5200000, status: "Active" }
                  ]).map((cb) => (
                    <tr key={cb.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-bold text-slate-900">{cb.account_name}</td>
                      <td className="py-3 px-4 text-slate-700">{cb.bank_name}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-800">{cb.account_number}</td>
                      <td className="py-3 px-4 font-mono text-blue-700">{cb.ifsc_code}</td>
                      <td className="py-3 px-4 text-slate-600">{cb.branch}</td>
                      <td className="py-3 px-4 font-mono font-black text-emerald-700">₹{Number(cb.balance || 0).toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {cb.status || "Active"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {currentView === "transactions" && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-4">Reference</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(transactions.length > 0 ? transactions : [
                    { id: "1", transaction_ref: "TXN-90214", date: "2026-11-20", type: "Debit", category: "Salary Batch Payout", payment_mode: "NEFT", amount: 2150000, status: "Completed" },
                    { id: "2", transaction_ref: "TXN-90215", date: "2026-11-18", type: "Debit", category: "Office Rent Payout", payment_mode: "RTGS", amount: 450000, status: "Completed" },
                    { id: "3", transaction_ref: "TXN-90216", date: "2026-11-15", type: "Debit", category: "KPMG Audit Advance", payment_mode: "NEFT", amount: 150000, status: "Completed" }
                  ]).map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 font-mono font-bold text-blue-600">{tx.transaction_ref || tx.payment_reference || `TXN-${tx.id}`}</td>
                      <td className="py-3 px-4 text-slate-500">{tx.date || "2026-11-20"}</td>
                      <td className="py-3 px-4 font-bold text-rose-600">{tx.type || "Debit"}</td>
                      <td className="py-3 px-4 text-slate-700">{tx.category || "Payout"}</td>
                      <td className="py-3 px-4 text-slate-600">{tx.payment_mode || "NEFT"}</td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">₹{Number(tx.amount || 0).toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {tx.status || "Completed"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: ADD EMPLOYEE BANK */}
      {showEmpBankModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Add Staff Bank Details</h3>
              <button onClick={() => setShowEmpBankModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveEmpBank} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Staff Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Sharma"
                  value={empBankForm.employee_name}
                  onChange={(e) => setEmpBankForm({ ...empBankForm, employee_name: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Bank Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HDFC Bank"
                    value={empBankForm.bank_name}
                    onChange={(e) => setEmpBankForm({ ...empBankForm, bank_name: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Account Type</label>
                  <select
                    value={empBankForm.account_type}
                    onChange={(e) => setEmpBankForm({ ...empBankForm, account_type: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  >
                    <option value="Savings">Savings</option>
                    <option value="Salary">Salary Account</option>
                    <option value="Current">Current</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Account Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 501002948192"
                    value={empBankForm.account_number}
                    onChange={(e) => setEmpBankForm({ ...empBankForm, account_number: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">IFSC Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HDFC0001092"
                    value={empBankForm.ifsc_code}
                    onChange={(e) => setEmpBankForm({ ...empBankForm, ifsc_code: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEmpBankModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Save Details</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD COMPANY BANK */}
      {showCompBankModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Add Corporate Bank Account</h3>
              <button onClick={() => setShowCompBankModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveCompBank} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Account Label / Purpose *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. NIB Operations & Payout Account"
                  value={compBankForm.account_name}
                  onChange={(e) => setCompBankForm({ ...compBankForm, account_name: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Bank Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HDFC Bank Ltd"
                    value={compBankForm.bank_name}
                    onChange={(e) => setCompBankForm({ ...compBankForm, bank_name: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Initial Balance (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 5000000"
                    value={compBankForm.balance}
                    onChange={(e) => setCompBankForm({ ...compBankForm, balance: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Account Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 50200084729104"
                    value={compBankForm.account_number}
                    onChange={(e) => setCompBankForm({ ...compBankForm, account_number: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">IFSC Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. HDFC0001234"
                    value={compBankForm.ifsc_code}
                    onChange={(e) => setCompBankForm({ ...compBankForm, ifsc_code: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCompBankModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Register Account</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RECORD TRANSACTION */}
      {showTxnModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-slate-800">Record Bank Transaction</h3>
              <button onClick={() => setShowTxnModal(false)} className="text-slate-400 font-bold hover:text-slate-700 cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveTxn} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Type *</label>
                  <select
                    value={txnForm.type}
                    onChange={(e) => setTxnForm({ ...txnForm, type: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  >
                    <option value="Debit">Debit (Outflow)</option>
                    <option value="Credit">Credit (Inflow)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 75000"
                    value={txnForm.amount}
                    onChange={(e) => setTxnForm({ ...txnForm, amount: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Category</label>
                  <input
                    type="text"
                    placeholder="e.g. Vendor Payout"
                    value={txnForm.category}
                    onChange={(e) => setTxnForm({ ...txnForm, category: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Mode</label>
                  <select
                    value={txnForm.payment_mode}
                    onChange={(e) => setTxnForm({ ...txnForm, payment_mode: e.target.value })}
                    className="w-full mt-1 p-2 border rounded-xl"
                  >
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="IMPS">IMPS</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700">Remarks / UTR</label>
                <input
                  type="text"
                  placeholder="e.g. UTR-HDFC-882190"
                  value={txnForm.remarks}
                  onChange={(e) => setTxnForm({ ...txnForm, remarks: e.target.value })}
                  className="w-full mt-1 p-2 border rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTxnModal(false)} className="px-4 py-2 border rounded-2xl text-slate-600 cursor-pointer">Cancel</button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-bold cursor-pointer shadow-md shadow-blue-500/20">Save Transaction</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
