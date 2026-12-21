import { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Camera,
  CheckCircle2,
  Droplets,
  Film,
  LayoutDashboard,
  ScanLine,
  ShieldAlert,
  Sprout,
} from 'lucide-react';
import type { AppView } from '../types/agri';

interface HomePageProps {
  onNavigate: (view: AppView) => void;
  heroVideoUrl: string;
  customVideoName?: string;
  onUploadHeroVideo: (file: File) => Promise<void>;
  totalScans: number;
}

const POSTER_IMAGE = '/src/assets/images/hero_smart_farm_1797580083061.jpg';

const HeroVideoLayer = memo(function HeroVideoLayer({
  heroVideoUrl,
}: {
  heroVideoUrl: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setVideoFailed(false);
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;

    const tryPlay = () => {
      const promise = video.play();
      if (promise !== undefined) {
        promise.catch(() => {
          // Autoplay blocked by strict power-saving policy; retry silently on first interaction
          const resumeOnInteract = () => {
            video.play().catch(() => {});
          };
          window.addEventListener('pointerdown', resumeOnInteract, { once: true, passive: true });
        });
      }
    };

    tryPlay();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && video.paused) {
        video.play().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [heroVideoUrl]);

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden bg-[#040A06] pointer-events-none select-none"
    >
      {videoFailed ? (
        <img
          src={POSTER_IMAGE}
          alt=""
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      ) : (
        <video
          ref={videoRef}
          key={heroVideoUrl}
          src={heroVideoUrl}
          poster={POSTER_IMAGE}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onCanPlay={() => {
            videoRef.current?.play().catch(() => {});
          }}
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center transform-gpu"
        />
      )}
    </div>
  );
});

function AnimatedStat({
  target,
  suffix = '',
  prefix = '',
}: {
  target: number;
  suffix?: string;
  prefix?: string;
}) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    let frame = 0;
    const totalFrames = 36;
    const timer = setInterval(() => {
      frame += 1;
      const progress = Math.min(1, frame / totalFrames);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (frame >= totalFrames) clearInterval(timer);
    }, 24);
    return () => clearInterval(timer);
  }, [target]);

  return (
    <span className="font-mono tabular-nums">
      {prefix}
      {val.toLocaleString()}
      {suffix}
    </span>
  );
}

