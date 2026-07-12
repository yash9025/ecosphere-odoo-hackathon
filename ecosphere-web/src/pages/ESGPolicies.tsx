import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileText, CheckCircle, Clock, ArrowLeft, Plus, X, ChevronDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/axios';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import SidebarLayout from '../components/SidebarLayout';

export default function ESGPolicies() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [policies, setPolicies] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'ENVIRONMENTAL',
    version: '1.0'
  });

  useEffect(() => {
    fetchPolicies();
  }, []);

  const fetchPolicies = async () => {
    try {
      const res = await api.get('/governance/policies');
      if (res.data.success) {
        setPolicies(res.data.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const acknowledgePolicy = async (policyId: string) => {
    try {
      await api.post(`/governance/policies/${policyId}/acknowledge`);
      toast.success('Policy acknowledged successfully');
      fetchPolicies();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to acknowledge');
    }
  };

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.post('/governance/policies', formData);
      setIsModalOpen(false);
      setFormData({ title: '', description: '', category: 'ENVIRONMENTAL', version: '1.0' });
      toast.success('Policy published successfully!');
      fetchPolicies();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to publish policy');
    } finally {
      setIsSubmitting(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, scale: 0.95, y: 20 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
  };

  const canCreate = ['Admin', 'ESGManager'].includes(user?.role || '');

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
          className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 to-cyan-900 p-8 text-white shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
        >
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
          <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-400 opacity-20 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/4"></div>
          
          <div className="relative z-10">
            <h1 className="text-4xl font-extrabold tracking-tight mb-2">Corporate Policies</h1>
            <p className="text-blue-100 text-lg max-w-xl">Review, understand, and formally acknowledge our ESG guidelines and ethical standards.</p>
          </div>
          
          <div className="relative z-10 flex flex-col items-start md:items-end gap-3 self-stretch md:self-auto">
            <div className="flex flex-col items-start md:items-end">
              <span className="text-xs font-semibold text-blue-200 uppercase tracking-wide">Your Compliance Status</span>
              <div className="flex items-center mt-1 space-x-2 bg-white/10 px-4 py-2 rounded-xl backdrop-blur-sm border border-white/20">
                <span className="text-2xl font-bold">{policies.filter(p => p.acknowledgements?.some((a: any) => a.employee.id === user?.id)).length}</span>
                <span className="text-blue-200">/</span>
                <span className="text-blue-200 font-medium">{policies.length} Acknowledged</span>
              </div>
            </div>
            {canCreate && (
              <motion.button
                whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }}
                onClick={() => setIsModalOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-white text-blue-900 rounded-xl font-bold shadow-lg hover:bg-blue-50 transition-colors w-full md:w-auto justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Publish Policy
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Grid */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {policies.map((policy) => {
            const hasAcknowledged = policy.acknowledgements?.some((a: any) => a.employee.id === user?.id);

            return (
              <motion.div 
                variants={itemVariants}
                key={policy.id} 
                className={`group flex flex-col bg-white/70 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border ${hasAcknowledged ? 'border-green-100 shadow-green-500/5' : 'border-gray-100'} p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl relative overflow-hidden`}
              >
                {hasAcknowledged && (
                  <div className="absolute -top-10 -right-10 w-32 h-32 bg-green-500/10 rounded-full blur-2xl"></div>
                )}

                <div className="flex items-start justify-between mb-4 relative z-10">
                  <div className="flex items-center space-x-3">
                    <div className={`p-3 rounded-2xl shadow-sm ${hasAcknowledged ? 'bg-gradient-to-br from-green-400 to-emerald-600 text-white' : 'bg-gradient-to-br from-blue-500 to-cyan-500 text-white'}`}>
                      <FileText className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{policy.category}</span>
                      <h3 className="text-lg font-bold text-gray-900 leading-tight mt-0.5">{policy.title}</h3>
                    </div>
                  </div>
                </div>
                
                <div className="bg-gray-50/50 rounded-xl p-4 mb-6 flex-grow border border-gray-100/50 relative z-10">
                  <p className="text-gray-600 text-sm leading-relaxed">{policy.description}</p>
                  <div className="mt-3 flex items-center text-xs text-gray-400 font-medium">
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    Published {new Date(policy.publishedAt).toLocaleDateString()} • v{policy.version}
                  </div>
                </div>
                
                <div className="mt-auto relative z-10">
                  {hasAcknowledged ? (
                    <div className="flex items-center justify-center w-full py-3 bg-green-50 text-green-700 rounded-xl font-bold border border-green-100">
                      <CheckCircle className="w-5 h-5 mr-2" /> 
                      Acknowledged
                    </div>
                  ) : (
                    <button
                      onClick={() => acknowledgePolicy(policy.id)}
                      className="flex items-center justify-center w-full py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-bold shadow-lg hover:shadow-blue-500/30 transform hover:-translate-y-0.5 transition-all cursor-pointer"
                    >
                      Acknowledge Policy
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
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
              className="relative bg-white rounded-3xl shadow-2xl w-full max-w-lg p-8 z-10"
            >
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-6 right-6 p-2 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-500 text-white rounded-2xl">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Publish ESG Policy</h2>
                  <p className="text-sm text-gray-500">Add a new policy for user acknowledgment</p>
                </div>
              </div>

              <form onSubmit={handleCreatePolicy} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Policy Title *</label>
                  <input
                    required
                    type="text"
                    value={formData.title}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-400 focus:border-blue-400 bg-gray-50 focus:bg-white outline-none transition-all"
                    placeholder="e.g. Supplier Code of Conduct"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Category *</label>
                    <div className="relative">
                      <select
                        required
                        value={formData.category}
                        onChange={e => setFormData({ ...formData, category: e.target.value })}
                        className="w-full px-4 py-3 pr-10 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-400 focus:border-blue-400 bg-gray-50 focus:bg-white outline-none transition-all appearance-none"
                      >
                        <option value="ENVIRONMENTAL">Environmental</option>
                        <option value="SOCIAL">Social</option>
                        <option value="GOVERNANCE">Governance</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Version *</label>
                    <input
                      required
                      type="text"
                      value={formData.version}
                      onChange={e => setFormData({ ...formData, version: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-400 focus:border-blue-400 bg-gray-50 focus:bg-white outline-none transition-all"
                      placeholder="e.g. 1.0"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Description *</label>
                  <textarea
                    required
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    rows={4}
                    placeholder="Describe the policy regulations and standards in detail..."
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-400 focus:border-blue-400 bg-gray-50 focus:bg-white outline-none transition-all resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 mt-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-bold shadow-lg hover:shadow-blue-300/40 hover:-translate-y-0.5 transform transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? 'Publishing...' : 'Publish Policy'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </SidebarLayout>
  );
}
