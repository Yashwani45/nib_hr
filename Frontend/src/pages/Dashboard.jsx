import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

const Dashboard = () => {
  const { user } = useAuth();
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const userRole = typeof user?.role === "object" ? user?.role?.name : user?.role;
  const roleName = userRole?.toLowerCase() || "employee";

  // SuperAdmin routes to the SuperAdmin Console
  if (roleName === "superadmin") {
    return <Navigate to="/super-admin/dashboard" replace />;
  }
  // Admin routes to Admin Dashboard
  if (roleName === "admin") {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (roleName === "manager" || roleName === "departmenthead" || roleName === "department head" || roleName === "hod") {
    return <Navigate to="/department-head/dashboard" replace />;
  }
  if (roleName === "hr" || roleName === "hradmin") {
    return <Navigate to="/hr/dashboard" replace />;
  }
  if (roleName === "accountant" || roleName === "finance") {
    return <Navigate to="/accountant/dashboard" replace />;
  }
  if (roleName === "receptionist") {
    return <Navigate to="/receptionist/dashboard" replace />;
  }
  if (roleName === "departmenthr") {
    const targetTab = user?.departmentName ? encodeURIComponent(user.departmentName) : "Department%20Dashboard";
    return <Navigate to={`/hr-hub?category=DEPARTMENT&tab=${targetTab}`} replace />;
  }

  // Employee routes to employee dashboard
  if (roleName === "employee") {
    return <Navigate to="/employee/dashboard" replace />;
  }

  // Fallback to employee dashboard
  return <Navigate to="/employee/dashboard" replace />;
};




export default Dashboard;
