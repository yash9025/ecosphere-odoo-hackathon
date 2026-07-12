import { useState, useEffect } from 'react';
import { Sparkles, RefreshCw, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../../lib/axios';

interface AINarrativeCardProps {
  departmentId: string;
}

interface NarrativeResponse {
  narrative: string;
  generatedAt: string;
  cached: boolean;
  fallback?: boolean;
}

export function AINarrativeCard({ departmentId }: AINarrativeCardProps) {
  const [data, setData] = useState<NarrativeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNarrative = async (forceRefresh = false) => {
    if (!departmentId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await api.get(`/reports/narrative/${departmentId}${forceRefresh ? '?refresh=true' : ''}`);
      if (res.data.success) {
        setData(res.data.data);
      } else {
        setError('Failed to fetch narrative.');
      }
    } catch (err: any) {
      console.error(err);
      setError('An error occurred while generating the summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNarrative();
  }, [departmentId]);

  if (!departmentId) return null;

  return (
    <div className="w-full bg-surface border border-surface-sunken rounded-3xl p-6 shadow-sm mb-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute -top-10 -right-10 w-40 h-40 bg-emerald-500 opacity-[0.03] rounded-full blur-3xl pointer-events-none" />

      <div className="flex justify-between items-start mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <div className="bg-emerald-100/50 p-1.5 rounded-lg text-emerald-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-ink">AI ESG Summary</h3>
          {data?.fallback && (
            <span className="ml-2 px-2 py-0.5 bg-amber-50 text-amber-600 text-[9px] font-bold uppercase rounded-md flex items-center gap-1">
              <AlertCircle className="h-3 w-3" /> API Key Missing (Fallback)
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {data?.generatedAt && !loading && (
            <span className="text-[10px] font-mono text-ink-muted">
              Updated: {new Date(data.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            onClick={() => fetchNarrative(true)}
            disabled={loading}
            className="p-1.5 bg-canvas hover:bg-surface-sunken text-ink-muted hover:text-emerald-600 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="Regenerate Summary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="relative z-10">
        {loading ? (
          <div className="space-y-3">
            <div className="h-4 bg-gray-100 rounded animate-pulse w-3/4" />
            <div className="h-4 bg-gray-100 rounded animate-pulse w-full" />
            <div className="h-4 bg-gray-100 rounded animate-pulse w-5/6" />
          </div>
        ) : error ? (
          <div className="text-xs text-red-500 font-medium py-2 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> {error}
          </div>
        ) : data ? (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative"
          >
            <p className="text-sm text-ink-muted leading-relaxed font-medium pl-4 border-l-2 border-emerald-200">
              "{data.narrative}"
            </p>
          </motion.div>
        ) : null}
      </div>
    </div>
  );
}
