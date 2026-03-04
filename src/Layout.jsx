const db = globalThis.__B44_DB__ || {
  auth: { isAuthenticated: async () => false, me: async () => null },
  entities: new Proxy({}, { get: () => ({ filter: async () => [], get: async () => null, create: async () => ({}), update: async () => ({}), delete: async () => ({}) }) }),
  integrations: { Core: { UploadFile: async () => ({ file_url: '' }) } }
};

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

import {
  Infinity, LayoutDashboard, Users, Settings, Bell,
  LogOut, Menu, X, BookMarked, ChevronRight, ClipboardList, BookOpen
} from "lucide-react";
import AnnouncementBar from "./components/library/AnnouncementBar";

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    db.auth.me().then(setUser).catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.role === "admin") {
      db.entities.Notification.filter({ is_read: false }).then(n => setUnreadCount(n.length)).catch(() => {});
    }
  }, [user]);

  const isAdmin = user?.role === "admin";

  const adminNav = [
    { label: "Dashboard", page: "Dashboard", icon: LayoutDashboard },
    { label: "Collection", page: "Collection", icon: BookMarked },
    { label: "Borrowing", page: "BorrowingLogs", icon: ClipboardList },
    { label: "Users", page: "UserManagement", icon: Users },
    { label: "Settings", page: "AdminSettings", icon: Settings },
  ];

  const userNav = [
    { label: "Browse", page: "Browse", icon: BookOpen },
    { label: "My Loans", page: "MyLoans", icon: ClipboardList },
  ];

  const navItems = isAdmin ? adminNav : userNav;

  return (
    <div className="min-h-screen bg-[#F8F7F4] flex">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        * { font-family: 'Inter', sans-serif; }
        .nav-link { transition: all 0.2s ease; }
        .nav-link:hover { background: rgba(99,102,241,0.08); }
        .nav-link.active { background: rgba(99,102,241,0.12); color: #6366F1; }
      `}</style>

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-100 flex flex-col transform transition-transform duration-300 ease-in-out
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0 lg:static lg:flex`}>
        
        {/* Logo */}
        <div className="h-16 flex items-center px-6 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Infinity className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="text-lg font-semibold text-gray-900 tracking-tight">BOOKLOOP</span>
              <p className="text-[10px] text-gray-400 leading-none tracking-wide">ADN-LRMS</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="ml-auto lg:hidden text-gray-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {navItems.map(({ label, page, icon: Icon }) => {
            const isActive = currentPageName === page;
            return (
              <Link
                key={page}
                to={createPageUrl(page)}
                onClick={() => setSidebarOpen(false)}
                className={`nav-link flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive ? "active text-indigo-600" : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <Icon className="w-4.5 h-4.5 w-[18px] h-[18px]" />
                {label}
                {isActive && <ChevronRight className="w-3.5 h-3.5 ml-auto text-indigo-400" />}
              </Link>
            );
          })}
        </nav>

        {/* User footer */}
        {user && (
          <div className="px-3 py-4 border-t border-gray-100">
            <div className="flex items-center gap-3 px-3 py-2 rounded-lg">
              <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
                <span className="text-xs font-semibold text-indigo-600">
                  {user.full_name?.charAt(0)?.toUpperCase() || "U"}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{user.full_name}</p>
                <p className="text-xs text-gray-400 truncate">{isAdmin ? "Admin" : "Member"}</p>
              </div>
            </div>
            <button
              onClick={() => db.auth.logout()}
              className="mt-1 flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-500 hover:text-red-500 rounded-lg nav-link"
            >
              <LogOut className="w-4 h-4" /> Sign out
            </button>
          </div>
        )}
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/20 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-16 bg-white border-b border-gray-100 flex items-center px-4 lg:px-6 gap-4 sticky top-0 z-30">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-500">
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1" />
          {isAdmin && (
            <Link to={createPageUrl("Notifications")} className="relative p-2 text-gray-500 hover:text-indigo-600 transition-colors">
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-[10px] text-white font-bold">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
          )}
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          <AnnouncementBar />
          {children}
        </main>
      </div>
    </div>
  );
}