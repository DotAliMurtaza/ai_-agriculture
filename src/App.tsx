import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { Navbar } from './components/Navbar';

const AgriBot = lazy(() =>
  import('./components/AgriBot').then((m) => ({ default: m.AgriBot }))
);
const Dashboard = lazy(() =>
  import('./components/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const KnowledgeLibrary = lazy(() =>
  import('./components/KnowledgeLibrary').then((m) => ({ default: m.KnowledgeLibrary }))
);
const PlantScanner = lazy(() =>
  import('./components/PlantScanner').then((m) => ({ default: m.PlantScanner }))
);
const ScanHistory = lazy(() =>
  import('./components/ScanHistory').then((m) => ({ default: m.ScanHistory }))
);
const SettingsProfile = lazy(() =>
  import('./components/SettingsProfile').then((m) => ({ default: m.SettingsProfile }))
);
import {
  addScanRecord,
  clearCustomHeroVideo,
  clearScanRecords,
  deleteScanRecord,
  loadChatHistory,
  loadCustomHeroVideoUrl,
  loadProfile,
  loadScans,
  SAMPLE_DATASET_RECORDS,
  saveChatHistory,
  saveCustomHeroVideo,
  saveProfile,
  saveScans,
} from './services/storageService';
import type { AppView, ChatMessage, ScanRecord, UserProfile } from './types/agri';

const DEFAULT_HERO_VIDEO = '/hero-agriculture.mp4';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [scans, setScans] = useState<ScanRecord[]>(() => loadScans());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [pendingBotPrompt, setPendingBotPrompt] = useState<string>('');
  const [inspectedScan, setInspectedScan] = useState<ScanRecord | null>(null);
  const [heroVideoUrl, setHeroVideoUrl] = useState<string>(DEFAULT_HERO_VIDEO);
  const customBlobUrlRef = useRef<string | null>(null);

  // Sync light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile.theme]);

  // Load any user-uploaded custom hero video from IndexedDB and revoke on unmount/replace
  useEffect(() => {
    let cancelled = false;
    loadCustomHeroVideoUrl()
      .then((url) => {
        if (!url) return;
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        if (customBlobUrlRef.current && customBlobUrlRef.current !== url) {
          URL.revokeObjectURL(customBlobUrlRef.current);
        }
        customBlobUrlRef.current = url;
        setHeroVideoUrl(url);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (customBlobUrlRef.current) {
        URL.revokeObjectURL(customBlobUrlRef.current);
        customBlobUrlRef.current = null;
      }
    };
  }, []);

  // Close scan inspector modal on Escape
  useEffect(() => {
    if (!inspectedScan) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedScan(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedScan]);

  const handleSaveProfile = (updated: UserProfile) => {
    setProfile(updated);
    saveProfile(updated);
  };

  const handleScanSaved = (record: ScanRecord) => {
    const updated = addScanRecord(record);
    setScans(updated);
  };

  const handleDeleteScan = (id: string) => {
    const updated = deleteScanRecord(id);
    setScans(updated);
    if (inspectedScan?.id === id) {
      setInspectedScan(null);
    }
  };

  const handleClearScans = () => {
    clearScanRecords();
    setScans([]);
    setInspectedScan(null);
  };

  const handleLoadSampleData = () => {
    const merged = [...SAMPLE_DATASET_RECORDS, ...scans].slice(0, 50);
    saveScans(merged);
    setScans(merged);
  };

  const handleMessagesChange = (next: ChatMessage[]) => {
    setMessages(next);
    saveChatHistory(next);
  };

  const handleAskAgriBot = (prompt: string) => {
    setPendingBotPrompt(prompt);
    setView('agribot');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUploadHeroVideo = async (file: File) => {
    const url = await saveCustomHeroVideo(file);
    if (customBlobUrlRef.current && customBlobUrlRef.current !== url) {
      URL.revokeObjectURL(customBlobUrlRef.current);
    }
    customBlobUrlRef.current = url;
    setHeroVideoUrl(url);
    handleSaveProfile({ ...profile, customHeroVideoName: file.name });
  };

  const handleResetHeroVideo = async () => {
    await clearCustomHeroVideo();
    if (customBlobUrlRef.current) {
      URL.revokeObjectURL(customBlobUrlRef.current);
      customBlobUrlRef.current = null;
    }
    setHeroVideoUrl(DEFAULT_HERO_VIDEO);
    const updated = { ...profile };
    delete updated.customHeroVideoName;
    handleSaveProfile(updated);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#060D09] text-slate-900 dark:text-emerald-50 transition-colors">
      <Navbar currentView={view} onNavigate={setView} scanCount={scans.length} />

      <main className="flex-1">
        {view === 'home' && (
          <HomePage
            onNavigate={(v) => {
              setView(v);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            heroVideoUrl={heroVideoUrl}
            customVideoName={profile.customHeroVideoName}
            onUploadHeroVideo={handleUploadHeroVideo}
            totalScans={scans.length}
          />
        )}

        {view !== 'home' && (
          <Suspense
            fallback={
              <div className="min-h-[50vh] flex items-center justify-center gap-2.5 text-sm text-emerald-700 dark:text-emerald-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading workspace...</span>
              </div>
            }
          >
            {view === 'scanner' && (
              <PlantScanner
                onScanSaved={handleScanSaved}
                onAskAgriBot={handleAskAgriBot}
                preferredLanguage={profile.preferredReportLanguage}
                onPreferredLanguageChange={(lang) =>
                  handleSaveProfile({ ...profile, preferredReportLanguage: lang })
                }
              />
            )}

            {view === 'agribot' && (
              <AgriBot
                messages={messages}
                onMessagesChange={handleMessagesChange}
                profile={profile}
                pendingPrompt={pendingBotPrompt}
                onConsumePendingPrompt={() => setPendingBotPrompt('')}
              />
            )}

            {view === 'dashboard' && (
              <Dashboard
                scans={scans}
                profile={profile}
                onNavigate={(v) => {
                  setView(v);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onLoadSampleData={handleLoadSampleData}
                onInspectScan={(scan) => setInspectedScan(scan)}
              />
            )}

            {view === 'library' && <KnowledgeLibrary onAskAgriBot={handleAskAgriBot} />}

            {view === 'history' && (
              <ScanHistory
                scans={scans}
                onDeleteScan={handleDeleteScan}
                onClearAll={handleClearScans}
                onInspectScan={(scan) => setInspectedScan(scan)}
                onNavigate={(v) => {
                  setView(v);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onAskAgriBot={handleAskAgriBot}
              />
            )}

            {view === 'settings' && (
              <SettingsProfile
                profile={profile}
                onSaveProfile={handleSaveProfile}
                onUploadHeroVideo={handleUploadHeroVideo}
                onResetHeroVideo={handleResetHeroVideo}
              />
            )}
          </Suspense>
        )}
      </main>

      <Footer onNavigate={setView} />

      {/* Shared Scan Report Inspector Modal */}
      {inspectedScan && (
        <div
          onClick={() => setInspectedScan(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full max-h-[90vh] overflow-y-auto rounded-2xl border border-emerald-500/25 bg-white dark:bg-[#0B1710] p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-emerald-950/10 dark:border-emerald-500/15 pb-4">
              <div className="flex items-center gap-4">
                <img
                  src={inspectedScan.imageDataUrl}
                  alt={inspectedScan.plantName}
                  className="w-16 h-16 rounded-xl object-cover border border-emerald-950/15 dark:border-emerald-500/20"
                />
                <div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-emerald-100/60">
                    {new Date(inspectedScan.createdAt).toLocaleString()}
                  </div>
                  <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    {inspectedScan.plantName}
                  </h2>
                  <div className="text-xs italic text-emerald-700 dark:text-emerald-300">
                    {inspectedScan.species} ·{' '}
                    <span className="not-italic font-semibold">
                      {inspectedScan.healthCondition}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close report"
                onClick={() => setInspectedScan(null)}
                className="p-2 rounded-lg hover:bg-emerald-500/10 text-slate-500 dark:text-emerald-100/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-700 dark:text-emerald-100/85 leading-relaxed">
              {inspectedScan.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
              <div className="space-y-2 p-4 rounded-xl bg-emerald-50/40 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-xs">
                  {inspectedScan.healthCondition === 'Healthy' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  )}
                  <span>Observed Symptoms & Possible Issues</span>
                </div>
                {inspectedScan.diseaseIdentification && (
                  <p className="text-xs text-rose-600 dark:text-rose-300 font-medium">
                    {inspectedScan.diseaseIdentification}
                    {inspectedScan.diseaseSeverity ? ` · Severity: ${inspectedScan.diseaseSeverity}` : ''}
                  </p>
                )}
                {inspectedScan.possibleDiseases.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-emerald-100/75">
                    Possible conditions: {inspectedScan.possibleDiseases.join(', ')}
                  </p>
                )}
                <ul className="space-y-1 text-xs text-slate-600 dark:text-emerald-100/75 list-disc list-inside">
                  {inspectedScan.visibleSymptoms.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 p-4 rounded-xl bg-emerald-50/40 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Treatment & Prevention</span>
                </div>
                <ul className="space-y-1 text-xs text-slate-600 dark:text-emerald-100/75 list-disc list-inside">
                  {inspectedScan.recommendedTreatment.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                  {inspectedScan.preventionMethods.map((p, i) => (
                    <li key={`p-${i}`}>{p}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 p-4 rounded-xl bg-emerald-50/40 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-xs">
                  <Droplets className="w-4 h-4 text-sky-500" />
                  <span>Watering</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-emerald-100/75">
                  {inspectedScan.wateringRecommendations}
                </p>
              </div>

              <div className="space-y-1.5 p-4 rounded-xl bg-emerald-50/40 dark:bg-[#08120C] border border-emerald-950/10 dark:border-emerald-500/15">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white text-xs">
                  <FlaskConical className="w-4 h-4 text-emerald-500" />
                  <span>Fertilizer</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-emerald-100/75">
                  {inspectedScan.fertilizerRecommendations}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  const scan = inspectedScan;
                  setInspectedScan(null);
                  handleAskAgriBot(
                    `Reviewing my saved scan of ${scan.plantName} (${scan.healthCondition}): ${scan.summary}. What follow-up actions do you suggest?`
                  );
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>Ask AgriBot</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
