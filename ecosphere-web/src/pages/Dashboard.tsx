import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../lib/axios';
import { Leaf, Users, ShieldAlert, Award, Trophy, RefreshCw, Activity, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import toast from 'react-hot-toast';
import LiveSimulatorPanel from '../components/LiveSimulatorPanel';
import { ScoreRing } from '../components/ui/ScoreRing';
import { AINarrativeCard } from '../components/ui/AINarrativeCard';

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

export default function Dashboard() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [pulseCard, setPulseCard] = useState<string | null>(null);
  const [pulseOrg, setPulseOrg] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'score' | 'name'>('score');
  const [selectedNarrativeDept, setSelectedNarrativeDept] = useState<string>('');

  const fetchSummary = async () => {
    try {
      setLoading(true);
      const res = await api.get('/dashboard/summary');
      setSummary(res.data.data);
      if (res.data.data.departmentScores.length > 0) {
        setSelectedNarrativeDept(res.data.data.departmentScores[0].departmentId);
      }
    } catch (err: any) {
      toast.error('Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  useEffect(() => {
    if (!socket) return;
    socket.emit('join:dashboard');

    socket.on('score:live-update', (payload: { scoreUpdate: any; orgScore: any }) => {
      setPulseOrg(true);
      const timer = setTimeout(() => setPulseOrg(false), 2000);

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

      return () => clearTimeout(timer);
    });

    return () => {
      socket.off('score:live-update');
    };
  }, [socket]);

  if (loading) {
    return (
      <div className="h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="h-8 w-8 text-forest-500 animate-spin" />
          <span className="text-sm font-semibold text-ink-muted">Loading ESG Metrics...</span>
        </div>
      </div>
    );
  }

  const sortedDepartmentScores = [...(summary?.departmentScores || [])].sort((a, b) => {
    if (sortBy === 'score') return b.totalScore - a.totalScore;
    return a.departmentName.localeCompare(b.departmentName);
  });

  const getBarColor = (score: number) => {
    if (score >= 75) return 'var(--color-moss-400)'; 
    if (score >= 50) return 'var(--color-amber-600)'; 
    return 'var(--color-red-600)'; 
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-display font-semibold text-ink tracking-tight">Organization Overview</h2>
          <p className="text-sm text-ink-muted mt-1">Real-time consolidated ESG performance dashboard.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-canopy-100/50 text-forest-700 rounded-full text-xs font-bold border border-canopy-100 animate-pulse">
            <span className="h-2 w-2 bg-moss-400 rounded-full" /> Live updates active
          </div>
          <button
            onClick={fetchSummary}
            className="p-2 border border-surface-sunken hover:border-moss-400 hover:bg-canopy-100/50 rounded-xl transition-all cursor-pointer text-ink-muted hover:text-forest-700"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {user?.role === 'Admin' && (
        <LiveSimulatorPanel />
      )}

      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Total ESG Score Card */}
          <motion.div
            animate={pulseOrg ? { scale: [1, 1.02, 1] } : {}}
            transition={{ duration: 0.5 }}
            className={`lg:col-span-1 bg-surface border rounded-3xl p-6 flex flex-col items-center justify-center shadow-sm relative overflow-hidden transition-all ${
              pulseOrg ? 'border-moss-400 ring-2 ring-moss-400/20' : 'border-surface-sunken'
            }`}
          >
            <div className="absolute top-4 left-4 flex items-center gap-1.5 text-[10px] font-bold text-ink-muted uppercase tracking-widest">
              <Trophy className="h-3.5 w-3.5 text-forest-500" /> Total ESG
            </div>
            <div className="mt-8 mb-4">
              <ScoreRing
                value={summary.orgScore.totalScore}
                size={160}
                strokeWidth={14}
                isPulseUpdate={pulseOrg}
                label="Overall"
              />
            </div>
            <p className="text-[11px] text-ink-muted mt-4 text-center leading-relaxed">
              Consolidated across all departments: E ({summary.orgScore.weights.environmental}%), S ({summary.orgScore.weights.social}%), G ({summary.orgScore.weights.governance}%).
            </p>
          </motion.div>

          {/* ESG Pillars Breakdown */}
          <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="bg-surface border border-surface-sunken rounded-3xl p-6 flex flex-col justify-center items-center shadow-sm relative">
               <div className="absolute top-4 left-4 flex items-center gap-2">
                 <div className="p-1.5 bg-canopy-100/50 text-forest-500 rounded-lg"><Leaf className="h-4 w-4" /></div>
                 <span className="text-[10px] font-bold text-ink-muted uppercase tracking-wider">Environmental</span>
               </div>
               <div className="mt-8">
                 <ScoreRing value={summary.orgScore.environmentalScore} size={110} strokeWidth={10} isPulseUpdate={pulseOrg} label={`${summary.orgScore.weights.environmental}% wt`} />
               </div>
            </div>

            <div className="bg-surface border border-surface-sunken rounded-3xl p-6 flex flex-col justify-center items-center shadow-sm relative">
               <div className="absolute top-4 left-4 flex items-center gap-2">
                 <div className="p-1.5 bg-blue-50 text-blue-500 rounded-lg"><Users className="h-4 w-4" /></div>
                 <span className="text-[10px] font-bold text-ink-muted uppercase tracking-wider">Social</span>
               </div>
               <div className="mt-8">
                 <ScoreRing value={summary.orgScore.socialScore} size={110} strokeWidth={10} isPulseUpdate={pulseOrg} label={`${summary.orgScore.weights.social}% wt`} />
               </div>
            </div>

            <div className="bg-surface border border-surface-sunken rounded-3xl p-6 flex flex-col justify-center items-center shadow-sm relative">
               <div className="absolute top-4 left-4 flex items-center gap-2">
                 <div className="p-1.5 bg-purple-50 text-purple-500 rounded-lg"><ShieldAlert className="h-4 w-4" /></div>
                 <span className="text-[10px] font-bold text-ink-muted uppercase tracking-wider">Governance</span>
               </div>
               <div className="mt-8">
                 <ScoreRing value={summary.orgScore.governanceScore} size={110} strokeWidth={10} isPulseUpdate={pulseOrg} label={`${summary.orgScore.weights.governance}% wt`} />
               </div>
            </div>
          </div>
        </div>
      )}

      {/* Charts & Activity Feed */}
      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-surface border border-surface-sunken rounded-3xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-bold text-ink">Department Standings</h3>
                <p className="text-xs text-ink-muted">Comparing ESG scores across business units.</p>
              </div>
              <div className="flex gap-1 bg-canvas p-1 rounded-xl">
                <button
                  onClick={() => setSortBy('score')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    sortBy === 'score' ? 'bg-surface text-forest-700 shadow-sm' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Ranked
                </button>
                <button
                  onClick={() => setSortBy('name')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    sortBy === 'name' ? 'bg-surface text-forest-700 shadow-sm' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Name
                </button>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sortedDepartmentScores} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3ED" />
                  <XAxis dataKey="departmentCode" tick={{ fontSize: 11, fill: '#55685D', fontFamily: 'IBM Plex Mono' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#55685D', fontFamily: 'IBM Plex Mono' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(238, 243, 237, 0.5)' }}
                    contentStyle={{ background: '#FFFFFF', borderRadius: '12px', border: '1px solid #EEF3ED', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)', fontSize: '12px' }}
                    formatter={(val: any) => [`${val}%`, 'ESG Score']}
                  />
                  <Bar dataKey="totalScore" radius={[4, 4, 0, 0]} barSize={24}>
                    {sortedDepartmentScores.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={getBarColor(entry.totalScore)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {sortedDepartmentScores.map((dept) => (
                <div
                  key={dept.departmentId}
                  className={`p-3 border rounded-2xl flex flex-col justify-between transition-all duration-500 ${
                    pulseCard === dept.departmentId
                      ? 'border-moss-400 bg-canopy-100/30 shadow-md scale-105 ring-2 ring-moss-400/20'
                      : 'border-surface-sunken bg-canvas/50'
                  }`}
                >
                  <div>
                    <p className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">{dept.departmentCode}</p>
                    <p className="text-xs font-semibold text-ink truncate mt-0.5">{dept.departmentName}</p>
                  </div>
                  <div className="flex items-baseline justify-between mt-3">
                    <span className="text-sm font-mono font-bold text-ink">{dept.totalScore}%</span>
                    {dept.trend !== 0 && (
                      <span className={`text-[10px] font-bold flex items-center ${dept.trend > 0 ? 'text-forest-500' : 'text-red-600'}`}>
                        {dept.trend > 0 ? '+' : ''}{dept.trend}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-1 bg-surface border border-surface-sunken rounded-3xl p-6 shadow-sm flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-bold text-ink">Live Activity</h3>
                <p className="text-[10px] text-ink-muted uppercase tracking-widest mt-1">Real-time log</p>
              </div>
              <Activity className="h-4 w-4 text-moss-400 animate-pulse" />
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 max-h-[400px] pr-2 custom-scrollbar">
              <AnimatePresence initial={false}>
                {summary.recentActivities.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-ink-muted py-12">
                    <Clock className="h-8 w-8 mb-2 opacity-50" />
                    <p className="text-xs font-semibold">No recent activity</p>
                  </div>
                ) : (
                  summary.recentActivities.map((act) => (
                    <motion.div
                      key={act.id}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="flex gap-3 items-start border-b border-surface-sunken pb-3 last:border-0"
                    >
                      <div className="p-1.5 bg-canvas rounded-lg shrink-0 mt-0.5">
                        {act.type === 'CARBON_TRANSACTION' && <Leaf className="h-3.5 w-3.5 text-forest-500" />}
                        {act.type === 'COMPLIANCE_ISSUE' && <ShieldAlert className="h-3.5 w-3.5 text-red-600" />}
                        {act.type === 'BADGE_UNLOCKED' && <Trophy className="h-3.5 w-3.5 text-amber-600" />}
                        {act.type === 'CSR_PARTICIPATION' && <Award className="h-3.5 w-3.5 text-blue-500" />}
                        {act.type === 'LIVE_UPDATE' && <Activity className="h-3.5 w-3.5 text-moss-400" />}
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-ink leading-relaxed">{act.message}</p>
                        <span className="text-[9px] font-mono font-medium text-ink-muted mt-1 block">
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

      {/* AI Narrative Section */}
      {summary && summary.departmentScores.length > 0 && (
        <div className="mt-8 pt-8 border-t border-surface-sunken">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-xl font-bold text-ink">AI Executive Summaries</h3>
              <p className="text-xs text-ink-muted mt-1">Generated narratives based on 30-day departmental ESG data.</p>
            </div>
            <select
              value={selectedNarrativeDept}
              onChange={(e) => setSelectedNarrativeDept(e.target.value)}
              className="border border-surface-sunken rounded-xl px-4 py-2 text-sm font-semibold text-ink focus:ring-2 focus:ring-moss-400 bg-white"
            >
              {summary.departmentScores.map(dept => (
                <option key={dept.departmentId} value={dept.departmentId}>
                  {dept.departmentName}
                </option>
              ))}
            </select>
          </div>
          
          {selectedNarrativeDept && (
            <AINarrativeCard departmentId={selectedNarrativeDept} />
          )}
        </div>
      )}
    </div>
  );
}
