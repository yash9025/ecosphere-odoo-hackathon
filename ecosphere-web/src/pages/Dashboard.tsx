import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../lib/axios';
import {
  LogOut, Leaf, Users, ShieldAlert, Award, Trophy,
  RefreshCw, Activity, Globe, Clock, ChevronRight, ShieldCheck
} from 'lucide-react';
import { RoleGuard } from '../components/RoleGuard';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate, useLocation } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import toast from 'react-hot-toast';
import LiveSimulatorPanel from '../components/LiveSimulatorPanel';

interface OrgScore {
  environmentalScore: number;
  socialScore: number;
  governanceScore: number;
  totalScore: number;
  weights: {
    environmental: number;
    social: number;
    governance: number;
  };
}

interface DepartmentScore {
  departmentId: string;
  departmentName: string;
  departmentCode: string;
  environmentalScore: number;
  socialScore: number;
  governanceScore: number;
  totalScore: number;
  trend: number;
}

interface ActivityItem {
  id: string;
  type: string;
  message: string;
  createdAt: string;
}

interface DashboardSummary {
  orgScore: OrgScore;
  departmentScores: DepartmentScore[];
  recentActivities: ActivityItem[];
}

function CircularProgressRing({ value, size = 130, strokeWidth = 10, colorClass = "text-emerald-500", label = "" }: {
  value: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  label?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center relative">
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background Circle */}
        <circle
          className="text-gray-100"
          strokeWidth={strokeWidth}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        {/* Foreground Circle */}
        <motion.circle
          className={`${colorClass} transition-all duration-1000 ease-out`}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: offset }}
          initial={{ strokeDashoffset: circumference }}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      {/* Center Text */}
      <div className="absolute flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tracking-tight text-gray-800">{value}%</span>
        {label && <span className="text-[10px] text-gray-500 font-semibold uppercase tracking-wider mt-0.5">{label}</span>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [pulseCard, setPulseCard] = useState<string | null>(null);
  const [pulseOrg, setPulseOrg] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'score' | 'name'>('score');

  const fetchSummary = async () => {
    try {
      setLoading(true);
      const res = await api.get('/dashboard/summary');
      setSummary(res.data.data);
    } catch (err: any) {
      toast.error('Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  // Listen for socket events
  useEffect(() => {
    if (!socket) return;

    socket.emit('join:dashboard');
    console.log('📡 Connected to live dashboard channel');

    socket.on('score:live-update', (payload: { scoreUpdate: any; orgScore: any }) => {
      console.log('⚡ Received live score update:', payload);
      
      setPulseOrg(true);
      setTimeout(() => setPulseOrg(false), 2000);

      setSummary((prev) => {
        if (!prev) return prev;

        const updatedOrgScore = {
          environmentalScore: payload.orgScore.environmentalScore,
          socialScore: payload.orgScore.socialScore,
          governanceScore: payload.orgScore.governanceScore,
          totalScore: payload.orgScore.totalScore,
          weights: payload.orgScore.weights
        };

        const updatedDeptScores = prev.departmentScores.map((dept) => {
          if (dept.departmentId === payload.scoreUpdate.departmentId) {
            setPulseCard(dept.departmentId);
            setTimeout(() => setPulseCard(null), 3000);
            return {
              ...dept,
              environmentalScore: payload.scoreUpdate.environmentalScore,
              socialScore: payload.scoreUpdate.socialScore,
              governanceScore: payload.scoreUpdate.governanceScore,
              totalScore: payload.scoreUpdate.totalScore,
            };
          }
          return dept;
        });

        const deptName = prev.departmentScores.find(d => d.departmentId === payload.scoreUpdate.departmentId)?.departmentName || 'Department';
        
        const newActivity: ActivityItem = {
          id: payload.scoreUpdate.id || Math.random().toString(),
          type: 'LIVE_UPDATE',
          message: `${deptName} scores recalculated. New ESG total is ${payload.scoreUpdate.totalScore}%.`,
          createdAt: payload.scoreUpdate.calculatedAt || new Date().toISOString()
        };

        toast.success(`Live score update: ${deptName} is now ${payload.scoreUpdate.totalScore}%!`);

        return {
          orgScore: updatedOrgScore,
          departmentScores: updatedDeptScores,
          recentActivities: [newActivity, ...prev.recentActivities].slice(0, 10),
        };
      });
    });

    return () => {
      socket.off('score:live-update');
    };
  }, [socket]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="h-10 w-10 text-emerald-500 animate-spin" />
          <span className="text-sm font-semibold text-gray-500">Loading ESG Metrics...</span>
        </div>
      </div>
    );
  }

  // Sorting department scores
  const sortedDepartmentScores = [...(summary?.departmentScores || [])].sort((a, b) => {
    if (sortBy === 'score') return b.totalScore - a.totalScore;
    return a.departmentName.localeCompare(b.departmentName);
  });

  const getBarColor = (score: number) => {
    if (score >= 75) return '#10b981'; // Emerald
    if (score >= 50) return '#f59e0b'; // Amber
    return '#ef4444'; // Red
  };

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

          <nav className="space-y-1.5">
            <button
              onClick={() => navigate('/dashboard')}
              className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                location.pathname === '/dashboard' ? 'bg-emerald-50 text-emerald-600' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Globe className="h-4 w-4" /> Organization Overview
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-65" />
            </button>

            {navItems.map((item) => (
              <button
                key={item.path}
                onClick={() => navigate(item.path)}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 transition-all cursor-pointer ${item.color}`}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4" /> {item.label}
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-65" />
              </button>
            ))}

            <RoleGuard allowedRoles={['Admin', 'ESGManager', 'DeptHead']}>
              <button
                onClick={() => navigate('/approval-queue')}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" /> Approval Queue
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-65" />
              </button>
            </RoleGuard>
          </nav>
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
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Organization Overview</h1>
            <p className="text-gray-500 mt-1">Real-time consolidated ESG performance dashboard.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold border border-emerald-100 animate-pulse">
              <span className="h-2.5 w-2.5 bg-emerald-500 rounded-full inline-block" /> Live updates active
            </div>
            <button
              onClick={fetchSummary}
              className="p-2 border border-gray-200 hover:border-emerald-500 hover:bg-emerald-50 rounded-xl transition-all cursor-pointer text-gray-600 hover:text-emerald-600"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Simulator Panel (Admin Only) */}
        {user?.role === 'Admin' && (
          <div className="mb-8">
            <LiveSimulatorPanel />
          </div>
        )}

        {/* Scoring & Weights Overview section */}
        {summary && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {/* Total ESG Score Card */}
            <motion.div
              animate={pulseOrg ? { scale: [1, 1.02, 1] } : {}}
              transition={{ duration: 0.5 }}
              className={`lg:col-span-1 bg-white border rounded-3xl p-6 flex flex-col items-center justify-center shadow-sm relative overflow-hidden transition-all ${
                pulseOrg ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-gray-200'
              }`}
            >
              <div className="absolute top-4 left-4 flex items-center gap-1.5 text-xs font-bold text-gray-400">
                <Trophy className="h-4 w-4 text-emerald-500" /> TOTAL ORGANIZATIONAL SCORE
              </div>
              <div className="mt-4">
                <CircularProgressRing
                  value={summary.orgScore.totalScore}
                  size={160}
                  strokeWidth={14}
                  colorClass="text-emerald-500"
                />
              </div>
              <p className="text-xs text-gray-500 mt-4 text-center">
                Consolidated score across all departments based on E ({summary.orgScore.weights.environmental}%), S ({summary.orgScore.weights.social}%), and G ({summary.orgScore.weights.governance}%) weightings.
              </p>
            </motion.div>

            {/* ESG Pillars Breakdown */}
            <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Environmental */}
              <div className="bg-white border border-gray-200 rounded-3xl p-6 flex flex-col justify-between shadow-sm">
                <div className="flex justify-between items-start">
                  <div className="p-2.5 bg-emerald-50 text-emerald-500 rounded-2xl">
                    <Leaf className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold text-gray-400">E ({summary.orgScore.weights.environmental}%)</span>
                </div>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-gray-900">{summary.orgScore.environmentalScore}%</span>
                </div>
                <div className="mt-4">
                  <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-1000"
                      style={{ width: `${summary.orgScore.environmentalScore}%` }}
                    />
                  </div>
                  <p className="text-xs font-semibold text-gray-500 mt-2">Carbon efficiency & target compliance</p>
                </div>
              </div>

              {/* Social */}
              <div className="bg-white border border-gray-200 rounded-3xl p-6 flex flex-col justify-between shadow-sm">
                <div className="flex justify-between items-start">
                  <div className="p-2.5 bg-blue-50 text-blue-500 rounded-2xl">
                    <Users className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold text-gray-400">S ({summary.orgScore.weights.social}%)</span>
                </div>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-gray-900">{summary.orgScore.socialScore}%</span>
                </div>
                <div className="mt-4">
                  <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 transition-all duration-1000"
                      style={{ width: `${summary.orgScore.socialScore}%` }}
                    />
                  </div>
                  <p className="text-xs font-semibold text-gray-500 mt-2">Employee participation & CSR activity</p>
                </div>
              </div>

              {/* Governance */}
              <div className="bg-white border border-gray-200 rounded-3xl p-6 flex flex-col justify-between shadow-sm">
                <div className="flex justify-between items-start">
                  <div className="p-2.5 bg-purple-50 text-purple-500 rounded-2xl">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold text-gray-400">G ({summary.orgScore.weights.governance}%)</span>
                </div>
                <div className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold text-gray-900">{summary.orgScore.governanceScore}%</span>
                </div>
                <div className="mt-4">
                  <div className="h-1.5 w-full bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-500 transition-all duration-1000"
                      style={{ width: `${summary.orgScore.governanceScore}%` }}
                    />
                  </div>
                  <p className="text-xs font-semibold text-gray-500 mt-2">Audit readiness & policy acknowledgments</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Charts & Activity Feed */}
        {summary && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            
            {/* Department Standings Column chart */}
            <div className="lg:col-span-3 bg-white border border-gray-200 rounded-3xl p-6 shadow-sm">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-bold text-gray-800">Department Standings</h3>
                  <p className="text-xs text-gray-500">Comparing ESG scores across business units.</p>
                </div>
                <div className="flex gap-1.5 bg-gray-100 p-1 rounded-xl">
                  <button
                    onClick={() => setSortBy('score')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      sortBy === 'score' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    Ranked
                  </button>
                  <button
                    onClick={() => setSortBy('name')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      sortBy === 'name' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    Name
                  </button>
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sortedDepartmentScores} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="departmentCode" tick={{ fontSize: 11, fill: '#6b7280', fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#6b7280', fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{ background: '#fff', borderRadius: '12px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      formatter={(val: any) => [`${val}%`, 'ESG Score']}
                    />
                    <Bar dataKey="totalScore" radius={[8, 8, 0, 0]} barSize={36}>
                      {sortedDepartmentScores.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={getBarColor(entry.totalScore)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Department details showing live update highlights */}
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                {sortedDepartmentScores.map((dept) => (
                  <div
                    key={dept.departmentId}
                    className={`p-3 border rounded-2xl flex flex-col justify-between transition-all duration-500 ${
                      pulseCard === dept.departmentId
                        ? 'border-emerald-500 bg-emerald-50/50 shadow-md scale-102 ring-2 ring-emerald-500/20'
                        : 'border-gray-100 bg-gray-50/30'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase">{dept.departmentCode}</p>
                      <p className="text-xs font-semibold text-gray-600 truncate mt-0.5">{dept.departmentName}</p>
                    </div>
                    <div className="flex items-baseline justify-between mt-3">
                      <span className="text-sm font-bold text-gray-800">{dept.totalScore}%</span>
                      {dept.trend !== 0 && (
                        <span className={`text-[10px] font-bold flex items-center ${dept.trend > 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                          {dept.trend > 0 ? '+' : ''}{dept.trend}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Activity Feed */}
            <div className="lg:col-span-2 bg-white border border-gray-200 rounded-3xl p-6 shadow-sm flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h3 className="text-lg font-bold text-gray-800">Live Activity</h3>
                  <p className="text-xs text-gray-500">Real-time platform activity log.</p>
                </div>
                <Activity className="h-4.5 w-4.5 text-emerald-500 animate-pulse" />
              </div>

              <div className="flex-1 overflow-y-auto space-y-4 max-h-[400px] pr-2">
                <AnimatePresence initial={false}>
                  {summary.recentActivities.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400 py-12">
                      <Clock className="h-8 w-8 mb-2 stroke-1" />
                      <p className="text-sm font-semibold">No recent activity</p>
                    </div>
                  ) : (
                    summary.recentActivities.map((act) => (
                      <motion.div
                        key={act.id}
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="flex gap-3 items-start border-b border-gray-50 pb-3 last:border-0"
                      >
                        <div className="p-2 bg-gray-50 rounded-xl shrink-0 mt-0.5">
                          {act.type === 'CARBON_TRANSACTION' && <Leaf className="h-4 w-4 text-emerald-500" />}
                          {act.type === 'COMPLIANCE_ISSUE' && <ShieldAlert className="h-4 w-4 text-red-500" />}
                          {act.type === 'BADGE_UNLOCKED' && <Trophy className="h-4 w-4 text-amber-500" />}
                          {act.type === 'CSR_PARTICIPATION' && <Award className="h-4 w-4 text-blue-500" />}
                          {act.type === 'LIVE_UPDATE' && <Activity className="h-4 w-4 text-purple-500" />}
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-gray-800 leading-normal">{act.message}</p>
                          <span className="text-[10px] font-bold text-gray-400 mt-1 block">
                            {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
