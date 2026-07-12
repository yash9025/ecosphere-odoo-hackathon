import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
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
  ResponsiveContainer,
  Cell
} from 'recharts';
import { ScoreRing } from '../components/ui/ScoreRing';
import { StatusPill } from '../components/ui/StatusPill';
import { DataTable } from '../components/ui/DataTable';
import type { Column } from '../components/ui/DataTable';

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

        if (factorsRes.data.data.length > 0) {
          setFormData((prev) => ({ ...prev, emissionFactorId: factorsRes.data.data[0].id }));
        }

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
    parseFloat(formData.quantity) || 0,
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

  const transactionColumns: Column<CarbonTransaction>[] = [
    {
      header: 'Source Ref',
      accessorKey: 'sourceRefId',
      cell: (tx) => (
        <div className="flex flex-col gap-1 items-start">
          <span className="font-mono text-[11px] font-bold text-ink">{tx.sourceRefId || 'N/A'}</span>
          {tx.isAnomaly && (
            <StatusPill status="danger" label="Anomaly" />
          )}
        </div>
      ),
    },
    {
      header: 'Source Type',
      accessorKey: 'sourceType',
      cell: (tx) => (
        <span className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">{tx.sourceType}</span>
      ),
    },
    {
      header: 'Activity Name',
      accessorKey: 'createdAt', // Just to satisfy type, we override cell
      cell: (tx) => <span className="font-medium text-ink">{tx.emissionFactor.name}</span>,
    },
    {
      header: 'Quantity',
      accessorKey: 'quantity',
      sortable: true,
      cell: (tx) => (
        <span>
          {tx.quantity} <span className="text-ink-muted text-xs">{tx.emissionFactor.unit}</span>
        </span>
      ),
    },
    {
      header: 'Computed CO2e',
      accessorKey: 'co2eCalculated',
      sortable: true,
      cell: (tx) => (
        <span className="font-bold text-ink">
          {tx.co2eCalculated.toFixed(2)} <span className="text-ink-muted font-normal text-[10px]">kg</span>
        </span>
      ),
    },
    {
      header: 'Mode',
      accessorKey: 'isAutoCalculated',
      cell: (tx) => (
        <StatusPill 
          status={tx.isAutoCalculated ? 'success' : 'warning'} 
          label={tx.isAutoCalculated ? 'Auto' : 'Manual'} 
        />
      ),
    },
    {
      header: 'Date',
      accessorKey: 'createdAt',
      sortable: true,
      cell: (tx) => (
        <span className="text-xs text-ink-muted">
          {new Date(tx.createdAt).toLocaleDateString()} {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    }
  ];

  return (
    <div className="space-y-6">
      
      {/* Dashboard Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-display font-semibold text-ink tracking-tight">Environmental Dashboard</h2>
          <p className="text-ink-muted text-sm mt-1">
            Live greenhouse gas emissions audit, tracking target metrics and anomaly trends.
          </p>
        </div>
        <div className="flex items-center gap-4">
          {(user?.role === 'Admin' || user?.role === 'ESGManager') ? (
            <div className="flex items-center gap-2">
              <Building className="h-4 w-4 text-ink-muted" />
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                className="bg-surface border border-surface-sunken rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-moss-400 font-medium"
              >
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="bg-surface border border-surface-sunken px-3 py-1.5 rounded-xl text-sm font-medium text-ink">
              🏢 {departments.find((d) => d.id === selectedDeptId)?.name}
            </div>
          )}

          <button
            onClick={() => setIsDrawerOpen(true)}
            className="flex items-center gap-2 bg-forest-500 hover:bg-forest-700 text-white font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-forest-500/20 transition-all cursor-pointer"
          >
            <Plus className="h-5 w-5" /> Log Emission
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        
        {/* Environmental Score Card */}
        <motion.div
          animate={{ scale: scorePulse ? 1.02 : 1 }}
          className={`bg-surface border p-6 rounded-3xl flex flex-col items-center justify-center transition-all ${
            scorePulse ? 'border-moss-400 shadow-md ring-2 ring-moss-400/20' : 'border-surface-sunken shadow-sm'
          }`}
        >
          <div className="absolute top-4 left-4 flex items-center gap-1.5 text-[10px] font-bold text-ink-muted uppercase tracking-widest">
            <Sparkles className="h-3.5 w-3.5 text-forest-500" /> Env Score
          </div>
          <div className="mt-8 mb-4">
            <ScoreRing 
              value={deptScore !== null ? deptScore : goalProgress ? (100 - goalProgress.progressPercent) : 0} 
              size={120} 
              strokeWidth={12} 
              isPulseUpdate={scorePulse} 
            />
          </div>
          <span className="text-[10px] text-moss-600 font-bold mt-2 flex items-center gap-1 bg-canopy-100/50 px-2 py-1 rounded-full uppercase tracking-widest">
            <TrendingUp className="h-3 w-3" /> Live
          </span>
        </motion.div>

        {/* Goal Progress Card */}
        <div className="bg-surface border border-surface-sunken shadow-sm p-6 rounded-3xl flex flex-col justify-between relative overflow-hidden">
          <div className="flex justify-between items-start z-10 relative">
            <span className="text-[10px] font-bold text-ink-muted tracking-widest uppercase">Goal Progress</span>
            {goalProgress && (
              <StatusPill 
                status={goalProgress.projection.onTrack ? 'success' : 'danger'} 
                label={goalProgress.projection.onTrack ? 'On Track' : 'Off Track'} 
              />
            )}
          </div>
          <div className="mt-4 flex-1 flex flex-col justify-center relative z-10">
            <div className="flex justify-between items-baseline mb-2">
              <span className="text-3xl font-display font-semibold text-ink">{goalProgress?.progressPercent || 0}%</span>
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-medium text-ink-muted">Target: {goalProgress?.targetValue || 0}kg</span>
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
                  className="p-1 text-ink-muted hover:text-forest-700 transition-all cursor-pointer"
                  title="Edit Target"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                </button>
              </div>
            </div>
            <div className="w-full bg-canvas h-2.5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ${
                  (goalProgress?.progressPercent || 0) > 90 ? 'bg-red-500' : 'bg-moss-400'
                }`}
                style={{ width: `${Math.min(100, goalProgress?.progressPercent || 0)}%` }}
              />
            </div>
          </div>
          {goalProgress && !goalProgress.projection.onTrack && (
            <div className="mt-4 p-2 bg-red-50 border border-red-100 rounded-lg">
              <span className="text-[10px] text-red-700 font-semibold truncate block">
                {goalProgress.projection.message}
              </span>
            </div>
          )}
          {goalProgress && goalProgress.projection.onTrack && (
            <div className="mt-4">
               <span className="text-[10px] text-ink-muted truncate block">
                {goalProgress.projection.message || 'No active goal projections.'}
              </span>
            </div>
          )}
        </div>

        {/* Total Emissions Card */}
        <div className="bg-surface border border-surface-sunken shadow-sm p-6 rounded-3xl flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold text-ink-muted tracking-widest uppercase">Total CO2e</span>
            <div className="p-2 bg-blue-50 rounded-xl">
              <Zap className="h-4 w-4 text-blue-500" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-4xl font-mono font-bold text-ink">
              {totalMonthlyEmissions.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            </span>
            <span className="text-xs text-ink-muted ml-1">kg</span>
          </div>
          <span className="text-[10px] text-ink-muted font-medium mt-2">Aggregated department sum</span>
        </div>

        {/* Anomalies Card */}
        <div className="bg-surface border border-surface-sunken shadow-sm p-6 rounded-3xl flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold text-ink-muted tracking-widest uppercase">Outlier Flags</span>
            <div className="p-2 bg-red-50 rounded-xl">
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </div>
          </div>
          <div className="mt-4">
            <span className={`text-4xl font-mono font-bold ${anomaliesCount > 0 ? 'text-red-600 animate-pulse' : 'text-ink'}`}>
              {anomaliesCount}
            </span>
            <span className="text-xs text-ink-muted ml-1">detected</span>
          </div>
          <span className="text-[10px] text-ink-muted font-medium mt-2">Z-Score |z| &gt; 2.0 evaluation</span>
        </div>
      </div>

      {/* Carbon Equivalence Widget */}
      <div className="bg-gradient-to-r from-canopy-100/80 via-moss-50 to-canvas border border-surface-sunken p-6 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white rounded-2xl shadow-sm border border-surface-sunken">
            <TreeDeciduous className="h-8 w-8 text-forest-500" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-lg text-ink">Carbon Equivalence Context</h3>
            <p className="text-ink-muted text-xs mt-0.5 max-w-sm leading-relaxed">
              Translating emission telemetry weights into relatable everyday impact benchmarks.
            </p>
          </div>
        </div>
        <div className="flex gap-8">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white rounded-xl shadow-sm border border-surface-sunken">
              <TreeDeciduous className="h-5 w-5 text-moss-500" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">Trees / Year</div>
              <div className="text-xl font-mono font-bold text-forest-700 mt-0.5">
                {carbonEquivalence.treesNeeded.toLocaleString()}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white rounded-xl shadow-sm border border-surface-sunken">
              <Car className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-ink-muted uppercase tracking-widest">Car Km Driven</div>
              <div className="text-xl font-mono font-bold text-blue-700 mt-0.5">
                {carbonEquivalence.carKm.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Emission Trend Line Chart */}
        <div className="bg-surface border border-surface-sunken p-6 rounded-3xl shadow-sm">
          <h3 className="font-bold text-ink mb-6 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-moss-400" /> Carbon Emissions Trend
          </h3>
          <div className="h-[250px]">
            {loading ? (
              <div className="h-full flex items-center justify-center text-ink-muted">Loading...</div>
            ) : emissionsTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-ink-muted">No data available</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={emissionsTrendData} margin={{ left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorEmissions" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-moss-400)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-moss-400)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3ED" />
                  <XAxis dataKey="date" stroke="#55685D" fontSize={10} axisLine={false} tickLine={false} />
                  <YAxis stroke="#55685D" fontSize={10} axisLine={false} tickLine={false} unit="kg" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#EEF3ED', borderRadius: '12px', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="Emissions"
                    stroke="var(--color-moss-400)"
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
        <div className="bg-surface border border-surface-sunken p-6 rounded-3xl shadow-sm">
          <h3 className="font-bold text-ink mb-6 flex items-center gap-2">
            <Zap className="h-4 w-4 text-blue-500" /> Emissions by Source Type
          </h3>
          <div className="h-[250px]">
            {loading ? (
              <div className="h-full flex items-center justify-center text-ink-muted">Loading...</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={emissionsBySourceData} margin={{ left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3ED" />
                  <XAxis dataKey="name" stroke="#55685D" fontSize={10} axisLine={false} tickLine={false} />
                  <YAxis stroke="#55685D" fontSize={10} axisLine={false} tickLine={false} unit="kg" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#EEF3ED', borderRadius: '12px', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }}
                  />
                  <Bar dataKey="Emissions" radius={[4, 4, 0, 0]} barSize={32}>
                    {emissionsBySourceData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={index % 2 === 0 ? 'var(--color-moss-400)' : '#3b82f6'}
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
      <div className="bg-surface border border-surface-sunken rounded-3xl shadow-sm overflow-hidden flex flex-col p-6">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 mb-6">
          <h3 className="text-lg font-bold text-ink">Carbon Transaction Log</h3>
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-ink-muted" />
            <select
              value={sourceTypeFilter}
              onChange={(e) => setSourceTypeFilter(e.target.value)}
              className="bg-canvas border border-surface-sunken rounded-xl px-3 py-1.5 text-xs text-ink focus:outline-none focus:ring-1 focus:ring-moss-400 font-semibold"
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

        <DataTable 
          data={filteredTransactions} 
          columns={transactionColumns}
          isLoading={loading}
          itemsPerPage={5}
        />
      </div>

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
              className="fixed inset-0 bg-ink z-50 cursor-pointer"
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25 }}
              className="fixed inset-y-0 right-0 w-full sm:w-[450px] bg-surface border-l border-surface-sunken shadow-2xl p-6 z-50 overflow-y-auto"
            >
              <div className="flex justify-between items-center pb-6 border-b border-surface-sunken">
                <h3 className="text-lg font-display font-semibold flex items-center gap-2 text-ink">
                  <Sparkles className="h-5 w-5 text-moss-400" /> Log Department Emission
                </h3>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-1.5 text-ink-muted hover:text-ink hover:bg-canvas rounded-full transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="py-6 space-y-5">
                {/* Source Type */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-ink-muted uppercase tracking-widest">Source Type</label>
                  <select
                    name="sourceType"
                    value={formData.sourceType}
                    onChange={handleInputChange}
                    className="w-full bg-white border border-surface-sunken rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-moss-400/20 focus:border-moss-400 transition-all font-medium"
                  >
                    <option value="FLEET">Fleet Travel</option>
                    <option value="MANUFACTURING">Manufacturing / Production</option>
                    <option value="EXPENSE">Business Expense</option>
                    <option value="PURCHASE">Supply chain purchases</option>
                    <option value="IOT_SENSOR">IoT Sensor Feed</option>
                  </select>
                </div>

                {/* Emission Factor */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-ink-muted uppercase tracking-widest">Emission Factor</label>
                  <select
                    name="emissionFactorId"
                    value={formData.emissionFactorId}
                    onChange={handleInputChange}
                    className="w-full bg-white border border-surface-sunken rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-moss-400/20 focus:border-moss-400 transition-all font-medium"
                  >
                    {emissionFactors.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.co2eFactor} kg CO2e / {f.unit})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-ink-muted uppercase tracking-widest">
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
                    className="w-full bg-white border border-surface-sunken rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-moss-400/20 focus:border-moss-400 transition-all"
                  />
                </div>

                {/* Source Reference ID */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-ink-muted uppercase tracking-widest">Reference ID (Optional)</label>
                  <input
                    type="text"
                    name="sourceRefId"
                    value={formData.sourceRefId}
                    onChange={handleInputChange}
                    placeholder="e.g. INVOICE-4903, VIN-0923..."
                    className="w-full bg-white border border-surface-sunken rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-moss-400/20 focus:border-moss-400 transition-all"
                  />
                </div>

                {/* Snappy Real-time Carbon Calculation Preview Box */}
                <div className="bg-canopy-100/50 border border-canopy-200/50 p-5 rounded-2xl space-y-1 mt-6">
                  <div className="text-[10px] font-bold text-forest-700 uppercase tracking-widest flex items-center gap-1.5">
                    <Leaf className="h-3.5 w-3.5" /> Live Carbon Footprint Preview
                  </div>
                  <div className="text-3xl font-display font-semibold text-ink mt-2">
                    {co2ePreview.toLocaleString()} <span className="text-xs font-medium text-ink-muted">kg CO2e</span>
                  </div>
                  <p className="text-[11px] text-ink-muted mt-2 leading-relaxed font-medium">
                    Calculated using standard <span className="font-bold text-ink">{selectedFactor?.sourceActivity || 'selected'}</span> factor mappings.
                  </p>
                </div>

                {/* Actions */}
                <button
                  type="submit"
                  disabled={btnLoading}
                  className="w-full flex justify-center items-center gap-2 bg-forest-500 text-white font-semibold py-3.5 rounded-xl shadow-lg shadow-forest-500/20 hover:bg-forest-700 active:scale-[0.98] transition-all cursor-pointer mt-4"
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
