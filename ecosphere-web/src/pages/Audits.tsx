import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, User, Plus, X, Calendar, Search, Activity, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import SidebarLayout from '../components/SidebarLayout';

export default function Audits() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [audits, setAudits] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ title: '', scope: '', dateRange: '' });

  useEffect(() => {
    fetchAudits();
  }, []);

  const fetchAudits = async () => {
    try {
      const res = await api.get('/governance/audits');
      if (res.data.success) {
        setAudits(res.data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/governance/audits', {
        ...formData,
        auditorId: user?.id 
      });
      setIsModalOpen(false);
      setFormData({ title: '', scope: '', dateRange: '' });
      toast.success('Audit created successfully!');
      fetchAudits();
    } catch (err: any) {
      toast.error('Failed to create audit');
    }
  };

  if (user?.role !== 'Admin' && user?.role !== 'ESGManager') {
    return <div className="p-6 text-center text-gray-500">You do not have permission to view this page.</div>;
  }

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
          className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-900 to-fuchsia-900 p-8 text-white shadow-2xl flex flex-col md:flex-row justify-between items-center gap-4"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/2"></div>
          <div className="relative z-10 mb-4 md:mb-0">
            <h1 className="text-4xl font-extrabold tracking-tight mb-2">Audit Management</h1>
            <p className="text-violet-200 text-lg">Oversee all environmental and social audits globally.</p>
          </div>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="relative z-10 flex items-center px-6 py-3 bg-white text-violet-900 rounded-xl font-bold shadow-lg hover:bg-violet-50 transition-colors transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Plus className="w-5 h-5 mr-2" />
            New Audit
          </button>
        </motion.div>

        {/* Grid */}
        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {audits.map((audit, i) => (
            <motion.div 
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              key={audit.id} 
              className="group bg-white/70 backdrop-blur-xl rounded-3xl shadow-sm border border-gray-100 p-6 hover:shadow-xl hover:border-violet-200 transition-all"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center space-x-4">
                  <div className="p-4 bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white rounded-2xl shadow-lg transform group-hover:rotate-6 transition-transform">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{audit.title}</h3>
                    <span className="inline-block mt-1 px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold uppercase tracking-wider">
                      {audit.status}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="space-y-3 text-sm text-gray-600 bg-gray-50/50 p-4 rounded-2xl">
                <div className="flex items-center">
                  <Search className="w-4 h-4 mr-3 text-violet-400" />
                  <span className="font-medium text-gray-900 mr-2">Scope:</span> {audit.scope}
                </div>
                <div className="flex items-center">
                  <User className="w-4 h-4 mr-3 text-violet-400" />
                  <span className="font-medium text-gray-900 mr-2">Auditor:</span> {audit.auditor?.name}
                </div>
                <div className="flex items-center">
                  <Calendar className="w-4 h-4 mr-3 text-violet-400" />
                  <span className="font-medium text-gray-900 mr-2">Timeline:</span> {audit.dateRange}
                </div>
                <div className="flex items-center pt-2 mt-2 border-t border-gray-200">
                  <Activity className="w-4 h-4 mr-3 text-violet-400" />
                  <span className="font-medium text-gray-900 mr-2">Issues Found:</span> 
                  <span className="font-bold text-violet-700 bg-violet-100 px-2 py-0.5 rounded-md">{audit.issues?.length || 0}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg p-8 z-10"
            >
              <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-gray-600 bg-gray-100 rounded-full p-2 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
              
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Create New Audit</h2>
              
              <form onSubmit={handleCreateAudit} className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Audit Title</label>
                  <input required type="text" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-violet-500 focus:border-violet-500 transition-all bg-gray-50 focus:bg-white" placeholder="e.g., Annual ISO 14001" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Scope (Location/Department)</label>
                  <input required type="text" value={formData.scope} onChange={e => setFormData({...formData, scope: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-violet-500 focus:border-violet-500 transition-all bg-gray-50 focus:bg-white" placeholder="e.g., North America HQ" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Date Range</label>
                  <input required type="text" value={formData.dateRange} onChange={e => setFormData({...formData, dateRange: e.target.value})} className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-violet-500 focus:border-violet-500 transition-all bg-gray-50 focus:bg-white" placeholder="e.g., Q4 2024 or Oct 1 - Oct 31" />
                </div>
                
                <button type="submit" className="w-full py-3.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all mt-4 cursor-pointer">
                  Initialize Audit
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </SidebarLayout>
  );
}
