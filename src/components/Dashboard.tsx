import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  Camera,
  CheckCircle2,
  Database,
  Droplets,
  Sprout,
} from 'lucide-react';
import type { AppView, ScanRecord, UserProfile } from '../types/agri';

interface DashboardProps {
  scans: ScanRecord[];
  profile: UserProfile;
  onNavigate: (view: AppView) => void;
  onLoadSampleData: () => void;
  onInspectScan: (scan: ScanRecord) => void;
}

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let step = 0;
    const steps = 20;
    const timer = setInterval(() => {
      step += 1;
      setDisplay(Math.round((value * step) / steps));
      if (step >= steps) clearInterval(timer);
    }, 20);
    return () => clearInterval(timer);
  }, [value]);
  return <span className="font-mono tabular-nums">{display}</span>;
}

export function Dashboard({
  scans,
  profile,
  onNavigate,
  onLoadSampleData,
  onInspectScan,
}: DashboardProps) {
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const total = scans.length;
    const healthy = scans.filter((s) => s.healthCondition === 'Healthy').length;
    const mild = scans.filter(
      (s) =>
        s.healthCondition === 'Nutrient Deficiency' ||
        s.healthCondition === 'Environmental Stress' ||
        s.healthCondition === 'Mild Stress'
    ).length;
    const alerts = scans.filter(
      (s) =>
        s.healthCondition === 'Potentially Infected' ||
        s.healthCondition === 'Possible Infection' ||
        s.healthCondition === 'Critical Stress'
    ).length;
    const healthyRate = total > 0 ? Math.round((healthy / total) * 100) : 0;

    return { total, healthy, mild, alerts, healthyRate };
  }, [scans]);

  // Aggregate last 6 scan days chronologically for bar chart
  const chartBuckets = useMemo(() => {
    const map = new Map<
      string,
      { isoDay: string; label: string; healthy: number; attention: number }
    >();

    const sortedScans = [...scans].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    sortedScans.forEach((scan) => {
      const dt = new Date(scan.createdAt);
      if (Number.isNaN(dt.getTime())) return;
      const isoDay = dt.toISOString().slice(0, 10);
      const label = dt.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      const prev = map.get(isoDay) ?? { isoDay, label, healthy: 0, attention: 0 };
      if (scan.healthCondition === 'Healthy') {
        prev.healthy += 1;
      } else {
        prev.attention += 1;
      }
      map.set(isoDay, prev);
    });

    const entries = Array.from(map.values()).slice(-6);
    const maxVal = Math.max(
      1,
      ...entries.map((e) => e.healthy + e.attention)
    );
    return { entries, maxVal };
  }, [scans]);

  const recommendations = useMemo(() => {
    const list: Array<{ title: string; detail: string; targetView: AppView }> = [];
    const alertScan = scans.find(
      (s) =>
        s.healthCondition === 'Potentially Infected' ||
        s.healthCondition === 'Nutrient Deficiency' ||
        s.healthCondition === 'Environmental Stress' ||
        s.healthCondition === 'Possible Infection' ||
        s.healthCondition === 'Critical Stress' ||
        s.healthCondition === 'Mild Stress'
    );

    if (alertScan) {
      list.push({
        title: `Follow-up on ${alertScan.plantName}`,
        detail:
          alertScan.recommendedTreatment[0] ||
          alertScan.wateringRecommendations,
        targetView: 'agribot',
      });
    }

    list.push({
      title: `Irrigation Window for ${profile.region.split('·')[0].trim()}`,
      detail:
        'Schedule root-zone drip cycles between 05:00 and 08:30 to cut evaporative loss and keep foliage dry before midday.',
      targetView: 'library',
    });

    list.push({
      title: `Soil Balance Check (${profile.soilType})`,
      detail:
        'Verify 15 cm soil moisture and review split nitrogen timing before rapid vegetative growth.',
      targetView: 'agribot',
    });

    return list;
  }, [scans, profile]);

  const donutData = [
    {
      label: 'Healthy',
      count: metrics.healthy,
      color: '#10b981',
    },
    {
      label: 'Mild Stress',
      count: metrics.mild,
      color: '#f59e0b',
    },
    {
      label: 'Disease Alerts',
      count: metrics.alerts,
      color: '#f43f5e',
    },
  ];

  const totalDonut = Math.max(1, metrics.healthy + metrics.mild + metrics.alerts);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-emerald-950/10 dark:border-emerald-500/15 pb-6">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
            Farm Intelligence Dashboard · {profile.farmName}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Crop Health & Diagnostic Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-emerald-100/70">
            {profile.farmerName} · {profile.farmSizeAcres} acres · Primary crops: {profile.primaryCrops}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {scans.length === 0 && (
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-xs font-semibold text-emerald-800 dark:text-emerald-200 transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>Load Sample Field Scans</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>New Plant Scan</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-emerald-100/65">
            <span>Total Plant Scans</span>
            <Sprout className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            <AnimatedNumber value={metrics.total} />
          </div>
          <div className="text-xs text-slate-500 dark:text-emerald-100/55">
            Persisted in local field registry
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-emerald-100/65">
            <span>Healthy Plants Detected</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="font-display text-3xl font-bold text-emerald-700 dark:text-emerald-300">
            <AnimatedNumber value={metrics.healthy} />
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-emerald-100/55">
            {metrics.healthyRate}% healthy detection ratio
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-emerald-100/65">
            <span>Disease Alerts</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="font-display text-3xl font-bold text-rose-600 dark:text-rose-400">
            <AnimatedNumber value={metrics.alerts} />
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-emerald-100/55">
            +{metrics.mild} mild stress checks
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-emerald-100/65">
            <span>Soil Baseline</span>
            <Droplets className="w-4 h-4 text-sky-500" />
          </div>
          <div className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
            {profile.soilType}
          </div>
          <div className="text-xs text-slate-500 dark:text-emerald-100/55 truncate">
            {profile.region}
          </div>
        </div>
      </div>

      {/* Charts + Quick AI Access */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Activity Bar Chart */}
        <div className="lg:col-span-7 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Scan Activity & Health Timeline
              </h2>
              <p className="text-xs text-slate-500 dark:text-emerald-100/60">
                Daily breakdown of healthy crops vs stress or infection flags
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-emerald-100/75">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Healthy
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-emerald-100/75">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                Attention
              </span>
            </div>
          </div>

          {chartBuckets.entries.length === 0 ? (
            <div className="h-52 rounded-xl border border-dashed border-emerald-950/15 dark:border-emerald-500/20 flex flex-col items-center justify-center text-center p-6 space-y-3">
              <p className="text-sm text-slate-600 dark:text-emerald-100/70">
                No plant scans logged yet. Scan a specimen or load sample field scans to visualize trends.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Open Plant Scanner
              </button>
            </div>
          ) : (
            <div className="h-52 flex items-end gap-4 pt-4 px-2">
              {chartBuckets.entries.map((bucket) => {
                const healthyHeight = Math.round(
                  (bucket.healthy / chartBuckets.maxVal) * 140
                );
                const attentionHeight = Math.round(
                  (bucket.attention / chartBuckets.maxVal) * 140
                );
                return (
                  <div
                    key={bucket.isoDay}
                    className="flex-1 flex flex-col items-center gap-2 group"
                  >
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-emerald-100/60 opacity-0 group-hover:opacity-100 transition-opacity">
                      {bucket.healthy + bucket.attention}
                    </div>
                    <div className="w-full max-w-[44px] flex flex-col justify-end gap-0.5 h-[144px]">
                      {bucket.attention > 0 && (
                        <div
                          style={{ height: `${Math.max(10, attentionHeight)}px` }}
                          title={`${bucket.attention} needing attention`}
                          className="w-full rounded-t-md bg-amber-500/90 transition-all"
                        />
                      )}
                      {bucket.healthy > 0 && (
                        <div
                          style={{ height: `${Math.max(10, healthyHeight)}px` }}
                          title={`${bucket.healthy} healthy`}
                          className={`w-full bg-emerald-500/90 transition-all ${
                            bucket.attention === 0 ? 'rounded-t-md' : 'rounded-b-md'
                          }`}
                        />
                      )}
                    </div>
                    <span className="text-xs text-slate-500 dark:text-emerald-100/65 whitespace-nowrap">
                      {bucket.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Interactive Condition Distribution Donut */}
        <div className="lg:col-span-5 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Condition Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-emerald-100/60">
              Hover a segment to inspect counts
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-36 h-36 shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="16"
                  className="text-emerald-950/10 dark:text-emerald-500/10"
                />
                {scans.length > 0 &&
                  donutData.map((slice) => {
                    if (slice.count === 0) return null;
                    const length = (slice.count / totalDonut) * circumference;
                    const dashArray = `${length} ${circumference - length}`;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += length;
                    const isHovered = hoveredSlice === slice.label;

                    return (
                      <circle
                        key={slice.label}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={isHovered ? 20 : 16}
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                        onMouseEnter={() => setHoveredSlice(slice.label)}
                        onMouseLeave={() => setHoveredSlice(null)}
                        className="transition-all cursor-pointer"
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <div className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {hoveredSlice
                    ? donutData.find((d) => d.label === hoveredSlice)?.count ?? 0
                    : metrics.total}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-emerald-100/60">
                  {hoveredSlice || 'Total'}
                </div>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {donutData.map((item) => {
                const pct =
                  metrics.total > 0
                    ? Math.round((item.count / metrics.total) * 100)
                    : 0;
                return (
                  <div
                    key={item.label}
                    onMouseEnter={() => setHoveredSlice(item.label)}
                    onMouseLeave={() => setHoveredSlice(null)}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-emerald-950/10 dark:border-emerald-500/10 last:border-b-0"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-slate-700 dark:text-emerald-100">
                        {item.label}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-emerald-100/70">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Scans + Recommendations + Quick AI Tools */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Scan History Table */}
        <div className="lg:col-span-7 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Recent Scan History
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
            >
              View All ({scans.length})
            </button>
          </div>

          {scans.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-emerald-100/60">
                No plant inspections recorded yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Scan First Plant</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-emerald-950/10 dark:divide-emerald-500/10">
              {scans.slice(0, 5).map((scan) => (
                <button
                  key={scan.id}
                  type="button"
                  onClick={() => onInspectScan(scan)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-emerald-500/5 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={scan.imageDataUrl}
                      alt={scan.plantName}
                      loading="lazy"
                      decoding="async"
                      className="w-10 h-10 rounded-lg object-cover border border-emerald-950/10 dark:border-emerald-500/20 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {scan.plantName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-emerald-100/60 truncate">
                        {scan.species}
                        {scan.isSample ? ' · Sample' : ''}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <div
                      className={`text-xs font-semibold ${
                        scan.healthCondition === 'Healthy'
                          ? 'text-emerald-600 dark:text-emerald-300'
                          : scan.healthCondition === 'Nutrient Deficiency' ||
                              scan.healthCondition === 'Environmental Stress' ||
                              scan.healthCondition === 'Mild Stress' ||
                              scan.healthCondition === 'Uncertain Identification'
                            ? 'text-amber-600 dark:text-amber-300'
                            : 'text-rose-600 dark:text-rose-300'
                      }`}
                    >
                      {scan.healthCondition}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-emerald-100/50">
                      {new Date(scan.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Agricultural Recommendations & Quick Tools */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Agricultural Recommendations
            </h2>
            <div className="space-y-3">
              {recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#08120C] space-y-1"
                >
                  <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    {rec.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-emerald-100/75 leading-relaxed">
                    {rec.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Quick Access to AI Tools
            </h2>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="flex items-center justify-between p-3.5 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 hover:border-emerald-500/40 bg-emerald-50/50 dark:bg-[#08120C] text-left transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <Camera className="w-4 h-4 text-emerald-500" />
                  Launch AI Plant Scanner
                </span>
                <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('agribot')}
                className="flex items-center justify-between p-3.5 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 hover:border-emerald-500/40 bg-emerald-50/50 dark:bg-[#08120C] text-left transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <Bot className="w-4 h-4 text-emerald-500" />
                  Consult AgriBot Assistant
                </span>
                <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('library')}
                className="flex items-center justify-between p-3.5 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 hover:border-emerald-500/40 bg-emerald-50/50 dark:bg-[#08120C] text-left transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <BookOpen className="w-4 h-4 text-emerald-500" />
                  Explore Plant & Disease Guides
                </span>
                <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
