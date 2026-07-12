import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, FileText, Activity, AlertTriangle, ArrowRight, Play, CheckCircle2, Clock } from 'lucide-react';
import api from '../lib/axios';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import SidebarLayout from '../components/SidebarLayout';

export default function GovernanceDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [myIssues, setMyIssues] = useState<any[]>([]);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      if (user?.departmentId) {
        const issuesRes = await api.get('/governance/compliance-issues');
        if (issuesRes.data.success) {
          setMyIssues(issuesRes.data.data.filter((i: any) => i.ownerId === user?.id && i.status === 'ACTIVE'));
        }
      }
    } catch (error) {
      console.error('Error fetching governance data', error);
    }
  };

  const handleTriggerCron = async () => {
    try {
      await api.post('/governance/trigger-cron');
      toast.success('Cron job triggered! Overdue issues marked and notifications sent.');
      fetchData();
    } catch (err) {
      toast.error('Failed to trigger cron');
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
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 24 } }
  };

  return (
    <SidebarLayout>
      <div className="space-y-8 pb-10">
        {/* Header Section with Gradient Background */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 p-6 md:p-8 text-white shadow-xl"
        >
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 rounded-full bg-purple-500 opacity-20 blur-3xl"></div>
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-indigo-500 opacity-20 blur-3xl"></div>
          
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-2">Governance Hub</h1>
              <p className="text-indigo-200 text-base md:text-lg max-w-2xl">Ensure total compliance and streamline your environmental, social, and corporate governance protocols.</p>
            </div>
            {(user?.role === 'Admin' || user?.role === 'ESGManager') && (
              <motion.button 
                whileHover={{ scale: 1.05, boxShadow: "0 0 20px rgba(167, 139, 250, 0.5)" }}
                whileTap={{ scale: 0.95 }}
                onClick={handleTriggerCron}
                className="flex items-center px-4 py-2.5 md:px-6 md:py-3 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-xl shadow-md transition-all border border-purple-400/30 backdrop-blur-sm group whitespace-nowrap"
              >
                <Play className="w-4 h-4 md:w-5 md:h-5 mr-2 group-hover:text-purple-200 transition-colors" fill="currentColor" />
                <span className="font-semibold tracking-wide text-sm md:text-base">Trigger Cron (Demo)</span>
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Main Navigation Cards */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6"
        >
          <motion.div 
            variants={itemVariants}
            onClick={() => navigate('/governance/policies')}
            whileHover={{ y: -8, scale: 1.02 }}
            className="group relative bg-white/60 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-8 cursor-pointer overflow-hidden transition-all duration-300"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-3 md:p-4 bg-gradient-to-br from-blue-500 to-cyan-500 text-white rounded-2xl shadow-md shadow-blue-500/30 transform group-hover:rotate-6 transition-transform duration-300">
                  <FileText className="w-6 h-6 md:w-7 md:h-7" />
                </div>
                <ArrowRight className="w-5 h-5 md:w-6 md:h-6 text-gray-300 group-hover:text-blue-500 transform group-hover:translate-x-1 transition-all duration-300" />
              </div>
              <div>
                <p className="text-xs md:text-sm font-semibold tracking-wider text-blue-600 uppercase mb-1">ESG Policies</p>
                <h3 className="text-xl md:text-2xl font-bold text-gray-900 group-hover:text-blue-900 transition-colors">View & Acknowledge</h3>
              </div>
            </div>
          </motion.div>

          {(user?.role === 'Admin' || user?.role === 'ESGManager') && (
            <motion.div 
              variants={itemVariants}
              onClick={() => navigate('/governance/audits')}
              whileHover={{ y: -8, scale: 1.02 }}
              className="group relative bg-white/60 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-8 cursor-pointer overflow-hidden transition-all duration-300"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-purple-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-6">
                  <div className="p-3 md:p-4 bg-gradient-to-br from-purple-500 to-pink-500 text-white rounded-2xl shadow-md shadow-purple-500/30 transform group-hover:-rotate-6 transition-transform duration-300">
                    <ShieldCheck className="w-6 h-6 md:w-7 md:h-7" />
                  </div>
                  <ArrowRight className="w-5 h-5 md:w-6 md:h-6 text-gray-300 group-hover:text-purple-500 transform group-hover:translate-x-1 transition-all duration-300" />
                </div>
                <div>
                  <p className="text-xs md:text-sm font-semibold tracking-wider text-purple-600 uppercase mb-1">Audits</p>
                  <h3 className="text-xl md:text-2xl font-bold text-gray-900 group-hover:text-purple-900 transition-colors">Manage Audits</h3>
                </div>
              </div>
            </motion.div>
          )}

          <motion.div 
            variants={itemVariants}
            onClick={() => navigate('/governance/compliance-issues')}
            whileHover={{ y: -8, scale: 1.02 }}
            className="group relative bg-white/60 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/80 p-8 cursor-pointer overflow-hidden transition-all duration-300"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-orange-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-3 md:p-4 bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-2xl shadow-md shadow-orange-500/30 transform group-hover:rotate-6 transition-transform duration-300">
                  <Activity className="w-6 h-6 md:w-7 md:h-7" />
                </div>
                <ArrowRight className="w-5 h-5 md:w-6 md:h-6 text-gray-300 group-hover:text-orange-500 transform group-hover:translate-x-1 transition-all duration-300" />
              </div>
              <div>
                <p className="text-xs md:text-sm font-semibold tracking-wider text-orange-600 uppercase mb-1">Compliance</p>
                <h3 className="text-xl md:text-2xl font-bold text-gray-900 group-hover:text-orange-900 transition-colors">Issue Tracker</h3>
              </div>
            </div>
          </motion.div>
        </motion.div>

        {/* My Tasks Widget */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 300 }}
          className="bg-white/80 backdrop-blur-2xl rounded-2xl shadow-[0_4px_20px_rgb(0,0,0,0.04)] border border-white p-6 md:p-8 relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-gray-100 to-transparent opacity-50 rounded-bl-[100px] pointer-events-none"></div>
          
          <div className="relative z-10">
            <div className="flex items-center space-x-3 mb-8">
              <div className="p-2.5 bg-yellow-100 text-yellow-600 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900">My Action Items</h2>
            </div>

            {myIssues.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="flex flex-col items-center justify-center py-12 px-4 text-center bg-gray-50/50 rounded-2xl border border-dashed border-gray-200"
              >
                <div className="w-16 h-16 bg-green-100 text-green-500 rounded-full flex items-center justify-center mb-4 shadow-inner">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-1">All Caught Up!</h3>
                <p className="text-gray-500 max-w-sm">You have no active compliance tasks assigned. Great job staying on top of your responsibilities.</p>
              </motion.div>
            ) : (
              <div className="grid gap-4">
                <AnimatePresence>
                  {myIssues.map((issue, index) => {
                    const isPastDue = new Date(issue.dueDate) < new Date();
                    const isCritical = issue.isOverdue || isPastDue;
                    
                    return (
                      <motion.div 
                        key={issue.id} 
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className={`p-5 rounded-2xl border-l-4 ${isCritical ? 'bg-red-50/80 border-l-red-500 border-t-red-100 border-r-red-100 border-b-red-100 shadow-sm' : 'bg-white border-l-yellow-400 shadow-sm border border-gray-100'} flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:shadow-md`}
                      >
                        <div className="flex items-start space-x-4">
                          <div className={`mt-1 ${isCritical ? 'text-red-500' : 'text-yellow-500'}`}>
                            {isCritical ? <AlertTriangle className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-900 text-lg leading-tight">{issue.description}</h3>
                            <div className="flex items-center mt-2 space-x-3 text-sm">
                              <span className={`px-2.5 py-0.5 rounded-md font-medium ${isCritical ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                                Due {new Date(issue.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                              </span>
                              <span className="text-gray-400">•</span>
                              <span className="text-gray-500 font-medium">{issue.audit?.title || 'Audit Task'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex-shrink-0 self-start sm:self-center">
                          <span className={`inline-flex items-center px-4 py-1.5 rounded-full text-sm font-bold shadow-sm ${
                            issue.isOverdue ? 'bg-red-500 text-white animate-pulse' : 
                            isPastDue ? 'bg-orange-500 text-white' : 
                            'bg-yellow-100 text-yellow-800 border border-yellow-200'
                          }`}>
                            {issue.isOverdue ? 'OVERDUE' : isPastDue ? 'ACTION REQUIRED' : 'PENDING'}
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </SidebarLayout>
  );
}
