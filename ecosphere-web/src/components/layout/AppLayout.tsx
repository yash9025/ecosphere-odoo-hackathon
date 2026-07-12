import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ScoreRing } from '../ui/ScoreRing';
import { 
  Bell, Search, Menu, X, LogOut, Globe, Leaf, Users, ShieldAlert, 
  Trophy, Settings, ShieldCheck, Activity, Award, Gift, Target,
  MoreHorizontal, FileText, ChevronRight
} from 'lucide-react';
import api from '../../lib/axios';

interface NavItem {
  label: string;
  path: string;
  icon: React.ElementType;
}

const NAV_CONFIG: Record<string, NavItem[]> = {
  Admin: [
    { label: 'Org Dashboard', path: '/dashboard', icon: Globe },
    { label: 'Environmental', path: '/environmental', icon: Leaf },
    { label: 'Social Impact', path: '/social', icon: Users },
    { label: 'Governance', path: '/governance', icon: ShieldAlert },
    { label: 'Gamification', path: '/gamification', icon: Trophy },
    { label: 'My Passport', path: '/passport', icon: Activity },
  ],
  ESGManager: [
    { label: 'Org Dashboard', path: '/dashboard', icon: Globe },
    { label: 'Environmental', path: '/environmental', icon: Leaf },
    { label: 'Social Impact', path: '/social', icon: Users },
    { label: 'Governance', path: '/governance', icon: ShieldAlert },
    { label: 'Gamification', path: '/gamification', icon: Trophy },
    { label: 'Approvals', path: '/approval-queue', icon: ShieldCheck },
    { label: 'My Passport', path: '/passport', icon: Activity },
  ],
  DeptHead: [
    { label: 'My Department', path: '/dashboard', icon: Activity },
    { label: 'Approvals', path: '/approval-queue', icon: ShieldCheck },
    { label: 'My Passport', path: '/passport', icon: Activity },
  ],
  Employee: [
    { label: 'My ESG', path: '/dashboard', icon: Globe },
    { label: 'CSR Activities', path: '/social', icon: Users },
    { label: 'Gamification', path: '/gamification', icon: Trophy },
    { label: 'My Passport', path: '/passport', icon: Activity },
  ]
};

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [orgScore, setOrgScore] = useState(0);

  const role = user?.role || 'Employee';
  const navItems = NAV_CONFIG[role] || NAV_CONFIG.Employee;

  // Poll or socket listen for org score. For now, fetch it once.
  useEffect(() => {
    if (role === 'Admin' || role === 'ESGManager') {
      api.get('/dashboard/summary').then(res => {
        if (res.data?.data?.totalScore) setOrgScore(res.data.data.totalScore);
      }).catch(() => {});
    } else if (user?.departmentId) {
      api.get(`/dashboard/summary?departmentId=${user.departmentId}`).then(res => {
        if (res.data?.data?.totalScore) setOrgScore(res.data.data.totalScore);
      }).catch(() => {});
    }
  }, [role, user]);

  return (
    <div className="min-h-screen bg-canvas flex flex-col md:flex-row overflow-hidden">
      
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between bg-forest-900 text-white p-4">
        <div className="flex items-center gap-2">
          <Leaf className="h-6 w-6 text-moss-400" />
          <span className="font-display font-semibold text-lg tracking-tight">EcoSphere</span>
        </div>
        <button onClick={() => setIsMobileOpen(!isMobileOpen)}>
          {isMobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Nav Rail (Desktop & Mobile) */}
      <nav className={`
        fixed md:static inset-y-0 left-0 z-50 bg-forest-900 text-canopy-100 flex flex-col
        transition-all duration-300 ease-in-out shrink-0
        ${expanded ? 'w-64' : 'w-[72px]'} 
        ${isMobileOpen ? 'translate-x-0 w-64' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Nav Header */}
        <div className="h-16 flex items-center px-4 justify-between shrink-0 border-b border-forest-700/50">
          <div className="flex items-center gap-3 overflow-hidden">
            <Leaf className="h-7 w-7 text-moss-400 shrink-0" />
            <span className={`font-display font-semibold text-xl text-white tracking-tight transition-opacity duration-300 ${expanded ? 'opacity-100' : 'opacity-0 hidden md:block md:w-0'}`}>
              EcoSphere
            </span>
          </div>
          <button onClick={() => setExpanded(!expanded)} className="hidden md:block p-1 hover:bg-forest-700 rounded-lg text-canopy-100">
            <Menu className="h-5 w-5" />
          </button>
        </div>

        {/* Nav Items */}
        <div className="flex-1 py-6 px-3 overflow-y-auto space-y-1.5 custom-scrollbar">
          {navItems.map((item) => {
            const isActive = location.pathname.startsWith(item.path);
            return (
              <button
                key={item.label}
                onClick={() => {
                  navigate(item.path);
                  setIsMobileOpen(false);
                }}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all group
                  ${isActive ? 'bg-forest-700 text-white shadow-inner' : 'hover:bg-forest-700/50 text-canopy-100'}
                  ${!expanded && 'justify-center'}
                `}
                title={!expanded ? item.label : undefined}
              >
                <item.icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-moss-400' : 'group-hover:text-white'}`} />
                {expanded && (
                  <span className="font-sans text-sm font-medium tracking-wide truncate">
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-forest-700/50">
          <div className={`flex items-center gap-3 ${!expanded && 'justify-center'}`}>
            <div className="h-10 w-10 shrink-0 bg-moss-400/20 text-moss-400 rounded-full flex items-center justify-center font-bold text-sm border border-moss-400/30">
              {user?.name.substring(0, 2).toUpperCase()}
            </div>
            {expanded && (
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-bold text-white truncate">{user?.name}</p>
                <p className="text-[11px] text-lichen-300 font-mono truncate">{role}</p>
              </div>
            )}
          </div>
          <button
            onClick={logout}
            className={`w-full mt-3 flex items-center gap-2 py-2 rounded-lg text-xs font-semibold text-canopy-100 hover:text-white hover:bg-red-500/20 transition-all ${!expanded && 'justify-center'}`}
            title={!expanded ? 'Log Out' : undefined}
          >
            <LogOut className="h-4 w-4" />
            {expanded && "Log Out"}
          </button>
        </div>
      </nav>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative z-0">
        
        {/* Top Bar (Transparent over Canvas) */}
        <header className="h-16 shrink-0 flex items-center justify-between px-6 lg:px-8 bg-transparent">
          <div className="flex items-center gap-4 flex-1">
            <h1 className="font-display font-semibold text-2xl text-ink hidden sm:block">
              {navItems.find(n => location.pathname.startsWith(n.path))?.label || 'EcoSphere'}
            </h1>
          </div>
          
          <div className="flex items-center gap-6">
            {/* Global Search Placeholder */}
            <div className="hidden md:flex relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input 
                type="text" 
                placeholder="Search..." 
                className="pl-9 pr-4 py-1.5 bg-surface-sunken/50 border border-surface-sunken rounded-full text-sm focus:outline-none focus:ring-1 focus:ring-forest-500 w-48 transition-all focus:w-64"
              />
            </div>
            
            <button className="relative text-ink-muted hover:text-ink">
              <Bell className="h-5 w-5" />
              <span className="absolute -top-1 -right-1 h-2 w-2 bg-red-600 rounded-full border border-canvas" />
            </button>

            {/* Global Org Pulse Ring */}
            <div className="flex items-center gap-3 pl-6 border-l border-surface-sunken">
              <div className="text-right hidden sm:block">
                <p className="text-[10px] font-bold uppercase tracking-widest text-ink-muted">{role === 'Admin' || role === 'ESGManager' ? 'Org Pulse' : 'Dept Pulse'}</p>
                <p className="text-xs font-mono text-ink">Live ESG</p>
              </div>
              <ScoreRing value={orgScore} size={40} strokeWidth={4} showValue={false} />
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto px-6 lg:px-8 pb-12 custom-scrollbar">
          {children}
        </main>
      </div>

      {/* Overlay for mobile nav */}
      {isMobileOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-ink/50 z-40 backdrop-blur-sm"
          onClick={() => setIsMobileOpen(false)}
        />
      )}
    </div>
  );
}
