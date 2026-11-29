import React, { useState, useEffect } from "react";
import {
  UserIcon,
  PhoneIcon,
  BriefcaseIcon,
  DocumentTextIcon,
  ArrowPathIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  PencilSquareIcon,
  ArrowDownTrayIcon
} from "@heroicons/react/24/outline";
import { fetchDepartmentHeadEndpoint, postDepartmentHeadEndpoint } from "../../services/hrApi";

export default function DeptProfileModule({ subTab, onNavigate, onShowToast }) {
  const [currentView, setCurrentView] = useState(() => subTab || "personal");
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({
    personal: {
      fullName: "Dr. Rajesh Kulkarni",
      designation: "Head of Department (Engineering & Operations)",
      employeeCode: "HOD-ENG-001",
      dateOfJoining: "2021-04-15",
      bloodGroup: "O+Positive",
      gender: "Male"
    },
    contact: {
      officialEmail: "rajesh.kulkarni@nib.com",
      personalEmail: "rajesh.k@gmail.com",
      phone: "+91 98200 45678",
      emergencyContact: "+91 98200 99887",
      officeLocation: "Corporate Tower, 6th Floor, Mumbai"
    },
    professional: {
      department: "Engineering & IT Operations",
      reportingTo: "Chief Operating Officer (COO)",
      qualifications: "M.Tech in Computer Science, PMP Certified",
      experienceYears: "14 Years",
      teamSizeSupervised: 28
    },
    documents: [
      { id: "1", name: "Appointment Letter.pdf", type: "Offer & Appointment", date: "2021-04-10" },
      { id: "2", name: "ID & Address Proof.pdf", type: "KYC Document", date: "2021-04-15" },
      { id: "3", name: "PMP Certification.pdf", type: "Professional Credential", date: "2023-01-20" },
      { id: "4", name: "Executive NDA.pdf", type: "Legal Agreement", date: "2021-04-15" }
    ]
  });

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
        setProfile(res.data);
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
      fullName: profile.personal.fullName,
      phone: profile.contact.phone,
      personalEmail: profile.contact.personalEmail,
      emergencyContact: profile.contact.emergencyContact
    });
    setShowEditModal(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await postDepartmentHeadEndpoint("profile", editForm);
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
      count: profile.documents?.length || 4
    }
  ];

  return (
    <div className="flex flex-col lg:flex-row items-start gap-5">
      {/* LEFT COLUMN: MODULE OPERATIONS */}
      <div className="w-full lg:w-64 xl:w-68 shrink-0 space-y-2.5">
        <div className="bg-white rounded-3xl p-3.5 border border-slate-200/90 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2 px-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 block">
              MY PROFILE SUITE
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
              Department Head Identity & Records
            </span>
            <h1 className="text-lg font-black text-slate-900 tracking-tight capitalize">
              {currentView} Information
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified executive credentials, emergency contacts, professional tenure, and uploaded records.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenEdit}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold cursor-pointer shadow-md shadow-blue-500/20"
            >
              <PencilSquareIcon className="w-3.5 h-3.5" />
              <span>Edit Details</span>
            </button>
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

        {/* SUBVIEW 1: PERSONAL */}
        {currentView === "personal" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Personal Demographics</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Full Name</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.personal?.fullName}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Official Designation</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.personal?.designation}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">HOD Employee Code</span>
                <span className="font-mono font-bold text-blue-600 text-sm mt-0.5 block">{profile.personal?.employeeCode}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Date of Joining</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.personal?.dateOfJoining}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Blood Group</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.personal?.bloodGroup}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Gender</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.personal?.gender}</span>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 2: CONTACT */}
        {currentView === "contact" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Contact & Work Locations</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Official Corporate Email</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.contact?.officialEmail}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Direct Phone</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.contact?.phone}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Emergency Hotline</span>
                <span className="font-bold text-rose-600 text-sm mt-0.5 block">{profile.contact?.emergencyContact}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Physical Office Suite</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.contact?.officeLocation}</span>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 3: PROFESSIONAL */}
        {currentView === "professional" && (
          <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Professional Credentials & Span of Control</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Department Managed</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.professional?.department}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Reports To</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.professional?.reportingTo}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Qualifications</span>
                <span className="font-bold text-slate-900 text-sm mt-0.5 block">{profile.professional?.qualifications}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-2xl">
                <span className="text-slate-400 block font-semibold text-[10px] uppercase">Supervised Headcount</span>
                <span className="font-bold text-blue-600 text-sm mt-0.5 block">{profile.professional?.teamSizeSupervised} Direct & Indirect Staff</span>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 4: DOCUMENTS */}
        {currentView === "documents" && (
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Executive Dossier & Contracts</h3>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {profile.documents?.map((doc) => (
                <div key={doc.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                      📄
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">{doc.name}</div>
                      <div className="text-[10px] text-slate-400">{doc.type} • Uploaded {doc.date}</div>
                    </div>
                  </div>
                  <button className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl text-slate-700 font-bold hover:bg-slate-100 cursor-pointer">
                    <ArrowDownTrayIcon className="w-3.5 h-3.5" />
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