export function HomePage({
  onNavigate,
  heroVideoUrl,
  customVideoName,
  onUploadHeroVideo,
  totalScans,
}: HomePageProps) {
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoError, setVideoError] = useState('');

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoUploading(true);
    setVideoError('');
    try {
      await onUploadHeroVideo(file);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Unable to save video file.');
    } finally {
      setVideoUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="bg-white dark:bg-[#060D09] text-slate-900 dark:text-emerald-50">
      {/* 1. Full-Bleed Animated Video Hero Section */}
      <section className="relative min-h-[82vh] lg:min-h-[88vh] flex items-center overflow-hidden bg-[#040A06]">
        <HeroVideoLayer heroVideoUrl={heroVideoUrl} />

        {/* Independent GPU-Composited Contrast Scrims */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#040A06]/90 via-[#06140C]/72 to-[#040A06]/50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#060D09] via-transparent to-[#040A06]/35"
        />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Focal Narrative */}
          <div className="lg:col-span-7 space-y-6 animate-reveal-up">
            <div className="text-xs sm:text-sm font-medium tracking-wide text-emerald-300/90">
              Precision Agronomy · Computer Vision Pathology · Smart Advisory
            </div>

            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.06] text-[clamp(1.85rem,4.4vw,4.1rem)] [text-wrap:balance]"
            >
              AI SMART AGRICULTURE SYSTEM
            </h1>

            <p className="text-lg sm:text-xl text-emerald-100/90 font-medium max-w-2xl leading-relaxed">
              Empowering Farmers with Artificial Intelligence
            </p>

            <p className="text-sm sm:text-base text-emerald-100/75 max-w-xl leading-relaxed">
              Diagnose crop stress from a field photograph in seconds, identify possible foliar infections with symptom-level clarity, and consult AgriBot for irrigation, soil, and treatment decisions.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04120A] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <Camera className="w-4 h-4" />
                <span>Start AI Plant Scan</span>
              </button>

              <a
                href="#features"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-emerald-400/35 bg-white/10 hover:bg-white/15 backdrop-blur-md text-emerald-50 font-medium text-sm transition-colors"
              >
                <span>Explore Features</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            {/* Discreet Custom Hero Video Swap Trigger */}
            <div className="pt-4 flex flex-wrap items-center gap-3 text-xs text-emerald-200/70">
              <Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Hero background video:{' '}
                <span className="text-emerald-100 font-medium">
                  {customVideoName || 'Aerial Terraced Crops Loop'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                disabled={videoUploading}
                onClick={() => videoInputRef.current?.click()}
                className="underline underline-offset-4 hover:text-white transition-colors cursor-pointer"
              >
                {videoUploading ? 'Loading video...' : 'Use your own video file'}
              </button>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={handleVideoFileChange}
                className="hidden"
              />
            </div>
            {videoError && (
              <p className="text-xs text-rose-300 pt-1">{videoError}</p>
            )}
          </div>

          {/* Right Floating Glassmorphic Field Preview */}
          <div className="lg:col-span-5 hidden lg:block">
            <div className="animate-float-slow rounded-2xl border border-emerald-400/20 bg-[#08150E]/75 backdrop-blur-xl p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-emerald-400/15 pb-4">
                <div>
                  <div className="text-xs text-emerald-300/80 font-medium">
                    Vision Specimen Preview
                  </div>
                  <div className="font-display text-lg font-semibold text-white">
                    Solanum lycopersicum
                  </div>
                </div>
                <span className="text-xs font-medium text-emerald-300">
                  Healthy Foliage
                </span>
              </div>

              <div className="relative overflow-hidden rounded-xl aspect-[4/3] border border-emerald-400/15">
                <img
                  src="/src/assets/images/scanner_specimen_healthy_1797580085651.jpg"
                  alt="Healthy heirloom tomato leaf specimen with morning dew"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-xs text-emerald-100 flex items-center justify-between">
                  <span>Chlorophyll density uniform</span>
                  <span className="font-mono tabular-nums text-emerald-300">
                    pH 6.2 – 6.8
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1 text-xs">
                <div className="space-y-1">
                  <div className="text-emerald-200/60">Recommended Watering</div>
                  <div className="text-emerald-50 font-medium">
                    28 mm/wk morning drip
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="text-emerald-200/60">Disease Risk Check</div>
                  <div className="text-emerald-300 font-medium">
                    No blight lesions detected
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Full-Width 4-Column Quantitative Benchmark Strip */}
      <section className="border-y border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/50 dark:bg-[#08120C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-bold text-emerald-800 dark:text-emerald-300">
              <AnimatedStat target={8} suffix="+" />
            </div>
            <div className="text-sm font-medium text-slate-800 dark:text-emerald-50">
              Major Crop Profiles
            </div>
            <div className="text-xs text-slate-500 dark:text-emerald-100/60">
              pH, irrigation & nutrient baselines
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-bold text-emerald-800 dark:text-emerald-300">
              <AnimatedStat target={35} suffix="%" />
            </div>
            <div className="text-sm font-medium text-slate-800 dark:text-emerald-50">
              Drip Water Savings
            </div>
            <div className="text-xs text-slate-500 dark:text-emerald-100/60">
              Morning root-zone scheduling
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-bold text-emerald-800 dark:text-emerald-300">
              <AnimatedStat target={5} suffix=" sec" />
            </div>
            <div className="text-sm font-medium text-slate-800 dark:text-emerald-50">
              AI Vision Turnaround
            </div>
            <div className="text-xs text-slate-500 dark:text-emerald-100/60">
              Structured symptom & care output
            </div>
          </div>

          <div className="space-y-1">
            <div className="font-display text-3xl sm:text-4xl font-bold text-emerald-800 dark:text-emerald-300">
              <AnimatedStat target={totalScans} />
            </div>
            <div className="text-sm font-medium text-slate-800 dark:text-emerald-50">
              Your Recorded Scans
            </div>
            <div className="text-xs text-slate-500 dark:text-emerald-100/60">
              Stored in your local field log
            </div>
          </div>
        </div>
      </section>

      {/* 3. Asymmetric Bento Grid Capabilities */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-12">
        <div className="max-w-2xl space-y-3">
          <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
            Integrated Agricultural Workspace
          </div>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-emerald-50"
            style={{ textWrap: 'balance' }}
          >
            Built for every decision from seedbed to harvest
          </h2>
          <p className="text-base text-slate-600 dark:text-emerald-100/70 leading-relaxed">
            Every module connects directly—scan a leaf in the field, review possible disease cues, ask AgriBot for local treatment rates, and track seasonal alerts on your dashboard.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Featured Span-2 Card: AI Plant Scanner */}
          <div
            onClick={() => onNavigate('scanner')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onNavigate('scanner')}
            className="lg:col-span-2 group rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#0B1710] p-7 sm:p-8 flex flex-col justify-between gap-6 hover:border-emerald-500/40 transition-colors cursor-pointer"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <ScanLine className="w-4 h-4" />
                  <span>01. AI Vision Plant Scanner & Disease Detection</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Instant specimen analysis from upload or live camera
                </h3>
                <p className="text-sm text-slate-600 dark:text-emerald-100/75 leading-relaxed">
                  Identify plant species, inspect visible foliar symptoms, evaluate possible infections without false certainty, and receive tailored watering, fertilizer, and prevention plans. Unclear photos automatically prompt for a sharper angle.
                </p>
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300 group-hover:translate-x-1 transition-transform">
                  <span>Open AI Plant Scanner</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>

              <div className="md:col-span-5 overflow-hidden rounded-xl aspect-[4/3] border border-emerald-950/10 dark:border-emerald-500/15">
                <img
                  src="/src/assets/images/scanner_specimen_healthy_1797580085651.jpg"
                  alt="Tomato leaf closeup for AI scanning"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
            </div>
          </div>

          {/* Card 2: AgriBot */}
          <div
            onClick={() => onNavigate('agribot')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onNavigate('agribot')}
            className="group rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#0B1710] p-7 sm:p-8 flex flex-col justify-between gap-6 hover:border-emerald-500/40 transition-colors cursor-pointer"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <Bot className="w-4 h-4" />
                <span>02. AgriBot Smart Assistant</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                AgriBot – Your Smart Farming Assistant
              </h3>
              <p className="text-sm text-slate-600 dark:text-emerald-100/75 leading-relaxed">
                Ask real-time questions about crop cultivation, irrigation schedules, soil pH balancing, seed selection, weather mitigation, and organic disease control.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300 group-hover:translate-x-1 transition-transform">
              <span>Chat with AgriBot</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>

          {/* Card 3: Dashboard */}
          <div
            onClick={() => onNavigate('dashboard')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onNavigate('dashboard')}
            className="group rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#0B1710] p-7 sm:p-8 flex flex-col justify-between gap-6 hover:border-emerald-500/40 transition-colors cursor-pointer"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <LayoutDashboard className="w-4 h-4" />
                <span>03. Farm Analytics Dashboard</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Track healthy crops and active disease alerts
              </h3>
              <p className="text-sm text-slate-600 dark:text-emerald-100/75 leading-relaxed">
                Visualize total scans, healthy detection ratios, stress trends over time, and prioritized field recommendations across your acreage.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300 group-hover:translate-x-1 transition-transform">
              <span>View Farm Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>

          {/* Card 4: Span-2 Knowledge Library */}
          <div
            onClick={() => onNavigate('library')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && onNavigate('library')}
            className="lg:col-span-2 group rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#0B1710] p-7 sm:p-8 flex flex-col justify-between gap-6 hover:border-emerald-500/40 transition-colors cursor-pointer"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <BookOpen className="w-4 h-4" />
                  <span>04. Plant Library, Disease Index & Care Guides</span>
                </div>
                <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Field-tested reference sheets for major crops and pathogens
                </h3>
                <p className="text-sm text-slate-600 dark:text-emerald-100/75 leading-relaxed">
                  Browse detailed cultivation baselines, foliar disease guides, drip fertigation schedules, and climate-resilient farming practices.
                </p>
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300 group-hover:translate-x-1 transition-transform">
                  <span>Browse Knowledge Library</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>

              <div className="md:col-span-5 grid grid-cols-2 gap-3">
                <div className="overflow-hidden rounded-xl aspect-square border border-emerald-950/10 dark:border-emerald-500/15">
                  <img
                    src="/src/assets/images/library_wheat_crop_1797580086415.jpg"
                    alt="Winter wheat crop stalks"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="overflow-hidden rounded-xl aspect-square border border-emerald-950/10 dark:border-emerald-500/15">
                  <img
                    src="/src/assets/images/library_rice_paddy_1797580087223.jpg"
                    alt="Terraced irrigated rice paddy"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Diagnostic Rigor Section */}
      <section className="border-t border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/35 dark:bg-[#08120C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 aspect-[4/3]">
            <img
              src="/src/assets/images/library_maize_crop_1797580085665.jpg"
              alt="Young sweet maize leaves in fertile dark loam soil"
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-3">
              <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
                Responsible AI Pathology
              </div>
              <h2
                className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Transparent visual diagnostics without guesswork
              </h2>
            </div>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white text-base">
                    Image Clarity Verification
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-emerald-100/70 mt-1">
                    If a photo is blurry, shadowed, or lacks leaf detail, the scanner asks for a clearer capture instead of inventing an unreliable answer.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white text-base">
                    Probabilistic Disease Framing
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-emerald-100/70 mt-1">
                    Visual symptoms are matched to possible infections and environmental stressors clearly—never overclaiming lab-confirmed pathology from pixels alone.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white text-base">
                    Complete Care & Nutrient Prescription
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-emerald-100/70 mt-1">
                    Every diagnosis delivers concrete watering cadence, N-P-K fertilization guidance, and multi-season prevention habits.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <Sprout className="w-4 h-4" />
                <span>Scan Your First Plant</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
