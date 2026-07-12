import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { Award, Zap } from 'lucide-react';
import api from '../lib/axios';

export default function XpCounter() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [xp, setXp] = useState(user?.xp || 0);
  const [points, setPoints] = useState(user?.points || 0);

  useEffect(() => {
    if (!user?.id) return;
    api.get('/users').then((res) => {
      const me = res.data.data?.find((u: any) => u.id === user.id);
      if (me) {
        setXp(me.xp || 0);
        setPoints(me.points || 0);
      }
    }).catch(err => console.error(err));
  }, [user?.id]);

  useEffect(() => {
    if (!socket) return;

    const handleXpAwarded = (data: { xp: number; points: number; awardedAmount: number }) => {
      setXp(data.xp);
      setPoints(data.points);
    };

    socket.on('xp:awarded', handleXpAwarded);
    return () => {
      socket.off('xp:awarded', handleXpAwarded);
    };
  }, [socket]);

  return (
    <div className="flex items-center gap-4 bg-white px-4 py-2 rounded-2xl border border-gray-100 shadow-sm">
      <div className="flex items-center gap-2">
        <div className="p-1.5 bg-amber-50 rounded-lg">
          <Zap className="h-4 w-4 text-amber-500 fill-amber-400 animate-pulse" />
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider leading-none">Level XP</span>
          <motion.span 
            key={xp}
            initial={{ scale: 1.3, color: '#f59e0b' }}
            animate={{ scale: 1, color: '#1f2937' }}
            transition={{ type: 'spring', stiffness: 300, damping: 15 }}
            className="text-sm font-extrabold"
          >
            {xp}
          </motion.span>
        </div>
      </div>

      <div className="h-6 w-px bg-gray-200" />

      <div className="flex items-center gap-2">
        <div className="p-1.5 bg-emerald-50 rounded-lg">
          <Award className="h-4 w-4 text-emerald-500 fill-emerald-100" />
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider leading-none">Eco Points</span>
          <motion.span 
            key={points}
            initial={{ scale: 1.3, color: '#10b981' }}
            animate={{ scale: 1, color: '#1f2937' }}
            transition={{ type: 'spring', stiffness: 300, damping: 15 }}
            className="text-sm font-extrabold"
          >
            {points}
          </motion.span>
        </div>
      </div>
    </div>
  );
}
