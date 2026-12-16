import { useEffect, useState } from "react";
import { Outlet, useLocation, Navigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { useAuth } from "../auth/AuthProvider";

const MainLayout = () => {
  const { user } = useAuth();
  const [isPinned, setIsPinned] = useState(() => {
    const saved = localStorage.getItem("sidebar_pinned");
    return saved === null ? true : saved === "true";
  });
  const [isOpen, setIsOpen] = useState(isPinned);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  useEffect(() => {
    localStorage.setItem("sidebar_pinned", isPinned);
    if (isPinned) {
      setIsOpen(true);
    }
  }, [isPinned]);

  useEffect(() => {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      setIsOpen(false);
    }
  }, [location.pathname]);

  const isSuperAdminRoute = location.pathname.startsWith("/super-admin");

  if (isSuperAdminRoute) {
    return (
      <div className="smarthr-app-shell min-h-screen flex flex-col">
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
        <footer className="bg-white border-t border-[#EDEDED] px-6 py-3.5 text-xs text-[#6B7280] flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>2014 - 2026 © <strong className="text-[#202C4B]">TechnoHR</strong>. All rights reserved.</span>
          <span>Enterprise Multi-Tenant HRMS</span>
        </footer>
      </div>
    );
  }

  return (
    <div className="smarthr-app-shell min-h-screen flex flex-col">
      <Sidebar
        isOpen={isOpen}
        setIsOpen={setIsOpen}
        isPinned={isPinned}
        setIsPinned={setIsPinned}
      />

      <div
        className={`transition-all duration-300 min-w-0 flex-1 flex flex-col ${
          isOpen ? "lg:ml-64" : "lg:ml-20"
        }`}
      >
        <Navbar isOpen={isOpen} setIsOpen={setIsOpen} />

        <main className="smarthr-main-content min-w-0 flex-1 px-3.5 py-4 sm:px-5 lg:p-6">
          <Outlet />
        </main>

        <footer className="bg-white border-t border-[#EDEDED] px-6 py-3.5 text-xs text-[#6B7280] flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>2014 - 2026 © <strong className="text-[#202C4B]">TechnoHR</strong>. All rights reserved.</span>
          <span>Enterprise Multi-Tenant HRMS</span>
        </footer>
      </div>
    </div>
  );
};

export default MainLayout;
