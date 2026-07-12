import { useState, useEffect } from 'react';
import { Play, Square, Activity, Settings2 } from 'lucide-react';
import api from '../lib/axios';
import toast from 'react-hot-toast';

export default function LiveSimulatorPanel() {
  const [isRunning, setIsRunning] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkStatus();
  }, []);

  const checkStatus = async () => {
    try {
      const res = await api.get('/simulator/status');
      setIsRunning(res.data.data.isRunning);
    } catch (err) {
      console.error('Failed to check simulator status', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleSimulator = async () => {
    try {
      setLoading(true);
      if (isRunning) {
        await api.post('/simulator/stop');
        setIsRunning(false);
        toast.success('Simulator stopped.');
      } else {
        await api.post('/simulator/start');
        setIsRunning(true);
        toast.success('Live Data Simulator started! Watch the dashboard metrics.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to toggle simulator.');
      // Refresh status just in case
      checkStatus();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-900 rounded-2xl p-5 shadow-xl border border-slate-700 relative overflow-hidden group">
      {/* Background glow when running */}
      {isRunning && (
        <div className="absolute inset-0 bg-emerald-500/10 blur-xl transition-all duration-1000" />
      )}
      
      <div className="relative flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-white font-bold flex items-center gap-2">
            <Activity className={`h-5 w-5 ${isRunning ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
            Live Data Simulator
          </h3>
          <p className="text-slate-400 text-xs mt-1 max-w-sm">
            Mimics IoT sensors and ERP webhook feeds in real-time. Events fire every 3-8 seconds and automatically trigger anomaly detection & live scoring.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
            <span className="text-xs font-mono font-bold text-slate-300">
              {isRunning ? 'TRANSMITTING' : 'IDLE'}
            </span>
          </div>

          <button
            onClick={toggleSimulator}
            disabled={loading}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all shadow-lg cursor-pointer ${
              isRunning 
                ? 'bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 border border-rose-500/30' 
                : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98]'
            } disabled:opacity-50`}
          >
            {loading ? (
              <span className="animate-pulse">...</span>
            ) : isRunning ? (
              <>
                <Square className="h-4 w-4 fill-current" /> Stop Feed
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" /> Start Feed
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
