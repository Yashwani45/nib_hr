import React, { useState, useEffect } from "react";
import {
  UserIcon,
  UserCircleIcon,
  UserGroupIcon,
  PhoneIcon,
  BriefcaseIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  PencilSquareIcon,
  ArrowDownTrayIcon,
  IdentificationIcon,
  CalendarDaysIcon,
  EnvelopeIcon,
  MapPinIcon,
  AcademicCapIcon,
  ShieldCheckIcon,
  StarIcon,
  HeartIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, putDepartmentHeadEndpoint } from "../../services/hrApi";

export default function DeptProfileModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "personal");
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({ personal: {}, contact: {}, professional: {}, documents: [] });

  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: "",
    phone: "",
    personalEmail: "",
    emergencyContact: ""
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
      const res = await fetchDepartmentHeadEndpoint("profile");
      if (res?.success && res?.data) {
        setProfile({
          personal: res.data.personal || {},
          contact: res.data.contact || {},
          professional: res.data.professional || {},
          documents: Array.isArray(res.data.documents) ? res.data.documents : []
        });
      }
    } catch (e) {
      console.error("Profile fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenEdit = () => {
    setEditForm({
      fullName: profile.personal?.fullName || "",
      phone: profile.contact?.phone || "",
      personalEmail: profile.contact?.personalEmail || "",
      emergencyContact: profile.contact?.emergencyContact || ""
    });
    setShowEditModal(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await putDepartmentHeadEndpoint("profile", editForm);
      onShowToast?.("Profile updated successfully in database!", "success");
      setShowEditModal(false);
      setProfile((prev) => ({
        ...prev,
        personal: { ...prev.personal, fullName: editForm.fullName },
        contact: {
          ...prev.contact,
          phone: editForm.phone,
          personalEmail: editForm.personalEmail,
          emergencyContact: editForm.emergencyContact
        }
      }));
    } catch (err) {
      onShowToast?.(err.message || "Failed to update profile.", "error");
    }
  };

  const subpoints = [
    {
      id: "personal",
      title: "Personal",
      subtitle: "Identity & demographic data",
      icon: UserIcon
    },
    {
      id: "contact",
      title: "Contact",
      subtitle: "Official email & phone",
      icon: PhoneIcon
    },
    {
      id: "professional",
      title: "Professional",
      subtitle: "Designation, HOD credentials",
      icon: BriefcaseIcon
    },
    {
      id: "documents",
      title: "Documents",
      subtitle: "KYC, contracts & certificates",
      icon: DocumentTextIcon,
      count: profile.documents?.length || 0
    }
  ];

  return (
    <div className="w-full space-y-4">
      {/* Header Card */}
      <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200/90 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-100/90 text-blue-600 flex items-center justify-center shrink-0">
            <UserCircleIcon className="w-7 h-7 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">My Profile</h1>
            <p className="text-xs text-slate-500">Here you can view your personal and professional details.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenEdit}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold cursor-pointer shadow-sm transition"
          >
            <PencilSquareIcon className="w-3.5 h-3.5" />
            <span>Edit Details</span>
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="p-2 border border-slate-200 rounded-full hover:bg-slate-50 text-slate-600 cursor-pointer transition"
            title="Refresh Data"
          >
            <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin text-blue-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* 2-Column Bento Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* PERSONAL DEMOGRAPHICS */}
        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/90 border-l-4 border-l-blue-600 shadow-xs space-y-3.5">
          <UserIcon className="w-24 h-24 text-blue-500/5 absolute -right-2 bottom-2 pointer-events-none" />
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <UserGroupIcon className="w-4 h-4 text-blue-600" />
            <span>Personal Demographics</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs relative z-10">
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <UserIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Full Name</span>
                <span className="font-bold text-slate-900 truncate block mt-0.5">{profile.personal?.fullName || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <BriefcaseIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Designation</span>
                <span className="font-bold text-slate-900 truncate block mt-0.5">{profile.personal?.designation || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <IdentificationIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Employee ID</span>
                <span className="font-mono font-bold text-blue-600 block mt-0.5">{profile.personal?.employeeCode || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <CalendarDaysIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Date of Joining</span>
                <span className="font-bold text-slate-900 block mt-0.5">{profile.personal?.dateOfJoining || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <HeartIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Blood Group</span>
                <span className="font-bold text-slate-900 block mt-0.5">{profile.personal?.bloodGroup || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <UserCircleIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Gender</span>
                <span className="font-bold text-slate-900 block mt-0.5">{profile.personal?.gender || "--"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* CONTACT & WORK LOCATIONS */}
        <div className="relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/90 border-l-4 border-l-blue-600 shadow-xs space-y-3.5">
          <MapPinIcon className="w-24 h-24 text-blue-500/5 absolute -right-2 bottom-2 pointer-events-none" />
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <MapPinIcon className="w-4 h-4 text-blue-600" />
            <span>Contact &amp; Work Locations</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs relative z-10">
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <EnvelopeIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Official Email</span>
                <span className="font-bold text-slate-900 truncate block mt-0.5">{profile.contact?.officialEmail || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <PhoneIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Direct Phone</span>
                <span className="font-bold text-slate-900 block mt-0.5">{profile.contact?.phone || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <PhoneIcon className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Emergency Hotline</span>
                <span className="font-bold text-rose-600 block mt-0.5">{profile.contact?.emergencyContact || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <MapPinIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Office Location</span>
                <span className="font-bold text-slate-900 truncate block mt-0.5">{profile.contact?.officeLocation || "--"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* PROFESSIONAL CREDENTIALS */}
        <div className="lg:col-span-2 relative overflow-hidden bg-white p-5 rounded-2xl border border-slate-200/90 border-l-4 border-l-blue-600 shadow-xs space-y-3.5">
          <DocumentTextIcon className="w-24 h-24 text-blue-500/5 absolute -right-2 bottom-2 pointer-events-none" />
          <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <StarIcon className="w-4 h-4 text-blue-600" />
            <span>Professional Credentials</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs relative z-10">
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <ShieldCheckIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Department Managed</span>
                <span className="font-bold text-slate-900 truncate block mt-0.5">{profile.professional?.department || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <UserIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Reports To</span>
                <span className="font-bold text-slate-900 truncate block mt-0.5">{profile.professional?.reportingTo || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <AcademicCapIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Qualifications</span>
                <span className="font-bold text-slate-900 truncate block mt-0.5">{profile.professional?.qualifications || "--"}</span>
              </div>
            </div>
            <div className="p-2.5 bg-slate-50/80 border border-slate-100 rounded-xl flex items-start gap-2.5">
              <UserGroupIcon className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-400 block font-bold text-[10px] uppercase tracking-wider">Supervised Headcount</span>
                <span className="font-bold text-blue-600 block mt-0.5">{Number(profile.professional?.teamSizeSupervised) > 0 ? `${profile.professional.teamSizeSupervised} Staff` : "--"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* DOCUMENTS */}
        {profile.documents?.length > 0 && (
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-100">
            <h3 className="text-[11px] font-black text-slate-800 uppercase tracking-wider">Documents & Contracts</h3>
          </div>
          <div className="divide-y divide-slate-100 text-xs max-h-48 overflow-y-auto">
            {profile.documents?.map((doc) => (
              <div key={doc.id} className="px-3.5 py-2 flex items-center justify-between hover:bg-slate-50 transition">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-xs shrink-0">
                    📄
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{doc.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{doc.type} • {doc.date}</div>
                  </div>
                </div>
                <button className="flex items-center gap-1 px-2.5 py-1 border border-slate-200 rounded-lg text-[11px] text-slate-700 font-bold hover:bg-slate-100 cursor-pointer shrink-0">
                  <ArrowDownTrayIcon className="w-3 h-3" />
                  <span>Download</span>
                </button>
              </div>
            ))}
          </div>
        </div>
        )}
      </div>

      {/* EDIT MODAL */}
      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Edit Profile Details</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
                <input
                  type="text"
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Personal Email</label>
                <input
                  type="email"
                  value={editForm.personalEmail}
                  onChange={(e) => setEditForm({ ...editForm, personalEmail: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Emergency Contact</label>
                <input
                  type="text"
                  value={editForm.emergencyContact}
                  onChange={(e) => setEditForm({ ...editForm, emergencyContact: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold cursor-pointer">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
