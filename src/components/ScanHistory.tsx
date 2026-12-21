import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  Download,
  Search,
  Trash2,
} from 'lucide-react';
import type { AppView, ScanRecord } from '../types/agri';

interface ScanHistoryProps {
  scans: ScanRecord[];
  onDeleteScan: (id: string) => void;
  onClearAll: () => void;
  onInspectScan: (scan: ScanRecord) => void;
  onNavigate: (view: AppView) => void;
  onAskAgriBot: (prompt: string) => void;
}

export function ScanHistory({
  scans,
  onDeleteScan,
  onClearAll,
  onInspectScan,
  onNavigate,
  onAskAgriBot,
}: ScanHistoryProps) {
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState<string>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scans.filter((s) => {
      const matchesCond =
        conditionFilter === 'All' || s.healthCondition === conditionFilter;
      const matchesQuery =
        !q ||
        s.plantName.toLowerCase().includes(q) ||
        s.species.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q);
      return matchesCond && matchesQuery;
    });
  }, [scans, search, conditionFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Timestamp',
      'Plant Name',
      'Species',
      'Health Condition',
      'Disease Identification',
      'Disease Severity',
      'Possible Diseases',
      'Watering Recommendation',
      'Fertilizer Recommendation',
    ];
    const escape = (val: string) => {
      const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = scans.map((s) =>
      [
        s.createdAt,
        s.plantName,
        s.species,
        s.healthCondition,
        s.diseaseIdentification || '',
        s.diseaseSeverity || '',
        s.possibleDiseases.join('; '),
        s.wateringRecommendations,
        s.fertilizerRecommendations,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `verdantai-scan-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-emerald-950/10 dark:border-emerald-500/15 pb-6">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
            Field Diagnostic Log
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Plant Scan History
          </h1>
          <p className="text-sm text-slate-600 dark:text-emerald-100/70">
            Review past specimen inspections, export CSV records, or follow up with AgriBot on any flagged plant.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {scans.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-emerald-500/10 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/25 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear Log</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>New Scan</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-emerald-50 dark:bg-[#0B1710] border border-emerald-950/10 dark:border-emerald-500/15">
          {['All', 'Healthy', 'Potentially Infected', 'Nutrient Deficiency', 'Environmental Stress', 'Uncertain Identification'].map(
            (cond) => (
              <button
                key={cond}
                type="button"
                onClick={() => setConditionFilter(cond)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  conditionFilter === cond
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-emerald-100/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cond}
              </button>
            )
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by plant or species..."
            className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-white dark:bg-[#0B1710] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-100/35 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/30 dark:bg-[#0B1710] p-12 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {scans.length === 0 ? 'No plant scans saved yet' : 'No matching scans found'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-emerald-100/70 max-w-md mx-auto">
            {scans.length === 0
              ? 'Analyze any plant leaf or crop photograph in the AI Plant Scanner to build your field history.'
              : 'Try clearing your search or health condition filter.'}
          </p>
          {scans.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Open AI Plant Scanner</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((scan) => {
            const healthy = scan.healthCondition === 'Healthy';
            return (
              <div
                key={scan.id}
                className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-emerald-950/10 dark:border-emerald-500/10">
                    <img
                      src={scan.imageDataUrl}
                      alt={scan.plantName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-emerald-100/60">
                          {new Date(scan.createdAt).toLocaleString()}
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                          {scan.plantName}
                        </h3>
                        <div className="text-xs italic text-emerald-700 dark:text-emerald-300">
                          {scan.species}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                          healthy
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : scan.healthCondition === 'Nutrient Deficiency' ||
                                scan.healthCondition === 'Environmental Stress' ||
                                scan.healthCondition === 'Mild Stress' ||
                                scan.healthCondition === 'Uncertain Identification'
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-rose-600 dark:text-rose-300'
                        }`}
                      >
                        {healthy ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        <span>{scan.healthCondition}</span>
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-emerald-100/75 line-clamp-2 leading-relaxed">
                      {scan.summary}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-emerald-950/10 dark:border-emerald-500/10 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectScan(scan)}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    Full Report
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onAskAgriBot(
                          `Reviewing my saved scan of ${scan.plantName} (${scan.healthCondition}): ${scan.summary}. What follow-up checks should I perform today?`
                        )
                      }
                      title="Ask AgriBot"
                      className="text-slate-500 dark:text-emerald-100/65 hover:text-emerald-600 dark:hover:text-emerald-300 cursor-pointer"
                    >
                      <Bot className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteScan(scan.id)}
                      title="Delete scan"
                      className="text-slate-500 dark:text-emerald-100/65 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
