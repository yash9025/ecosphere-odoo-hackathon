import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import {
  Leaf,
  Plus,
  TrendingUp,
  Zap,
  Building,
  Filter,
  RefreshCw,
  Car,
  TreeDeciduous,
  AlertTriangle,
  X,
  Sparkles,
  Home
} from 'lucide-react';
import api from '../lib/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { convertCarbonEquivalence } from '../utils/carbonEquivalence';
import { useCarbonCalculation } from '../hooks/useCarbonCalculation';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

interface Department {
  id: string;
  name: string;
  code: string;
}

interface EmissionFactor {
  id: string;
  name: string;
  sourceActivity: string;
  unit: string;
  co2eFactor: number;
}

interface CarbonTransaction {
  id: string;
  departmentId: string;
  department: { name: string };
  sourceType: string;
  sourceRefId?: string | null;
  emissionFactor: EmissionFactor;
  quantity: number;
  co2eCalculated: number;
  isAutoCalculated: boolean;
  isAnomaly: boolean;
  createdAt: string;
}

interface GoalProgress {
  hasGoal: boolean;
  targetValue: number;
  currentValue: number;
  progressPercent: number;
  deadline: string;
  projection: {
    projectedValue: number;
    percentOfTarget: number;
    onTrack: boolean;
    message: string;
  };
}

