import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSocket } from '../context/SocketContext';
import { Award, Check, Sparkles } from 'lucide-react';
import * as Icons from 'lucide-react';

interface UnlockedBadge {
  badgeId: string;
  name: string;
  description: string;
  icon: string;
}

export default function BadgeCelebration() {
  const { socket } = useSocket();
  const [activeBadge, setActiveBadge] = useState<UnlockedBadge | null>(null);
  const [particles, setParticles] = useState<{ id: number; x: number; y: number; color: string }[]>([]);

  useEffect(() => {
    if (!socket) return;

    const handleBadgeUnlocked = (badge: UnlockedBadge) => {
      setActiveBadge(badge);
      
      const newParticles = Array.from({ length: 40 }).map((_, i) => ({
        id: Date.now() + i,
        x: (Math.random() - 0.5) * 400,
        y: (Math.random() - 0.5) * 400,
        color: ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6'][Math.floor(Math.random() * 5)]
      }));
      setParticles(newParticles);

      setTimeout(() => {
        setActiveBadge(null);
        setParticles([]);
      }, 7000);
    };

    socket.on('badge:unlocked', handleBadgeUnlocked);
    return () => {
      socket.off('badge:unlocked', handleBadgeUnlocked);
    };
  }, [socket]);

  const getIconComponent = (iconName: string) => {
    const IconComponent = (Icons as any)[iconName];
    return IconComponent ? <IconComponent className="h-12 w-12 text-amber-500" /> : <Award className="h-12 w-12 text-amber-500" />;
  };

  return (
    <AnimatePresence>
      {activeBadge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="absolute pointer-events-none">
            {particles.map((p) => (
              <motion.div
                key={p.id}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                animate={{ 
                  x: p.x, 
                  y: p.y, 
                  scale: Math.random() * 1.5 + 0.5, 
                  opacity: 0 
                }}
                transition={{ duration: 2.0, ease: 'easeOut' }}
                className="absolute w-3 h-3 rounded-full"
                style={{ backgroundColor: p.color }}
              />
            ))}
          </div>

          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: -50 }}
            className="relative bg-white rounded-3xl p-8 max-w-sm w-full mx-4 shadow-2xl border border-gray-100 text-center flex flex-col items-center overflow-hidden"
          >
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-40 h-40 bg-amber-400/20 blur-3xl rounded-full" />

            <motion.div
              initial={{ rotate: -15, scale: 0.5 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="relative p-6 bg-amber-50 rounded-full border border-amber-200/50 shadow-inner mb-6 animate-bounce"
            >
              {getIconComponent(activeBadge.icon)}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
                className="absolute -top-1 -right-1"
              >
                <Sparkles className="h-5 w-5 text-amber-400" />
              </motion.div>
            </motion.div>

            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200/40 uppercase tracking-widest mb-3">
              Badge Unlocked!
            </span>

            <h3 className="text-2xl font-extrabold text-gray-900 tracking-tight">
              {activeBadge.name}
            </h3>

            <p className="text-gray-500 mt-2 text-sm max-w-xs">
              {activeBadge.description}
            </p>

            <button
              onClick={() => setActiveBadge(null)}
              className="mt-6 w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold rounded-2xl shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="h-5 w-5" /> Awesome!
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
