import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  Camera,
  CheckCircle2,
  Download,
  Droplets,
  Eye,
  FlaskConical,
  ImagePlus,
  Languages,
  Leaf,
  Loader2,
  Printer,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Sprout,
  Upload,
  X,
} from 'lucide-react';
import { REPORT_LANGUAGES, REPORT_UI_STRINGS } from '../data/reportLocales';
import type {
  LocalizedReportContent,
  PlantAnalysisResult,
  ReportLanguage,
  ScanRecord,
} from '../types/agri';
import { exportLocalizedReportPdf } from '../utils/reportExport';

interface PlantScannerProps {
  onScanSaved: (record: ScanRecord) => void;
  onAskAgriBot: (prompt: string) => void;
  preferredLanguage: ReportLanguage;
  onPreferredLanguageChange: (language: ReportLanguage) => void;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const CLIENT_TIMEOUT_MS = 50000;

const PROGRESS_STAGES = [
  'Uploading plant image...',
  'Examining leaf structure...',
  'Identifying plant species...',
  'Checking disease symptoms...',
  'Preparing recommendations...',
];

async function compressImageToJpeg(
  sourceUrl: string,
  maxDimension = 896,
  quality = 0.82
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      let { width, height } = img;
      if (!width || !height) {
        reject(new Error('Selected image has invalid dimensions.'));
        return;
      }
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const maxBase64Chars = 3_200_000;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);
      let base64 = dataUrl.split(',')[1] || '';
      if (base64.length > maxBase64Chars) {
        dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        base64 = dataUrl.split(',')[1] || '';
      }
      if (!base64 || base64.length < 24) {
        reject(new Error('Processed image data is empty. Please choose another plant photograph.'));
        return;
      }
      resolve({ dataUrl, base64, mimeType: 'image/jpeg' });
    };
    img.onerror = () => reject(new Error('Failed to decode selected image.'));
    img.src = sourceUrl;
  });
}

interface ScannerErrorState {
  message: string;
  code?: string;
  retryable: boolean;
  requestId?: string;
}

const NON_RETRYABLE_ERROR_CODES = new Set([
  'MISSING_API_KEY',
  'INVALID_API_KEY',
  'GEMINI_PERMISSION_ERROR',
  'GEMINI_MODEL_ERROR',
  'INVALID_IMAGE',
  'IMAGE_TOO_LARGE',
]);

function getConditionStyles(condition: PlantAnalysisResult['healthCondition']) {
  switch (condition) {
    case 'Healthy':
      return {
        label: 'Healthy Plant',
        dotClass: 'bg-emerald-500',
        text: 'text-emerald-700 dark:text-emerald-300',
        bg: 'bg-emerald-500/10 border-emerald-500/35',
        icon: CheckCircle2,
      };
    case 'Nutrient Deficiency':
    case 'Environmental Stress':
    case 'Mild Stress':
      return {
        label: condition,
        dotClass: 'bg-amber-500',
        text: 'text-amber-700 dark:text-amber-300',
        bg: 'bg-amber-500/10 border-amber-500/35',
        icon: AlertTriangle,
      };
    case 'Potentially Infected':
    case 'Possible Infection':
    case 'Critical Stress':
      return {
        label: condition,
        dotClass: 'bg-rose-500',
        text: 'text-rose-700 dark:text-rose-300',
        bg: 'bg-rose-500/10 border-rose-500/35',
        icon: AlertTriangle,
      };
    default:
      return {
        label: condition || 'Uncertain Identification',
        dotClass: 'bg-amber-500',
        text: 'text-amber-700 dark:text-amber-300',
        bg: 'bg-amber-500/10 border-amber-500/30',
        icon: AlertTriangle,
      };
  }
}

function getSeverityColor(severity: PlantAnalysisResult['diseaseSeverity']) {
  if (severity === 'None') return 'text-emerald-600 dark:text-emerald-300';
  if (severity === 'Mild' || severity === 'Uncertain') return 'text-amber-600 dark:text-amber-300';
  return 'text-rose-600 dark:text-rose-300';
}

