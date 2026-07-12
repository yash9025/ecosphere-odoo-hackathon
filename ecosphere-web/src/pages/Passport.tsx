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
        const canvas = await html2canvas(passportRef.current, { 
          backgroundColor: null,
          useCORS: true,
          allowTaint: true
        });
        const image = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = image;
        link.download = `ESG_Passport_${user?.name.replace(' ', '_')}.png`;
        link.click();
        toast.success('Passport downloaded successfully!');
      } catch (err) {
        console.error('html2canvas Error:', err);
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
      <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100" className="mx-auto drop-shadow-md">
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
        className="p-8 rounded-3xl shadow-xl relative overflow-hidden"
        style={{ background: 'linear-gradient(to bottom right, #064e3b, #022c22, #0f172a)', color: '#ffffff' }}
      >
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 rounded-full opacity-10 blur-3xl" style={{ backgroundColor: '#10b981' }} />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full opacity-10 blur-3xl" style={{ backgroundColor: '#22c55e' }} />

        <div className="relative z-10 flex flex-col md:flex-row gap-8 items-center md:items-start">
          
          {/* Avatar / Tree Section */}
          <div className="shrink-0 text-center space-y-4">
            <div className="w-32 h-32 rounded-full flex items-center justify-center backdrop-blur-sm border" style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)' }}>
              {renderTree(data.currentLevel)}
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-widest" style={{ color: '#6ee7b7' }}>Level {data.currentLevel}</div>
              <div className="text-2xl font-extrabold">{user?.name}</div>
              <div className="text-sm" style={{ color: '#d1fae5' }}>{user?.role}</div>
            </div>
          </div>

          {/* Stats Section */}
          <div className="flex-1 w-full space-y-6">
            
            {/* XP Progress */}
            <div className="rounded-2xl p-4 border backdrop-blur-md" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }}>
              <div className="flex justify-between items-end mb-2">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#a7f3d0' }}>Experience</span>
                <span className="text-lg font-bold font-mono">{data.totalXP} <span className="text-xs" style={{ color: '#34d399' }}>/ {data.xpNextLevel} XP</span></span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(0,0,0,0.3)' }}>
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPercent}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="h-full rounded-full"
                  style={{ background: 'linear-gradient(to right, #34d399, #6ee7b7)' }}
                />
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl p-3 border text-center" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }}>
                <Award className="h-5 w-5 mx-auto mb-1" style={{ color: '#34d399' }} />
                <div className="text-xl font-bold">{data.challengesCompleted}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest mt-1" style={{ color: '#a7f3d0' }}>Challenges</div>
              </div>
              <div className="rounded-2xl p-3 border text-center" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }}>
                <Activity className="h-5 w-5 mx-auto mb-1" style={{ color: '#34d399' }} />
                <div className="text-xl font-bold">{data.csrActivitiesDone}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest mt-1" style={{ color: '#a7f3d0' }}>CSR Events</div>
              </div>
              <div className="rounded-2xl p-3 border text-center" style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.1)' }}>
                <Star className="h-5 w-5 mx-auto mb-1" style={{ color: '#34d399' }} />
                <div className="text-xl font-bold">#{data.departmentRank}</div>
                <div className="text-[9px] font-bold uppercase tracking-widest mt-1" style={{ color: '#a7f3d0' }}>Dept Rank</div>
              </div>
            </div>
            
          </div>
        </div>

        {/* Badges Section */}
        <div className="relative z-10 mt-8 pt-6 border-t" style={{ borderColor: 'rgba(255,255,255,0.1)' }}>
          <h3 className="text-xs font-bold uppercase tracking-widest mb-4 flex items-center gap-2" style={{ color: '#6ee7b7' }}>
            <Medal className="h-4 w-4" /> Earned Badges
          </h3>
          {data.badges.length === 0 ? (
            <div className="text-sm italic" style={{ color: 'rgba(255,255,255,0.5)' }}>No badges earned yet. Participate in challenges!</div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {data.badges.map(badge => (
                <div key={badge.id} className="group relative p-2 rounded-xl border transition-colors cursor-default" style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.2)' }}>
                  <div className="text-2xl" dangerouslySetInnerHTML={{ __html: badge.icon }} />
                  {/* Tooltip */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 text-[10px] p-2 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity text-center z-20" style={{ backgroundColor: 'rgba(0,0,0,0.9)', color: '#ffffff' }}>
                    <p className="font-bold">{badge.name}</p>
                    <p style={{ color: 'rgba(255,255,255,0.7)' }}>{badge.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Branding Footer */}
        <div className="relative z-10 mt-8 pt-4 border-t flex justify-between items-center opacity-50" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
          <div className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
            <ArrowUpCircle className="h-3 w-3" /> EcoSphere
          </div>
          <div className="text-[10px] font-mono">{new Date().toLocaleDateString()}</div>
        </div>
      </div>
    </div>
  );
}
