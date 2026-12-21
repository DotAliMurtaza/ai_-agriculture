import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Film,
  Languages,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { REPORT_LANGUAGES } from '../data/reportLocales';
import type { UserProfile } from '../types/agri';

interface SettingsProfileProps {
  profile: UserProfile;
  onSaveProfile: (profile: UserProfile) => void;
  onUploadHeroVideo: (file: File) => Promise<void>;
  onResetHeroVideo: () => Promise<void>;
}

interface HealthInfo {
  ok: boolean;
  aiConfigured: boolean;
  databaseMode: string;
}

export function SettingsProfile({
  profile,
  onSaveProfile,
  onUploadHeroVideo,
  onResetHeroVideo,
}: SettingsProfileProps) {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [savedToast, setSavedToast] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoError, setVideoError] = useState<string>('');
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: HealthInfo) => setHealth(d))
      .catch(() => setHealth(null));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2400);
  };

  const toggleTheme = (theme: 'dark' | 'light') => {
    const updated = { ...draft, theme };
    setDraft(updated);
    onSaveProfile(updated);
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoBusy(true);
    setVideoError('');
    try {
      await onUploadHeroVideo(file);
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Unable to save the selected hero video.'
      );
    } finally {
      setVideoBusy(false);
      e.target.value = '';
    }
  };

  const handleVideoReset = async () => {
    setVideoBusy(true);
    setVideoError('');
    try {
      await onResetHeroVideo();
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Unable to restore the default hero video.'
      );
    } finally {
      setVideoBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="border-b border-emerald-950/10 dark:border-emerald-500/15 pb-6 space-y-1.5">
        <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
          Farm Configuration & Preferences
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          User Profile & Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-emerald-100/70">
          Personalize your farm profile so AgriBot tailors agronomic advice to your soil type, climate zone, and crops.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Profile Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-white">
            <User className="w-4 h-4 text-emerald-500" />
            <span>Grower & Acreage Profile</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80">
                Grower Name
              </label>
              <input
                type="text"
                required
                value={draft.farmerName}
                onChange={(e) => setDraft({ ...draft, farmerName: e.target.value })}
                className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/30 dark:bg-[#07110B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80">
                Farm Name
              </label>
              <input
                type="text"
                required
                value={draft.farmName}
                onChange={(e) => setDraft({ ...draft, farmName: e.target.value })}
                className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/30 dark:bg-[#07110B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80">
                Climate Region / Hardiness Zone
              </label>
              <input
                type="text"
                value={draft.region}
                onChange={(e) => setDraft({ ...draft, region: e.target.value })}
                className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/30 dark:bg-[#07110B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80">
                Farm Size (Acres)
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                value={draft.farmSizeAcres}
                onChange={(e) =>
                  setDraft({ ...draft, farmSizeAcres: Number(e.target.value) || 1 })
                }
                className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/30 dark:bg-[#07110B] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80">
              Soil Type & Baseline pH
            </label>
            <input
              type="text"
              value={draft.soilType}
              onChange={(e) => setDraft({ ...draft, soilType: e.target.value })}
              className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/30 dark:bg-[#07110B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80">
              Primary Crops Grown
            </label>
            <input
              type="text"
              value={draft.primaryCrops}
              onChange={(e) => setDraft({ ...draft, primaryCrops: e.target.value })}
              className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/30 dark:bg-[#07110B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80">
              Measurement Units
            </label>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-emerald-50 dark:bg-[#07110B] border border-emerald-950/10 dark:border-emerald-500/15">
              {(['metric', 'imperial'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setDraft({ ...draft, unitSystem: u })}
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    draft.unitSystem === u
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-emerald-100/70'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-emerald-100/80">
              <Languages className="w-3.5 h-3.5 text-emerald-500" />
              <span>Default Plant Report Language</span>
            </label>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 p-1 rounded-xl bg-emerald-50 dark:bg-[#07110B] border border-emerald-950/10 dark:border-emerald-500/15">
              {REPORT_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, preferredReportLanguage: lang.code })
                  }
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    draft.preferredReportLanguage === lang.code
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-emerald-100/75 hover:bg-emerald-500/10'
                  }`}
                >
                  <span aria-hidden="true">{lang.flag}</span>
                  <span>{lang.nativeLabel}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-4">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Profile</span>
            </button>

            {savedToast && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>Profile saved locally</span>
              </span>
            )}
          </div>
        </form>

        {/* Right: Appearance, Hero Video & Integration Status */}
        <div className="lg:col-span-5 space-y-6">
          {/* Theme Switch */}
          <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Appearance Theme
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => toggleTheme('dark')}
                className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  draft.theme === 'dark'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-emerald-950/15 text-slate-700 hover:bg-emerald-50'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>Forest Dark</span>
              </button>

              <button
                type="button"
                onClick={() => toggleTheme('light')}
                className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  draft.theme === 'light'
                    ? 'border-emerald-600 bg-emerald-600/10 text-emerald-800'
                    : 'border-emerald-500/20 text-emerald-100/75 hover:bg-emerald-500/10'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>Daylight Light</span>
              </button>
            </div>
          </div>

          {/* Custom Homepage Hero Video */}
          <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Film className="w-4 h-4 text-emerald-500" />
              <span>Homepage Background Video</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-emerald-100/70 leading-relaxed">
              Active source:{' '}
              <strong className="text-slate-900 dark:text-emerald-200">
                {profile.customHeroVideoName || 'Built-in Terraced Farm Loop (/hero-agriculture.mp4)'}
              </strong>
              . Upload your own MP4 or WebM video to play automatically on the homepage hero.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={videoBusy}
                onClick={() => videoInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{videoBusy ? 'Saving Video...' : 'Upload Hero Video'}</span>
              </button>
              {profile.customHeroVideoName && (
                <button
                  type="button"
                  disabled={videoBusy}
                  onClick={handleVideoReset}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Default</span>
                </button>
              )}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={handleVideoUpload}
                className="hidden"
              />
            </div>
            {videoError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200">
                {videoError}
              </div>
            )}
          </div>

          {/* Backend & Database Integration Transparency */}
          <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Database className="w-4 h-4 text-emerald-500" />
              <span>Architecture & Integration Status</span>
            </div>
            <div className="space-y-2 text-xs text-slate-600 dark:text-emerald-100/75">
              <div className="flex items-center justify-between py-1.5 border-b border-emerald-950/10 dark:border-emerald-500/10">
                <span>Server AI Vision & AgriBot</span>
                <span
                  className={`font-semibold ${
                    health?.aiConfigured
                      ? 'text-emerald-600 dark:text-emerald-300'
                      : 'text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {health === null
                    ? 'Checking...'
                    : health.aiConfigured
                      ? 'Connected'
                      : 'Requires GEMINI_API_KEY'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span>Scan & Profile Persistence</span>
                <span className="font-mono text-slate-700 dark:text-emerald-200">
                  LocalStorage + IndexedDB
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-emerald-100/55 pt-1 leading-relaxed">
                Cloud database sync is optional and modularized in <code className="font-mono">src/services/storageService.ts</code> via a documented <code className="font-mono">StorageAdapter</code> interface.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
