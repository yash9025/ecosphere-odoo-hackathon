import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../lib/axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Upload, X, ShieldAlert, Award, TrendingUp, Home } from 'lucide-react';
import toast from 'react-hot-toast';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis } from 'recharts';
import { useNavigate } from 'react-router-dom';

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

  useEffect(() => {
    fetchActivities();
    if (user?.departmentId) {
      fetchMetrics(user.departmentId);
      // Fetch initial score from Environmental route or new route? We can use the department API.
    }
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    
    socket.on('xp:awarded', (data) => {
      // In a real app, you might show a toast notification here
      console.log('XP Awarded Event Received:', data);
      if (user?.departmentId) {
        fetchMetrics(user.departmentId);
      }
    });

    socket.on('score:updated', (data) => {
      setScore(data);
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

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];
  const genderData = metrics ? Object.entries(metrics.gender).map(([name, value]) => ({ name, value })) : [];
  const ageData = metrics ? Object.entries(metrics.ageGroups).map(([name, value]) => ({ name, value })) : [];

  return (
    <div className="min-h-screen bg-[#020817] text-slate-300 font-sans p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-500/10 rounded-xl">
            <Users className="h-8 w-8 text-blue-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight">Social Dashboard</h1>
            <p className="text-sm text-slate-400">CSR Activities, Diversity Metrics, and Social Impact.</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            {(user?.role === 'Admin' || user?.role === 'ESGManager') && (
              <button
                onClick={() => navigate('/approval-queue')}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl shadow-md transition-colors border border-indigo-400 font-semibold cursor-pointer"
              >
                <ShieldAlert className="w-5 h-5" />
                Approval Queue
              </button>
            )}
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.03] active:scale-[0.97] cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Home
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Metrics & Score */}
          <div className="space-y-6">
            <div className="bg-slate-900/40 border border-slate-800/60 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <ShieldAlert className="w-24 h-24" />
              </div>
              <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Social Score</span>
              <div className="mt-4 flex items-end gap-2">
                <span className="text-5xl font-black text-emerald-400">
                  {score ? score.socialScore : '75.0'}
                </span>
                <span className="text-xl text-slate-500 mb-1">/ 100</span>
              </div>
              <div className="flex items-center gap-2 mt-4 text-emerald-400 text-sm">
                <TrendingUp className="w-4 h-4" />
                <span>Score recalculates on approval</span>
              </div>
            </div>

            <div className="bg-slate-900/40 border border-slate-800/60 backdrop-blur-md p-6 rounded-2xl">
              <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase mb-4 block">Diversity: Gender</span>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={genderData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} paddingAngle={5} dataKey="value">
                      {genderData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '0.5rem' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-slate-900/40 border border-slate-800/60 backdrop-blur-md p-6 rounded-2xl">
              <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase mb-4 block">Diversity: Age Groups</span>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ageData}>
                    <XAxis dataKey="name" stroke="#475569" fontSize={10} />
                    <YAxis stroke="#475569" fontSize={10} />
                    <RechartsTooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '0.5rem' }} cursor={{fill: '#1e293b'}} />
                    <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Right Column: CSR Activities */}
          <div className="lg:col-span-2 space-y-6">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Award className="text-amber-400" /> Active CSR Activities
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activities.length === 0 ? (
                <p className="text-slate-500 col-span-2 text-center py-10 bg-slate-900/20 rounded-2xl border border-slate-800/40">No active activities found.</p>
              ) : (
                activities.map(activity => (
                  <motion.div whileHover={{ y: -2 }} key={activity.id} className="bg-slate-900/40 border border-slate-800/60 backdrop-blur-md p-5 rounded-2xl hover:border-blue-500/30 transition-colors">
                    <div className="flex justify-between items-start mb-3">
                      <span className="text-xs font-medium px-2 py-1 bg-blue-500/10 text-blue-400 rounded-full">
                        {activity.category?.name || 'General'}
                      </span>
                      <span className="text-xs font-bold text-amber-400 bg-amber-400/10 px-2 py-1 rounded-full">+{activity.xp} XP</span>
                    </div>
                    <h3 className="font-bold text-white text-lg">{activity.title}</h3>
                    <p className="text-slate-400 text-sm mt-2 line-clamp-3 mb-4">{activity.description}</p>
                    <button 
                      onClick={() => openParticipateModal(activity)}
                      className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-semibold transition-colors"
                    >
                      Participate
                    </button>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-md">
              <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
              <h2 className="text-xl font-bold text-white mb-2">Participate</h2>
              <p className="text-slate-400 text-sm mb-6">Upload proof for: <strong className="text-slate-200">{selectedActivity?.title}</strong></p>
              
              <form onSubmit={handleParticipate} className="space-y-4">
                <div className="border-2 border-dashed border-slate-700 rounded-xl p-8 text-center hover:border-blue-500 transition-colors bg-slate-900/50">
                  <input 
                    type="file" 
                    id="proofFile" 
                    className="hidden" 
                    onChange={e => setProofFile(e.target.files?.[0] || null)}
                    accept=".jpg,.jpeg,.png,.pdf"
                  />
                  <label htmlFor="proofFile" className="cursor-pointer flex flex-col items-center">
                    <Upload className="w-8 h-8 text-slate-400 mb-3" />
                    <span className="text-sm font-medium text-slate-300">
                      {proofFile ? proofFile.name : 'Click to upload proof'}
                    </span>
                    <span className="text-xs text-slate-500 mt-1">JPG, PNG or PDF (Max 5MB)</span>
                  </label>
                </div>
                
                <button type="submit" className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98]">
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
