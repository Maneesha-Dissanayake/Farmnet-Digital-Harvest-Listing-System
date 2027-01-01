import React, {useState } from "react";
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ShieldAlert,
  MessageSquare,
  LineChart,
  Settings2,
  Settings,
  LogOut,
  FileText,
  Menu,
  X
} from 'lucide-react';

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

const handleNavClick = () => {
  if (window.innerWidth < 768) {
    setIsOpen(false);
  }
};

  // Helper function to check active routes
  const isActive = (path) => {
    if (path === '/admin/dashboard' && location.pathname === '/') return true;
    return location.pathname.includes(path);
  };

  // Independent logout handler for all admin pages
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    sessionStorage.removeItem('token');

    navigate('/login', { replace: true });
  };

  return (
    <>
      {/* Mobile Menu Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle Admin Sidebar"
        className="md:hidden fixed top-4 left-4 z-50 p-2.5 rounded-xl bg-[#2A2D34] text-gray-200 border border-gray-700 shadow-lg"
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Dimmed Backdrop (Mobile Only) */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
        />
      )}
    < aside className={`fixed md:sticky md:top-0 inset-y-0 left-0 z-40 w-[260px] bg-[#2A2D34] text-gray-300 h-screen overflow-y-auto flex flex-col justify-between shrink-0 font-sans transition-transform duration-300 ease-in-out ${
      isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
    }`}
      >
 
      <div>
        {/* Branding Area */}
        <div className="p-6 flex flex-col items-center border-b border-gray-700">
          <img
            src="/favicon.png"
            alt="FarmNet"
            className="items-start px-7 h-20 w-auto object-contain transition-transform duration-200 hover:scale-105 [filter:brightness(1.35)_saturate(1.15)_contrast(1.08)]"
          />
          <h2 className="text-[#86EFAC] text-xl font-bold tracking-wide">Admin Panel</h2>
          <p className="text-[10px] text-gray-400 tracking-widest text-center mt-1">
            TECHNOLOGICAL<br />STEWARDSHIP
          </p>
        </div>

        {/* Navigation Menu */}
        <nav className="mt-6 px-4 space-y-1">
          <Link
            to="/admin/dashboard"
            onClick={handleNavClick}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive('/admin/dashboard') ? 'text-white bg-gray-700/50' : 'hover:text-white hover:bg-gray-700/30'}`}
          >
            <LayoutDashboard size={20} />
            <span className="font-medium text-sm">Overview</span>
          </Link>

          <Link
            to="/admin/users"
            onClick={handleNavClick}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive('/admin/users') ? 'text-white bg-gray-700/50' : 'hover:text-white hover:bg-gray-700/30'}`}
          >
            <Users size={20} />
            <span className="font-medium text-sm">User Management</span>
          </Link>

          <Link
            to="/admin/ads"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive('/admin/ads') ? 'text-white bg-gray-700/50' : 'hover:text-white hover:bg-gray-700/30'}`}
          >
            <ShieldAlert size={20} />
            <span className="font-medium text-sm">Ad Moderation</span>
          </Link>

          <Link
            to="/admin/report-update"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive('/admin/report-update') ? 'text-white bg-gray-700/50' : 'hover:text-white hover:bg-gray-700/30'}`}
          >
            <MessageSquare size={20} />
            <span className="font-medium text-sm">Report Updates</span>
          </Link>

          <Link
            to="/admin/analytics"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive('/admin/analytics') ? 'text-white bg-gray-700/50' : 'hover:text-white hover:bg-gray-700/30'}`}
          >
            <LineChart size={20} />
            <span className="font-medium text-sm">Analytics</span>
          </Link>

          <Link
            to="/admin/category-setup"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive('/admin/category-setup') ? 'text-white bg-gray-700/50' : 'hover:text-white hover:bg-gray-700/30'}`}
          >
            <Settings2 size={20} />
            <span className="font-medium text-sm">Category Setup</span>
          </Link>

          <Link
            to="/admin/settings"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive('/admin/settings') ? 'text-white bg-gray-700/50' : 'hover:text-white hover:bg-gray-700/30'}`}
          >
            <Settings size={20} />
            <span className="font-medium text-sm">Settings</span>
          </Link>
        </nav>
      </div>

      {/* Action Buttons at Bottom */}
      <div className="p-4">
        <Link
          to="/admin/reports"
          className="w-full flex items-center justify-center gap-2 bg-[#86EFAC] text-green-950 px-4 py-3 rounded-lg font-semibold text-sm hover:bg-green-400 transition-colors mb-3"
        >
          <FileText size={18} /> Summary Report
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-red-400 bg-red-500/10 hover:bg-red-500/20 rounded-lg transition-all duration-200 group cursor-pointer"
        >
          <LogOut size={18} className="text-red-400 group-hover:scale-110 transition-transform" />
          <span>Log Out</span>
        </button>
      </div>
    </aside>
    </>
  );
};

export default Sidebar;