import React, { useState, useMemo } from "react";
import {
  PlusIcon,
  XMarkIcon,
  PencilSquareIcon,
  TrashIcon,
  UserPlusIcon,
  BuildingOfficeIcon,
  UserIcon,
  ClockIcon,
  CheckCircleIcon,
  MagnifyingGlassIcon,
  ArrowPathIcon,
  SparklesIcon,
  InformationCircleIcon
} from "@heroicons/react/24/outline";
import { updateTableRecord, createTableRecord, deleteTableRecord, apiFetch } from "../../services/hrApi";

// 5 Standard Corporate Shift Presets
const STANDARD_SHIFT_PRESETS = [
  {
    code: "GEN",
    name: "General Shift",
    startTime: "09:00 AM",
    endTime: "06:00 PM",
    graceTime: 15,
    breakDuration: 60,
    isOvernight: 0,
    department: "All Departments",
    desc: "Standard full-day corporate office shift for all general operations",
    emoji: "☀️"
  },
  {
    code: "MORN-01",
    name: "Morning Shift (A Shift)",
    startTime: "06:00 AM",
    endTime: "02:30 PM",
    graceTime: 10,
    breakDuration: 45,
    isOvernight: 0,
    department: "Operations",
    desc: "Early morning operational and warehouse shift",
    emoji: "🌅"
  },
  {
    code: "EVE-02",
    name: "Evening Shift (B Shift)",
    startTime: "02:00 PM",
    endTime: "10:30 PM",
    graceTime: 10,
    breakDuration: 45,
    isOvernight: 0,
    department: "Sales & Marketing",
    desc: "Afternoon and evening client support/sales shift",
    emoji: "🌇"
  },
  {
    code: "NIGHT-03",
    name: "Night Shift (C Shift / Overnight)",
    startTime: "10:00 PM",
    endTime: "06:30 AM",
    graceTime: 10,
    breakDuration: 45,
    isOvernight: 1,
    department: "Information Technology",
    desc: "Overnight technical monitoring and continuous server coverage",
    emoji: "🌙"
  },
  {
    code: "FLEXI-04",
    name: "Flexible / US Support Shift",
    startTime: "06:30 PM",
    endTime: "03:30 AM",
    graceTime: 15,
    breakDuration: 60,
    isOvernight: 1,
    department: "Information Technology",
    desc: "International time-zone customer service and IT infrastructure shift",
    emoji: "🌐"
  }
];