function toEnglishReport(
  analysis: PlantAnalysisResult,
  fieldNotes: string
): LocalizedReportContent {
  return {
    plantName: analysis.plantName,
    species: analysis.species,
    healthStatusLabel:
      analysis.healthCondition === 'Healthy' ? 'Healthy Plant' : analysis.healthCondition,
    diseaseIdentification: analysis.diseaseIdentification,
    diseaseSeverityLabel: analysis.diseaseSeverity,
    diagnosisConfidenceLabel: analysis.diagnosisConfidence,
    summary: analysis.summary,
    possibleDiseases: analysis.possibleDiseases,
    visibleSymptoms: analysis.visibleSymptoms,
    possibleCauses: analysis.possibleCauses,
    recommendedTreatment: analysis.recommendedTreatment,
    preventionMethods: analysis.preventionMethods,
    wateringRecommendations: analysis.wateringRecommendations,
    fertilizerRecommendations: analysis.fertilizerRecommendations,
    additionalCare: analysis.additionalCare,
    translatedNotes: fieldNotes.trim() || undefined,
  };
}

export function PlantScanner({
  onScanSaved,
  onAskAgriBot,
  preferredLanguage,
  onPreferredLanguageChange,
}: PlantScannerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inFlightRef = useRef(false);
  const translateAbortRef = useRef<AbortController | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [notes, setNotes] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string>('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [takingLonger, setTakingLonger] = useState(false);
  const [errorState, setErrorState] = useState<ScannerErrorState | null>(null);
  const [retryCooldown, setRetryCooldown] = useState(0);
  const [result, setResult] = useState<PlantAnalysisResult | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const [selectedLanguage, setSelectedLanguage] = useState<ReportLanguage>(preferredLanguage);
  const [translationCache, setTranslationCache] = useState<
    Partial<Record<ReportLanguage, LocalizedReportContent>>
  >({});
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string>('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string>('');

  useEffect(() => {
    setSelectedLanguage(preferredLanguage);
  }, [preferredLanguage]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!cameraOpen || !videoRef.current || !streamRef.current) return;
    const videoEl = videoRef.current;
    videoEl.srcObject = streamRef.current;
    videoEl.play().catch(() => {});
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      translateAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!isAnalyzing) {
      setStageIndex(0);
      setTakingLonger(false);
      return;
    }

    const stageTimer = setInterval(() => {
      setStageIndex((prev) => (prev < PROGRESS_STAGES.length - 1 ? prev + 1 : prev));
    }, 1100);

    const longWaitTimer = setTimeout(() => {
      setTakingLonger(true);
    }, 10000);

    return () => {
      clearInterval(stageTimer);
      clearTimeout(longWaitTimer);
    };
  }, [isAnalyzing]);

  useEffect(() => {
    if (retryCooldown <= 0) return;
    const timer = setTimeout(() => {
      setRetryCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [retryCooldown]);

  const setSimpleError = (message: string, code?: string, retryable = false) => {
    setRetryCooldown(0);
    setErrorState({ message, code, retryable });
  };

  const clearTranslationState = () => {
    translateAbortRef.current?.abort();
    translateAbortRef.current = null;
    setTranslationCache({});
    setTranslationError('');
    setExportError('');
    setIsTranslating(false);
  };

  const processSelectedFile = async (file: File) => {
    setErrorState(null);
    setRetryCooldown(0);
    setResult(null);
    setSavedNotice(false);
    clearTranslationState();

    const hasValidMime = ACCEPTED_TYPES.includes(file.type) || file.type.startsWith('image/');
    const hasValidExt = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
    if (!hasValidMime && (!file.type ? !hasValidExt : true)) {
      setSimpleError('Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP plant image.', 'INVALID_IMAGE', false);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setSimpleError('Image exceeds 10 MB limit. Please select a smaller photograph.', 'IMAGE_TOO_LARGE', false);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
      const compressed = await compressImageToJpeg(objectUrl);
      setPreviewUrl(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setMimeType(compressed.mimeType);
    } catch (err) {
      const isHeic =
        file.type === 'image/heic' ||
        file.type === 'image/heif' ||
        /\.(heic|heif)$/i.test(file.name);
      setSimpleError(
        isHeic
          ? 'This browser cannot decode HEIC/HEIF photos directly. Please convert or share the photo as JPG, PNG, or WEBP.'
          : err instanceof Error
            ? err.message
            : 'Unable to read image file.',
        'INVALID_IMAGE',
        false
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleLoadSample = async () => {
    setErrorState(null);
    setRetryCooldown(0);
    setResult(null);
    setSavedNotice(false);
    clearTranslationState();
    try {
      const compressed = await compressImageToJpeg(
        '/src/assets/images/scanner_specimen_healthy_1797580085651.jpg'
      );
      setPreviewUrl(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setMimeType(compressed.mimeType);
      setNotes('Greenhouse heirloom tomato leaf photographed in morning light.');
    } catch {
      setSimpleError('Could not load the sample specimen image.', 'INVALID_IMAGE', false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setErrorState(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Please upload a photo from your device.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraReady(false);
      setCameraOpen(true);
    } catch {
      setCameraError(
        'Camera permission was denied or no camera was found. You can still upload a plant image from your device.'
      );
    }
  };

  const captureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Camera feed is still initializing. Wait a moment and tap Capture Photo again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.88);
    stopCamera();

    try {
      const compressed = await compressImageToJpeg(rawDataUrl);
      setPreviewUrl(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setMimeType('image/jpeg');
    } catch {
      const base64 = rawDataUrl.split(',')[1] || '';
      setPreviewUrl(rawDataUrl);
      setImageBase64(base64);
      setMimeType('image/jpeg');
    }
    setResult(null);
    setSavedNotice(false);
    clearTranslationState();
  };

  const translateReportTo = async (
    targetLang: ReportLanguage,
    sourceAnalysis: PlantAnalysisResult,
    currentNotes: string
  ) => {
    if (targetLang === 'en') {
      setTranslationError('');
      setIsTranslating(false);
      return;
    }

    translateAbortRef.current?.abort();
    const controller = new AbortController();
    translateAbortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 50000);

    setIsTranslating(true);
    setTranslationError('');

    try {
      const response = await fetch('/api/translate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis: sourceAnalysis,
          targetLanguage: targetLang,
          fieldNotes: currentNotes,
        }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || `Translation failed (${response.status}).`);
      }

      const translated = payload.translation as LocalizedReportContent;
      if (!controller.signal.aborted) {
        setTranslationCache((prev) => ({
          ...prev,
          [targetLang]: translated,
        }));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (translateAbortRef.current === controller) {
          setTranslationError('Translation request timed out. Please click Retry Translation.');
        }
      } else {
        setTranslationError(
          err instanceof Error ? err.message : 'Unable to translate report right now.'
        );
      }
    } finally {
      clearTimeout(timeoutId);
      if (translateAbortRef.current === controller) {
        setIsTranslating(false);
      }
    }
  };

  const handleLanguageSelect = (lang: ReportLanguage) => {
    setSelectedLanguage(lang);
    onPreferredLanguageChange(lang);
    setTranslationError('');
    setExportError('');

    if (result && result.isClearImage && lang !== 'en' && !translationCache[lang]) {
      void translateReportTo(lang, result, notes);
    }
  };

  const handleAnalyze = async () => {
    if (inFlightRef.current || retryCooldown > 0) return;
    if (!imageBase64) {
      setSimpleError('Please upload or capture a plant photo first.', 'INVALID_IMAGE', false);
      return;
    }

    inFlightRef.current = true;
    setIsAnalyzing(true);
    setStageIndex(0);
    setTakingLonger(false);
    setErrorState(null);
    setResult(null);
    setSavedNotice(false);
    clearTranslationState();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

    try {
      const response = await fetch('/api/analyze-plant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          notes,
        }),
        signal: controller.signal,
      });

      const rawText = await response.text();
      let payload: Record<string, unknown> = {};
      try {
        if (rawText) {
          const parsed: unknown = JSON.parse(rawText);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            payload = parsed as Record<string, unknown>;
          }
        }
      } catch {
        payload = {};
      }

      if (!response.ok) {
        const code = typeof payload.code === 'string' ? payload.code : undefined;
        const requestId = typeof payload.requestId === 'string' ? payload.requestId : undefined;
        const retryable =
          typeof payload.retryable === 'boolean'
            ? payload.retryable
            : !code || !NON_RETRYABLE_ERROR_CODES.has(code);
        const cooldown =
          typeof payload.retryAfterSeconds === 'number' && payload.retryAfterSeconds > 0
            ? Math.min(30, Math.ceil(payload.retryAfterSeconds))
            : 0;
        if (cooldown > 0) {
          setRetryCooldown(cooldown);
        }

        let errorMessage =
          typeof payload.error === 'string' && payload.error.trim()
            ? payload.error.trim()
            : '';

        if (!errorMessage) {
          if (rawText.includes('FUNCTION_INVOCATION_FAILED')) {
            errorMessage =
              'The serverless plant scanner crashed before returning JSON (HTTP 500). Check Vercel function logs and GEMINI_API_KEY configuration.';
          } else {
            errorMessage = `Plant analysis failed (${response.status}).`;
          }
        }

        setErrorState({
          message: errorMessage,
          code,
          retryable,
          requestId,
        });
        return;
      }

      const analysis = payload.analysis as PlantAnalysisResult;
      const englishReport = toEnglishReport(analysis, notes);
      setResult(analysis);
      setTranslationCache({ en: englishReport });

      if (analysis.isClearImage) {
        try {
          const thumb = await compressImageToJpeg(previewUrl, 480, 0.72);
          const record: ScanRecord = {
            ...analysis,
            id: `scan-${Date.now()}`,
            createdAt: new Date().toISOString(),
            imageDataUrl: thumb.dataUrl,
            notes: notes.trim() || undefined,
          };
          onScanSaved(record);
          setSavedNotice(true);
        } catch {
          // Thumbnail save should never block displaying a completed AI diagnosis
        }

        if (selectedLanguage !== 'en') {
          void translateReportTo(selectedLanguage, analysis, notes);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorState({
          message: 'The analysis request timed out. Please click Retry Analysis.',
          code: 'GEMINI_TIMEOUT',
          retryable: true,
        });
      } else {
        setErrorState({
          message: err instanceof Error ? err.message : 'Unable to reach AI plant analysis service.',
          code: 'INTERNAL_SERVER_ERROR',
          retryable: true,
        });
      }
    } finally {
      clearTimeout(timeoutId);
      inFlightRef.current = false;
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setPreviewUrl('');
    setImageBase64('');
    setNotes('');
    setResult(null);
    setErrorState(null);
    setRetryCooldown(0);
    setSavedNotice(false);
    clearTranslationState();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeDisplayLanguage: ReportLanguage =
    result && translationCache[selectedLanguage] ? selectedLanguage : 'en';
  const activeReport: LocalizedReportContent | null = result
    ? translationCache[activeDisplayLanguage] ??
      translationCache.en ??
      toEnglishReport(result, notes)
    : null;
  const activeLangMeta =
    REPORT_LANGUAGES.find((l) => l.code === activeDisplayLanguage) ?? REPORT_LANGUAGES[0];
  const ui = REPORT_UI_STRINGS[activeDisplayLanguage];
  const pendingUi = REPORT_UI_STRINGS[selectedLanguage];

  const handleDownloadPdf = async () => {
    if (!activeReport || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportError('');
    try {
      await exportLocalizedReportPdf({
        report: activeReport,
        language: activeDisplayLanguage,
        previewImageUrl: previewUrl,
        fieldNotes: notes,
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to generate PDF report. Try Print Report instead.'
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const condStyles = result ? getConditionStyles(result.healthCondition) : null;
  const CondIcon = condStyles?.icon ?? CheckCircle2;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-emerald-950/10 dark:border-emerald-500/15 pb-6 print:hidden">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
            AI Plant Scanner & Disease Detection
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Inspect crop health from any leaf or plant photo
          </h1>
          <p className="text-sm text-slate-600 dark:text-emerald-100/70">
            Upload a JPG, PNG, or WEBP photo or capture directly with your camera. Our vision AI checks image clarity, identifies species, and evaluates health in seconds.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSample}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-emerald-700/25 dark:border-emerald-400/25 bg-emerald-50/70 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Sprout className="w-4 h-4" />
          <span>Try Sample Specimen</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Upload / Camera / Preview Controls */}
        <div className="lg:col-span-5 space-y-5 print:hidden">
          <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-5">
            {cameraOpen ? (
              <div className="space-y-4">
                <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3] border border-emerald-500/30">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedMetadata={() => setCameraReady(true)}
                    onCanPlay={() => setCameraReady(true)}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={!cameraReady}
                      onClick={captureCameraFrame}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#04120A] text-sm font-semibold shadow-lg cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{cameraReady ? 'Capture Photo' : 'Starting Camera...'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-black/70 hover:bg-black/90 text-white text-sm font-medium cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : previewUrl ? (
              <div className="space-y-4">
                <div className="relative rounded-xl overflow-hidden aspect-[4/3] border border-emerald-950/15 dark:border-emerald-500/20 bg-black">
                  <img
                    src={previewUrl}
                    alt="Selected plant specimen preview"
                    className="w-full h-full object-cover"
                  />
                  {isAnalyzing && (
                    <div className="absolute inset-0 bg-[#041009]/65 backdrop-blur-[1px] flex flex-col items-center justify-center gap-3 px-4 text-center">
                      <div className="absolute inset-x-0 top-0 h-1 bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.9)] animate-scan-sweep" />
                      <Loader2 className="w-8 h-8 text-emerald-300 animate-spin" />
                      <div className="text-sm font-medium text-emerald-100">
                        {PROGRESS_STAGES[stageIndex]}
                      </div>
                      {takingLonger && (
                        <div className="text-xs text-emerald-200/75 max-w-xs">
                          Still processing high-detail leaf cues—your report will appear shortly.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-emerald-950/15 dark:border-emerald-500/20 text-xs font-medium text-slate-700 dark:text-emerald-100 hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Replace Photo</span>
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleReset}
                    className="text-xs text-slate-500 dark:text-emerald-100/60 hover:text-rose-500 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Clear image
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) processSelectedFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
                className={`rounded-xl border-2 border-dashed p-8 text-center space-y-4 transition-colors cursor-pointer ${
                  dragActive
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-emerald-950/15 dark:border-emerald-500/25 hover:border-emerald-500/50 bg-emerald-50/40 dark:bg-[#08120C]'
                }`}
              >
                <div className="w-12 h-12 mx-auto rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <ImagePlus className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Drop a plant image here, or click to browse
                  </div>
                  <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Supports JPG, JPEG, PNG, WEBP up to 10 MB · Sharp daylight close-ups work best
                  </div>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp,image/heic,image/heif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processSelectedFile(file);
                e.target.value = '';
              }}
              className="hidden"
            />

            {/* Upload / Camera Quick Action Row */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/60 dark:bg-[#08120C] hover:bg-emerald-100/70 dark:hover:bg-emerald-500/10 text-xs font-semibold text-slate-800 dark:text-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Upload Image</span>
              </button>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={cameraOpen ? stopCamera : startCamera}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-emerald-50/60 dark:bg-[#08120C] hover:bg-emerald-100/70 dark:hover:bg-emerald-500/10 text-xs font-semibold text-slate-800 dark:text-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Camera className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{cameraOpen ? 'Close Camera' : 'Use Camera'}</span>
              </button>
            </div>

            {cameraError && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                {cameraError}
              </div>
            )}

            {/* Grower Context Notes */}
            <div className="space-y-1.5">
              <label
                htmlFor="scanner-notes"
                className="block text-xs font-medium text-slate-700 dark:text-emerald-100/80"
              >
                Field Observations (optional)
              </label>
              <textarea
                id="scanner-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Leaves turning yellow at edges, brown spots appeared after heavy rain, watered every 2 days in clay loam..."
                className="w-full rounded-xl border border-emerald-950/15 dark:border-emerald-500/20 bg-white dark:bg-[#07110B] px-3.5 py-2.5 text-sm text-slate-900 dark:text-emerald-50 placeholder:text-slate-400 dark:placeholder:text-emerald-100/35 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Primary Analyze CTA */}
            <button
              type="button"
              disabled={!imageBase64 || isAnalyzing || retryCooldown > 0}
              onClick={handleAnalyze}
              className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:pointer-events-none text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{PROGRESS_STAGES[stageIndex]}</span>
                </>
              ) : retryCooldown > 0 ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Please wait {retryCooldown}s...</span>
                </>
              ) : (
                <>
                  <ScanLine className="w-4 h-4" />
                  <span>Analyze Plant</span>
                </>
              )}
            </button>

            {errorState && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 space-y-3 text-xs sm:text-sm text-rose-700 dark:text-rose-200">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1 min-w-0">
                    {errorState.code && (
                      <div className="text-[11px] font-mono font-semibold uppercase tracking-wide text-rose-700/80 dark:text-rose-300/85">
                        {errorState.code}
                        {errorState.requestId ? ` · ${errorState.requestId}` : ''}
                      </div>
                    )}
                    <p className="break-words">{errorState.message}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {errorState.retryable && (
                    <button
                      type="button"
                      disabled={!imageBase64 || isAnalyzing || retryCooldown > 0}
                      onClick={handleAnalyze}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {retryCooldown > 0 ? `Retry in ${retryCooldown}s` : 'Retry Analysis'}
                      </span>
                    </button>
                  )}
                  {(errorState.code === 'INVALID_IMAGE' || errorState.code === 'IMAGE_TOO_LARGE') && (
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-500/35 hover:bg-rose-500/15 text-rose-800 dark:text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Replace Photo</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Structured AI Diagnostic Results */}
        <div className="lg:col-span-7 space-y-6 print:col-span-12">
          {!result && !isAnalyzing && (
            <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/35 dark:bg-[#0B1710] p-8 sm:p-10 space-y-6">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <Leaf className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  Ready for diagnostic inspection
                </h2>
                <p className="text-sm text-slate-600 dark:text-emerald-100/70 leading-relaxed max-w-xl">
                  Select a plant photograph or capture one with your camera, optionally enter field observations, and click <strong>Analyze Plant</strong>.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-700 dark:text-emerald-100/80">
                <div className="p-4 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white/70 dark:bg-[#08120C]">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1">
                    Plant Identification & Health
                  </div>
                  <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Common and scientific names paired with clear healthy, infected, deficiency, or stress classification.
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white/70 dark:bg-[#08120C]">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1">
                    Disease & Symptom Analysis
                  </div>
                  <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Visible symptoms, severity assessment, and probable causes weighed with your field notes.
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white/70 dark:bg-[#08120C]">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1">
                    Treatment & Prevention
                  </div>
                  <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Step-by-step field remedies and multi-season preventive practices.
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white/70 dark:bg-[#08120C]">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1">
                    Watering & Fertilizer Guide
                  </div>
                  <div className="text-xs text-slate-500 dark:text-emerald-100/60">
                    Tailored irrigation cadence, nutrient ratios, and follow-up care instructions.
                  </div>
                </div>
              </div>
            </div>
          )}

          {result && !result.isClearImage && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-8 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                    Uncertain Identification — Clearer Photo Needed
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-amber-100/90 leading-relaxed">
                    {result.clarityMessage ||
                      'This image does not provide enough sharp leaf detail to identify the plant or diagnose issues reliably. Please upload a clearer, well-lit close-up picture.'}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Clearer Photo</span>
                </button>
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-amber-500/35 text-amber-800 dark:text-amber-200 hover:bg-amber-500/15 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Retake with Camera</span>
                </button>
              </div>
            </div>
          )}

          {result && result.isClearImage && condStyles && activeReport && (
            <div className="space-y-5 animate-reveal-up">
              {/* Top Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] px-5 py-3.5 print:hidden">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {savedNotice
                    ? `${ui.analysisComplete} · ${ui.savedToHistory}`
                    : ui.analysisComplete}
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isExportingPdf || isTranslating}
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-950/15 dark:border-emerald-500/20 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isExportingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>{ui.downloadPdf}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isTranslating}
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-950/15 dark:border-emerald-500/20 text-xs font-semibold text-slate-700 dark:text-emerald-100 hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{ui.printReport}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{ui.scanAnother}</span>
                  </button>
                </div>
              </div>

              {exportError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200 print:hidden">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{exportError}</span>
                </div>
              )}

              {/* Select Report Language Control Bar */}
              <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/20 bg-emerald-50/45 dark:bg-[#0B1710] p-4 sm:p-5 space-y-3 print:hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-emerald-100">
                    <Languages className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Select Report Language</span>
                  </div>

                  <div
                    role="group"
                    aria-label="Select Report Language"
                    className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#07110B] border border-emerald-950/10 dark:border-emerald-500/20"
                  >
                    {REPORT_LANGUAGES.map((lang) => {
                      const isActive = selectedLanguage === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => handleLanguageSelect(lang.code)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'text-slate-700 dark:text-emerald-100/75 hover:bg-emerald-500/10'
                          }`}
                        >
                          <span aria-hidden="true">{lang.flag}</span>
                          <span>{lang.nativeLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isTranslating && (
                  <div
                    dir={
                      REPORT_LANGUAGES.find((l) => l.code === selectedLanguage)?.dir ?? 'ltr'
                    }
                    className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 pt-1"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>{pendingUi.translatingLabel}</span>
                  </div>
                )}

                {translationError && !isTranslating && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{translationError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        result && void translateReportTo(selectedLanguage, result, notes)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{pendingUi.retryTranslation}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Localized Report Cards */}
              <div
                dir={activeLangMeta.dir}
                lang={activeDisplayLanguage === 'roman-ur' ? 'en' : activeDisplayLanguage}
                className={`space-y-5 ${activeLangMeta.fontClass} ${
                  isTranslating ? 'opacity-65 transition-opacity' : 'transition-opacity'
                }`}
              >
                {/* Print-only localized header */}
                <div className="hidden print:flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
                  <div className="text-base font-bold text-slate-900">
                    VerdantAI · {ui.plantIdentification}
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeLangMeta.label} ({activeLangMeta.nativeLabel}) ·{' '}
                    {new Date().toLocaleDateString()}
                  </div>
                </div>

                {/* Row 1: Plant Identification + Health Status */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {/* Card: Plant Identification (with original uploaded plant image) */}
                  <div className="md:col-span-7 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <Leaf className="w-4 h-4 shrink-0" />
                      <span>{ui.plantIdentification}</span>
                    </div>
                    <div className="flex items-start gap-4">
                      {previewUrl && (
                        <img
                          src={previewUrl}
                          alt={activeReport.plantName}
                          className="w-24 h-24 rounded-xl object-cover border border-emerald-950/15 dark:border-emerald-500/20 shrink-0"
                        />
                      )}
                      <div className="space-y-1.5 min-w-0">
                        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white leading-tight">
                          {activeReport.plantName}
                        </h2>
                        <div
                          dir="ltr"
                          className="text-sm italic text-emerald-700 dark:text-emerald-300 inline-block"
                        >
                          {activeReport.species}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-emerald-100/75 leading-relaxed pt-1">
                          {activeReport.summary}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Card: Health Status */}
                  <div className="md:col-span-5 rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 flex flex-col justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <Activity className="w-4 h-4 shrink-0" />
                      <span>{ui.healthStatus}</span>
                    </div>

                    <div className={`rounded-xl border p-4 space-y-2 ${condStyles.bg}`}>
                      <div
                        className={`inline-flex items-center gap-2 text-sm font-bold ${condStyles.text}`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${condStyles.dotClass}`} />
                        <CondIcon className="w-4 h-4 shrink-0" />
                        <span>{activeReport.healthStatusLabel}</span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-emerald-100/75">
                        {ui.confidenceLabel}:{' '}
                        <strong className="capitalize">
                          {activeReport.diagnosisConfidenceLabel}
                        </strong>{' '}
                        · {ui.severityLabel}:{' '}
                        <strong className={getSeverityColor(result.diseaseSeverity)}>
                          {activeReport.diseaseSeverityLabel}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onAskAgriBot(
                          `I scanned a ${result.plantName} (${result.species}) showing "${result.healthCondition}" (${result.diseaseIdentification}). Visible symptoms: ${result.visibleSymptoms.join('; ') || 'none noted'}.${notes.trim() ? ` My field notes: ${notes.trim()}.` : ''} What practical steps should I take next?`
                        )
                      }
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer print:hidden"
                    >
                      <Bot className="w-4 h-4 shrink-0" />
                      <span>{ui.askAgriBot}</span>
                    </button>
                  </div>
                </div>

                {/* Row 2: Disease Detection + Symptoms */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>{ui.diseaseDetection}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-emerald-100">
                      {activeReport.diseaseIdentification}
                    </div>
                    {activeReport.possibleDiseases.length > 0 && (
                      <ul className="space-y-1 text-xs sm:text-sm text-slate-700 dark:text-emerald-100/80 list-disc ps-5">
                        {activeReport.possibleDiseases.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                    <div className="pt-2 border-t border-emerald-950/10 dark:border-emerald-500/10">
                      <div className="text-xs font-medium text-slate-500 dark:text-emerald-100/60 mb-1">
                        {ui.possibleCauses}
                      </div>
                      {activeReport.possibleCauses.length > 0 ? (
                        <ul className="space-y-1 text-xs sm:text-sm text-slate-700 dark:text-emerald-100/80 list-disc ps-5">
                          {activeReport.possibleCauses.map((c, i) => (
                            <li key={i}>{c}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-emerald-700 dark:text-emerald-300">
                          {ui.noCausesNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <Eye className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{ui.visibleSymptoms}</span>
                    </div>
                    {activeReport.visibleSymptoms.length > 0 ? (
                      <ul className="space-y-1.5 text-sm text-slate-700 dark:text-emerald-100/85 list-disc ps-5">
                        {activeReport.visibleSymptoms.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-600 dark:text-emerald-100/70">
                        {ui.noSymptomsNote}
                      </p>
                    )}
                    {notes.trim() && (
                      <div className="pt-2 border-t border-emerald-950/10 dark:border-emerald-500/10 text-xs text-slate-600 dark:text-emerald-100/70">
                        <strong>{ui.fieldObservationsLabel}:</strong>{' '}
                        {activeReport.translatedNotes || notes.trim()}
                      </div>
                    )}
                  </div>
                </div>

                {/* Row 3: Treatment + Prevention */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{ui.treatmentTitle}</span>
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-emerald-100/85 list-disc ps-5">
                      {activeReport.recommendedTreatment.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <Sprout className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{ui.preventionTitle}</span>
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-emerald-100/85 list-disc ps-5">
                      {activeReport.preventionMethods.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Row 4: Watering Guide + Fertilizer Guide */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <Droplets className="w-4 h-4 text-sky-500 shrink-0" />
                      <span>{ui.wateringGuide}</span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-emerald-100/80 leading-relaxed">
                      {activeReport.wateringRecommendations}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-white dark:bg-[#0B1710] p-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <FlaskConical className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{ui.fertilizerGuide}</span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-emerald-100/80 leading-relaxed">
                      {activeReport.fertilizerRecommendations}
                    </p>
                  </div>
                </div>

                {/* Additional Care Instructions */}
                {activeReport.additionalCare && (
                  <div className="rounded-2xl border border-emerald-950/10 dark:border-emerald-500/15 bg-emerald-50/40 dark:bg-[#08120C] p-6 space-y-2">
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {ui.additionalCare}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-emerald-100/80 leading-relaxed">
                      {activeReport.additionalCare}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