export default function EnvironmentalDashboard() {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const navigate = useNavigate();

  // Selected department (locked for Employees / Dept Heads)
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [emissionFactors, setEmissionFactors] = useState<EmissionFactor[]>([]);

  // State data
  const [transactions, setTransactions] = useState<CarbonTransaction[]>([]);
  const [goalProgress, setGoalProgress] = useState<GoalProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);

  // Form Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [formData, setFormData] = useState({
    sourceType: 'FLEET',
    emissionFactorId: '',
    quantity: '',
    sourceRefId: ''
  });

  // Score Highlight State
  const [deptScore, setDeptScore] = useState<number | null>(null);
  const [scorePulse, setScorePulse] = useState(false);

  // Filter logs state
  const [sourceTypeFilter, setSourceTypeFilter] = useState('');

  // 1. Fetch initial parameters
  useEffect(() => {
    const fetchMasterData = async () => {
      try {
        const [deptsRes, factorsRes] = await Promise.all([
          api.get('/departments'),
          api.get('/emission-factors')
        ]);
        setDepartments(deptsRes.data.data);
        setEmissionFactors(factorsRes.data.data);

        // Prepopulate first emission factor in form
        if (factorsRes.data.data.length > 0) {
          setFormData((prev) => ({ ...prev, emissionFactorId: factorsRes.data.data[0].id }));
        }

        // Set default department
        if (user?.role === 'Admin' || user?.role === 'ESGManager') {
          if (deptsRes.data.data.length > 0) {
            setSelectedDeptId(deptsRes.data.data[0].id);
          }
        } else {
          setSelectedDeptId((user as any)?.departmentId || '');
        }
      } catch (err) {
        console.error('Failed to load master configuration', err);
      }
    };
    fetchMasterData();
  }, [user]);

  // 2. Fetch data when department changes
  useEffect(() => {
    if (!selectedDeptId) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const [txRes, goalRes] = await Promise.all([
          api.get(`/carbon-transactions?departmentId=${selectedDeptId}`),
          api.get(`/carbon-transactions/goals/${selectedDeptId}/progress`)
        ]);
        setTransactions(txRes.data.data);
        setGoalProgress(goalRes.data.data);
      } catch (err) {
        console.error('Error fetching environmental logs', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    // Register to WebSocket events if socket is connected
    if (socket) {
      socket.emit('join:department', selectedDeptId);
    }
  }, [selectedDeptId, socket]);

  // 3. Setup WebSocket listener for updates
  useEffect(() => {
    if (!socket) return;

    const handleScoreUpdated = (payload: any) => {
      if (payload.departmentId === selectedDeptId) {
        setDeptScore(payload.environmentalScore);
        setScorePulse(true);
        setTimeout(() => setScorePulse(false), 2000);

        // Refresh goal progress & transactions list
        api.get(`/carbon-transactions/goals/${selectedDeptId}/progress`).then((res) => {
          setGoalProgress(res.data.data);
        });
        api.get(`/carbon-transactions?departmentId=${selectedDeptId}`).then((res) => {
          setTransactions(res.data.data);
        });

        toast.success(`Environmental score updated! Current Score: ${payload.environmentalScore}`);
      }
    };

    const handleAnomalyDetected = (payload: any) => {
      if (payload.departmentId === selectedDeptId) {
        toast.error(`⚠️ Anomaly Warning! A statistical outlier was logged for ${payload.sourceType}.`);
      }
    };

    socket.on('score:updated', handleScoreUpdated);
    socket.on('anomaly:detected', handleAnomalyDetected);

    return () => {
      socket.off('score:updated', handleScoreUpdated);
      socket.off('anomaly:detected', handleAnomalyDetected);
    };
  }, [socket, selectedDeptId]);

  // 4. Calculations & Memoizations
  const selectedFactor = useMemo(() => {
    return emissionFactors.find((f) => f.id === formData.emissionFactorId);
  }, [formData.emissionFactorId, emissionFactors]);

  const co2ePreview = useCarbonCalculation(
    parseFloat(formData.quantity),
    selectedFactor ? selectedFactor.co2eFactor : 0
  );

  const totalMonthlyEmissions = useMemo(() => {
    return transactions.reduce((sum, tx) => sum + tx.co2eCalculated, 0);
  }, [transactions]);

  const carbonEquivalence = useMemo(() => {
    return convertCarbonEquivalence(totalMonthlyEmissions);
  }, [totalMonthlyEmissions]);

  const anomaliesCount = useMemo(() => {
    return transactions.filter((tx) => tx.isAnomaly).length;
  }, [transactions]);

  // Aggregate data for Recharts (Emissions by Source Type)
  const emissionsBySourceData = useMemo(() => {
    const dataMap: Record<string, number> = {
      FLEET: 0,
      MANUFACTURING: 0,
      EXPENSE: 0,
      PURCHASE: 0,
      IOT_SENSOR: 0
    };
    transactions.forEach((tx) => {
      if (dataMap[tx.sourceType] !== undefined) {
        dataMap[tx.sourceType] += tx.co2eCalculated;
      }
    });
    return Object.entries(dataMap).map(([name, value]) => ({
      name,
      Emissions: Number(value.toFixed(1))
    }));
  }, [transactions]);

  // Aggregate data for Recharts (Emissions Trend over Time)
  const emissionsTrendData = useMemo(() => {
    const sorted = [...transactions].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const dayTotals: Record<string, number> = {};

    sorted.forEach((tx) => {
      const dateStr = new Date(tx.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
      });
      dayTotals[dateStr] = (dayTotals[dateStr] || 0) + tx.co2eCalculated;
    });

    return Object.entries(dayTotals).map(([date, value]) => ({
      date,
      Emissions: Number(value.toFixed(1))
    }));
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (!sourceTypeFilter) return transactions;
    return transactions.filter((tx) => tx.sourceType === sourceTypeFilter);
  }, [transactions, sourceTypeFilter]);

  // 5. Handle manual submit
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.quantity || isNaN(parseFloat(formData.quantity))) return;

    setBtnLoading(true);
    try {
      await api.post('/carbon-transactions', {
        departmentId: selectedDeptId,
        sourceType: formData.sourceType,
        emissionFactorId: formData.emissionFactorId,
        quantity: parseFloat(formData.quantity),
        sourceRefId: formData.sourceRefId || undefined
      });

      // Clear form & close drawer
      setFormData((prev) => ({
        ...prev,
        quantity: '',
        sourceRefId: ''
      }));
      setIsDrawerOpen(false);
      toast.success('Transaction submitted successfully!');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to submit transaction.');
    } finally {
      setBtnLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans relative overflow-hidden">
      {/* Abstract Glowing BG Gradients */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Nav Section */}
      <nav className="bg-slate-900/60 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-xl shadow-lg shadow-emerald-500/20">
              <Leaf className="h-6 w-6 text-slate-950" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-emerald-400 via-teal-300 to-blue-400 bg-clip-text text-transparent">
              EcoSphere Carbon Accounting
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* WebSocket status */}
            <div className="flex items-center gap-2 bg-slate-950/40 border border-slate-850 px-3 py-1.5 rounded-full text-xs">
              <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="text-slate-400 font-medium">
                {isConnected ? 'Real-Time Telemetry Active' : 'Disconnected'}
              </span>
            </div>

            {/* Department Selection (For Admins) */}
            {(user?.role === 'Admin' || user?.role === 'ESGManager') ? (
              <div className="flex items-center gap-2">
                <Building className="h-4 w-4 text-slate-400" />
                <select
                  value={selectedDeptId}
                  onChange={(e) => setSelectedDeptId(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="bg-slate-900/60 border border-slate-850 px-3 py-1.5 rounded-xl text-sm font-medium">
                🏢 {departments.find((d) => d.id === selectedDeptId)?.name}
              </div>
            )}

            {/* Home Button */}
            <button
              onClick={() => navigate('/dashboard')}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.03] active:scale-[0.97] cursor-pointer"
            >
              <Home className="h-4 w-4" />
              Home
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        
        {/* Dashboard Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Environmental Dashboard</h1>
            <p className="text-slate-400 text-sm mt-1">
              Live greenhouse gas emissions audit, tracking target metrics and anomaly trends.
            </p>
          </div>
          <button
            onClick={() => setIsDrawerOpen(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl shadow-lg hover:shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="h-5 w-5 text-slate-950" /> Log Emission
          </button>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          
          {/* Environmental Score Card */}
          <motion.div
            animate={{ scale: scorePulse ? 1.05 : 1 }}
            className={`bg-slate-900/40 border backdrop-blur-md p-6 rounded-2xl flex flex-col justify-between transition-colors ${
              scorePulse ? 'border-emerald-500/80 shadow-lg shadow-emerald-500/10' : 'border-slate-800/60'
            }`}
          >
            <div className="flex justify-between items-start">
              <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Environmental Score</span>
              <div className="p-2 bg-emerald-500/10 rounded-xl">
                <Sparkles className="h-4 w-4 text-emerald-400" />
              </div>
            </div>
            <div className="mt-4">
              <span className="text-4xl font-extrabold text-emerald-400">
                {deptScore !== null ? deptScore : goalProgress ? (100 - goalProgress.progressPercent) : '--'}
              </span>
              <span className="text-xs text-slate-500 ml-1">/ 100</span>
            </div>
            <span className="text-xs text-emerald-500/80 font-medium mt-2 flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> Live score updates active
            </span>
          </motion.div>

          {/* Total Emissions Card */}
          <div className="bg-slate-900/40 border border-slate-800/60 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Total CO2e Logged</span>
              <div className="p-2 bg-blue-500/10 rounded-xl">
                <Zap className="h-4 w-4 text-blue-400" />
              </div>
            </div>
            <div className="mt-4">
              <span className="text-4xl font-extrabold text-slate-100">
                {totalMonthlyEmissions.toLocaleString(undefined, { maximumFractionDigits: 1 })}
              </span>
              <span className="text-xs text-slate-400 ml-1">kg</span>
            </div>
            <span className="text-xs text-slate-500 mt-2">Aggregated department sum</span>
          </div>

          {/* Goal Progress Card */}
          <div className="bg-slate-900/40 border border-slate-800/60 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Goal Progress</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                goalProgress?.projection?.onTrack 
                  ? 'bg-emerald-500/10 text-emerald-400' 
                  : 'bg-rose-500/10 text-rose-400'
              }`}>
                {goalProgress?.projection?.onTrack ? 'On Track' : 'Off Track'}
              </span>
            </div>
            <div className="mt-4">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-2xl font-extrabold text-slate-100">{goalProgress?.progressPercent || 0}%</span>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-slate-400">Target: {goalProgress?.targetValue || 0} kg</span>
                  <button 
                    onClick={() => {
                      const newTarget = prompt('Enter new Carbon Target (kg CO2e):', String(goalProgress?.targetValue || 0));
                      if (newTarget && !isNaN(Number(newTarget))) {
                        api.put(`/carbon-transactions/goals/${selectedDeptId}`, { targetValue: Number(newTarget) })
                          .then(() => {
                            toast.success('Target updated successfully');
                            api.get(`/carbon-transactions/goals/${selectedDeptId}/progress`).then(res => setGoalProgress(res.data.data));
                          })
                          .catch(() => toast.error('Failed to update target'));
                      }
                    }}
                    className="p-1 text-slate-500 hover:text-emerald-400 transition-all cursor-pointer"
                    title="Edit Target"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                  </button>
                </div>
              </div>
              <div className="w-full bg-slate-850 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    (goalProgress?.progressPercent || 0) > 90 ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, goalProgress?.progressPercent || 0)}%` }}
                />
              </div>
            </div>
            <span className="text-xs text-slate-500 mt-2 truncate">
              {goalProgress?.projection?.message || 'No active goal projections.'}
            </span>
          </div>

          {/* Anomalies Card */}
          <div className="bg-slate-900/40 border border-slate-800/60 backdrop-blur-md p-6 rounded-2xl flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <span className="text-xs font-semibold text-slate-400 tracking-wider uppercase">Outlier Flags</span>
              <div className="p-2 bg-rose-500/10 rounded-xl">
                <AlertTriangle className="h-4 w-4 text-rose-400" />
              </div>
            </div>
            <div className="mt-4">
              <span className={`text-4xl font-extrabold ${anomaliesCount > 0 ? 'text-rose-400 animate-pulse' : 'text-slate-100'}`}>
                {anomaliesCount}
              </span>
              <span className="text-xs text-slate-500 ml-1">detected</span>
            </div>
            <span className="text-xs text-slate-500 mt-2">Z-Score |z| &gt; 2.0 evaluation</span>
          </div>
        </div>

        {/* Carbon Equivalence Widget */}
        <div className="bg-gradient-to-r from-emerald-950/40 via-teal-950/20 to-blue-950/40 border border-slate-800/80 p-6 rounded-2xl mb-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl backdrop-blur-lg">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-emerald-500/15 rounded-2xl">
              <TreeDeciduous className="h-8 w-8 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-lg">Carbon Equivalence Context</h3>
              <p className="text-slate-400 text-sm mt-0.5">
                Translating emission telemetry weights into relatable everyday impact benchmarks.
              </p>
            </div>
          </div>
          <div className="flex gap-8">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-xl">
                <TreeDeciduous className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <div className="text-xs text-slate-400">Mature Trees Needed / Year</div>
                <div className="text-xl font-black text-emerald-400 mt-0.5">
                  {carbonEquivalence.treesNeeded.toLocaleString()}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-xl">
                <Car className="h-5 w-5 text-blue-400" />
              </div>
              <div>
                <div className="text-xs text-slate-400">Car Kilometers Driven</div>
                <div className="text-xl font-black text-blue-400 mt-0.5">
                  {carbonEquivalence.carKm.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Charts & Graphs Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Emission Trend Line Chart */}
          <div className="bg-slate-900/40 border border-slate-850 p-6 rounded-2xl shadow-md backdrop-blur-sm">
            <h3 className="font-bold text-slate-100 mb-4 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" /> Carbon Emissions Trend
            </h3>
            <div className="h-[300px]">
              {loading ? (
                <div className="h-full flex items-center justify-center text-slate-500">Loading...</div>
              ) : emissionsTrendData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500">No data available</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={emissionsTrendData}>
                    <defs>
                      <linearGradient id="colorEmissions" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} unit=" kg" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="Emissions"
                      stroke="#10b981"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorEmissions)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Emissions by Source Type Bar Chart */}
          <div className="bg-slate-900/40 border border-slate-850 p-6 rounded-2xl shadow-md backdrop-blur-sm">
            <h3 className="font-bold text-slate-100 mb-4 flex items-center gap-2">
              <Zap className="h-4 w-4 text-blue-400" /> Emissions by Source Type
            </h3>
            <div className="h-[300px]">
              {loading ? (
                <div className="h-full flex items-center justify-center text-slate-500">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={emissionsBySourceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} unit=" kg" />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
                    />
                    <Bar dataKey="Emissions" fill="#3b82f6" radius={[6, 6, 0, 0]}>
                      {emissionsBySourceData.map((_, index) => (
                        <rect
                          key={`rect-${index}`}
                          fill={index % 2 === 0 ? '#10b981' : '#3b82f6'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Transaction Log Table */}
        <div className="bg-slate-900/40 border border-slate-850 rounded-2xl shadow-md overflow-hidden backdrop-blur-sm">
          <div className="px-6 py-5 border-b border-slate-850 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <h3 className="font-bold text-slate-100">Carbon Transaction Log</h3>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                value={sourceTypeFilter}
                onChange={(e) => setSourceTypeFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="">All Source Types</option>
                <option value="FLEET">Fleet</option>
                <option value="MANUFACTURING">Manufacturing</option>
                <option value="EXPENSE">Expense</option>
                <option value="PURCHASE">Purchase</option>
                <option value="IOT_SENSOR">IoT Sensor</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-850 text-slate-400 text-xs font-bold uppercase tracking-wider bg-slate-900/20">
                  <th className="px-6 py-4">Source Ref</th>
                  <th className="px-6 py-4">Source Type</th>
                  <th className="px-6 py-4">Activity Name</th>
                  <th className="px-6 py-4">Quantity logged</th>
                  <th className="px-6 py-4">Computed CO2e</th>
                  <th className="px-6 py-4">Calculation Mode</th>
                  <th className="px-6 py-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850 text-sm">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                      No carbon transactions logged for this filter query.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className={`transition-colors hover:bg-slate-900/30 ${
                        tx.isAnomaly ? 'bg-rose-950/20 hover:bg-rose-950/30 border-l-2 border-l-rose-500' : ''
                      }`}
                    >
                      <td className="px-6 py-4 font-mono text-xs text-slate-400">
                        {tx.sourceRefId || 'N/A'}
                        {tx.isAnomaly && (
                          <span className="ml-2 bg-rose-500/10 text-rose-400 border border-rose-500/20 px-1.5 py-0.5 rounded text-[10px] font-bold">
                            Anomaly
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          tx.sourceType === 'IOT_SENSOR' 
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                            : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        }`}>
                          {tx.sourceType}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-300 font-medium">
                        {tx.emissionFactor.name}
                      </td>
                      <td className="px-6 py-4 text-slate-300">
                        {tx.quantity} <span className="text-slate-500 text-xs">{tx.emissionFactor.unit}</span>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-200">
                        {tx.co2eCalculated.toFixed(2)} <span className="text-slate-500 font-normal text-xs">kg</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold ${
                          tx.isAutoCalculated 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {tx.isAutoCalculated ? 'Auto' : 'Manual'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-400 text-xs">
                        {new Date(tx.createdAt).toLocaleDateString()} {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Manual Log Slide-over Drawer */}
      <AnimatePresence>
        {isDrawerOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDrawerOpen(false)}
              className="fixed inset-0 bg-black z-50 cursor-pointer"
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25 }}
              className="fixed inset-y-0 right-0 w-full sm:w-[450px] bg-slate-900 border-l border-slate-800 shadow-2xl p-6 z-50 overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-6 border-b border-slate-850">
                <h3 className="text-lg font-black flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-emerald-400" /> Log Department Emission
                </h3>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-200 rounded-full hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="py-6 space-y-5">
                {/* Source Type */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Source Type</label>
                  <select
                    name="sourceType"
                    value={formData.sourceType}
                    onChange={handleInputChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="FLEET">Fleet Travel</option>
                    <option value="MANUFACTURING">Manufacturing / Production</option>
                    <option value="EXPENSE">Business Expense</option>
                    <option value="PURCHASE">Supply chain purchases</option>
                    <option value="IOT_SENSOR">IoT Sensor Feed</option>
                  </select>
                </div>

                {/* Emission Factor */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Emission Factor</label>
                  <select
                    name="emissionFactorId"
                    value={formData.emissionFactorId}
                    onChange={handleInputChange}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {emissionFactors.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.co2eFactor} kg CO2e / {f.unit})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Quantity ({selectedFactor?.unit || 'units'})
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="quantity"
                    value={formData.quantity}
                    onChange={handleInputChange}
                    placeholder="Enter quantity amount..."
                    required
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                {/* Source Reference ID */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Reference ID (Optional)</label>
                  <input
                    type="text"
                    name="sourceRefId"
                    value={formData.sourceRefId}
                    onChange={handleInputChange}
                    placeholder="e.g. INVOICE-4903, VIN-0923..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                {/* Snappy Real-time Carbon Calculation Preview Box */}
                <div className="bg-emerald-950/20 border border-emerald-900/60 p-4 rounded-xl space-y-1">
                  <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                    <Leaf className="h-3 w-3" /> Live Carbon Footprint Preview
                  </div>
                  <div className="text-2xl font-black text-slate-100 mt-2">
                    {co2ePreview.toLocaleString()} <span className="text-xs font-medium text-slate-400">kg CO2e</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Calculated using standard {selectedFactor?.sourceActivity} factor mappings.
                  </p>
                </div>

                {/* Actions */}
                <button
                  type="submit"
                  disabled={btnLoading}
                  className="w-full flex justify-center items-center gap-2 bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold py-3 rounded-xl shadow-lg hover:shadow-emerald-500/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  {btnLoading ? (
                    <RefreshCw className="h-5 w-5 animate-spin" />
                  ) : (
                    'Record Carbon Transaction'
                  )}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
