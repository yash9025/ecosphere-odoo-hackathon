import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import html2canvas from 'html2canvas';
import { Share2, Trophy, Award, Activity, Star, Medal, ArrowUpCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/axios';
import toast from 'react-hot-toast';

interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  earnedAt: string;
}

interface PassportData {
  totalXP: number;
  currentLevel: number;
  xpNextLevel: number;
  badges: Badge[];
  challengesCompleted: number;
  csrActivitiesDone: number;
  departmentRank: number;
}

export default function Passport() {
  const { user } = useAuth();
  const [data, setData] = useState<PassportData | null>(null);
  const [loading, setLoading] = useState(true);
  const passportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user?.id) {
      fetchPassport();
    }
  }, [user]);

  const fetchPassport = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/employees/${user?.id}/passport`);
      if (res.data.success) {
        setData(res.data.data);
      }
    } catch (err) {
      toast.error('Failed to load ESG Passport');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (passportRef.current) {
      try {
        const canvas = await html2canvas(passportRef.current, { backgroundColor: null });
        const image = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = image;
        link.download = `ESG_Passport_${user?.name.replace(' ', '_')}.png`;
        link.click();
        toast.success('Passport downloaded successfully!');
      } catch (err) {
        toast.error('Failed to generate image');
      }
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
      </div>
    );
  }

  if (!data) return null;

  const progressPercent = Math.min((data.totalXP / data.xpNextLevel) * 100, 100);

  // Simple SVG Tree based on level
  const renderTree = (level: number) => {
    let scale = 0.5 + (level * 0.1);
    if (scale > 1) scale = 1;

    return (
      <svg width="120" height="120" viewBox="0 0 100 100" className="mx-auto drop-shadow-md">
        {/* Pot/Base */}
        <path d="M30 80 L70 80 L65 95 L35 95 Z" fill="#8B4513" />
        
        {/* Trunk */}
        <rect x="46" y="50" width="8" height="30" fill="#5C4033" />

        {/* Leaves based on level */}
        {level >= 1 && <circle cx="50" cy="50" r={10 * scale} fill="#2ecc71" />}
        {level >= 2 && <circle cx="40" cy="45" r={12 * scale} fill="#27ae60" />}
        {level >= 3 && <circle cx="60" cy="45" r={12 * scale} fill="#27ae60" />}
        {level >= 4 && <circle cx="50" cy="35" r={15 * scale} fill="#2ecc71" />}
        {level >= 5 && <circle cx="35" cy="40" r={10 * scale} fill="#27ae60" />}
        {level >= 5 && <circle cx="65" cy="40" r={10 * scale} fill="#27ae60" />}
      </svg>
    );
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight flex items-center gap-2">
            <Trophy className="h-6 w-6 text-emerald-500" /> My ESG Passport
          </h1>
          <p className="text-sm text-ink-muted">Your sustainability journey and achievements.</p>
        </div>
        <button
          onClick={handleShare}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-xl font-bold text-sm hover:bg-emerald-600 transition-colors shadow-md shadow-emerald-500/20"
        >
          <Share2 className="h-4 w-4" /> Share
        </button>
      </div>

      {/* The Shareable Card */}
      <div 
        ref={passportRef}
        className="bg-gradient-to-br from-emerald-900 via-forest-900 to-slate-900 p-8 rounded-3xl text-white shadow-xl relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 rounded-full bg-emerald-500 opacity-10 blur-3xl" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-moss-500 opacity-10 blur-3xl" />

        <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center md:items-start">
          
          {/* Avatar / Tree Section */}
          <div className="shrink-0 text-center space-y-4">
            <div className="w-32 h-32 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-sm border border-white/20">
              {renderTree(data.currentLevel)}
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-300">Level {data.currentLevel}</div>
              <div className="text-2xl font-extrabold">{user?.name}</div>
              <div className="text-sm text-emerald-100">{user?.role}</div>
            </div>
          </div>

          {/* Stats Section */}
          <div className="flex-1 w-full space-y-6">
            
            {/* XP Progress */}
            <div className="bg-white/5 rounded-2xl p-4 border border-white/10 backdrop-blur-md">
              <div className="flex justify-between items-end mb-2">
                <span className="text-xs font-bold text-emerald-200 uppercase tracking-wider">Experience</span>
                <span className="text-lg font-bold font-mono">{data.totalXP} <span className="text-xs text-emerald-400">/ {data.xpNextLevel} XP</span></span>
              </div>
              <div className="h-2 bg-black/30 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="h-full bg-gradient-to-r from-emerald-400 to-emerald-300 rounded-full"
                />
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10 text-center">
                <Award className="h-5 w-5 text-emerald-400 mx-auto mb-1" />
                <div className="text-xl font-bold">{data.challengesCompleted}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-200 mt-1">Challenges</div>
              </div>
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10 text-center">
                <Activity className="h-5 w-5 text-emerald-400 mx-auto mb-1" />
                <div className="text-xl font-bold">{data.csrActivitiesDone}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-200 mt-1">CSR Events</div>
              </div>
              <div className="bg-white/5 rounded-2xl p-3 border border-white/10 text-center">
                <Star className="h-5 w-5 text-emerald-400 mx-auto mb-1" />
                <div className="text-xl font-bold">#{data.departmentRank}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-emerald-200 mt-1">Dept Rank</div>
              </div>
            </div>
            
          </div>
        </div>

        {/* Badges Section */}
        <div className="relative z-10 mt-8 pt-6 border-t border-white/10">
          <h3 className="text-xs font-bold uppercase tracking-widest text-emerald-300 mb-4 flex items-center gap-2">
            <Medal className="h-4 w-4" /> Earned Badges
          </h3>
          {data.badges.length === 0 ? (
            <div className="text-sm text-white/50 italic">No badges earned yet. Participate in challenges!</div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {data.badges.map(badge => (
                <div key={badge.id} className="group relative bg-white/10 p-2 rounded-xl border border-white/20 hover:bg-white/20 transition-colors cursor-default">
                  <div className="text-2xl" dangerouslySetInnerHTML={{ __html: badge.icon }} />
                  {/* Tooltip */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 bg-black/90 text-white text-[10px] p-2 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity text-center z-20">
                    <p className="font-bold">{badge.name}</p>
                    <p className="text-white/70">{badge.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Branding Footer */}
        <div className="relative z-10 mt-8 pt-4 border-t border-white/5 flex justify-between items-center opacity-50">
          <div className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
            <ArrowUpCircle className="h-3 w-3" /> EcoSphere
          </div>
          <div className="text-[10px] font-mono">{new Date().toLocaleDateString()}</div>
        </div>
      </div>
    </div>
  );
}
