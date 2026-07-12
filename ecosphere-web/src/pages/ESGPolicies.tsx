import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FileText, CheckCircle, Clock } from 'lucide-react';
import api from '../lib/axios';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';

export default function ESGPolicies() {
  const { user } = useAuth();
  const [policies, setPolicies] = useState<any[]>([]);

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

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, scale: 0.95, y: 20 },
    visible: { opacity: 1, scale: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  return (
    <div className="space-y-8 pb-10">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-900 to-cyan-900 p-8 text-white shadow-2xl"
      >
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
        <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-400 opacity-20 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/4"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight mb-2">Corporate Policies</h1>
            <p className="text-blue-100 text-lg max-w-2xl">Review, understand, and formally acknowledge our ESG guidelines and ethical standards.</p>
          </div>
          
          <div className="mt-4 md:mt-0 flex flex-col items-end">
            <span className="text-sm font-semibold text-blue-200 uppercase tracking-wide">Your Compliance Status</span>
            <div className="flex items-center mt-1 space-x-2 bg-white/10 px-4 py-2 rounded-xl backdrop-blur-sm border border-white/20">
              <span className="text-2xl font-bold">{policies.filter(p => p.acknowledgements?.some((a: any) => a.employee.id === user?.id)).length}</span>
              <span className="text-blue-200">/</span>
              <span className="text-blue-200 font-medium">{policies.length} Acknowledged</span>
            </div>
          </div>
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
                    className="flex items-center justify-center w-full py-3 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl font-bold shadow-lg hover:shadow-blue-500/30 transform hover:-translate-y-0.5 transition-all"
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
  );
}
