import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../lib/axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Upload, X, ShieldAlert, Award, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { ScoreRing } from '../components/ui/ScoreRing';
import { StatusPill } from '../components/ui/StatusPill';
import { EmptyState } from '../components/ui/EmptyState';

export default function SocialDashboard() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();

  const [activities, setActivities] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [score, setScore] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<any>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [pulseScore, setPulseScore] = useState(false);

  useEffect(() => {
    fetchActivities();
    if (user?.departmentId) {
      fetchMetrics(user.departmentId);
      // Mock fetch score for UI purposes if missing
      setScore({ socialScore: 82 }); 
    }
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    
    socket.on('xp:awarded', (data) => {
      console.log('XP Awarded Event Received:', data);
      if (user?.departmentId) {
        fetchMetrics(user.departmentId);
      }
    });

    socket.on('score:updated', (data) => {
      setScore(data);
      setPulseScore(true);
      setTimeout(() => setPulseScore(false), 2000);
    });

    return () => {
      socket.off('xp:awarded');
      socket.off('score:updated');
    };
  }, [socket, user]);

  const fetchActivities = async () => {
    try {
      const res = await api.get('/social/activities');
      setActivities(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMetrics = async (deptId: string) => {
    try {
      const res = await api.get(`/social/diversity-metrics?departmentId=${deptId}`);
      setMetrics(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const openParticipateModal = (activity: any) => {
    setSelectedActivity(activity);
    setProofFile(null);
    setIsModalOpen(true);
  };

  const handleParticipate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedActivity) return;

    try {
      const formData = new FormData();
      formData.append('activityId', selectedActivity.id);
      if (proofFile) {
        formData.append('proof', proofFile);
      }

      await api.post('/social/participation', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      setIsModalOpen(false);
      toast.success('Participation submitted for approval!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to submit participation');
    }
  };

  const COLORS = ['var(--color-blue-500)', 'var(--color-moss-400)', 'var(--color-amber-500)', 'var(--color-purple-500)', 'var(--color-red-500)'];
  const genderData = metrics ? Object.entries(metrics.gender).map(([name, value]) => ({ name, value })) : [];
  const ageData = metrics ? Object.entries(metrics.ageGroups).map(([name, value]) => ({ name, value })) : [];

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-display font-semibold text-ink tracking-tight">Social Dashboard</h2>
          <p className="text-ink-muted text-sm mt-1">CSR Activities, Diversity Metrics, and Social Impact.</p>
        </div>
        <div className="flex items-center gap-4">
          {(user?.role === 'Admin' || user?.role === 'ESGManager') && (
            <button
              onClick={() => navigate('/approval-queue')}
              className="flex items-center gap-2 px-5 py-2.5 bg-canvas border border-surface-sunken hover:border-blue-400 text-ink font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-blue-500" />
              Approval Queue
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Metrics & Score */}
        <div className="space-y-6">
          
          {/* Score Card */}
          <motion.div
            animate={{ scale: pulseScore ? 1.02 : 1 }}
            className={`bg-surface border p-6 rounded-3xl flex flex-col items-center justify-center transition-all relative overflow-hidden ${
              pulseScore ? 'border-moss-400 shadow-md ring-2 ring-moss-400/20' : 'border-surface-sunken shadow-sm'
            }`}
          >
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <Users className="w-32 h-32" />
            </div>
            <div className="absolute top-4 left-4 flex items-center gap-1.5 text-[10px] font-bold text-ink-muted uppercase tracking-widest z-10">
              <Users className="h-3.5 w-3.5 text-blue-500" /> Social Score
            </div>
            <div className="mt-8 mb-4 z-10">
              <ScoreRing 
                value={score ? score.socialScore : 75} 
                size={120} 
                strokeWidth={12} 
                isPulseUpdate={pulseScore} 
              />
            </div>
            <span className="text-[10px] text-blue-600 font-bold mt-2 flex items-center gap-1 bg-blue-50 px-2 py-1 rounded-full uppercase tracking-widest z-10">
              <TrendingUp className="h-3 w-3" /> Live
            </span>
          </motion.div>

          {/* Gender Diversity Pie */}
          <div className="bg-surface border border-surface-sunken p-6 rounded-3xl shadow-sm">
            <span className="text-[10px] font-bold text-ink-muted tracking-widest uppercase mb-4 block">Diversity: Gender</span>
            <div className="h-48 w-full">
              {!metrics ? (
                <div className="h-full flex items-center justify-center text-ink-muted text-sm">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={genderData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                      {genderData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #EEF3ED', borderRadius: '12px', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }} 
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Age Group Diversity Bar */}
          <div className="bg-surface border border-surface-sunken p-6 rounded-3xl shadow-sm">
            <span className="text-[10px] font-bold text-ink-muted tracking-widest uppercase mb-4 block">Diversity: Age Groups</span>
            <div className="h-48 w-full">
              {!metrics ? (
                <div className="h-full flex items-center justify-center text-ink-muted text-sm">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ageData} margin={{ left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3ED" />
                    <XAxis dataKey="name" stroke="#55685D" fontSize={10} axisLine={false} tickLine={false} />
                    <YAxis stroke="#55685D" fontSize={10} axisLine={false} tickLine={false} />
                    <RechartsTooltip 
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #EEF3ED', borderRadius: '12px', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }} 
                      cursor={{fill: '#EEF3ED'}} 
                    />
                    <Bar dataKey="value" fill="var(--color-blue-500)" radius={[4, 4, 0, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: CSR Activities */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-ink flex items-center gap-2">
              <Award className="text-amber-500 h-5 w-5" /> Active CSR Activities
            </h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activities.length === 0 ? (
              <div className="col-span-1 md:col-span-2">
                <EmptyState 
                  icon={<Award className="h-6 w-6 text-ink-muted" />}
                  title="No active CSR events"
                  description="Check back later for new corporate social responsibility initiatives to join."
                />
              </div>
            ) : (
              activities.map(activity => (
                <motion.div 
                  whileHover={{ y: -2 }} 
                  key={activity.id} 
                  className="bg-surface border border-surface-sunken p-5 rounded-2xl shadow-sm hover:border-blue-200 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex justify-between items-start mb-3">
                      <span className="text-[10px] font-bold px-2 py-1 bg-blue-50 text-blue-600 rounded-full tracking-widest uppercase">
                        {activity.category?.name || 'General'}
                      </span>
                      <StatusPill status="warning" label={`+${activity.xp} XP`} />
                    </div>
                    <h3 className="font-bold text-ink text-lg leading-tight">{activity.title}</h3>
                    <p className="text-ink-muted text-sm mt-2 line-clamp-3 mb-4 leading-relaxed">{activity.description}</p>
                  </div>
                  <button 
                    onClick={() => openParticipateModal(activity)}
                    className="w-full py-2.5 bg-canvas border border-surface-sunken hover:border-blue-400 hover:text-blue-600 text-ink rounded-xl text-sm font-semibold transition-all cursor-pointer shadow-sm mt-auto"
                  >
                    Participate
                  </button>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Participate Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-ink/40 backdrop-blur-sm" 
              onClick={() => setIsModalOpen(false)} 
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: 10 }} 
              className="relative bg-surface border border-surface-sunken rounded-3xl shadow-2xl p-6 w-full max-w-md z-10"
            >
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="absolute top-4 right-4 text-ink-muted hover:text-ink hover:bg-canvas p-1.5 rounded-full transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h2 className="text-xl font-display font-bold text-ink mb-2">Participate</h2>
              <p className="text-ink-muted text-sm mb-6">
                Upload proof for: <strong className="text-ink font-semibold">{selectedActivity?.title}</strong>
              </p>
              
              <form onSubmit={handleParticipate} className="space-y-4">
                <div className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors cursor-pointer ${proofFile ? 'border-blue-400 bg-blue-50/50' : 'border-surface-sunken hover:border-blue-400 bg-canvas'}`}>
                  <input 
                    type="file" 
                    id="proofFile" 
                    className="hidden" 
                    onChange={e => setProofFile(e.target.files?.[0] || null)}
                    accept=".jpg,.jpeg,.png,.pdf"
                  />
                  <label htmlFor="proofFile" className="cursor-pointer flex flex-col items-center w-full h-full">
                    <Upload className={`w-8 h-8 mb-3 ${proofFile ? 'text-blue-500' : 'text-ink-muted'}`} />
                    <span className={`text-sm font-semibold ${proofFile ? 'text-blue-700' : 'text-ink'}`}>
                      {proofFile ? proofFile.name : 'Click to upload proof'}
                    </span>
                    <span className="text-[11px] text-ink-muted mt-1 font-medium">JPG, PNG or PDF (Max 5MB)</span>
                  </label>
                </div>
                
                <button 
                  type="submit" 
                  disabled={!proofFile}
                  className="w-full py-3.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-semibold shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98] cursor-pointer mt-2"
                >
                  Submit for Approval
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
