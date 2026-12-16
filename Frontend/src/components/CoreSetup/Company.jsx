import React, { useState, useEffect, useMemo } from "react";
import {
  BuildingOffice2Icon,
  BuildingOfficeIcon,
  PencilSquareIcon,
  GlobeAltIcon,
  EnvelopeIcon,
  PhoneIcon,
  MapPinIcon,
  IdentificationIcon,
  DocumentCheckIcon,
  CalendarDaysIcon,
  CurrencyRupeeIcon,
  ShieldCheckIcon,
  CheckBadgeIcon,
  PlusIcon,
  TrashIcon,
  ServerStackIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  SparklesIcon,
  XMarkIcon,
  UsersIcon,
  UserGroupIcon,
  BriefcaseIcon,
  ArrowRightIcon,
  ClockIcon,
  LockClosedIcon,
  DocumentTextIcon,
  PhotoIcon,
  HomeIcon,
  ClipboardDocumentIcon,
  ClipboardDocumentCheckIcon,
  CodeBracketIcon,
  Cog6ToothIcon,
  ArrowUpTrayIcon,
  UserIcon,
  MapIcon
} from "@heroicons/react/24/outline";
import { useAuth } from "../../auth/AuthProvider";
import { invalidateTableCache } from "../../services/hrApi";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000";