const ShiftMaster = ({
  records = [],
  dbData = {},
  selectedTab = "Shift Master",
  user,
  openCreateTrigger,
  onOpenEdit,
  onDelete,
  onRefreshData
}) => {
  const [activeSubTab, setActiveSubTab] = useState("catalog"); // "catalog" | "dept_assign" | "emp_assign" | "roster"
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDept, setFilterDept] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [toastAlert, setToastAlert] = useState(null);

  // Add / Edit Shift Modal States
  const defaultShiftForm = {
    shiftCode: "",
    shiftName: "",
    startTime: "09:00 AM",
    endTime: "06:00 PM",
    graceTime: 15,
    breakDuration: 60,
    department: "All Departments",
    status: "Active",
    isOvernight: 0,
    description: ""
  };
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [shiftForm, setShiftForm] = useState(defaultShiftForm);
  const [shiftModalLoading, setShiftModalLoading] = useState(false);
  const [shiftModalError, setShiftModalError] = useState("");

  // Quick Assignment Modal State (from shift card)
  const [quickAssignModal, setQuickAssignModal] = useState({
    isOpen: false,
    shift: null,
    targetType: "employee", // 'employee' or 'department'
    selectedEmpId: "",
    selectedDept: "",
    effectiveFrom: new Date().toISOString().split("T")[0],
    remarks: ""
  });
  const [quickAssignLoading, setQuickAssignLoading] = useState(false);
  const [quickAssignError, setQuickAssignError] = useState("");

  // Department-Wise Assignment States
  const [selectedDeptForAssign, setSelectedDeptForAssign] = useState("");
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);
  const [deptShiftToAssign, setDeptShiftToAssign] = useState("");
  const [deptEffectiveFrom, setDeptEffectiveFrom] = useState(new Date().toISOString().split("T")[0]);
  const [deptEffectiveTo, setDeptEffectiveTo] = useState("");
  const [deptRemarks, setDeptRemarks] = useState("");
  const [deptAssignLoading, setDeptAssignLoading] = useState(false);
  const [deptAssignSuccess, setDeptAssignSuccess] = useState("");
  const [deptAssignError, setDeptAssignError] = useState("");

  // Individual Assignment States
  const [empSearchQuery, setEmpSearchQuery] = useState("");
  const [selectedIndividualEmp, setSelectedIndividualEmp] = useState(null);
  const [indShiftToAssign, setIndShiftToAssign] = useState("");
  const [indEffectiveFrom, setIndEffectiveFrom] = useState(new Date().toISOString().split("T")[0]);
  const [indEffectiveTo, setIndEffectiveTo] = useState("");
  const [indRemarks, setIndRemarks] = useState("");
  const [indAssignLoading, setIndAssignLoading] = useState(false);
  const [indAssignSuccess, setIndAssignSuccess] = useState("");
  const [indAssignError, setIndAssignError] = useState("");

  // Roster Filter
  const [rosterDeptFilter, setRosterDeptFilter] = useState("ALL");
  const [rosterSearch, setRosterSearch] = useState("");

  const showToast = (message, type = "success") => {
    setToastAlert({ message, type });
    setTimeout(() => setToastAlert(null), 3500);
  };

  // Extract employees and departments from database
  const allEmployees = useMemo(() => {
    return dbData["employees"] || dbData["employee_profile"] || dbData["Employee Profile"] || [];
  }, [dbData]);

  const allDepartments = useMemo(() => {
    const raw = dbData["Department"] || dbData["department"] || dbData["departments"] || [];
    const fromDb = raw.map(d => d.deptName || d.dept_name || d.name).filter(Boolean);
    const fromEmployees = allEmployees.map(e => e.department).filter(Boolean);
    return Array.from(new Set([...fromDb, ...fromEmployees, "Sales & Marketing", "Information Technology", "Finance & Accounts", "Human Resources", "Operations", "Front Desk & Administration"])).sort();
  }, [dbData, allEmployees]);

  // Calculate KPIs
  const totalShifts = records.length;
  const activeShiftsCount = records.filter(r => (r.status || "Active").toLowerCase() === "active").length;
  const assignedEmployeesCount = allEmployees.filter(e => e.shift && String(e.shift).trim() !== "").length;
  const coveredDeptsCount = new Set(allEmployees.filter(e => e.shift).map(e => e.department).filter(Boolean)).size;

  // Filtered shifts for catalog view
  const filteredShifts = useMemo(() => {
    return records.filter(item => {
      const q = searchQuery.toLowerCase().trim();
      const code = String(item.shiftCode || item.shift_code || "").toLowerCase();
      const name = String(item.shiftName || item.shift_name || "").toLowerCase();
      const dept = String(item.department || "").toLowerCase();
      const matchesSearch = !q || code.includes(q) || name.includes(q) || dept.includes(q);

      const matchesDept = filterDept === "ALL" || String(item.department || "").toLowerCase() === filterDept.toLowerCase();
      const matchesStatus = filterStatus === "ALL" || String(item.status || "Active").toLowerCase() === filterStatus.toLowerCase();

      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [records, searchQuery, filterDept, filterStatus]);

  // Employees in selected department for department-wise assignment
  const deptEmployees = useMemo(() => {
    if (!selectedDeptForAssign) return [];
    return allEmployees.filter(e => {
      const d = String(e.department || "").trim().toLowerCase();
      const target = selectedDeptForAssign.trim().toLowerCase();
      return d === target || d.includes(target) || target.includes(d);
    });
  }, [allEmployees, selectedDeptForAssign]);

  // Handle Select All for department employees
  const handleToggleSelectAllDept = () => {
    if (selectedEmpIds.length === deptEmployees.length) {
      setSelectedEmpIds([]);
    } else {
      setSelectedEmpIds(deptEmployees.map(e => e.id));
    }
  };

  const handleToggleEmp = (id) => {
    setSelectedEmpIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  // Perform Department-Wise Shift Assignment
  const handleSaveDeptAssignment = async (e) => {
    e.preventDefault();
    setDeptAssignError("");
    setDeptAssignSuccess("");

    if (!selectedDeptForAssign) {
      setDeptAssignError("Please select a target Department.");
      return;
    }
    if (selectedEmpIds.length === 0) {
      setDeptAssignError("Please select at least one employee from this department.");
      return;
    }
    if (!deptShiftToAssign) {
      setDeptAssignError("Please select an Active Shift to assign.");
      return;
    }

    try {
      setDeptAssignLoading(true);
      const chosenShiftObj = records.find(r => (r.shiftName || r.shift_name) === deptShiftToAssign || (r.shiftCode || r.shift_code) === deptShiftToAssign);
      const shiftName = chosenShiftObj ? (chosenShiftObj.shiftName || chosenShiftObj.shift_name) : deptShiftToAssign;
      const startTime = chosenShiftObj ? (chosenShiftObj.startTime || chosenShiftObj.start_time || "09:00 AM") : "09:00 AM";
      const endTime = chosenShiftObj ? (chosenShiftObj.endTime || chosenShiftObj.end_time || "06:00 PM") : "06:00 PM";
      const shiftLabel = `${shiftName} (${startTime} - ${endTime})`;

      for (const empId of selectedEmpIds) {
        const emp = allEmployees.find(e => e.id === empId);
        await updateTableRecord("employees", empId, { shift: shiftLabel });
        
        try {
          await createTableRecord("shift_assignment_history", {
            employee_id: empId,
            employee_code: emp?.employeeCode || "",
            employee_name: `${emp?.firstName || ""} ${emp?.lastName || ""}`.trim() || emp?.employeeName || "",
            department: selectedDeptForAssign,
            previous_shift: emp?.shift || "General Shift",
            new_shift: shiftLabel,
            effective_from: deptEffectiveFrom || null,
            effective_to: deptEffectiveTo || null,
            assignment_type: "Department",
            assigned_by: user?.email || user?.name || "Admin",
            remarks: deptRemarks || `Department-wise assignment for ${selectedDeptForAssign}`
          });
        } catch (hErr) {}
      }

      setDeptAssignSuccess(`Successfully assigned '${shiftLabel}' to ${selectedEmpIds.length} employees in ${selectedDeptForAssign}.`);
      setSelectedEmpIds([]);
      setDeptRemarks("");
      showToast(`Assigned '${shiftLabel}' to ${selectedEmpIds.length} employees!`);
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      setDeptAssignError(err.message || "Failed to update department shift assignment.");
    } finally {
      setDeptAssignLoading(false);
    }
  };

  // Filtered employees for individual search
  const searchedIndividualEmployees = useMemo(() => {
    if (!empSearchQuery.trim()) return [];
    const q = empSearchQuery.toLowerCase().trim();
    return allEmployees.filter(emp => {
      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employeeName || "";
      const code = emp.employeeCode || emp.empCode || emp.employeeId || "";
      const dept = emp.department || "";
      return name.toLowerCase().includes(q) || code.toLowerCase().includes(q) || dept.toLowerCase().includes(q);
    }).slice(0, 8);
  }, [allEmployees, empSearchQuery]);

  // Perform Individual Shift Assignment
  const handleSaveIndividualAssignment = async (e) => {
    e.preventDefault();
    setIndAssignError("");
    setIndAssignSuccess("");

    if (!selectedIndividualEmp) {
      setIndAssignError("Please select an employee first.");
      return;
    }
    if (!indShiftToAssign) {
      setIndAssignError("Please select an Active Shift to assign.");
      return;
    }

    try {
      setIndAssignLoading(true);
      const chosenShiftObj = records.find(r => (r.shiftName || r.shift_name) === indShiftToAssign || (r.shiftCode || r.shift_code) === indShiftToAssign);
      const shiftName = chosenShiftObj ? (chosenShiftObj.shiftName || chosenShiftObj.shift_name) : indShiftToAssign;
      const startTime = chosenShiftObj ? (chosenShiftObj.startTime || chosenShiftObj.start_time || "09:00 AM") : "09:00 AM";
      const endTime = chosenShiftObj ? (chosenShiftObj.endTime || chosenShiftObj.end_time || "06:00 PM") : "06:00 PM";
      const shiftLabel = `${shiftName} (${startTime} - ${endTime})`;

      await updateTableRecord("employees", selectedIndividualEmp.id, { shift: shiftLabel });

      try {
        await createTableRecord("shift_assignment_history", {
          employee_id: selectedIndividualEmp.id,
          employee_code: selectedIndividualEmp.employeeCode || "",
          employee_name: `${selectedIndividualEmp.firstName || ""} ${selectedIndividualEmp.lastName || ""}`.trim() || selectedIndividualEmp.employeeName || "",
          department: selectedIndividualEmp.department || "",
          previous_shift: selectedIndividualEmp.shift || "General Shift",
          new_shift: shiftLabel,
          effective_from: indEffectiveFrom || null,
          effective_to: indEffectiveTo || null,
          assignment_type: "Individual",
          assigned_by: user?.email || user?.name || "Admin",
          remarks: indRemarks || "Individual shift assignment"
        });
      } catch (hErr) {}

      const empName = `${selectedIndividualEmp.firstName || ""} ${selectedIndividualEmp.lastName || ""}`.trim() || selectedIndividualEmp.employeeName;
      setIndAssignSuccess(`Successfully assigned '${shiftLabel}' to ${empName}.`);
      setSelectedIndividualEmp(null);
      setEmpSearchQuery("");
      setIndRemarks("");
      showToast(`Assigned '${shiftLabel}' to ${empName}!`);
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      setIndAssignError(err.message || "Failed to assign shift to employee.");
    } finally {
      setIndAssignLoading(false);
    }
  };

  // Quick Assign from Shift Card or Roster
  const handleQuickAssignToEmp = async (empId, shiftStringOrObj) => {
    let shiftLabel = "";
    if (typeof shiftStringOrObj === "string") {
      shiftLabel = shiftStringOrObj;
    } else {
      const sName = shiftStringOrObj.shiftName || shiftStringOrObj.shift_name;
      const sStart = shiftStringOrObj.startTime || shiftStringOrObj.start_time || "09:00 AM";
      const sEnd = shiftStringOrObj.endTime || shiftStringOrObj.end_time || "06:00 PM";
      shiftLabel = `${sName} (${sStart} - ${sEnd})`;
    }

    try {
      await updateTableRecord("employees", empId, { shift: shiftLabel });
      const emp = allEmployees.find(e => String(e.id) === String(empId));
      try {
        await createTableRecord("shift_assignment_history", {
          employee_id: empId,
          employee_code: emp?.employeeCode || "",
          employee_name: `${emp?.firstName || ""} ${emp?.lastName || ""}`.trim() || emp?.employeeName || "",
          department: emp?.department || "",
          previous_shift: emp?.shift || "General Shift",
          new_shift: shiftLabel,
          effective_from: new Date().toISOString().split("T")[0],
          assignment_type: "Individual",
          assigned_by: user?.email || user?.name || "Admin",
          remarks: `Specific shift quick assignment: ${shiftLabel}`
        });
      } catch (hErr) {}
      showToast(`Shift '${shiftLabel}' assigned to ${emp?.firstName || emp?.employeeName || "employee"}!`);
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      showToast(err.message || "Failed to assign shift.", "error");
    }
  };

  // Quick Assign Modal submit
  const handleExecuteQuickAssign = async (e) => {
    e.preventDefault();
    setQuickAssignError("");
    if (!quickAssignModal.shift) return;

    const shift = quickAssignModal.shift;
    const shiftLabel = `${shift.shiftName || shift.shift_name} (${shift.startTime || shift.start_time} - ${shift.endTime || shift.end_time})`;

    try {
      setQuickAssignLoading(true);
      if (quickAssignModal.targetType === "employee") {
        if (!quickAssignModal.selectedEmpId) {
          setQuickAssignError("Please select an employee.");
          return;
        }
        await handleQuickAssignToEmp(quickAssignModal.selectedEmpId, shift);
      } else {
        if (!quickAssignModal.selectedDept) {
          setQuickAssignError("Please select a department.");
          return;
        }
        const emps = allEmployees.filter(e => String(e.department || "").toLowerCase().trim() === quickAssignModal.selectedDept.toLowerCase().trim());
        if (emps.length === 0) {
          setQuickAssignError(`No active employees found in department '${quickAssignModal.selectedDept}'.`);
          return;
        }
        for (const emp of emps) {
          await updateTableRecord("employees", emp.id, { shift: shiftLabel });
        }
        showToast(`Assigned '${shiftLabel}' to all ${emps.length} employees in ${quickAssignModal.selectedDept}!`);
        if (onRefreshData) await onRefreshData();
      }
      setQuickAssignModal({ isOpen: false, shift: null, targetType: "employee", selectedEmpId: "", selectedDept: "", effectiveFrom: new Date().toISOString().split("T")[0], remarks: "" });
    } catch (err) {
      setQuickAssignError(err.message || "Failed to execute assignment.");
    } finally {
      setQuickAssignLoading(false);
    }
  };

  // Add / Edit Modal Handlers
  const handleOpenAddModal = (preset = null) => {
    setEditingShift(null);
    if (preset) {
      setShiftForm({
        shiftCode: preset.code,
        shiftName: preset.name,
        startTime: preset.startTime,
        endTime: preset.endTime,
        graceTime: preset.graceTime,
        breakDuration: preset.breakDuration,
        isOvernight: preset.isOvernight,
        department: preset.department,
        status: "Active",
        description: preset.desc
      });
    } else {
      setShiftForm(defaultShiftForm);
    }
    setShiftModalError("");
    setShowShiftModal(true);
  };

  const handleOpenEditModal = (shift) => {
    setEditingShift(shift);
    setShiftForm({
      shiftCode: shift.shiftCode || shift.shift_code || "",
      shiftName: shift.shiftName || shift.shift_name || "",
      startTime: shift.startTime || shift.start_time || "09:00 AM",
      endTime: shift.endTime || shift.end_time || "06:00 PM",
      graceTime: shift.graceTime ?? shift.grace_time ?? 15,
      breakDuration: shift.breakDuration ?? shift.break_duration ?? 60,
      department: shift.department || "All Departments",
      status: shift.status || "Active",
      isOvernight: shift.isOvernight || shift.is_overnight ? 1 : 0,
      description: shift.description || ""
    });
    setShiftModalError("");
    setShowShiftModal(true);
  };

  const handleSaveShift = async (e) => {
    e.preventDefault();
    setShiftModalError("");
    if (!shiftForm.shiftName.trim()) {
      setShiftModalError("Shift Name is required.");
      return;
    }
    const code = shiftForm.shiftCode.trim() || `SHFT-${Date.now().toString().slice(-4)}`;

    const payload = {
      shiftCode: code,
      shift_code: code,
      shiftName: shiftForm.shiftName.trim(),
      shift_name: shiftForm.shiftName.trim(),
      startTime: shiftForm.startTime,
      start_time: shiftForm.startTime,
      endTime: shiftForm.endTime,
      end_time: shiftForm.endTime,
      graceTime: Number(shiftForm.graceTime) || 0,
      grace_time: String(shiftForm.graceTime || 0),
      breakDuration: Number(shiftForm.breakDuration) || 0,
      break_duration: Number(shiftForm.breakDuration) || 0,
      department: shiftForm.department,
      status: shiftForm.status,
      isOvernight: shiftForm.isOvernight ? 1 : 0,
      is_overnight: shiftForm.isOvernight ? 1 : 0,
      description: shiftForm.description
    };

    try {
      setShiftModalLoading(true);
      if (editingShift && editingShift.id) {
        await updateTableRecord("shift_master", editingShift.id, payload);
        showToast(`Shift '${payload.shiftName}' updated successfully!`);
      } else {
        await createTableRecord("shift_master", payload);
        showToast(`Shift '${payload.shiftName}' created successfully!`);
      }
      setShowShiftModal(false);
      setEditingShift(null);
      setShiftForm(defaultShiftForm);
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      setShiftModalError(err.message || "Failed to save shift to database.");
    } finally {
      setShiftModalLoading(false);
    }
  };

  const handleDeleteShift = async (shift) => {
    if (!window.confirm(`Are you sure you want to delete shift "${shift.shiftName || shift.shift_name}"?`)) return;
    try {
      if (onDelete) {
        await onDelete(shift.id);
      } else {
        await deleteTableRecord("shift_master", shift.id);
      }
      showToast(`Shift '${shift.shiftName || shift.shift_name}' deleted.`);
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      showToast(err.message || "Failed to delete shift.", "error");
    }
  };

  // Filtered employees for Roster view
  const rosterEmployees = useMemo(() => {
    return allEmployees.filter(emp => {
      const q = rosterSearch.toLowerCase().trim();
      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employeeName || "";
      const code = emp.employeeCode || emp.empCode || emp.employeeId || "";
      const shift = emp.shift || "";
      const dept = emp.department || "";

      const matchesSearch = !q || name.toLowerCase().includes(q) || code.toLowerCase().includes(q) || shift.toLowerCase().includes(q);
      const matchesDept = rosterDeptFilter === "ALL" || dept.toLowerCase() === rosterDeptFilter.toLowerCase();
      return matchesSearch && matchesDept;
    });
  }, [allEmployees, rosterSearch, rosterDeptFilter]);

  return (
    <div className="space-y-6 font-sans">
      {/* Toast Alert */}
      {toastAlert && (
        <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between shadow-md transition-all animate-fadeIn ${
          toastAlert.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"
        }`}>
          <div className="flex items-center gap-2">
            <span>{toastAlert.type === "success" ? "✅" : "⚠️"}</span>
            <span>{toastAlert.message}</span>
          </div>
          <button onClick={() => setToastAlert(null)} className="text-slate-400 hover:text-slate-700 font-bold px-2 cursor-pointer">✕</button>
        </div>
      )}

      {/* 1. Header KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-blue-500/10 via-blue-50/50 to-white border border-blue-200/80 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">Total Defined Shifts</span>
            <span className="p-2 bg-blue-100/80 text-blue-600 rounded-xl">
              <ClockIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900">{totalShifts}</span>
            <span className="text-xs font-semibold text-gray-500">Shifts Configured</span>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-500/10 via-emerald-50/50 to-white border border-emerald-200/80 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Active Shifts</span>
            <span className="p-2 bg-emerald-100/80 text-emerald-600 rounded-xl">
              <CheckCircleIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-800">{activeShiftsCount}</span>
            <span className="text-xs font-semibold text-emerald-600">Operational</span>
          </div>
        </div>

        <div className="bg-gradient-to-br from-indigo-500/10 via-indigo-50/50 to-white border border-indigo-200/80 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider">Assigned Employees</span>
            <span className="p-2 bg-indigo-100/80 text-indigo-600 rounded-xl">
              <UserIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-indigo-900">{assignedEmployeesCount}</span>
            <span className="text-xs font-semibold text-gray-500">of {allEmployees.length} Total</span>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-500/10 via-purple-50/50 to-white border border-purple-200/80 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Covered Departments</span>
            <span className="p-2 bg-purple-100/80 text-purple-600 rounded-xl">
              <BuildingOfficeIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-purple-900">{coveredDeptsCount}</span>
            <span className="text-xs font-semibold text-gray-500">Departments Active</span>
          </div>
        </div>
      </div>

      {/* 2. Sub-Navigation Tabs & Top Actions Bar with ADD SHIFT BUTTON */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto">
          <button
            onClick={() => setActiveSubTab("catalog")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSubTab === "catalog"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>📋 Shift Master Catalog</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${activeSubTab === "catalog" ? "bg-blue-500 text-white" : "bg-slate-200 text-slate-700"}`}>
              {filteredShifts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab("dept_assign")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSubTab === "dept_assign"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>🏢 Department-Wise Assignment</span>
          </button>

          <button
            onClick={() => setActiveSubTab("emp_assign")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSubTab === "emp_assign"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>👤 Individual Employee Assignment</span>
          </button>

          <button
            onClick={() => setActiveSubTab("roster")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              activeSubTab === "roster"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <span>🗓️ Shift Roster ({allEmployees.length})</span>
          </button>
        </div>

        {/* Top Right Action Button: + Add Shift */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            type="button"
            onClick={() => handleOpenAddModal()}
            className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-black shadow-md shadow-blue-500/25 transition active:scale-95 flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <PlusIcon className="w-4 h-4 stroke-[3]" />
            <span>+ Add Shift</span>
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: SHIFT MASTER CATALOG ==================== */}
      {activeSubTab === "catalog" && (
        <div className="space-y-4">
          {/* Filters Bar with + Add Shift Button */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative flex-1 w-full">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search shifts by code, title, timing, department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 shadow-inner"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer shadow-inner"
              >
                <option value="ALL">All Departments</option>
                {allDepartments.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer shadow-inner"
              >
                <option value="ALL">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <button
                type="button"
                onClick={() => handleOpenAddModal()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
              >
                <PlusIcon className="w-4 h-4 stroke-[2.5]" />
                <span>+ Add Shift</span>
              </button>
            </div>
          </div>

          {/* Quick Standard Shift Templates Bar */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50/60 border border-blue-200/80 rounded-2xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <SparklesIcon className="w-5 h-5 text-blue-600 shrink-0" />
              <div>
                <span className="text-xs font-black text-slate-900 block">⚡ Standard Shift Quick Presets</span>
                <span className="text-[11px] text-slate-500 block">Click any standard template to quickly create or configure a standard shift:</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STANDARD_SHIFT_PRESETS.map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => handleOpenAddModal(preset)}
                  className="px-2.5 py-1.5 bg-white hover:bg-blue-600 hover:text-white border border-blue-200 rounded-xl text-[11px] font-bold text-slate-700 shadow-2xs transition flex items-center gap-1.5 cursor-pointer"
                  title={preset.desc}
                >
                  <span>{preset.emoji}</span>
                  <span>{preset.name}</span>
                  <span className="text-[10px] text-blue-600 hover:text-white font-mono">({preset.startTime} - {preset.endTime})</span>
                </button>
              ))}
            </div>
          </div>

          {/* Shift Cards Grid */}
          {filteredShifts.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
              <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <ClockIcon className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">No Shifts Found</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">Click the button below to add your first standard company shift.</p>
              <button
                type="button"
                onClick={() => handleOpenAddModal()}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition"
              >
                + Create New Shift
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredShifts.map((shift) => {
                const shiftCode = shift.shiftCode || shift.shift_code || `SHFT-${shift.id}`;
                const shiftName = shift.shiftName || shift.shift_name || "General Shift";
                const startTime = shift.startTime || shift.start_time || "09:00 AM";
                const endTime = shift.endTime || shift.end_time || "06:00 PM";
                const graceTime = shift.graceTime ?? shift.grace_time ?? 15;
                const breakMin = shift.breakDuration ?? shift.break_duration ?? 60;
                const dept = shift.department || "All Departments";
                const empAssigned = shift.employee || "All in Dept";
                const status = shift.status || "Active";
                const isOvernight = shift.isOvernight || shift.is_overnight || (String(startTime).toLowerCase().includes("pm") && String(endTime).toLowerCase().includes("am"));

                // Count employees assigned to this shift
                const shiftLabelPrefix = shiftName.toLowerCase();
                const matchedEmps = allEmployees.filter(e => e.shift && e.shift.toLowerCase().includes(shiftLabelPrefix));

                return (
                  <div
                    key={shift.id}
                    className="bg-white border border-slate-200/90 hover:border-blue-400 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-blue-50 text-blue-700 border border-blue-200 tracking-wider">
                            {shiftCode}
                          </span>
                          <h4 className="font-extrabold text-sm text-slate-900 mt-1.5 tracking-tight group-hover:text-blue-600 transition">
                            {shiftName}
                          </h4>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          String(status).toLowerCase() === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}>
                          {status}
                        </span>
                      </div>

                      {/* Shift Timings & Overnight Pill */}
                      <div className="my-3.5 bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500 font-semibold flex items-center gap-1.5">
                            <ClockIcon className="w-3.5 h-3.5 text-blue-500" />
                            Hours:
                          </span>
                          <span className="font-black text-slate-900 font-mono">
                            {startTime} — {endTime}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                          <span>Grace: <strong className="text-slate-700">{graceTime} mins</strong></span>
                          <span>Break: <strong className="text-slate-700">{breakMin} mins</strong></span>
                        </div>

                        {isOvernight && (
                          <div className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60 flex items-center gap-1">
                            <span>🌙 Overnight Shift (crosses midnight)</span>
                          </div>
                        )}
                      </div>

                      {/* Department & Employee Mapping Information */}
                      <div className="space-y-1.5 text-[11px] border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 font-medium">Department:</span>
                          <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                            {dept}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 font-medium">Assigned To:</span>
                          <span className="font-bold text-indigo-700 text-[10px]">
                            {empAssigned}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 font-medium">Mapped Employees:</span>
                          <span className="font-black text-blue-600 text-xs">
                            {matchedEmps.length} Employees
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Bar: Specific Shift Assignment + Edit + Delete */}
                    <div className="border-t border-slate-100 pt-3 mt-4 space-y-2">
                      {/* Quick Assign Buttons */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setQuickAssignModal({
                            isOpen: true,
                            shift,
                            targetType: "employee",
                            selectedEmpId: "",
                            selectedDept: "",
                            effectiveFrom: new Date().toISOString().split("T")[0],
                            remarks: ""
                          })}
                          className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                          title="Assign this specific shift to an individual employee"
                        >
                          <UserIcon className="w-3.5 h-3.5" />
                          <span>Assign Person</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setDeptShiftToAssign(shiftCode);
                            setSelectedDeptForAssign(dept !== "All Departments" ? dept : (allDepartments[0] || ""));
                            setActiveSubTab("dept_assign");
                          }}
                          className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                          title="Assign this shift to an entire department"
                        >
                          <BuildingOfficeIcon className="w-3.5 h-3.5" />
                          <span>Assign Dept</span>
                        </button>
                      </div>

                      {/* Edit & Delete Bar */}
                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(shift)}
                          className="px-3 py-1 bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 hover:border-blue-300 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <PencilSquareIcon className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteShift(shift)}
                          className="px-3 py-1 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-300 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: DEPARTMENT-WISE ASSIGNMENT ==================== */}
      {activeSubTab === "dept_assign" && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">🏢 Department-Wise Shift Assignment</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select an entire department or choose specific employees to assign a shift schedule in bulk.
            </p>
          </div>

          {deptAssignSuccess && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
              <span>{deptAssignSuccess}</span>
            </div>
          )}
          {deptAssignError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-bold flex items-center gap-2">
              <XMarkIcon className="w-4 h-4 text-rose-600" />
              <span>{deptAssignError}</span>
            </div>
          )}

          <form onSubmit={handleSaveDeptAssignment} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Select Department */}
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Target Department *
                </label>
                <select
                  value={selectedDeptForAssign}
                  onChange={(e) => {
                    setSelectedDeptForAssign(e.target.value);
                    setSelectedEmpIds([]);
                  }}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer"
                  required
                >
                  <option value="">-- Choose Department --</option>
                  {allDepartments.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Select Shift to Assign */}
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Select Shift to Assign *
                </label>
                <select
                  value={deptShiftToAssign}
                  onChange={(e) => setDeptShiftToAssign(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer"
                  required
                >
                  <option value="">-- Choose Shift --</option>
                  {records.map(s => {
                    const sName = s.shiftName || s.shift_name;
                    const sStart = s.startTime || s.start_time || "09:00 AM";
                    const sEnd = s.endTime || s.end_time || "06:00 PM";
                    const code = s.shiftCode || s.shift_code || "SHFT";
                    return (
                      <option key={s.id} value={code}>
                        [{code}] {sName} ({sStart} - {sEnd})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Department Employees List */}
            {selectedDeptForAssign && (
              <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-xs text-slate-800">
                      Employees in {selectedDeptForAssign} ({deptEmployees.length})
                    </span>
                    <span className="text-[11px] text-blue-600 font-bold">
                      ({selectedEmpIds.length} Selected)
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleSelectAllDept}
                    className="text-xs text-blue-600 hover:text-blue-800 font-extrabold cursor-pointer"
                  >
                    {selectedEmpIds.length === deptEmployees.length && deptEmployees.length > 0
                      ? "Deselect All"
                      : "Select All"}
                  </button>
                </div>

                {deptEmployees.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-4 text-center">No active employees found in this department.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
                    {deptEmployees.map(emp => {
                      const isSelected = selectedEmpIds.includes(emp.id);
                      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employeeName || emp.email;
                      const code = emp.employeeCode || emp.empCode || emp.employeeId || "";
                      return (
                        <div
                          key={emp.id}
                          onClick={() => handleToggleEmp(emp.id)}
                          className={`p-2.5 rounded-xl border transition flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? "bg-blue-50 border-blue-400 text-blue-900 shadow-2xs"
                              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <div className="overflow-hidden">
                            <span className="font-extrabold text-xs block truncate">{name}</span>
                            <span className="text-[10px] text-slate-500 font-mono block">
                              {code} • {emp.shift ? emp.shift : "No Shift"}
                            </span>
                          </div>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                            className="rounded text-blue-600 pointer-events-none h-4 w-4"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Effective Dates & Remarks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1 uppercase tracking-wider">
                  Effective From *
                </label>
                <input
                  type="date"
                  value={deptEffectiveFrom}
                  onChange={(e) => setDeptEffectiveFrom(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1 uppercase tracking-wider">
                  Effective To (Optional)
                </label>
                <input
                  type="date"
                  value={deptEffectiveTo}
                  onChange={(e) => setDeptEffectiveTo(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1 uppercase tracking-wider">
                Assignment Remarks / Reason
              </label>
              <textarea
                rows={2}
                value={deptRemarks}
                onChange={(e) => setDeptRemarks(e.target.value)}
                placeholder="E.g., Q4 rotation policy update or standard departmental shift assignment..."
                className="w-full text-xs font-semibold border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-900"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={deptAssignLoading || selectedEmpIds.length === 0}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-xs px-6 py-3 rounded-xl shadow-md shadow-blue-500/20 transition cursor-pointer flex items-center gap-2"
              >
                {deptAssignLoading ? (
                  <span>Applying shift to database...</span>
                ) : (
                  <span>Confirm & Assign Shift to {selectedEmpIds.length} Selected Employees</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== TAB 3: INDIVIDUAL EMPLOYEE ASSIGNMENT ==================== */}
      {activeSubTab === "emp_assign" && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">👤 Individual Employee Shift Assignment</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Change or assign a specific shift for an individual employee without affecting their department's baseline configuration.
            </p>
          </div>

          {indAssignSuccess && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircleIcon className="w-4 h-4 text-emerald-600" />
              <span>{indAssignSuccess}</span>
            </div>
          )}
          {indAssignError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-bold flex items-center gap-2">
              <XMarkIcon className="w-4 h-4 text-rose-600" />
              <span>{indAssignError}</span>
            </div>
          )}

          {/* Search Box */}
          <div className="space-y-2">
            <label className="block text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              Search Employee by Name, ID, or Department
            </label>
            <div className="relative">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Type employee name (e.g., Akansha, Rahul, TVN2007, EMP-071440)..."
                value={empSearchQuery}
                onChange={(e) => setEmpSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            {searchedIndividualEmployees.length > 0 && !selectedIndividualEmp && (
              <div className="bg-white border border-slate-200 rounded-2xl shadow-lg p-2 max-h-56 overflow-y-auto space-y-1">
                {searchedIndividualEmployees.map(emp => {
                  const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employeeName || emp.email;
                  const code = emp.employeeCode || emp.empCode || emp.employeeId || "";
                  return (
                    <div
                      key={emp.id}
                      onClick={() => {
                        setSelectedIndividualEmp(emp);
                        setEmpSearchQuery(name);
                      }}
                      className="px-3.5 py-2 hover:bg-blue-50/80 rounded-xl cursor-pointer flex items-center justify-between text-xs transition"
                    >
                      <div>
                        <span className="font-extrabold text-slate-900">{name}</span>
                        <span className="text-slate-500 ml-2 font-medium">({code}) • {emp.department || "No Department"}</span>
                      </div>
                      <span className="text-[10px] font-bold text-blue-600 bg-blue-100/60 px-2 py-0.5 rounded">
                        Curr: {emp.shift || "General Shift"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Employee Card */}
          {selectedIndividualEmp && (
            <div className="bg-blue-50/60 border border-blue-200/80 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-black text-sm flex items-center justify-center">
                  {(selectedIndividualEmp.firstName || selectedIndividualEmp.employeeName || "E")[0].toUpperCase()}
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">
                    {`${selectedIndividualEmp.firstName || ""} ${selectedIndividualEmp.lastName || ""}`.trim() || selectedIndividualEmp.employeeName}
                  </h4>
                  <p className="text-[11px] text-slate-600 font-semibold">
                    Code: {selectedIndividualEmp.employeeCode || selectedIndividualEmp.employeeId || "EMP"} • Dept: {selectedIndividualEmp.department || "Operations"} • Desig: {selectedIndividualEmp.designation || "Staff"}
                  </p>
                  <p className="text-[11px] text-blue-700 font-bold mt-0.5">
                    Current Shift: {selectedIndividualEmp.shift || "General Shift (09:00 - 18:00)"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedIndividualEmp(null);
                  setEmpSearchQuery("");
                }}
                className="text-xs text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
              >
                Change
              </button>
            </div>
          )}

          {/* Assignment Form */}
          {selectedIndividualEmp && (
            <form onSubmit={handleSaveIndividualAssignment} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Select Specific Shift to Assign *
                  </label>
                  <select
                    value={indShiftToAssign}
                    onChange={(e) => setIndShiftToAssign(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer"
                    required
                  >
                    <option value="">-- Choose Shift --</option>
                    {records.map(s => {
                      const sName = s.shiftName || s.shift_name;
                      const sStart = s.startTime || s.start_time || "09:00 AM";
                      const sEnd = s.endTime || s.end_time || "06:00 PM";
                      const code = s.shiftCode || s.shift_code || "SHFT";
                      return (
                        <option key={s.id} value={code}>
                          [{code}] {sName} ({sStart} - {sEnd})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                    Effective From *
                  </label>
                  <input
                    type="date"
                    value={indEffectiveFrom}
                    onChange={(e) => setIndEffectiveFrom(e.target.value)}
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1 uppercase tracking-wider">
                  Remarks / Reason for Specific Assignment
                </label>
                <textarea
                  rows={2}
                  value={indRemarks}
                  onChange={(e) => setIndRemarks(e.target.value)}
                  placeholder="E.g., Special project night shift deployment requested by employee manager..."
                  className="w-full text-xs font-semibold border border-slate-300 rounded-xl p-3 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 text-slate-900"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={indAssignLoading}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs px-6 py-3 rounded-xl shadow-md shadow-blue-500/20 transition cursor-pointer flex items-center gap-2"
                >
                  {indAssignLoading ? (
                    <span>Assigning Shift...</span>
                  ) : (
                    <span>Confirm & Update Employee Shift</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ==================== TAB 4: SHIFT ROSTER & QUICK INLINE ASSIGNMENT ==================== */}
      {activeSubTab === "roster" && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">🗓️ Shift Allocation Roster</h3>
              <p className="text-xs text-slate-500 mt-0.5">Live view of current shifts assigned across all active personnel. Reassign shifts in 1 click.</p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Search roster..."
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                className="px-3.5 py-1.5 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <select
                value={rosterDeptFilter}
                onChange={(e) => setRosterDeptFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Departments</option>
                {allDepartments.map(d => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50/80 text-slate-600 font-extrabold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Current Shift</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Quick Change Shift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rosterEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 italic">No matching employees in roster.</td>
                  </tr>
                ) : (
                  rosterEmployees.map((emp) => {
                    const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employeeName || emp.email;
                    const code = emp.employeeCode || emp.empCode || emp.employeeId || "—";
                    const dept = emp.department || "Operations";
                    const shift = emp.shift || "General Shift (09:00 - 18:00)";

                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/80 transition font-medium">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-black text-xs flex items-center justify-center">
                              {name[0].toUpperCase()}
                            </div>
                            <span className="font-extrabold text-slate-900">{name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-600">{code}</td>
                        <td className="py-3 px-4 text-slate-800">{dept}</td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 bg-blue-50 text-blue-700 font-bold rounded-lg border border-blue-200/60 inline-block text-[11px]">
                            {shift}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                handleQuickAssignToEmp(emp.id, e.target.value);
                              }
                            }}
                            className="px-2.5 py-1 bg-slate-50 hover:bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-500 cursor-pointer shadow-2xs"
                          >
                            <option value="">-- Assign Specific Shift --</option>
                            {records.map(s => {
                              const sName = s.shiftName || s.shift_name;
                              const sStart = s.startTime || s.start_time || "09:00 AM";
                              const sEnd = s.endTime || s.end_time || "06:00 PM";
                              const sLabel = `${sName} (${sStart} - ${sEnd})`;
                              return (
                                <option key={s.id} value={sLabel}>
                                  {s.shiftCode ? `[${s.shiftCode}] ` : ""}{sLabel}
                                </option>
                              );
                            })}
                          </select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== MODAL 1: ADD / EDIT SHIFT MASTER ==================== */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xl">⏱️</span>
                <h3 className="text-base font-black text-slate-900">
                  {editingShift ? "Edit Shift Master" : "Add New Shift Master"}
                </h3>
              </div>
              <button
                onClick={() => setShowShiftModal(false)}
                className="h-8 w-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {shiftModalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-bold">
                {shiftModalError}
              </div>
            )}

            {/* Standard Shift Presets Section (for 1-click filling) */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50/70 border border-blue-200/80 rounded-2xl p-3 space-y-2">
              <div className="flex items-center gap-1.5">
                <SparklesIcon className="w-4 h-4 text-blue-600" />
                <span className="text-[11px] font-black uppercase text-blue-900 tracking-wider">
                  ⚡ 1-Click Standard Shift Presets
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_SHIFT_PRESETS.map((preset) => (
                  <button
                    key={preset.code}
                    type="button"
                    onClick={() => {
                      setShiftForm(prev => ({
                        ...prev,
                        shiftCode: preset.code,
                        shiftName: preset.name,
                        startTime: preset.startTime,
                        endTime: preset.endTime,
                        graceTime: preset.graceTime,
                        breakDuration: preset.breakDuration,
                        isOvernight: preset.isOvernight,
                        department: preset.department,
                        description: preset.desc
                      }));
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-blue-600 hover:text-white border border-blue-200 rounded-lg text-[11px] font-bold text-slate-700 transition cursor-pointer"
                  >
                    <span>{preset.emoji}</span>
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveShift} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Shift Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. GEN, MORN-01, OP-09..."
                    value={shiftForm.shiftCode}
                    onChange={(e) => setShiftForm({ ...shiftForm, shiftCode: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Shift Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. General Shift, Night shift..."
                    value={shiftForm.shiftName}
                    onChange={(e) => setShiftForm({ ...shiftForm, shiftName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Start Time *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 09:00 AM or 09:00:00"
                    value={shiftForm.startTime}
                    onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    End Time *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 06:00 PM or 18:00:00"
                    value={shiftForm.endTime}
                    onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Grace Period (Mins)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={shiftForm.graceTime}
                    onChange={(e) => setShiftForm({ ...shiftForm, graceTime: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Break Duration (Mins)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="180"
                    value={shiftForm.breakDuration}
                    onChange={(e) => setShiftForm({ ...shiftForm, breakDuration: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Department Scope */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Department Scope
                  </label>
                  <select
                    value={shiftForm.department}
                    onChange={(e) => setShiftForm({ ...shiftForm, department: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="All Departments">All Departments (Company-wide)</option>
                    {allDepartments.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={shiftForm.status}
                    onChange={(e) => setShiftForm({ ...shiftForm, status: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Overnight Shift Toggle */}
              <div className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200/80">
                <input
                  type="checkbox"
                  id="chk_overnight"
                  checked={!!shiftForm.isOvernight}
                  onChange={(e) => setShiftForm({ ...shiftForm, isOvernight: e.target.checked ? 1 : 0 })}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                />
                <label htmlFor="chk_overnight" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                  Overnight Shift (Timing crosses midnight into next calendar day)
                </label>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                  Description / Operational Notes
                </label>
                <textarea
                  rows="2"
                  placeholder="Optional shift notes, applicability guidelines..."
                  value={shiftForm.description}
                  onChange={(e) => setShiftForm({ ...shiftForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowShiftModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={shiftModalLoading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-md transition active:scale-95 cursor-pointer"
                >
                  {shiftModalLoading ? "Saving..." : (editingShift ? "Save Changes" : "Create Shift")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: QUICK ASSIGN SPECIFIC SHIFT ==================== */}
      {quickAssignModal.isOpen && quickAssignModal.shift && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Assign Shift: {quickAssignModal.shift.shiftName || quickAssignModal.shift.shift_name}
                </h3>
                <span className="text-xs font-mono font-bold text-blue-600">
                  Timing: {quickAssignModal.shift.startTime || quickAssignModal.shift.start_time} — {quickAssignModal.shift.endTime || quickAssignModal.shift.end_time}
                </span>
              </div>
              <button
                onClick={() => setQuickAssignModal({ ...quickAssignModal, isOpen: false, shift: null })}
                className="h-8 w-8 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {quickAssignError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-bold">
                {quickAssignError}
              </div>
            )}

            <form onSubmit={handleExecuteQuickAssign} className="space-y-3.5 text-xs">
              {/* Target Type Toggle: Specific Employee vs Department */}
              <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setQuickAssignModal({ ...quickAssignModal, targetType: "employee" })}
                  className={`flex-1 py-1.5 rounded-lg text-center transition cursor-pointer ${
                    quickAssignModal.targetType === "employee" ? "bg-white text-blue-600 shadow-xs font-black" : "text-slate-600"
                  }`}
                >
                  👤 Specific Employee
                </button>
                <button
                  type="button"
                  onClick={() => setQuickAssignModal({ ...quickAssignModal, targetType: "department" })}
                  className={`flex-1 py-1.5 rounded-lg text-center transition cursor-pointer ${
                    quickAssignModal.targetType === "department" ? "bg-white text-indigo-600 shadow-xs font-black" : "text-slate-600"
                  }`}
                >
                  🏢 Whole Department
                </button>
              </div>

              {quickAssignModal.targetType === "employee" ? (
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Choose Employee *
                  </label>
                  <select
                    value={quickAssignModal.selectedEmpId}
                    onChange={(e) => setQuickAssignModal({ ...quickAssignModal, selectedEmpId: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer"
                    required
                  >
                    <option value="">-- Select Employee to Assign --</option>
                    {allEmployees.map(emp => {
                      const name = `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.employeeName;
                      return (
                        <option key={emp.id} value={emp.id}>
                          {name} ({emp.employeeCode || emp.empCode || "EMP"}) • {emp.department || "General"}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                    Choose Department *
                  </label>
                  <select
                    value={quickAssignModal.selectedDept}
                    onChange={(e) => setQuickAssignModal({ ...quickAssignModal, selectedDept: e.target.value })}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer"
                    required
                  >
                    <option value="">-- Select Target Department --</option>
                    {allDepartments.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                  Effective From *
                </label>
                <input
                  type="date"
                  value={quickAssignModal.effectiveFrom}
                  onChange={(e) => setQuickAssignModal({ ...quickAssignModal, effectiveFrom: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1">
                  Remarks (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Optional assignment note..."
                  value={quickAssignModal.remarks}
                  onChange={(e) => setQuickAssignModal({ ...quickAssignModal, remarks: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setQuickAssignModal({ ...quickAssignModal, isOpen: false, shift: null })}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickAssignLoading}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-md cursor-pointer"
                >
                  {quickAssignLoading ? "Assigning..." : "Confirm Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShiftMaster;
