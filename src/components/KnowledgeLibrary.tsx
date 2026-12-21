import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Droplets,
  Leaf,
  Search,
  ShieldCheck,
  Sprout,
  Sun,
  Thermometer,
  X,
} from 'lucide-react';
import {
  CARE_GUIDES,
  CROP_LIBRARY,
  DISEASE_LIBRARY,
  FARMING_TIPS,
} from '../data/agriKnowledge';
import type { CropInfo, DiseaseInfo } from '../types/agri';

type LibraryTab = 'plants' | 'diseases' | 'care' | 'tips';

interface KnowledgeLibraryProps {
  onAskAgriBot: (prompt: string) => void;
}

export function KnowledgeLibrary({ onAskAgriBot }: KnowledgeLibraryProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>('plants');
  const [search, setSearch] = useState('');
  const [cropCategory, setCropCategory] = useState<string>('All');
  const [selectedCrop, setSelectedCrop] = useState<CropInfo | null>(null);
  const [selectedDisease, setSelectedDisease] = useState<DiseaseInfo | null>(null);

  useEffect(() => {
    if (!selectedCrop && !selectedDisease) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedCrop(null);
        setSelectedDisease(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCrop, selectedDisease]);

  const filteredCrops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CROP_LIBRARY.filter((c) => {
      const matchesCat = cropCategory === 'All' || c.category === cropCategory;
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.species.toLowerCase().includes(q) ||
        c.overview.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [search, cropCategory]);

  const filteredDiseases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DISEASE_LIBRARY.filter(
      (d) =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.affectedCrops.some((crop) => crop.toLowerCase().includes(q)) ||
        d.symptoms.some((s) => s.toLowerCase().includes(q))
    );
  }, [search]);

  const filteredGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CARE_GUIDES.filter(
      (g) =>
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.discipline.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q)
    );
  }, [search]);

  const filteredTips = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FARMING_TIPS.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-emerald-950/10 dark:border-emerald-500/15 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
            Agronomic Knowledge Base
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Plant Library, Disease Reference & Care Guides
          </h1>
          <p className="text-sm text-slate-600 dark:text-emerald-100/70">
            Explore crop cultivation parameters, foliar pathogen profiles, drip fertigation guides, and seasonal smart farming practices.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search crops, diseases, soil tips..."
            className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-white dark:bg-[#0B1710] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-100/35 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Interactive Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-emerald-50 dark:bg-[#0B1710] border border-emerald-950/10 dark:border-emerald-500/15">
          {[
            { id: 'plants' as LibraryTab, label: 'Plant & Crop Library' },
            { id: 'diseases' as LibraryTab, label: 'Disease Information' },
            { id: 'care' as LibraryTab, label: 'Plant Care Guide' },
            { id: 'tips' as LibraryTab, label: 'Smart Farming Tips' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-emerald-100/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'plants' && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {['All', 'Vegetable', 'Cereal & Grain', 'Legume', 'Specialty Crop'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCropCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  cropCategory === cat
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : 'text-slate-500 dark:text-emerald-100/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab 1: Plant & Crop Library */}
      {activeTab === 'plants' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredCrops.map((crop) => (
            <button
              key={crop.id}
              type="button"
              onClick={() => setSelectedCrop(crop)}
              className="group text-left rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] overflow-hidden hover:border-emerald-500/40 transition-colors flex flex-col cursor-pointer"
            >
              {crop.imageUrl ? (
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-emerald-950/10 dark:border-emerald-500/10">
                  <img
                    src={crop.imageUrl}
                    alt={crop.name}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
              ) : (
                <div className="aspect-[4/3] w-full bg-gradient-to-br from-emerald-900/80 via-[#0C2115] to-[#06100A] border-b border-emerald-500/15 p-5 flex flex-col justify-between">
                  <Sprout className="w-7 h-7 text-emerald-300" />
                  <div>
                    <div className="text-[11px] font-mono text-emerald-300/80">
                      {crop.idealPh} pH
                    </div>
                    <div className="text-sm font-semibold text-white">
                      {crop.species}
                    </div>
                  </div>
                </div>
              )}

              <div className="p-5 space-y-2.5 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                    {crop.category} · {crop.growthCycleDays}
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {crop.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-emerald-100/70 line-clamp-2 leading-relaxed">
                    {crop.overview}
                  </p>
                </div>

                <div className="pt-2 border-t border-emerald-950/10 dark:border-emerald-500/10 flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                  <span>View Crop Profile</span>
                  <span className="font-mono">pH {crop.idealPh}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Tab 2: Disease Information */}
      {activeTab === 'diseases' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredDiseases.map((disease) => (
            <div
              key={disease.id}
              className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                      {disease.pathogenType} · Affects {disease.affectedCrops.join(', ')}
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                      {disease.name}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      disease.severity === 'High'
                        ? 'text-rose-600 dark:text-rose-300'
                        : 'text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {disease.severity} Risk
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-emerald-100/70">
                  <strong className="text-slate-800 dark:text-emerald-100">Favorable conditions:</strong>{' '}
                  {disease.favorableConditions}
                </p>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-emerald-200">
                    Key Diagnostic Symptoms
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-emerald-100/75 list-disc list-inside">
                    {disease.symptoms.map((sym, i) => (
                      <li key={i}>{sym}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-3 border-t border-emerald-950/10 dark:border-emerald-500/10 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedDisease(disease)}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                >
                  Treatment & Prevention Plan
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskAgriBot(
                      `How should I scout for and manage ${disease.name} in ${disease.affectedCrops[0]} under organic/integrated practices?`
                    )
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-emerald-100/75 hover:text-emerald-600 dark:hover:text-emerald-300 cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Ask AgriBot</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 3: Plant Care Guide */}
      {activeTab === 'care' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredGuides.map((guide) => (
            <div
              key={guide.id}
              className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4"
            >
              <div className="space-y-1.5">
                <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                  {guide.discipline} · {guide.readTime}
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {guide.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-emerald-100/75 leading-relaxed">
                  {guide.summary}
                </p>
              </div>

              <div className="text-xs font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 rounded-lg px-3 py-2">
                {guide.targetMetrics}
              </div>

              <ol className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-emerald-100/80">
                {guide.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Smart Farming Tips */}
      {activeTab === 'tips' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredTips.map((tip) => (
            <div
              key={tip.id}
              className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4"
            >
              <div className="space-y-1.5">
                <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                  {tip.category} · {tip.impactMetric}
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {tip.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-emerald-100/75 leading-relaxed">
                  {tip.description}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-emerald-950/10 dark:border-emerald-500/10">
                <div className="text-xs font-semibold text-slate-700 dark:text-emerald-200">
                  Field Action Checklist
                </div>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700 dark:text-emerald-100/80">
                  {tip.actionChecklist.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Crop Details Modal */}
      {selectedCrop && (
        <div
          onClick={() => setSelectedCrop(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-2xl border border-emerald-500/25 bg-white dark:bg-[#0B1710] p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-emerald-950/10 dark:border-emerald-500/15 pb-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                  {selectedCrop.category} · {selectedCrop.growthCycleDays}
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {selectedCrop.name}
                </h2>
                <div className="text-sm italic text-emerald-700 dark:text-emerald-300">
                  {selectedCrop.species}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close crop details"
                onClick={() => setSelectedCrop(null)}
                className="p-2 rounded-lg hover:bg-emerald-500/10 text-slate-500 dark:text-emerald-100/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-700 dark:text-emerald-100/85 leading-relaxed">
              {selectedCrop.overview}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Droplets className="w-3.5 h-3.5" />
                  Water Requirements
                </div>
                <div className="text-slate-700 dark:text-emerald-100/80">{selectedCrop.waterNeeds}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Sun className="w-3.5 h-3.5" />
                  Sunlight Exposure
                </div>
                <div className="text-slate-700 dark:text-emerald-100/80">{selectedCrop.sunlight}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Thermometer className="w-3.5 h-3.5" />
                  Optimal Temperature
                </div>
                <div className="text-slate-700 dark:text-emerald-100/80">{selectedCrop.temperatureRange}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                  <Leaf className="w-3.5 h-3.5" />
                  Soil & pH Window
                </div>
                <div className="text-slate-700 dark:text-emerald-100/80">
                  pH {selectedCrop.idealPh} · {selectedCrop.soilPreference}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-emerald-200">
                Cultivation & Nutrient Highlights
              </div>
              <p className="text-xs text-slate-600 dark:text-emerald-100/75">
                {selectedCrop.nutrientProfile}
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700 dark:text-emerald-100/85 list-disc list-inside">
                {selectedCrop.careHighlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  const cropName = selectedCrop.name;
                  setSelectedCrop(null);
                  onAskAgriBot(
                    `Create a complete seasonal fertilizer and irrigation calendar for ${cropName} (${selectedCrop.species}).`
                  );
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>Ask AgriBot About {selectedCrop.name}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Disease Details Modal */}
      {selectedDisease && (
        <div
          onClick={() => setSelectedDisease(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-2xl border border-emerald-500/25 bg-white dark:bg-[#0B1710] p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 border-b border-emerald-950/10 dark:border-emerald-500/15 pb-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                  {selectedDisease.pathogenType} · {selectedDisease.severity} Risk
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {selectedDisease.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close disease details"
                onClick={() => setSelectedDisease(null)}
                className="p-2 rounded-lg hover:bg-emerald-500/10 text-slate-500 dark:text-emerald-100/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Symptoms & Favorable Conditions</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-emerald-100/70">
                  {selectedDisease.favorableConditions}
                </p>
                <ul className="space-y-1 text-sm text-slate-700 dark:text-emerald-100/85 list-disc list-inside">
                  {selectedDisease.symptoms.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 border-t border-emerald-950/10 dark:border-emerald-500/10 pt-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Recommended Treatment</span>
                </div>
                <ul className="space-y-1 text-sm text-slate-700 dark:text-emerald-100/85 list-disc list-inside">
                  {selectedDisease.treatment.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 border-t border-emerald-950/10 dark:border-emerald-500/10 pt-4">
                <div className="text-xs font-semibold text-slate-700 dark:text-emerald-200">
                  Preventive Crop Protection
                </div>
                <ul className="space-y-1 text-sm text-slate-700 dark:text-emerald-100/85 list-disc list-inside">
                  {selectedDisease.prevention.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
