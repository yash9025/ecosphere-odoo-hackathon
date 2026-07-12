import { useAuth } from '../context/AuthContext';
import { LogOut, Leaf, Users, ShieldAlert, Award } from 'lucide-react';
import { RoleGuard } from '../components/RoleGuard';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
      <nav className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <Leaf className="h-6 w-6 text-primary" />
              <span className="text-xl font-bold bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent">Ecosphere</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-gray-500">Hi, {user?.name} ({user?.role})</span>
              <button onClick={logout} className="p-2 text-gray-400 hover:text-red-500 transition-colors cursor-pointer rounded-full hover:bg-red-50">
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Welcome to your Dashboard</h1>
          <p className="text-gray-500 mt-2">Manage your environmental impact and CSR activities.</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <motion.div onClick={() => navigate('/environmental')} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex items-start gap-4 hover:shadow-md transition-shadow cursor-pointer">
            <div className="p-3 bg-emerald-50 rounded-xl">
              <Leaf className="h-6 w-6 text-emerald-500" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Carbon Accounting</h3>
              <p className="text-sm text-gray-500 mt-1">Monitor real-time carbon transactions and emissions.</p>
            </div>
          </motion.div>

          <motion.div onClick={() => navigate('/social')} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15 }} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex items-start gap-4 hover:shadow-md transition-shadow cursor-pointer">
            <div className="p-3 bg-blue-50 rounded-xl">
              <Award className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Social Impact</h3>
                <p className="text-sm text-gray-500 mt-1">Participate in CSR activities and view metrics.</p>
              </div>
            </motion.div>

            <motion.div onClick={() => navigate('/governance')} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.18 }} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex items-start gap-4 hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-3 bg-purple-50 rounded-xl">
                <ShieldAlert className="h-6 w-6 text-purple-500" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Governance</h3>
                <p className="text-sm text-gray-500 mt-1">View policies, audits, and compliance issues.</p>
              </div>
            </motion.div>

            <RoleGuard allowedRoles={['Admin', 'ESGManager']}>
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex items-start gap-4 hover:shadow-md transition-shadow cursor-pointer">
                <div className="p-3 bg-blue-50 rounded-xl">
                  <Users className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Manage Users</h3>
                <p className="text-sm text-gray-500 mt-1">Elevate employee roles and manage access.</p>
              </div>
            </motion.div>
          </RoleGuard>

          <RoleGuard allowedRoles={['Admin', 'ESGManager', 'DeptHead']}>
            <motion.div onClick={() => navigate('/approval-queue')} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 flex items-start gap-4 hover:shadow-md transition-shadow cursor-pointer">
              <div className="p-3 bg-amber-50 rounded-xl">
                <ShieldAlert className="h-6 w-6 text-amber-500" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Approval Queue</h3>
                <p className="text-sm text-gray-500 mt-1">Review pending CSR participations.</p>
              </div>
            </motion.div>
          </RoleGuard>
        </div>
      </main>
    </div>
  );
}
