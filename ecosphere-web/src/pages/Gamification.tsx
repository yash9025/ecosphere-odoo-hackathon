import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Link } from 'react-router-dom';
import api from '../lib/axios';
import { 
  Zap, Award, Gift, Trophy, Settings, Plus, 
  CheckCircle2, Clock, Play, Archive, AlertCircle,
  ArrowLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import XpCounter from '../components/XpCounter';

// TS interfaces
interface Challenge {
  id: string;
  title: string;
  description: string;
  xp: number;
  difficulty: string;
  status: 'DRAFT' | 'ACTIVE' | 'UNDER_REVIEW' | 'COMPLETED' | 'ARCHIVED';
  evidenceRequired: boolean;
  deadline: string | null;
  category?: { name: string };
  participations: {
    id: string;
    employeeId: string;
    progress: number;
    proofUrl: string | null;
    approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    employee?: { id: string; name: string };
  }[];
}

interface LeaderboardEntry {
  id: string;
  name: string;
  email: string;
  xp: number;
  departmentName: string;
  badgeCount: number;
}

interface Reward {
  id: string;
  name: string;
  description: string;
  pointsRequired: number;
  stock: number;
  status: 'ACTIVE' | 'INACTIVE';
}

interface Badge {
  id: string;
  name: string;
  description: string;
  unlockRuleType: string;
  unlockRuleValue: number;
  icon: string;
}

interface SettingsType {
  badgeAutoAward: boolean;
  evidenceRequired: boolean;
}

export default function Gamification() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [activeTab, setActiveTab] = useState<'challenges' | 'manage' | 'leaderboard' | 'badges' | 'rewards'>('challenges');

  // Challenges State
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [showCreateChallenge, setShowCreateChallenge] = useState(false);
  const [newChallenge, setNewChallenge] = useState({
    title: '',
    description: '',
    xp: 50,
    difficulty: 'Easy',
    evidenceRequired: false,
    categoryId: ''
  });
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [draggedChallengeId, setDraggedChallengeId] = useState<string | null>(null);

  // Leaderboard State
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [timeRange, setTimeRange] = useState<'all-time' | 'weekly' | 'monthly'>('all-time');

  // Badges State
  const [badges, setBadges] = useState<Badge[]>([]);
  const [unlockedBadges, setUnlockedBadges] = useState<{ badgeId: string; earnedAt: string }[]>([]);

  // Rewards State
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [pointsBalance, setPointsBalance] = useState(user?.points || 0);

  // Settings State
  const [settings, setSettings] = useState<SettingsType>({ badgeAutoAward: true, evidenceRequired: true });
  const [showSettings, setShowSettings] = useState(false);

  // Fetch CSR/Challenge Categories for creation dropdown
  const isAdminOrManager = user?.role === 'Admin' || user?.role === 'ESGManager';

  // Load Initial Data
  useEffect(() => {
    fetchChallenges();
    fetchLeaderboard();
    fetchBadges();
    fetchRewards();
    fetchSettings();
    
    // Fetch master categories
    api.get('/categories').then((res) => {
      setCategories(res.data.data || []);
      if (res.data.data && res.data.data.length > 0) {
        setNewChallenge(prev => ({ ...prev, categoryId: res.data.data[0].id }));
      }
    });

    // Fetch departments for filter
    api.get('/departments').then((res) => {
      setDepartments(res.data.data || []);
    });
  }, []);

  // Update Points balance from socket live
  useEffect(() => {
    if (!socket) return;
    const handleXpUpdated = (data: { points: number }) => {
      setPointsBalance(data.points);
    };
    socket.on('xp:awarded', handleXpUpdated);
    socket.on('leaderboard:updated', fetchLeaderboard);

    return () => {
      socket.off('xp:awarded', handleXpUpdated);
      socket.off('leaderboard:updated', fetchLeaderboard);
    };
  }, [socket]);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/settings');
      setSettings(res.data.data || { badgeAutoAward: true, evidenceRequired: true });
    } catch (err) {
      console.error(err);
    }
  };

  const updateSettings = async (updates: Partial<SettingsType>) => {
    try {
      const updated = { ...settings, ...updates };
      const res = await api.put('/settings', updated);
      setSettings(res.data.data);
      toast.success('Configuration updated successfully!');
    } catch (err) {
      toast.error('Failed to update configuration.');
    }
  };

  const fetchChallenges = async () => {
    try {
      const res = await api.get('/gamification/challenges');
      setChallenges(res.data.data || []);
    } catch (err) {
      toast.error('Failed to fetch challenges.');
    }
  };

  const fetchLeaderboard = async () => {
    try {
      const res = await api.get('/gamification/leaderboard', {
        params: { departmentId: selectedDept || undefined, timeRange }
      });
      setLeaderboard(res.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchBadges = async () => {
    try {
      const res = await api.get('/gamification/badges');
      setBadges(res.data.data?.badges || []);
      setUnlockedBadges(res.data.data?.unlocked || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchRewards = async () => {
    try {
      const res = await api.get('/gamification/rewards');
      setRewards(res.data.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  // Triggered when filters change
  useEffect(() => {
    fetchLeaderboard();
  }, [selectedDept, timeRange]);

  // Challenges Handlers
  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/gamification/challenges', newChallenge);
      toast.success('Challenge created as Draft!');
      setShowCreateChallenge(false);
      fetchChallenges();
    } catch (err) {
      toast.error('Failed to create challenge.');
    }
  };

  const handleTransitionStatus = async (challengeId: string, status: string) => {
    try {
      await api.patch(`/gamification/challenges/${challengeId}/transition`, { status });
      toast.success(`Challenge status updated to ${status}!`);
      fetchChallenges();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update status.');
    }
  };

  // Drag and Drop
  const handleDragStart = (id: string) => {
    setDraggedChallengeId(id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (status: string) => {
    if (!draggedChallengeId) return;
    try {
      await api.patch(`/gamification/challenges/${draggedChallengeId}/transition`, { status });
      toast.success(`Challenge moved to ${status}!`);
      fetchChallenges();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Move not allowed.');
    }
    setDraggedChallengeId(null);
  };

  const handleParticipate = async (challengeId: string) => {
    try {
      await api.post('/gamification/challenges/participate', { challengeId });
      toast.success('Joined challenge! Let\'s go green!');
      fetchChallenges();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to join.');
    }
  };

  const handleUpdateProgress = async (participationId: string, progress: number, file?: File) => {
    try {
      const formData = new FormData();
      formData.append('progress', progress.toString());
      if (file) {
        formData.append('proof', file);
      }

      await api.patch(`/gamification/challenges/participation/${participationId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success(progress === 100 ? 'Challenge completed! Submitted for approval.' : 'Progress updated.');
      fetchChallenges();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update.');
    }
  };

  // Rewards handlers
  const handleRedeem = async (rewardId: string, cost: number) => {
    if (pointsBalance < cost) {
      toast.error('Insufficient points balance.');
      return;
    }
    if (!window.confirm('Are you sure you want to redeem this reward?')) return;

    try {
      const res = await api.post(`/gamification/rewards/${rewardId}/redeem`);
      toast.success('Reward redeemed successfully!');
      setPointsBalance(res.data.data.pointsBalance);
      fetchRewards();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Redemption failed.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans pb-12">
      {/* Top Navigation Header */}
      <nav className="bg-white shadow-sm border-b border-gray-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-6">
              <Link
                to="/dashboard"
                className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm rounded-xl shadow-md shadow-emerald-500/20 transition-all hover:scale-[1.03] active:scale-[0.97]"
              >
                <ArrowLeft className="h-4 w-4" /> Home
              </Link>
              <div className="h-5 w-px bg-gray-200" />
              <span className="text-xl font-bold bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent flex items-center gap-2">
                <Trophy className="h-6 w-6 text-emerald-500" /> EcoSphere Gamification
              </span>
              {/* Tabs list */}
              <div className="hidden sm:flex gap-1.5 bg-gray-100 p-1 rounded-xl">
                {(isAdminOrManager ? ['challenges', 'manage', 'leaderboard', 'badges', 'rewards'] : ['challenges', 'leaderboard', 'badges', 'rewards']).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab as "challenges" | "manage" | "leaderboard" | "badges" | "rewards")}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                      activeTab === tab 
                        ? 'bg-white text-emerald-600 shadow-sm' 
                        : 'text-gray-500 hover:text-gray-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <XpCounter />
              {isAdminOrManager && (
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-full transition-colors cursor-pointer"
                >
                  <Settings className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Admin Settings Popout Panel */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-white border-b border-gray-200 overflow-hidden shadow-inner"
          >
            <div className="max-w-3xl mx-auto px-4 py-6 flex flex-col sm:flex-row gap-6 justify-between items-start sm:items-center">
              <div>
                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
                  <Settings className="h-4 w-4 text-emerald-500" /> Gamification Engine Settings (Phase 6 Admin Override)
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">Control automatic rules gating and validation parameters.</p>
              </div>

              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.badgeAutoAward}
                    onChange={(e) => updateSettings({ badgeAutoAward: e.target.checked })}
                    className="rounded text-emerald-500 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span className="text-xs font-semibold text-gray-700">Auto-Award Badges</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.evidenceRequired}
                    onChange={(e) => updateSettings({ evidenceRequired: e.target.checked })}
                    className="rounded text-emerald-500 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span className="text-xs font-semibold text-gray-700">Require Evidence Upload</span>
                </label>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile tabs */}
      <div className="sm:hidden flex bg-white p-2 border-b border-gray-200 justify-around">
        {(isAdminOrManager ? ['challenges', 'manage', 'leaderboard', 'badges', 'rewards'] : ['challenges', 'leaderboard', 'badges', 'rewards']).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab as "challenges" | "manage" | "leaderboard" | "badges" | "rewards")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize ${
              activeTab === tab ? 'bg-emerald-50 text-emerald-600' : 'text-gray-500'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* TAB 1: CHALLENGES / MANAGE */}
        {(activeTab === 'challenges' || activeTab === 'manage') && (() => {
          const isManaging = activeTab === 'manage' && isAdminOrManager;
          return (
          <div>
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">Sustainability Challenges</h2>
                <p className="text-sm text-gray-500 mt-1">Complete challenges to earn XP and save the planet. Drag and drop cards to change status.</p>
              </div>

              {isManaging && (
                <button
                  onClick={() => setShowCreateChallenge(!showCreateChallenge)}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-bold text-sm rounded-xl shadow-md flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Plus className="h-4 w-4" /> Create Challenge
                </button>
              )}
            </div>

            {/* Create Challenge Modal */}
            <AnimatePresence>
              {showCreateChallenge && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-2xl p-6 border border-gray-200 shadow-xl mb-8 max-w-xl"
                >
                  <form onSubmit={handleCreateChallenge} className="space-y-4">
                    <h3 className="font-bold text-lg text-gray-800">New Challenge</h3>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase">Title</label>
                        <input
                          type="text"
                          required
                          value={newChallenge.title}
                          onChange={(e) => setNewChallenge({ ...newChallenge, title: e.target.value })}
                          className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          placeholder="e.g. Turn off standby power"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase">Category</label>
                        <select
                          value={newChallenge.categoryId}
                          onChange={(e) => setNewChallenge({ ...newChallenge, categoryId: e.target.value })}
                          className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-500 uppercase">Description</label>
                      <textarea
                        required
                        value={newChallenge.description}
                        onChange={(e) => setNewChallenge({ ...newChallenge, description: e.target.value })}
                        className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 h-20"
                        placeholder="Explain instructions..."
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase">XP Award</label>
                        <input
                          type="number"
                          value={newChallenge.xp}
                          onChange={(e) => setNewChallenge({ ...newChallenge, xp: Number(e.target.value) })}
                          className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase">Difficulty</label>
                        <select
                          value={newChallenge.difficulty}
                          onChange={(e) => setNewChallenge({ ...newChallenge, difficulty: e.target.value })}
                          className="mt-1 w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        >
                          <option value="Easy">Easy</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                      </div>
                      <div className="flex items-center mt-6">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newChallenge.evidenceRequired}
                            onChange={(e) => setNewChallenge({ ...newChallenge, evidenceRequired: e.target.checked })}
                            className="rounded text-emerald-500"
                          />
                          <span className="text-xs font-semibold text-gray-700">Require Evidence Upload</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowCreateChallenge(false)}
                        className="px-4 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-50 rounded-xl"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-emerald-500 text-white font-semibold text-sm rounded-xl hover:bg-emerald-600 shadow-md"
                      >
                        Create Draft
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Layout */}
            <div className={`grid grid-cols-1 ${isManaging ? 'lg:grid-cols-4' : 'lg:grid-cols-2 max-w-4xl'} gap-6 items-start`}>
              
              {/* Column Helper */}
              {(isManaging ? ['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'COMPLETED'] : ['ACTIVE', 'COMPLETED']).map((status) => {
                // Filter challenges for this column
                const colsChallenges = challenges.filter(c => c.status === status);
                
                return (
                  <div
                    key={status}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(status)}
                    className="bg-gray-100/70 p-4 rounded-2xl border border-gray-200/50 flex flex-col min-h-[500px]"
                  >
                    <div className="flex justify-between items-center mb-4 px-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${
                          status === 'DRAFT' ? 'bg-gray-400' :
                          status === 'ACTIVE' ? 'bg-emerald-500' :
                          status === 'UNDER_REVIEW' ? 'bg-amber-500' : 'bg-blue-500'
                        }`} />
                        <h3 className="font-bold text-sm text-gray-700 capitalize">
                          {status === 'UNDER_REVIEW' ? 'Under Review' : status.toLowerCase()}
                        </h3>
                      </div>
                      <span className="bg-gray-200 text-gray-600 text-xs font-extrabold px-2 py-0.5 rounded-full">
                        {colsChallenges.length}
                      </span>
                    </div>

                    <div className="space-y-4 flex-1">
                      {colsChallenges.map((challenge) => {
                        const participation = challenge.participations?.find(p => p.employeeId === user?.id);
                        
                        return (
                          <motion.div
                            key={challenge.id}
                            draggable={isManaging}
                            onDragStart={() => isManaging && handleDragStart(challenge.id)}
                            layoutId={challenge.id}
                            className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 flex flex-col gap-3 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow relative overflow-hidden"
                          >
                            {/* Card Header */}
                            <div className="flex justify-between items-start gap-2">
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                challenge.difficulty === 'Easy' ? 'bg-emerald-50 text-emerald-600' :
                                challenge.difficulty === 'Medium' ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'
                              }`}>
                                {challenge.difficulty}
                              </span>
                              <span className="text-xs font-bold text-amber-500 flex items-center gap-0.5">
                                <Zap className="h-3 w-3 fill-amber-300" /> +{challenge.xp} XP
                              </span>
                            </div>

                            <div>
                              <h4 className="font-bold text-sm text-gray-900 leading-tight">{challenge.title}</h4>
                              <p className="text-xs text-gray-500 mt-1 line-clamp-2">{challenge.description}</p>
                            </div>

                            {/* Participant view logic */}
                            {status === 'ACTIVE' && (
                              <div className="border-t border-gray-50 pt-3 mt-1 flex flex-col gap-2">
                                {!participation ? (
                                  <button
                                    onClick={() => handleParticipate(challenge.id)}
                                    className="w-full py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 font-bold text-xs rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1"
                                  >
                                    <Play className="h-3.5 w-3.5" /> Start Challenge
                                  </button>
                                ) : (
                                  <div className="space-y-2">
                                    <div className="flex justify-between text-[10px] font-bold text-gray-500">
                                      <span>Progress</span>
                                      <span>{participation.progress}%</span>
                                    </div>
                                    <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
                                      <div className="bg-emerald-500 h-full transition-all" style={{ width: `${participation.progress}%` }} />
                                    </div>

                                    {/* Action items based on progress */}
                                    {participation.progress < 100 && (
                                      <div className="flex gap-1">
                                        <button
                                          onClick={() => handleUpdateProgress(participation.id, 100)}
                                          className="flex-1 py-1 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[10px] rounded-lg transition-colors cursor-pointer"
                                        >
                                          Mark Done
                                        </button>
                                        <button
                                          onClick={() => handleUpdateProgress(participation.id, Math.min(participation.progress + 25, 90))}
                                          className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold text-[10px] rounded-lg transition-colors cursor-pointer"
                                        >
                                          +25%
                                        </button>
                                      </div>
                                    )}

                                    {participation.progress === 100 && (
                                      <div className="flex items-center gap-1 text-[10px] font-bold text-amber-500">
                                        <Clock className="h-3.5 w-3.5" /> Pending approval
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Manager Actions / Transitions */}
                            {isManaging && (
                              <div className="border-t border-gray-50 pt-3 mt-1 flex justify-between gap-1">
                                {status === 'DRAFT' && (
                                  <button
                                    onClick={() => handleTransitionStatus(challenge.id, 'ACTIVE')}
                                    className="px-3 py-1 bg-emerald-500 text-white font-bold text-[10px] rounded-lg cursor-pointer"
                                  >
                                    Publish Active
                                  </button>
                                )}
                                {status === 'ACTIVE' && (
                                  <button
                                    onClick={() => handleTransitionStatus(challenge.id, 'COMPLETED')}
                                    className="px-3 py-1 bg-blue-500 text-white font-bold text-[10px] rounded-lg cursor-pointer"
                                  >
                                    Set Completed
                                  </button>
                                )}
                                <button
                                  onClick={() => handleTransitionStatus(challenge.id, 'ARCHIVED')}
                                  className="p-1 text-gray-400 hover:text-red-500 rounded hover:bg-red-50 cursor-pointer"
                                  title="Archive"
                                >
                                  <Archive className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </motion.div>
                        );
                      })}

                      {colsChallenges.length === 0 && (
                        <div className="border-2 border-dashed border-gray-200 rounded-2xl p-6 text-center text-xs text-gray-400 flex flex-col items-center justify-center gap-1.5 h-32">
                          <AlertCircle className="h-5 w-5 text-gray-300" />
                          No challenges
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

            </div>
          </div>
          );
        })()}

        {/* TAB 2: LEADERBOARD */}
        {activeTab === 'leaderboard' && (
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 max-w-4xl mx-auto">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <div>
                <h2 className="text-xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
                  <Trophy className="h-6 w-6 text-amber-500" /> Eco Leaderboard
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">Top performing advocates in sustainability across Ecosphere.</p>
              </div>

              {/* Leaderboard filters */}
              <div className="flex gap-2">
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="border border-gray-200 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-emerald-500 bg-white"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>

                <div className="bg-gray-100 p-0.5 rounded-xl flex">
                  {(['all-time', 'weekly', 'monthly'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setTimeRange(r)}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${
                        timeRange === r ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500'
                      }`}
                    >
                      {r.replace('-', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Leaderboard list */}
            <div className="space-y-3">
              {leaderboard.map((entry, index) => {
                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={`flex justify-between items-center p-4 rounded-2xl border transition-all ${
                      entry.id === user?.id 
                        ? 'border-emerald-200 bg-emerald-50/40 shadow-sm' 
                        : 'border-gray-100 bg-white hover:bg-gray-50/50'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      {/* Rank Indicator */}
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-sm ${
                        index === 0 ? 'bg-amber-100 text-amber-600 shadow-inner' :
                        index === 1 ? 'bg-slate-100 text-slate-500 shadow-inner' :
                        index === 2 ? 'bg-orange-100 text-orange-600 shadow-inner' : 'text-gray-400'
                      }`}>
                        {index + 1}
                      </span>

                      <div>
                        <span className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
                          {entry.name}
                          {entry.id === user?.id && (
                            <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full font-bold">You</span>
                          )}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                          <span>{entry.departmentName}</span>
                          <span className="w-1 h-1 bg-gray-300 rounded-full" />
                          <span className="flex items-center gap-0.5 text-amber-600 font-semibold">
                            <Award className="h-3.5 w-3.5" /> {entry.badgeCount} badges
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Zap className="h-4 w-4 text-amber-500 fill-amber-300" />
                      <span className="font-extrabold text-gray-900 text-sm">{entry.xp} XP</span>
                    </div>
                  </motion.div>
                );
              })}

              {leaderboard.length === 0 && (
                <div className="text-center py-12 text-sm text-gray-400">
                  No data available for the selected filters.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: BADGES CABINET */}
        {activeTab === 'badges' && (
          <div>
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">Achievements & Badges Cabinet</h2>
              <p className="text-sm text-gray-500 mt-1">Unlock badges automatically by earning XP and finishing sustainability challenges.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {badges.map((badge) => {
                const unlocked = unlockedBadges.find(ub => ub.badgeId === badge.id);
                
                return (
                  <motion.div
                    key={badge.id}
                    className={`bg-white rounded-3xl p-6 border text-center flex flex-col items-center relative overflow-hidden transition-all duration-300 ${
                      unlocked 
                        ? 'border-amber-200 shadow-md shadow-amber-400/5' 
                        : 'border-gray-150 opacity-60'
                    }`}
                  >
                    {/* Glowing effect for unlocked */}
                    {unlocked && (
                      <div className="absolute -top-12 -left-12 w-28 h-28 bg-amber-400/10 blur-2xl rounded-full" />
                    )}

                    <div className={`p-4 rounded-2xl mb-4 border transition-transform duration-300 ${
                      unlocked 
                        ? 'bg-amber-50 border-amber-200 text-amber-500 scale-105' 
                        : 'bg-gray-50 border-gray-100 text-gray-400 grayscale'
                    }`}>
                      <Award className="h-10 w-10" />
                    </div>

                    <h4 className="font-bold text-sm text-gray-900 tracking-tight">{badge.name}</h4>
                    <p className="text-xs text-gray-500 mt-1.5 min-h-[32px]">{badge.description}</p>
                    
                    <div className="mt-4 pt-3 border-t border-gray-50 w-full flex items-center justify-center gap-1.5 text-[10px] font-bold">
                      {unlocked ? (
                        <span className="text-emerald-600 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> 
                          Unlocked {new Date(unlocked.earnedAt).toLocaleDateString()}
                        </span>
                      ) : (
                        <span className="text-gray-400 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-gray-300" /> Locked
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: REWARDS CATALOG */}
        {activeTab === 'rewards' && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">Eco Rewards Catalog</h2>
                <p className="text-sm text-gray-500 mt-1">Redeem your accumulated points for eco-friendly merchandise or actions.</p>
              </div>

              <div className="bg-emerald-50 border border-emerald-100 rounded-2xl px-4 py-2 flex items-center gap-2">
                <Gift className="h-5 w-5 text-emerald-500" />
                <div className="text-left">
                  <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block leading-none">Your Wallet</span>
                  <span className="text-sm font-extrabold text-emerald-800">{pointsBalance} Points</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {rewards.map((reward) => {
                const canAfford = pointsBalance >= reward.pointsRequired;
                const outOfStock = reward.stock <= 0;
                
                return (
                  <motion.div
                    key={reward.id}
                    className="bg-white rounded-3xl p-5 border border-gray-150 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="p-3 bg-emerald-50/50 rounded-2xl border border-emerald-100/30 text-emerald-600 w-fit mb-4">
                        <Gift className="h-6 w-6" />
                      </div>

                      <h4 className="font-bold text-sm text-gray-900 leading-tight">{reward.name}</h4>
                      <p className="text-xs text-gray-500 mt-1.5">{reward.description}</p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-gray-50">
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-xs text-gray-500 font-semibold">Stock: {reward.stock}</span>
                        <span className="text-sm font-extrabold text-emerald-600">{reward.pointsRequired} Points</span>
                      </div>

                      <button
                        onClick={() => handleRedeem(reward.id, reward.pointsRequired)}
                        disabled={!canAfford || outOfStock}
                        className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          outOfStock 
                            ? 'bg-gray-150 text-gray-400 cursor-not-allowed'
                            : !canAfford
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-md shadow-emerald-500/10'
                        }`}
                      >
                        {outOfStock ? 'Out of Stock' : !canAfford ? 'Insufficient Points' : 'Redeem Reward'}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
