import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Check, X, FileText, User, Home } from 'lucide-react';
import api from '../lib/axios';
import toast from 'react-hot-toast';

export default function ApprovalQueue() {
  const navigate = useNavigate();
  const [queue, setQueue] = useState<any[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchQueue();
  }, []);

  const fetchQueue = async () => {
    try {
      const [socialRes, challengeRes] = await Promise.all([
        api.get('/social/participation/queue').catch(() => ({ data: { data: [] } })),
        api.get('/gamification/challenges/participation/queue').catch(() => ({ data: { data: [] } }))
      ]);

      const socialItems = (socialRes.data.data || []).map((item: any) => ({ ...item, _type: 'SOCIAL' }));
      const challengeItems = (challengeRes.data.data || []).map((item: any) => ({ ...item, _type: 'CHALLENGE' }));

      setQueue([...socialItems, ...challengeItems]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleApprove = async (id: string, isApprove: boolean, type: string) => {
    setProcessingId(id);
    try {
      if (type === 'SOCIAL') {
        await api.patch(`/social/participation/${id}/approve`, { approved: isApprove });
      } else {
        await api.patch(`/gamification/challenges/participation/${id}/approve`, { approved: isApprove });
      }
      setQueue(q => q.filter(item => item.id !== id));
      toast.success(isApprove ? 'Participation approved!' : 'Participation rejected.');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-100 rounded-xl">
            <ShieldAlert className="h-8 w-8 text-amber-600" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Approval Queue</h1>
            <p className="text-sm text-slate-500">Review pending CSR participation requests.</p>
          </div>
          <button
            onClick={() => navigate('/dashboard')}
            className="ml-auto flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.03] active:scale-[0.97] cursor-pointer"
          >
            <Home className="h-4 w-4" />
            Home
          </button>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {queue.length === 0 ? (
            <div className="p-10 text-center text-slate-500">
              <ShieldAlert className="w-12 h-12 mx-auto text-slate-300 mb-3" />
              <p>No pending requests found.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="p-4 font-semibold">Employee</th>
                  <th className="p-4 font-semibold">Activity</th>
                  <th className="p-4 font-semibold">Reward</th>
                  <th className="p-4 font-semibold">Proof</th>
                  <th className="p-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <div className="bg-blue-100 p-2 rounded-full text-blue-600">
                          <User className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-sm">{item.employee?.name}</p>
                          <p className="text-xs text-slate-500">{item.employee?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-sm">{item._type === 'SOCIAL' ? item.activity?.title : item.challenge?.title}</p>
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{item._type}</span>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-bold text-amber-500 bg-amber-50 px-2 py-1 rounded-full">
                        +{item._type === 'SOCIAL' ? item.activity?.xp : item.challenge?.xp} XP
                      </span>
                    </td>
                    <td className="p-4">
                      {item.proofUrl ? (
                        <a href={`${import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'}${item.proofUrl}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm text-blue-600 hover:underline font-medium">
                          <FileText className="w-4 h-4" /> View Proof
                        </a>
                      ) : (
                        <span className="text-xs text-rose-500 font-medium bg-rose-50 px-2 py-1 rounded-md">
                          {item._type === 'CHALLENGE' && !item.challenge?.evidenceRequired ? 'Not Required' : 'Missing Evidence'}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-2">
                        <button
                          onClick={() => handleApprove(item.id, true, item._type)}
                          disabled={processingId === item.id || (!item.proofUrl && (item._type === 'SOCIAL' || item.challenge?.evidenceRequired))}
                          className="cursor-pointer w-full flex items-center justify-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg font-medium transition-colors shadow-sm disabled:opacity-50"
                        >
                          {processingId === item.id ? (
                            <span className="animate-pulse">...</span>
                          ) : (
                            <>
                              <Check className="w-4 h-4" /> Approve
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => handleApprove(item.id, false, item._type)}
                          disabled={processingId === item.id}
                          className="cursor-pointer w-full flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-rose-600 border border-slate-200 rounded-lg font-medium transition-colors shadow-sm disabled:opacity-50"
                        >
                          <X className="w-4 h-4" /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
