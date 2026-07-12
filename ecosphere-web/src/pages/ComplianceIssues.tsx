import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, User, Calendar, CheckCircle, Plus, X, AlertTriangle, Clock, ChevronDown, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import SidebarLayout from '../components/SidebarLayout';

const severityConfig: Record<string, { bg: string; text: string; border: string }> = {
  CRITICAL: { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  HIGH:     { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  MEDIUM:   { bg: 'bg-yellow-50', text: 'text-yellow-700', border: 'border-yellow-200' },
  LOW:      { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
};

export default function ComplianceIssues() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [issues, setIssues] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    auditId: '',
    severity: 'MEDIUM',
    description: '',
    ownerId: '',
    dueDate: ''
  });

  useEffect(() => {
    fetchIssues();

    if (['Admin', 'ESGManager', 'DeptHead'].includes(user?.role || '')) {
      fetchAudits();
      fetchUsers();
    }

    if (socket) {
      socket.on('compliance:overdue', (data: any) => {
        setIssues(prev => prev.map(issue =>
          issue.id === data.issueId ? { ...issue, isOverdue: true } : issue
        ));
      });
    }

    return () => {
      if (socket) socket.off('compliance:overdue');
    };
  }, [socket, user]);

  const fetchIssues = async () => {
    try {
      const res = await api.get('/governance/compliance-issues');
      if (res.data.success) setIssues(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAudits = async () => {
    try {
      const res = await api.get('/governance/audits');
      if (res.data.success) setAudits(res.data.data);
    } catch (err) {}
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      if (res.data.success) setUsers(res.data.data);
    } catch (err) {}
  };

  const handleCreateIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const formattedDate = new Date(formData.dueDate).toISOString();
      await api.post('/governance/compliance-issues', { ...formData, dueDate: formattedDate });
      setIsModalOpen(false);
      setFormData({ auditId: '', severity: 'MEDIUM', description: '', ownerId: '', dueDate: '' });
      toast.success('Issue reported successfully!');
      fetchIssues();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create issue');
    } finally {
      setIsSubmitting(false);
    }
  };

  const markResolved = async (id: string) => {
    try {
      await api.put(`/governance/compliance-issues/${id}/status`, { status: 'ARCHIVED' });
      fetchIssues();
    } catch (err) {
      console.error(err);
    }
  };

  const canCreate = ['Admin', 'ESGManager', 'DeptHead'].includes(user?.role || '');

  return (
    <SidebarLayout>
      <div className="space-y-6 pb-10">
        {/* Back Button */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/governance')}
            className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl shadow-sm border border-gray-200 text-gray-700 hover:bg-gray-50 transition-all font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Governance
          </button>
        </div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl p-8 text-white shadow-2xl flex flex-col md:flex-row justify-between items-center gap-4"
          style={{ background: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 50%, #eab308 100%)' }}
        >
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 80% -20%, rgba(255,255,255,0.15) 0%, transparent 60%)' }} />
          <div className="relative z-10 animate-fade-in">
            <h1 className="text-4xl font-extrabold tracking-tight mb-1">Compliance Tracker</h1>
            <p className="text-orange-50 text-base">Monitor, assign, and resolve governance gaps and audit findings.</p>
          </div>
          {canCreate && (
            <motion.button
              whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
              onClick={() => setIsModalOpen(true)}
              className="relative z-10 flex items-center gap-2 px-6 py-3 bg-white text-orange-600 rounded-2xl font-bold shadow-lg hover:bg-orange-50 transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              Report Issue
            </motion.button>
          )}
        </motion.div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Issues', value: issues.length, color: 'text-gray-700', bg: 'bg-gray-50', border: 'border-gray-200' },
            { label: 'Overdue', value: issues.filter(i => i.isOverdue || (new Date(i.dueDate) < new Date() && i.status !== 'ARCHIVED')).length, color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200' },
            { label: 'Resolved', value: issues.filter(i => i.status === 'ARCHIVED').length, color: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200' },
            { label: 'Critical', value: issues.filter(i => i.severity === 'CRITICAL').length, color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
          ].map(stat => (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className={`${stat.bg} border ${stat.border} rounded-2xl p-5 text-center`}>
              <p className={`text-3xl font-extrabold ${stat.color}`}>{stat.value}</p>
              <p className="text-sm font-semibold text-gray-500 mt-1">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Issues Table */}
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
          className="bg-white rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.06)] border border-gray-100 overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[700px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-4 font-semibold text-xs uppercase tracking-wider text-gray-500 w-[35%]">Issue Description</th>
                  <th className="px-6 py-4 font-semibold text-xs uppercase tracking-wider text-gray-500 w-[12%]">Severity</th>
                  <th className="px-6 py-4 font-semibold text-xs uppercase tracking-wider text-gray-500 w-[18%]">Assigned To</th>
                  <th className="px-6 py-4 font-semibold text-xs uppercase tracking-wider text-gray-500 w-[15%]">Due Date</th>
                  <th className="px-6 py-4 font-semibold text-xs uppercase tracking-wider text-gray-500 w-[12%]">Status</th>
                  <th className="px-6 py-4 font-semibold text-xs uppercase tracking-wider text-gray-500 w-[8%] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                <AnimatePresence>
                  {issues.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-16 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
                            <Activity className="w-7 h-7 text-gray-400" />
                          </div>
                          <p className="font-semibold text-gray-500">No compliance issues yet</p>
                        </div>
                      </td>
                    </tr>
                  )}
                  {issues.map((issue, index) => {
                    const isPastDue = new Date(issue.dueDate) < new Date();
                    const isCritical = issue.isOverdue || (isPastDue && issue.status !== 'ARCHIVED');
                    const isResolved = issue.status === 'ARCHIVED';
                    const sev = severityConfig[issue.severity] || severityConfig.LOW;
                    const canResolve = (user?.id === issue.ownerId || user?.role === 'Admin' || user?.role === 'ESGManager') && !isResolved;

                    return (
                      <motion.tr
                        key={issue.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: index * 0.04 }}
                        className={`transition-colors hover:bg-gray-50/60 ${isCritical ? 'bg-red-50/30' : ''}`}
                      >
                        {/* Description */}
                        <td className="px-6 py-5">
                          <div className="flex items-start gap-3">
                            {isCritical && !isResolved && (
                              <span className="mt-0.5 flex-shrink-0 w-1.5 h-1.5 rounded-full bg-red-500" />
                            )}
                            <div>
                              <p className="font-semibold text-gray-900 leading-snug">{issue.description}</p>
                              <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                {issue.audit?.title || 'Unknown Audit'}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Severity */}
                        <td className="px-6 py-5">
                          <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold border ${sev.bg} ${sev.text} ${sev.border}`}>
                            {issue.severity}
                          </span>
                        </td>

                        {/* Assigned To */}
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                              {issue.owner?.name?.charAt(0) || <User className="w-3.5 h-3.5" />}
                            </div>
                            <span className="text-sm font-medium text-gray-700">{issue.owner?.name || '—'}</span>
                          </div>
                        </td>

                        {/* Due Date */}
                        <td className="px-6 py-5">
                          <div className={`flex items-center gap-1.5 text-sm font-medium ${isCritical && !isResolved ? 'text-red-600' : 'text-gray-600'}`}>
                            <Calendar className="w-4 h-4 flex-shrink-0" />
                            {new Date(issue.dueDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-5">
                          {isResolved ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-green-50 text-green-700 border border-green-200">
                              <CheckCircle className="w-3.5 h-3.5" /> RESOLVED
                            </span>
                          ) : isCritical ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-red-100 text-red-700 border border-red-200">
                              <AlertTriangle className="w-3.5 h-3.5" /> OVERDUE
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Clock className="w-3.5 h-3.5" /> PENDING
                            </span>
                          )}
                        </td>

                        {/* Action */}
                        <td className="px-6 py-5 text-right">
                          {canResolve && (
                            <button
                              onClick={() => markResolved(issue.id)}
                              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all cursor-pointer"
                            >
                              Resolve
                            </button>
                          )}
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </motion.div>
      </div>

      {/* Create Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-gray-900/50 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg p-8 z-10 max-h-[90vh] overflow-y-auto"
            >
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-6 right-6 p-2 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-2xl">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Report Issue</h2>
                  <p className="text-sm text-gray-500">File a new compliance finding</p>
                </div>
              </div>

              <form onSubmit={handleCreateIssue} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Related Audit *</label>
                  <div className="relative">
                    <select
                      required
                      value={formData.auditId}
                      onChange={e => setFormData({ ...formData, auditId: e.target.value })}
                      className="w-full px-4 py-3 pr-10 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 focus:border-orange-400 bg-gray-50 focus:bg-white outline-none transition-all appearance-none"
                    >
                      <option value="">Select an Audit...</option>
                      {audits.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Assign To *</label>
                  <div className="relative">
                    <select
                      required
                      value={formData.ownerId}
                      onChange={e => setFormData({ ...formData, ownerId: e.target.value })}
                      className="w-full px-4 py-3 pr-10 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 focus:border-orange-400 bg-gray-50 focus:bg-white outline-none transition-all appearance-none"
                    >
                      <option value="">Select Employee...</option>
                      {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
                    </select>
                    <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Severity *</label>
                    <div className="relative">
                      <select
                        required
                        value={formData.severity}
                        onChange={e => setFormData({ ...formData, severity: e.target.value })}
                        className="w-full px-4 py-3 pr-10 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 focus:border-orange-400 bg-gray-50 focus:bg-white outline-none transition-all appearance-none"
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="CRITICAL">Critical</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Due Date *</label>
                    <input
                      required
                      type="datetime-local"
                      value={formData.dueDate}
                      onChange={e => setFormData({ ...formData, dueDate: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 focus:border-orange-400 bg-gray-50 focus:bg-white outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Issue Description *</label>
                  <textarea
                    required
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    placeholder="Describe the compliance gap or finding in detail..."
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-orange-400 focus:border-orange-400 bg-gray-50 focus:bg-white outline-none transition-all resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 mt-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-bold shadow-lg hover:shadow-orange-300/40 hover:-translate-y-0.5 transform transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? 'Filing Report...' : 'File Report'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </SidebarLayout>
  );
}
