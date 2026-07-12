import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LogOut, Leaf, Users, ShieldAlert, Trophy,
  Globe, ChevronRight, ShieldCheck
} from 'lucide-react';
import { RoleGuard } from './RoleGuard';

interface SidebarLayoutProps {
  children: React.ReactNode;
}

export default function SidebarLayout({ children }: SidebarLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { label: 'Environmental', path: '/environmental', icon: Leaf, color: 'text-emerald-500 hover:bg-emerald-50' },
    { label: 'Social Impact', path: '/social', icon: Users, color: 'text-blue-500 hover:bg-blue-50' },
    { label: 'Governance', path: '/governance', icon: ShieldAlert, color: 'text-purple-500 hover:bg-purple-50' },
    { label: 'Gamification Hub', path: '/gamification', icon: Trophy, color: 'text-amber-500 hover:bg-amber-50' },
  ];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans flex flex-col lg:flex-row">
      
      {/* Sidebar Navigation */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-gray-200 p-6 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-8">
            <Leaf className="h-7 w-7 text-emerald-500" />
            <span className="text-2xl font-extrabold bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent">EcoSphere</span>
          </div>

          {/* Home Button */}
          <button
            onClick={() => navigate('/dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-all cursor-pointer mb-3 ${
              location.pathname === '/dashboard'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/25'
                : 'bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-700 border border-emerald-200 hover:from-emerald-500 hover:to-teal-500 hover:text-white hover:shadow-lg hover:shadow-emerald-500/25 hover:border-transparent'
            }`}
          >
            <Globe className="h-4 w-4 flex-shrink-0" />
            <span>Home / Dashboard</span>
          </button>

          <div className="border-t border-gray-100 pt-3">
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const isActive = location.pathname.startsWith(item.path);
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                    isActive ? 'bg-gray-100 text-gray-900 font-bold' : 'text-gray-600'
                  } ${item.color}`}
                >
                  <span className="flex items-center gap-2.5">
                    <item.icon className="h-4 w-4" /> {item.label}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 opacity-65" />
                </button>
              );
            })}

            <RoleGuard allowedRoles={['Admin', 'ESGManager', 'DeptHead']}>
              <button
                onClick={() => navigate('/approval-queue')}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  location.pathname === '/approval-queue' ? 'bg-emerald-50 text-emerald-600' : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" /> Approval Queue
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-65" />
              </button>
            </RoleGuard>
          </nav>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center font-bold text-sm">
              {user?.name.substring(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-bold text-gray-800">{user?.name}</p>
              <p className="text-xs text-gray-500 capitalize">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2 border border-gray-200 hover:border-red-200 rounded-xl text-sm font-semibold text-gray-600 hover:text-red-500 hover:bg-red-50 transition-all cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> Log Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-6 lg:p-8 max-w-7xl mx-auto overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