const Company = ({ records = [], onOpenEdit, openCreateTrigger, dbData = {} }) => {
  const { fetchWithAuth, user } = useAuth();

  // Profile data from backend
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  // Edit Profile Modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    logo: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    email: "",
    website: "",
    description: "",
    contact_person: ""
  });
  const [logoPreview, setLogoPreview] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  // Request Modification Modal (for SuperAdmin restricted fields)
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [requestFormData, setRequestFormData] = useState({
    field_name: "Company Name",
    current_value: "",
    requested_value: "",
    reason: ""
  });
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestError, setRequestError] = useState("");

  // Fetch full company profile from backend
  const loadProfile = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);

    try {
      const res = await fetchWithAuth(`${API_BASE}/api/core/company/profile`);
      const data = await res.json();
      if (res.ok && data.success && data.data) {
        setProfile(data.data);
      } else {
        // Fallback default structure from active tenant context
        const activeName = localStorage.getItem("selected_company_name") || user?.companyName || "Company";
        const activeCode = localStorage.getItem("selected_company_code") || user?.companyCode || "";
        const activeDb = localStorage.getItem("selected_tenant_db") || "";
        setProfile({
          companyName: activeName,
          companyCode: activeCode,
          regNumber: "",
          cinNumber: "",
          tenantDb: activeDb,
          subscriptionPlan: "Enterprise Multi-Branch License",
          status: "Active",
          logo: "",
          address1: "",
          city: "",
          state: "",
          pincode: "",
          country: "India",
          phone: "",
          email: user?.email || "",
          website: "",
          description: "",
          contact_person: user?.name || user?.employeeName || "Admin",
          gstNumber: "",
          panNumber: "",
          tanNumber: "",
          financialYear: "2026-2027",
          updated_by: "Admin",
          updated_at: new Date().toISOString(),
          restrictedFields: ["companyName", "companyCode", "regNumber", "cinNumber", "tenantDb", "subscriptionPlan"],
          editableFields: ["logo", "address1", "address2", "state", "city", "pincode", "phone", "email", "website", "description", "contact_person"],
          modificationRequests: []
        });
      }
    } catch (err) {
      console.warn("Could not load company profile:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const showToast = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 4000);
  };

  // Open Edit Profile Modal
  const handleOpenEdit = () => {
    if (!profile) return;
    setEditFormData({
      logo: profile.logo || "",
      address1: profile.address1 || "",
      address2: profile.address2 || "",
      city: profile.city || "",
      state: profile.state || "",
      pincode: profile.pincode || "",
      phone: profile.phone || "",
      email: profile.email || "",
      website: profile.website || "",
      description: profile.description || "",
      contact_person: profile.contact_person || ""
    });
    setLogoPreview(profile.logo || "");
    setEditError("");
    setIsEditModalOpen(true);
  };

  // Handle Logo Upload Preview
  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setEditError("Logo file size must be less than 2MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setLogoPreview(reader.result);
        setEditFormData(prev => ({ ...prev, logo: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Submit Edit Profile Form
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setEditError("");

    // Validate email
    if (editFormData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editFormData.email.trim())) {
      setEditError("Please provide a valid official email address.");
      return;
    }

    // Validate phone (7 to 15 digits)
    if (editFormData.phone) {
      const cleanPhone = editFormData.phone.replace(/[\s\-\(\)\+]/g, "");
      if (!/^\d{7,15}$/.test(cleanPhone)) {
        setEditError("Please provide a valid phone number (7 to 15 digits).");
        return;
      }
    }

    // Validate pincode
    if (editFormData.pincode && editFormData.pincode.trim().length < 3) {
      setEditError("Please provide a valid pincode.");
      return;
    }

    setEditLoading(true);
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/core/company/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editFormData)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Company profile updated successfully!");
        setIsEditModalOpen(false);
        invalidateTableCache();
        loadProfile(true);
      } else {
        throw new Error(data.message || data.error || "Failed to update profile.");
      }
    } catch (err) {
      setEditError(err.message || "Error updating company profile.");
    } finally {
      setEditLoading(false);
    }
  };

  // Open Request Modification Modal for a specific restricted field
  const handleOpenRequestModification = (fieldName = "Company Name") => {
    let currentVal = "";
    if (fieldName === "Company Name") currentVal = profile?.companyName || "";
    else if (fieldName === "Company Code") currentVal = profile?.companyCode || "";
    else if (fieldName === "Registration / Legal Identity") currentVal = profile?.regNumber || "";
    else if (fieldName === "CIN Number") currentVal = profile?.cinNumber || "";
    else if (fieldName === "Tenant Database") currentVal = profile?.tenantDb || "";
    else if (fieldName === "Subscription Plan") currentVal = profile?.subscriptionPlan || "";

    setRequestFormData({
      field_name: fieldName,
      current_value: currentVal,
      requested_value: "",
      reason: ""
    });
    setRequestError("");
    setIsRequestModalOpen(true);
  };

  // Submit Modification Request to SuperAdmin
  const handleSubmitModificationRequest = async (e) => {
    e.preventDefault();
    setRequestError("");

    if (!requestFormData.requested_value.trim()) {
      setRequestError("Please enter the requested new value.");
      return;
    }

    if (!requestFormData.reason.trim()) {
      setRequestError("Please provide a detailed business justification/reason.");
      return;
    }

    setRequestLoading(true);
    try {
      const res = await fetchWithAuth(`${API_BASE}/api/core/company/modification-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestFormData)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Modification request submitted to SuperAdmin successfully!");
        setIsRequestModalOpen(false);
        loadProfile(true);
      } else {
        throw new Error(data.message || data.error || "Failed to submit request.");
      }
    } catch (err) {
      setRequestError(err.message || "Failed to submit modification request.");
    } finally {
      setRequestLoading(false);
    }
  };

  const [copiedCode, setCopiedCode] = useState(false);
  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const branchesCount = useMemo(() => {
    const list = dbData["Branch"] || dbData["branch"] || dbData["branches"] || [];
    return list.length;
  }, [dbData]);

  const departmentsCount = useMemo(() => {
    const list = dbData["Department"] || dbData["department"] || dbData["departments"] || [];
    return list.length;
  }, [dbData]);

  const employeesCount = useMemo(() => {
    const list = dbData["Employee List"] || dbData["employees"] || dbData["Employee"] || [];
    return list.length;
  }, [dbData]);

  const currentComp = profile || {};
  const modRequests = currentComp.modificationRequests || [];
  const displayCompanyCode = currentComp.companyCode || localStorage.getItem("selected_company_code") || "--";

  return (
    <div className="smarthr-page-layout space-y-4 max-w-7xl mx-auto font-sans animate-fade-in">
      {/* Toast Notification */}
      {toast.show && (
        <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-lg transition animate-fade-in ${
          toast.type === "success" 
            ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
            : "bg-rose-50 border-rose-200 text-rose-800"
        }`}>
          <div className="flex items-center gap-2.5">
            {toast.type === "success" ? <CheckCircleIcon className="w-5 h-5 text-emerald-600" /> : <ExclamationTriangleIcon className="w-5 h-5 text-rose-600" />}
            <span>{toast.message}</span>
          </div>
          <button onClick={() => setToast({ show: false, message: "", type: "success" })} className="text-slate-400 hover:text-slate-600">✕</button>
        </div>
      )}

      {/* TOP HEADER: Breadcrumbs, Title, Top Action Buttons */}
      <div className="smarthr-card bg-white p-5 border border-[#EDEDED] rounded-[5px] shadow-sm space-y-3">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
          <HomeIcon className="w-3.5 h-3.5 text-blue-600 cursor-pointer hover:text-blue-700 transition" />
          <span className="text-slate-300">›</span>
          <span className="text-slate-500 font-semibold cursor-pointer hover:text-slate-700 transition">Organization Setup</span>
          <span className="text-slate-300">›</span>
          <span className="text-slate-800 font-bold">Company Profile</span>
        </div>

        {/* Title & Actions Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#202C4B] tracking-tight">
              Company Profile
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              View and manage your company information and organization details.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenEdit}
              className="px-4 py-2 bg-white hover:bg-[#F8F9FA] text-slate-700 border border-[#EDEDED] rounded-[5px] text-xs font-bold transition flex items-center gap-2 shadow-2xs cursor-pointer"
            >
              <PencilSquareIcon className="w-3.5 h-3.5 text-slate-500 stroke-[2]" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenRequestModification("Company Name")}
              className="px-4 py-2 bg-[#F26522] hover:bg-[#E05615] text-white rounded-[5px] text-xs font-bold transition flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <ArrowPathIcon className="w-3.5 h-3.5 text-white stroke-[2.2]" />
              <span>Request Modification</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. HERO BANNER: Sleek dark navy card with logo, details, and glass building */}
      <div className="company-dark-banner relative bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-[5px] overflow-hidden shadow-sm border border-slate-800 flex flex-col md:flex-row items-stretch min-h-[170px]">
        {/* Left Info Section */}
        <div className="p-6 sm:p-7 flex-1 flex flex-col sm:flex-row items-start sm:items-center gap-5 z-10">
          {/* Logo Badge */}
          <div className="w-20 h-20 rounded-[5px] bg-[#F26522] shadow-lg shadow-[#F26522]/20 shrink-0 flex items-center justify-center overflow-hidden border border-[#F26522]">
            {currentComp.logo ? (
              <img src={currentComp.logo} alt="Company Logo" className="w-full h-full object-cover rounded-[5px]" />
            ) : (
              <span className="text-3xl font-black text-white tracking-wider">
                {currentComp.companyName ? currentComp.companyName.slice(0, 2).toUpperCase() : "NI"}
              </span>
            )}
          </div>

          {/* Details */}
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {currentComp.companyName || "NIB Insurance"}
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>{currentComp.status || "Active"}</span>
              </span>
            </div>

            <p className="text-xs text-slate-300/90 font-medium max-w-xl leading-relaxed">
              {currentComp.description || "Leading enterprise insurance and multi-branch financial services organization."}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-300/80 pt-1">
              <span className="flex items-center gap-1.5">
                <EnvelopeIcon className="w-3.5 h-3.5 text-blue-400" />
                <span>{currentComp.email || "--"}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <PhoneIcon className="w-3.5 h-3.5 text-blue-400" />
                <span>{currentComp.phone || "+91 98765 43210"}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <MapPinIcon className="w-3.5 h-3.5 text-blue-400" />
                <span>{currentComp.city || "Bhopal"}, {currentComp.state || "Madhya Pradesh"}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right Building Image with Smooth Left Fade */}
        <div className="relative hidden md:block w-72 lg:w-96 shrink-0 overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=900&auto=format&fit=crop"
            alt="Corporate Headquarters"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071330] via-[#071330]/60 to-transparent pointer-events-none" />
        </div>
      </div>

      {/* 2. STATS ROW (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Branches */}
        <div className="smarthr-kpi-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-blue w-11 h-11">
              <BuildingOffice2Icon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-500 block">Total Branches</span>
              <span className="text-2xl font-black text-slate-900 leading-tight block mt-0.5">{branchesCount}</span>
            </div>
          </div>
          <div className="w-7 h-7 rounded-full bg-blue-100/80 text-blue-600 flex items-center justify-center text-xs font-bold hover:bg-blue-200 transition cursor-pointer">
            →
          </div>
        </div>

        {/* Total Departments */}
        <div className="smarthr-kpi-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-purple w-11 h-11">
              <UserGroupIcon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-500 block">Total Departments</span>
              <span className="text-2xl font-black text-slate-900 leading-tight block mt-0.5">{departmentsCount}</span>
            </div>
          </div>
          <div className="w-7 h-7 rounded-full bg-purple-100/80 text-purple-600 flex items-center justify-center text-xs font-bold hover:bg-purple-200 transition cursor-pointer">
            →
          </div>
        </div>

        {/* Total Employees */}
        <div className="smarthr-kpi-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-green w-11 h-11">
              <UsersIcon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-500 block">Total Employees</span>
              <span className="text-2xl font-black text-slate-900 leading-tight block mt-0.5">{employeesCount}</span>
            </div>
          </div>
          <div className="w-7 h-7 rounded-full bg-emerald-100/80 text-emerald-600 flex items-center justify-center text-xs font-bold hover:bg-emerald-200 transition cursor-pointer">
            →
          </div>
        </div>

        {/* Organization Status */}
        <div className="smarthr-kpi-card p-4 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="smarthr-kpi-icon smarthr-kpi-icon-warning w-11 h-11">
              <ShieldCheckIcon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-slate-500 block">Account Status</span>
              <span className="text-xl font-black text-emerald-700 leading-tight block mt-0.5">{currentComp.status || "Active"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. TWO MAIN CARDS: Company Identity vs Organization Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        
        {/* CARD 1: Company Identity */}
        <div className="company-dark-card smarthr-card bg-white border border-slate-200/90 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            {/* Dark Navy Header Bar */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-5 py-3.5 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <BuildingOffice2Icon className="w-4 h-4 text-blue-400 stroke-[2.2]" />
                <h3 className="font-bold text-sm text-white">Company Identity</h3>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Read Only</span>
              </span>
            </div>

            {/* List Rows */}
            <div className="divide-y divide-slate-100 text-xs">
              {/* Row 1: Company Name */}
              <div className="px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <BuildingOffice2Icon className="w-3.5 h-3.5 stroke-[2]" />
                  </div>
                  <span className="text-slate-600 font-semibold">Company Name</span>
                </div>
                <span className="font-black text-slate-900">{currentComp.companyName || "NIB Insurance"}</span>
              </div>

              {/* Row 2: Company Code / Domain */}
              <div className="px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <CodeBracketIcon className="w-3.5 h-3.5 stroke-[2]" />
                  </div>
                  <span className="text-slate-600 font-semibold">Company Code / Domain</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold font-mono text-slate-800 text-[11px] max-w-[220px] truncate" title={displayCompanyCode}>
                    {displayCompanyCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(displayCompanyCode)}
                    className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition cursor-pointer"
                    title={copiedCode ? "Copied!" : "Copy code"}
                  >
                    {copiedCode ? (
                      <ClipboardDocumentCheckIcon className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <ClipboardDocumentIcon className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Row 3: Registration / Legal Identity */}
              <div className="px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <DocumentCheckIcon className="w-3.5 h-3.5 stroke-[2]" />
                  </div>
                  <span className="text-slate-600 font-semibold">Registration / Legal Identity</span>
                </div>
                <span className="font-bold font-mono text-slate-900">{currentComp.regNumber || "REG-ET-2015-000734"}</span>
              </div>

              {/* Row 4: Corporate Identity (CIN) */}
              <div className="px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <IdentificationIcon className="w-3.5 h-3.5 stroke-[2]" />
                  </div>
                  <span className="text-slate-600 font-semibold">Corporate Identity (CIN)</span>
                </div>
                <span className="font-bold font-mono text-slate-900">{currentComp.cinNumber || "CIN-ET-08734-2015"}</span>
              </div>

              {/* Row 5: Tenant Database Mapping */}
              <div className="px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <ServerStackIcon className="w-3.5 h-3.5 stroke-[2]" />
                  </div>
                  <span className="text-slate-600 font-semibold">Tenant Database Mapping</span>
                </div>
                <span className="font-bold font-mono text-slate-800">{currentComp.tenantDb || localStorage.getItem("selected_tenant_db") || "--"}</span>
              </div>

              {/* Row 6: Subscription Plan */}
              <div className="px-5 py-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <CheckBadgeIcon className="w-3.5 h-3.5 stroke-[2]" />
                  </div>
                  <span className="text-slate-600 font-semibold">Subscription Plan</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                    <span>👑</span>
                    <span>{currentComp.subscriptionPlan || "Enterprise Multi-Branch License"}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenRequestModification("Subscription Plan")}
                    className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                  >
                    <span>⬆ Upgrade Plan</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2: Organization Details */}
        <div className="company-dark-card smarthr-card bg-white border border-slate-200/90 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            {/* Dark Navy Header Bar */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-5 py-3.5 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <Cog6ToothIcon className="w-4 h-4 text-blue-400 stroke-[2.2]" />
                <h3 className="font-bold text-sm text-white">Organization Details</h3>
              </div>
              <button
                type="button"
                onClick={handleOpenEdit}
                className="px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <PencilSquareIcon className="w-3 h-3 stroke-[2.2]" />
                <span>Edit Details</span>
              </button>
            </div>

            {/* 2-Column Grid */}
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Official Email */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <EnvelopeIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">Official Email</span>
                  <span className="font-bold text-slate-900 block truncate" title={currentComp.email || ""}>
                    {currentComp.email || "--"}
                  </span>
                </div>
              </div>

              {/* Contact Number */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <PhoneIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">Contact Number</span>
                  <span className="font-bold text-slate-900 block truncate">
                    {currentComp.phone || "+91 98765 43210"}
                  </span>
                </div>
              </div>

              {/* Website URL */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <GlobeAltIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">Website URL</span>
                  {currentComp.website ? (
                    <a
                      href={currentComp.website}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-blue-600 hover:underline block truncate"
                    >
                      {currentComp.website}
                    </a>
                  ) : (
                    <span className="font-bold text-slate-400 block">--</span>
                  )}
                </div>
              </div>

              {/* Company Contact Person */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <UserIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">Company Contact Person</span>
                  <span className="font-bold text-slate-900 block truncate">
                    {currentComp.contact_person || "Operations Director"}
                  </span>
                </div>
              </div>

              {/* Facility Address */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <MapPinIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">Facility Address</span>
                  <span className="font-bold text-slate-900 block leading-tight">
                    {currentComp.address1 || "Corporate Headquarters, Commercial Center"}
                  </span>
                </div>
              </div>

              {/* City / District */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <MapPinIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">City / District</span>
                  <span className="font-bold text-slate-900 block">
                    {currentComp.city || "Bhopal"}
                  </span>
                </div>
              </div>

              {/* State & Pincode */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <MapIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">State & Pincode</span>
                  <span className="font-bold text-slate-900 block">
                    {currentComp.state || "Madhya Pradesh"} - {currentComp.pincode || "462002"}
                  </span>
                </div>
              </div>

              {/* Company Overview */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <DocumentTextIcon className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">Company Overview</span>
                  <span className="font-medium text-slate-700 block text-[11px] leading-snug line-clamp-2">
                    {currentComp.description || "Leading enterprise insurance and multi-branch financial services organization."}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* 4. BOTTOM BANNER: Together for a Secure Future */}
      <div className="relative bg-gradient-to-r from-[#FEF1EB] via-white to-[#EBF4FF] border border-[#EDEDED] rounded-[5px] p-4 sm:p-5 flex items-center justify-between overflow-hidden shadow-2xs">
        {/* Soft background skyline silhouette */}
        <div className="absolute right-12 bottom-0 top-0 w-80 opacity-20 pointer-events-none flex items-end">
          <svg className="w-full h-16 text-blue-600" viewBox="0 0 500 100" fill="currentColor">
            <rect x="10" y="40" width="30" height="60" />
            <rect x="45" y="20" width="25" height="80" />
            <rect x="75" y="50" width="20" height="50" />
            <rect x="100" y="30" width="35" height="70" />
            <rect x="140" y="10" width="30" height="90" />
            <rect x="175" y="35" width="40" height="65" />
            <rect x="220" y="25" width="25" height="75" />
            <rect x="250" y="45" width="30" height="55" />
            <rect x="285" y="15" width="35" height="85" />
            <rect x="325" y="30" width="25" height="70" />
            <rect x="355" y="40" width="40" height="60" />
            <rect x="400" y="20" width="30" height="80" />
            <rect x="435" y="50" width="35" height="50" />
          </svg>
        </div>

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-11 h-11 rounded-[5px] bg-[#F26522] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#F26522]/20">
            {/* Handshake icon */}
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 11.5V14m0-2.5 7-7 4.5 4.5a2.5 2.5 0 0 1 0 3.536l-2.464 2.464a2.5 2.5 0 0 1-3.536 0L10 12.5M7 11.5 4.5 9a2.5 2.5 0 0 1 0-3.536l2.464-2.464a2.5 2.5 0 0 1 3.536 0L13 5.5M7 11.5l3.5 3.5m0 0 2.5-2.5m-2.5 2.5 4 4a2.5 2.5 0 0 0 3.536 0l2.464-2.464a2.5 2.5 0 0 0 0-3.536L18 13" />
            </svg>
          </div>
          <div>
            <h4 className="text-sm font-black text-slate-900 tracking-tight">Together for a Secure Future</h4>
            <p className="text-xs text-slate-500 font-medium">Building trust. Ensuring protection.</p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2">
          <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-md hover:bg-slate-800 transition cursor-pointer">
            <SparklesIcon className="w-4 h-4 text-cyan-300" />
          </div>
        </div>
      </div>

      {/* =========================================================================
          MODAL: EDIT COMPANY PROFILE (COMPANY ADMIN CONTROLLED)
          ========================================================================= */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto animate-fadeIn font-sans">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold border border-blue-100">
                  <PencilSquareIcon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">Edit Company Profile</h3>
                  <p className="text-xs text-slate-400">Update company contact, address, logo, and facility information.</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {editError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
                <ExclamationTriangleIcon className="h-4 w-4 text-rose-600 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              {/* Logo Upload with Preview */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Company Logo</label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <PhotoIcon className="w-8 h-8 text-slate-300" />
                    )}
                  </div>
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoChange}
                      className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">PNG, JPG, or SVG up to 2MB. Stored directly in tenant database.</p>
                  </div>
                </div>
              </div>

              {/* Official Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Official Email *</label>
                  <input
                    type="email"
                    required
                    value={editFormData.email}
                    onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="contact@company.com"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Contact Phone *</label>
                  <input
                    type="text"
                    required
                    value={editFormData.phone}
                    onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>

              {/* Website & Contact Person */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Website URL</label>
                  <input
                    type="url"
                    value={editFormData.website}
                    onChange={(e) => setEditFormData({ ...editFormData, website: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="https://www.company.com"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Company Contact Person</label>
                  <input
                    type="text"
                    value={editFormData.contact_person}
                    onChange={(e) => setEditFormData({ ...editFormData, contact_person: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="e.g. Head of HR / Managing Director"
                  />
                </div>
              </div>

              {/* Facility Address */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Address Line 1</label>
                <input
                  type="text"
                  value={editFormData.address1}
                  onChange={(e) => setEditFormData({ ...editFormData, address1: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  placeholder="Street / Corporate Building Address"
                />
              </div>

              {/* City, State, Pincode */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={editFormData.city}
                    onChange={(e) => setEditFormData({ ...editFormData, city: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="City"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    value={editFormData.state}
                    onChange={(e) => setEditFormData({ ...editFormData, state: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="State"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Pincode *</label>
                  <input
                    type="text"
                    required
                    value={editFormData.pincode}
                    onChange={(e) => setEditFormData({ ...editFormData, pincode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                    placeholder="e.g. 462002"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Company Description</label>
                <textarea
                  rows="3"
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  placeholder="Describe your company and core business activities..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {editLoading ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <CheckCircleIcon className="w-4 h-4" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: REQUEST RESTRICTED FIELD MODIFICATION (SUPERADMIN WORKFLOW)
          ========================================================================= */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto animate-fadeIn font-sans">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold border border-amber-200">
                  <LockClosedIcon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">Request Field Modification</h3>
                  <p className="text-xs text-slate-400">Submit an authorization ticket to the SuperAdmin to modify restricted data.</p>
                </div>
              </div>
              <button
                onClick={() => setIsRequestModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {requestError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-800 flex items-center gap-2">
                <ExclamationTriangleIcon className="h-4 w-4 text-rose-600 shrink-0" />
                <span>{requestError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitModificationRequest} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Restricted Field requiring Modification *</label>
                <select
                  value={requestFormData.field_name}
                  onChange={(e) => {
                    const fName = e.target.value;
                    let cVal = "";
                    if (fName === "Company Name") cVal = currentComp.companyName || "";
                    else if (fName === "Company Code") cVal = currentComp.companyCode || "";
                    else if (fName === "Registration / Legal Identity") cVal = currentComp.regNumber || "";
                    else if (fName === "CIN Number") cVal = currentComp.cinNumber || "";
                    else if (fName === "Subscription Plan") cVal = currentComp.subscriptionPlan || "";
                    setRequestFormData(prev => ({ ...prev, field_name: fName, current_value: cVal }));
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold bg-white"
                >
                  <option value="Company Name">Company Name</option>
                  <option value="Company Code">Company Code / Domain</option>
                  <option value="Registration / Legal Identity">Registration / Legal Identity Number</option>
                  <option value="CIN Number">Corporate Identity Number (CIN)</option>
                  <option value="Subscription Plan">Subscription Plan</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Current Value</label>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={requestFormData.current_value}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-100 text-slate-600 font-mono font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Requested New Value *</label>
                <input
                  type="text"
                  required
                  value={requestFormData.requested_value}
                  onChange={(e) => setRequestFormData({ ...requestFormData, requested_value: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold"
                  placeholder="Enter the proposed new value"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Business Reason & Justification *</label>
                <textarea
                  required
                  rows="3"
                  value={requestFormData.reason}
                  onChange={(e) => setRequestFormData({ ...requestFormData, reason: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  placeholder="Explain why this legal/restricted identity field requires modification..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={requestLoading}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {requestLoading ? <ArrowPathIcon className="w-4 h-4 animate-spin" /> : <LockClosedIcon className="w-4 h-4" />}
                  <span>Submit Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Company;
