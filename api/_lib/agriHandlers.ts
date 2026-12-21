import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_JSON_BYTES = 15 * 1024 * 1024; // 15 MB
const AI_VISION_TIMEOUT_MS = 25000;
const AI_TRANSLATE_TIMEOUT_MS = 35000;
export const FAST_VISION_MODEL = 'gemini-3.5-flash-lite';

export type DiagnosticErrorCategory =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'GEMINI_PERMISSION_ERROR'
  | 'GEMINI_MODEL_ERROR'
  | 'GEMINI_RATE_LIMIT'
  | 'INVALID_IMAGE'
  | 'IMAGE_TOO_LARGE'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_RESPONSE_ERROR'
  | 'INTERNAL_SERVER_ERROR';

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

export function createRequestId(): string {
  return `req_${crypto.randomBytes(6).toString('hex')}`;
}

export function redactSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{15,}/g, '[REDACTED_KEY]')
    .replace(/AQ\.[0-9A-Za-z_-]{15,}/g, '[REDACTED_KEY]')
    .replace(/(key=)[^&\s"']+/gi, '$1[REDACTED]');
}

export function resolveGeminiApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  if (
    !cleaned ||
    cleaned === 'MY_GEMINI_API_KEY' ||
    cleaned === 'YOUR_GEMINI_API_KEY' ||
    cleaned.startsWith('YOUR_')
  ) {
    return null;
  }
  return cleaned;
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveGeminiApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const details = extractGeminiErrorDetails(err);
      const isTransient = details.status === 429 || details.status === 503;
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

export interface ExtractedGeminiError {
  status: number;
  rpcStatus: string;
  reasons: string[];
  message: string;
}

export function extractGeminiErrorDetails(err: unknown): ExtractedGeminiError {
  const fallbackMsg = err instanceof Error ? err.message : 'Unexpected AI service error.';
  let status =
    typeof err === 'object' && err !== null
      ? Number(
          (err as { status?: unknown; statusCode?: unknown }).status ??
            (err as { statusCode?: unknown }).statusCode ??
            500
        ) || 500
      : 500;
  let rpcStatus = '';
  const reasons: string[] = [];
  let message = fallbackMsg;

  const rawBody =
    typeof err === 'object' && err !== null && 'body' in err
      ? (err as { body?: unknown }).body
      : undefined;

  if (typeof rawBody === 'string' && rawBody.trim()) {
    try {
      const parsed: unknown = JSON.parse(rawBody);
      const first = Array.isArray(parsed) ? parsed[0] : parsed;
      const errObj =
        first && typeof first === 'object' && 'error' in first
          ? (first as { error?: Record<string, unknown> }).error
          : (first as Record<string, unknown> | null);

      if (errObj && typeof errObj === 'object') {
        if (typeof errObj.code === 'number') status = errObj.code;
        if (typeof errObj.status === 'string') rpcStatus = errObj.status;
        if (typeof errObj.message === 'string' && errObj.message.trim()) {
          message = errObj.message;
        }
        if (Array.isArray(errObj.details)) {
          for (const d of errObj.details) {
            if (d && typeof d === 'object' && typeof (d as { reason?: unknown }).reason === 'string') {
              reasons.push((d as { reason: string }).reason);
            }
          }
        }
      }
    } catch {
      // Keep fallback message when body is non-JSON
    }
  }

  return {
    status,
    rpcStatus,
    reasons,
    message: redactSecrets(message),
  };
}

export interface FormattedDiagnosticError {
  status: number;
  code: DiagnosticErrorCategory;
  message: string;
  providerStatus: number;
  retryable: boolean;
  retryAfterSeconds?: number;
}

export function formatGeminiError(
  err: unknown,
  requestId: string
): FormattedDiagnosticError {
  const info = extractGeminiErrorDetails(err);
  const lower = info.message.toLowerCase();
  const errName = err instanceof Error ? err.name.toLowerCase() : '';
  const reasonSet = new Set(info.reasons);

  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('etimedout') ||
    errName.includes('timeout') ||
    errName === 'aborterror' ||
    info.status === 504
  ) {
    return {
      status: 504,
      code: 'GEMINI_TIMEOUT',
      providerStatus: info.status,
      retryable: true,
      message: 'The AI analysis took longer than expected. Please click Retry Analysis to try again.',
    };
  }

  if (
    reasonSet.has('API_KEY_INVALID') ||
    reasonSet.has('API_KEY_EXPIRED') ||
    info.message.includes('API_KEY_INVALID') ||
    info.message.includes('API_KEY_EXPIRED') ||
    lower.includes('api key expired') ||
    lower.includes('api key not valid') ||
    (info.status === 400 && lower.includes('api key'))
  ) {
    return {
      status: 401,
      code: 'INVALID_API_KEY',
      providerStatus: info.status,
      retryable: false,
      message:
        'The configured server GEMINI_API_KEY is invalid or expired. Update GEMINI_API_KEY in Vercel Environment Variables (and redeploy) or Settings > Secrets.',
    };
  }

  if (
    info.status === 401 ||
    info.status === 403 ||
    info.rpcStatus === 'UNAUTHENTICATED' ||
    info.rpcStatus === 'PERMISSION_DENIED' ||
    reasonSet.has('API_KEY_SERVICE_BLOCKED') ||
    lower.includes('unauthorized') ||
    lower.includes('permission denied')
  ) {
    return {
      status: info.status === 401 ? 401 : 403,
      code: 'GEMINI_PERMISSION_ERROR',
      providerStatus: info.status,
      retryable: false,
      message:
        'AI request unauthorized. Ensure the Generative Language API is enabled for your server GEMINI_API_KEY in Vercel Environment Variables or Settings > Secrets.',
    };
  }

  if (
    info.status === 404 ||
    info.rpcStatus === 'NOT_FOUND' ||
    (info.status === 400 &&
      lower.includes('model') &&
      (lower.includes('not found') || lower.includes('unsupported') || lower.includes('not supported')))
  ) {
    return {
      status: 400,
      code: 'GEMINI_MODEL_ERROR',
      providerStatus: info.status,
      retryable: false,
      message: `Configured AI vision model (${FAST_VISION_MODEL}) was not found or is unavailable for this key.`,
    };
  }

  if (
    info.status === 400 &&
    (lower.includes('image') ||
      lower.includes('mime') ||
      lower.includes('base64') ||
      lower.includes('unable to process input'))
  ) {
    return {
      status: 400,
      code: 'INVALID_IMAGE',
      providerStatus: info.status,
      retryable: false,
      message: 'The uploaded image format could not be decoded by the vision model. Please upload a clear JPG, PNG, or WEBP photo.',
    };
  }

  if (info.status === 429 || info.rpcStatus === 'RESOURCE_EXHAUSTED') {
    return {
      status: 429,
      code: 'GEMINI_RATE_LIMIT',
      providerStatus: info.status,
      retryable: true,
      retryAfterSeconds: 8,
      message: 'AI rate limit reached. Please wait a few seconds and click Retry Analysis.',
    };
  }

  if (info.status === 502 || info.status === 503 || info.rpcStatus === 'UNAVAILABLE') {
    return {
      status: 503,
      code: 'GEMINI_RESPONSE_ERROR',
      providerStatus: info.status,
      retryable: true,
      message: 'The AI vision service is temporarily busy. Please click Retry Analysis in a moment.',
    };
  }

  const safeStatus = info.status >= 400 && info.status < 600 ? info.status : 500;
  return {
    status: safeStatus,
    code: safeStatus >= 500 ? 'INTERNAL_SERVER_ERROR' : 'GEMINI_RESPONSE_ERROR',
    providerStatus: info.status,
    retryable: true,
    message:
      safeStatus >= 500
        ? `Plant analysis encountered an unexpected server error (${requestId}). Please click Retry Analysis.`
        : info.message,
  };
}

function logServerDiagnostic(
  requestId: string,
  route: string,
  code: string,
  httpStatus: number,
  providerStatus: number | null,
  durationMs: number,
  detail: string
): void {
  const safeDetail = redactSecrets(detail);
  const providerPart = providerStatus !== null ? ` providerStatus=${providerStatus}` : '';
  console.error(
    `[${requestId}] route=${route} category=${code} status=${httpStatus}${providerPart} durationMs=${durationMs} msg=${safeDetail}`
  );
}

export function isAllowedOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    if (host && url.host === host) return true;
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
    if (url.hostname.endsWith('.run.app')) return true;

    const deploymentHosts = [
      process.env.VERCEL_URL,
      process.env.VERCEL_BRANCH_URL,
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
    ];
    for (const h of deploymentHosts) {
      if (h && url.host === h.trim()) return true;
    }

    const appUrl = process.env.APP_URL?.trim();
    if (appUrl && appUrl !== 'MY_APP_URL') {
      const configured = new URL(appUrl);
      if (url.origin === configured.origin) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function applyCorsAndSecurityHeaders(req: IncomingMessage, res: ServerResponse): boolean {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self)');

  const originHeader = req.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  const hostHeader = req.headers.host;
  const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;

  if (isAllowedOrigin(origin, host)) {
    res.setHeader('Access-Control-Allow-Origin', origin!);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

export function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

class BodyReadError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function readJsonBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
  let preParsedBody: unknown;
  try {
    preParsedBody = req.body;
  } catch {
    throw new BodyReadError(400, 'INVALID_IMAGE', 'Malformed JSON request body.');
  }

  if (preParsedBody !== undefined) {
    if (typeof preParsedBody === 'string') {
      try {
        const parsed: unknown = JSON.parse(preParsedBody);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new BodyReadError(400, 'INVALID_BODY', 'JSON request body must be an object.');
        }
        return parsed as Record<string, unknown>;
      } catch (err) {
        if (err instanceof BodyReadError) throw err;
        throw new BodyReadError(400, 'MALFORMED_JSON', 'Malformed JSON request body.');
      }
    }
    if (Buffer.isBuffer(preParsedBody)) {
      try {
        const parsed: unknown = JSON.parse(preParsedBody.toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new BodyReadError(400, 'INVALID_BODY', 'JSON request body must be an object.');
        }
        return parsed as Record<string, unknown>;
      } catch (err) {
        if (err instanceof BodyReadError) throw err;
        throw new BodyReadError(400, 'MALFORMED_JSON', 'Malformed JSON request body.');
      }
    }
    if (typeof preParsedBody === 'object' && preParsedBody !== null && !Array.isArray(preParsedBody)) {
      return preParsedBody as Record<string, unknown>;
    }
    throw new BodyReadError(400, 'INVALID_BODY', 'JSON request body must be an object.');
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_JSON_BYTES) {
      throw new BodyReadError(
        413,
        'PAYLOAD_TOO_LARGE',
        'Request payload exceeds the 15 MB limit. Please upload a smaller image.'
      );
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new BodyReadError(400, 'INVALID_BODY', 'JSON request body must be an object.');
    }
    return parsed as Record<string, unknown>;
  } catch (err) {
    if (err instanceof BodyReadError) throw err;
    throw new BodyReadError(400, 'MALFORMED_JSON', 'Malformed JSON request body.');
  }
}

const plantAnalysisSchema = {
  type: 'object',
  properties: {
    isClearImage: {
      type: 'boolean',
      description: 'True only if the image clearly shows a plant, leaf, stem, fruit, or crop with enough visual detail to analyze responsibly.',
    },
    clarityMessage: {
      type: 'string',
      description: 'If isClearImage is false, explain clearly why (blurry, too dark, not a plant, or too distant) and ask for a clearer close-up photo. Empty string if clear.',
    },
    plantName: {
      type: 'string',
      description: 'Common name of the plant or crop (or "Uncertain Identification" if unclear).',
    },
    species: {
      type: 'string',
      description: 'Scientific binomial name when identifiable (e.g. "Solanum lycopersicum"), or "Species not definitively identifiable from photo".',
    },
    healthCondition: {
      type: 'string',
      description: 'Must be one of: "Healthy", "Potentially Infected", "Nutrient Deficiency", "Environmental Stress", "Uncertain Identification".',
    },
    diseaseIdentification: {
      type: 'string',
      description: 'Primary suspected disease, deficiency, or stress condition (e.g. "None detected", "Possible Early Blight (Alternaria solani)", "Suspected Nitrogen Deficiency", or "Uncertain").',
    },
    diseaseSeverity: {
      type: 'string',
      description: 'Must be one of: "None", "Mild", "Moderate", "Severe", "Uncertain".',
    },
    diagnosisConfidence: {
      type: 'string',
      description: 'One of: "healthy", "possible", "likely", "inconclusive". Never claim lab-confirmed certainty.',
    },
    summary: {
      type: 'string',
      description: 'Concise 2-sentence agronomic summary incorporating both visual evidence and any grower field observations.',
    },
    possibleDiseases: {
      type: 'array',
      items: { type: 'string' },
      description: 'Possible diseases or pest/nutrient issues suggested by visible cues (framed cautiously). Empty array if healthy or unclear.',
    },
    visibleSymptoms: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific observable visual symptoms from the image.',
    },
    possibleCauses: {
      type: 'array',
      items: { type: 'string' },
      description: 'Probable agronomic, biological, or environmental causes.',
    },
    recommendedTreatment: {
      type: 'array',
      items: { type: 'string' },
      description: 'Practical, safe step-by-step treatment actions.',
    },
    preventionMethods: {
      type: 'array',
      items: { type: 'string' },
      description: 'Preventive agricultural practices.',
    },
    wateringRecommendations: {
      type: 'string',
      description: 'Tailored irrigation frequency and moisture guidance.',
    },
    fertilizerRecommendations: {
      type: 'string',
      description: 'Balanced N-P-K and micronutrient guidance.',
    },
    additionalCare: {
      type: 'string',
      description: 'Additional practical care instructions (pruning, airflow, mulching, or scouting follow-up).',
    },
  },
  required: [
    'isClearImage',
    'clarityMessage',
    'plantName',
    'species',
    'healthCondition',
    'diseaseIdentification',
    'diseaseSeverity',
    'diagnosisConfidence',
    'summary',
    'possibleDiseases',
    'visibleSymptoms',
    'possibleCauses',
    'recommendedTreatment',
    'preventionMethods',
    'wateringRecommendations',
    'fertilizerRecommendations',
    'additionalCare',
  ],
};

function sanitizeAnalysisPayload(raw: Record<string, unknown>) {
  const validConditions = new Set([
    'Healthy',
    'Potentially Infected',
    'Nutrient Deficiency',
    'Environmental Stress',
    'Uncertain Identification',
  ]);
  const validSeverities = new Set(['None', 'Mild', 'Moderate', 'Severe', 'Uncertain']);
  const validConfidences = new Set(['healthy', 'possible', 'likely', 'inconclusive']);

  const toStringArr = (val: unknown): string[] =>
    Array.isArray(val) ? val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : [];

  const isClearImage = typeof raw.isClearImage === 'boolean' ? raw.isClearImage : true;
  const healthCondition =
    typeof raw.healthCondition === 'string' && validConditions.has(raw.healthCondition)
      ? raw.healthCondition
      : 'Uncertain Identification';

  return {
    isClearImage,
    clarityMessage: typeof raw.clarityMessage === 'string' ? raw.clarityMessage : '',
    plantName: typeof raw.plantName === 'string' && raw.plantName.trim() ? raw.plantName.trim() : 'Uncertain Identification',
    species: typeof raw.species === 'string' && raw.species.trim() ? raw.species.trim() : 'Species not definitively identifiable from photo',
    healthCondition,
    diseaseIdentification: typeof raw.diseaseIdentification === 'string' && raw.diseaseIdentification.trim() ? raw.diseaseIdentification.trim() : 'None detected',
    diseaseSeverity:
      typeof raw.diseaseSeverity === 'string' && validSeverities.has(raw.diseaseSeverity)
        ? raw.diseaseSeverity
        : 'Uncertain',
    diagnosisConfidence:
      typeof raw.diagnosisConfidence === 'string' && validConfidences.has(raw.diagnosisConfidence)
        ? raw.diagnosisConfidence
        : 'inconclusive',
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    possibleDiseases: toStringArr(raw.possibleDiseases),
    visibleSymptoms: toStringArr(raw.visibleSymptoms),
    possibleCauses: toStringArr(raw.possibleCauses),
    recommendedTreatment: toStringArr(raw.recommendedTreatment),
    preventionMethods: toStringArr(raw.preventionMethods),
    wateringRecommendations:
      typeof raw.wateringRecommendations === 'string' && raw.wateringRecommendations.trim()
        ? raw.wateringRecommendations
        : 'Water at the root zone in early morning when the top 2–3 cm of soil dries.',
    fertilizerRecommendations:
      typeof raw.fertilizerRecommendations === 'string' && raw.fertilizerRecommendations.trim()
        ? raw.fertilizerRecommendations
        : 'Apply a balanced crop-appropriate fertilizer based on local soil testing.',
    additionalCare:
      typeof raw.additionalCare === 'string' && raw.additionalCare.trim()
        ? raw.additionalCare
        : 'Ensure good canopy airflow and monitor foliage weekly for new changes.',
  };
}

const translationSchema = {
  type: 'object',
  properties: {
    plantName: { type: 'string' },
    species: { type: 'string' },
    healthStatusLabel: { type: 'string' },
    diseaseIdentification: { type: 'string' },
    diseaseSeverityLabel: { type: 'string' },
    diagnosisConfidenceLabel: { type: 'string' },
    summary: { type: 'string' },
    possibleDiseases: { type: 'array', items: { type: 'string' } },
    visibleSymptoms: { type: 'array', items: { type: 'string' } },
    possibleCauses: { type: 'array', items: { type: 'string' } },
    recommendedTreatment: { type: 'array', items: { type: 'string' } },
    preventionMethods: { type: 'array', items: { type: 'string' } },
    wateringRecommendations: { type: 'string' },
    fertilizerRecommendations: { type: 'string' },
    additionalCare: { type: 'string' },
    translatedNotes: { type: 'string' },
  },
  required: [
    'plantName',
    'species',
    'healthStatusLabel',
    'diseaseIdentification',
    'diseaseSeverityLabel',
    'diagnosisConfidenceLabel',
    'summary',
    'possibleDiseases',
    'visibleSymptoms',
    'possibleCauses',
    'recommendedTreatment',
    'preventionMethods',
    'wateringRecommendations',
    'fertilizerRecommendations',
    'additionalCare',
    'translatedNotes',
  ],
};

function sanitizeTranslationPayload(
  raw: Record<string, unknown>,
  source: Record<string, unknown>,
  fieldNotes: string
) {
  const str = (val: unknown, fallback: unknown) =>
    typeof val === 'string' && val.trim() ? val.trim() : typeof fallback === 'string' ? fallback : '';
  const arr = (val: unknown, fallback: unknown): string[] => {
    if (Array.isArray(val)) {
      const cleaned = val.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
      if (cleaned.length > 0 || (Array.isArray(fallback) && fallback.length === 0)) {
        return cleaned;
      }
    }
    return Array.isArray(fallback)
      ? fallback.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
  };

  return {
    plantName: str(raw.plantName, source.plantName),
    species: typeof source.species === 'string' && source.species.trim() ? source.species.trim() : str(raw.species, ''),
    healthStatusLabel: str(raw.healthStatusLabel, source.healthCondition),
    diseaseIdentification: str(raw.diseaseIdentification, source.diseaseIdentification),
    diseaseSeverityLabel: str(raw.diseaseSeverityLabel, source.diseaseSeverity),
    diagnosisConfidenceLabel: str(raw.diagnosisConfidenceLabel, source.diagnosisConfidence),
    summary: str(raw.summary, source.summary),
    possibleDiseases: arr(raw.possibleDiseases, source.possibleDiseases),
    visibleSymptoms: arr(raw.visibleSymptoms, source.visibleSymptoms),
    possibleCauses: arr(raw.possibleCauses, source.possibleCauses),
    recommendedTreatment: arr(raw.recommendedTreatment, source.recommendedTreatment),
    preventionMethods: arr(raw.preventionMethods, source.preventionMethods),
    wateringRecommendations: str(raw.wateringRecommendations, source.wateringRecommendations),
    fertilizerRecommendations: str(raw.fertilizerRecommendations, source.fertilizerRecommendations),
    additionalCare: str(raw.additionalCare, source.additionalCare),
    translatedNotes: fieldNotes ? str(raw.translatedNotes, fieldNotes) : '',
  };
}

const DEVANAGARI_CHAR_MAP: Record<string, string> = {
  अ: 'ا', आ: 'آ', इ: 'ا', ई: 'اي', उ: 'اُ', ऊ: 'او', ए: 'اي', ऐ: 'اي', ओ: 'او', औ: 'او',
  क: 'ڪ', ख: 'ک', ग: 'گ', घ: 'گھ', च: 'چ', छ: 'ڇ', ज: 'ج', झ: 'جھ', ट: 'ٽ', ठ: 'ٺ',
  ड: 'ڊ', ढ: 'ڍ', ण: 'ڻ', त: 'ت', थ: 'ٿ', द: 'د', ध: 'ڌ', न: 'ن', प: 'پ', फ: 'ڦ',
  ब: 'ب', भ: 'ڀ', म: 'م', य: 'ي', र: 'ر', ल: 'ل', व: 'و', श: 'ش', स: 'س', ह: 'ھ',
  'ा': 'ا', 'ि': 'ي', 'ी': 'ي', 'ु': 'و', 'ू': 'و', 'े': 'ي', 'ै': 'ي', 'ो': 'و', 'ौ': 'و',
  'ं': 'ن', 'ँ': 'ن', '्': '', '़': '',
};

function ensureArabicSindhiScript(text: string): string {
  if (!/[\u0900-\u097F]/.test(text)) return text;
  return text.replace(/[\u0900-\u097F]/g, (ch) => DEVANAGARI_CHAR_MAP[ch] ?? '');
}

function safeParseJsonObject(rawOutput: string): Record<string, unknown> | null {
  const cleaned = rawOutput
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export async function handleHealth(req: ServerlessRequest, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed. Use GET.' });
    return;
  }
  const aiConfigured = Boolean(getGeminiClient());
  sendJson(res, 200, {
    ok: true,
    aiConfigured,
    missingEnvVars: aiConfigured ? [] : ['GEMINI_API_KEY'],
    visionModel: FAST_VISION_MODEL,
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
    databaseMode: 'local-indexed-storage',
    timestamp: new Date().toISOString(),
  });
}

export async function handleAnalyzePlant(req: ServerlessRequest, res: ServerResponse): Promise<void> {
  const requestId = createRequestId();
  const startMs = Date.now();
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.', requestId });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    const durationMs = Date.now() - startMs;
    logServerDiagnostic(
      requestId,
      '/api/analyze-plant',
      'MISSING_API_KEY',
      503,
      null,
      durationMs,
      'GEMINI_API_KEY missing or placeholder in server environment'
    );
    sendJson(res, 503, {
      code: 'MISSING_API_KEY',
      retryable: false,
      requestId,
      error:
        'AI vision model is not configured on the server. Set GEMINI_API_KEY in Vercel Environment Variables (and redeploy) or Settings > Secrets.',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const { imageBase64, mimeType, notes } = body;

    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(requestId, '/api/analyze-plant', 'INVALID_IMAGE', 400, null, durationMs, 'Empty imageBase64');
      sendJson(res, 400, {
        code: 'INVALID_IMAGE',
        retryable: false,
        requestId,
        error: 'Please provide a valid plant image.',
      });
      return;
    }

    const rawMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
    if (rawMime && !ALLOWED_IMAGE_MIMES.has(rawMime)) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(
        requestId,
        '/api/analyze-plant',
        'INVALID_IMAGE',
        400,
        null,
        durationMs,
        `Unsupported MIME type: ${rawMime}`
      );
      sendJson(res, 400, {
        code: 'INVALID_IMAGE',
        retryable: false,
        requestId,
        error: 'Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP plant photograph.',
      });
      return;
    }

    const normalizedMime =
      rawMime === 'image/jpg'
        ? 'image/jpeg'
        : rawMime && ALLOWED_IMAGE_MIMES.has(rawMime)
          ? rawMime
          : 'image/jpeg';

    const cleanBase64 = imageBase64
      .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '')
      .replace(/\s+/g, '');

    if (cleanBase64.length < 24 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(requestId, '/api/analyze-plant', 'INVALID_IMAGE', 400, null, durationMs, 'Invalid base64 image');
      sendJson(res, 400, {
        code: 'INVALID_IMAGE',
        retryable: false,
        requestId,
        error: 'Invalid base64 image payload.',
      });
      return;
    }

    const approxBytes = Math.ceil((cleanBase64.length * 3) / 4);
    if (approxBytes > MAX_IMAGE_BYTES) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(
        requestId,
        '/api/analyze-plant',
        'IMAGE_TOO_LARGE',
        413,
        null,
        durationMs,
        `Image size ${approxBytes} bytes exceeds limit`
      );
      sendJson(res, 413, {
        code: 'IMAGE_TOO_LARGE',
        retryable: false,
        requestId,
        error: 'Image exceeds the 10 MB upload limit. Please compress or resize the photo and try again.',
      });
      return;
    }

    const trimmedNotes = typeof notes === 'string' ? notes.trim().slice(0, 500) : '';
    const farmerNotes = trimmedNotes
      ? `Grower Field Observations (factor these directly into diagnosis, causes, watering, and treatment): ${trimmedNotes}`
      : 'No additional grower field observations provided.';

    const systemInstruction = `You are a senior agricultural plant pathologist and botanist.
Analyze the submitted plant photograph accurately and concisely:
1. Clarity Gate: If the image is blurry, too dark, heavily obstructed, or does NOT clearly show a plant, leaf, stem, crop, or fruit, set isClearImage to false, healthCondition to "Uncertain Identification", and provide a polite clarityMessage asking for a clearer, well-lit close-up photo instead of guessing.
2. Classification: Set healthCondition strictly to one of: "Healthy", "Potentially Infected", "Nutrient Deficiency", "Environmental Stress", or "Uncertain Identification".
3. Diagnostic Honesty: Visual cues from a photo support possible diagnoses, never lab-confirmed certainty. Never invent a species or disease when unsure.
4. Field Observations Integration: Weigh any grower field observations (watering, yellowing, spots, rain, soil, fertilizer) together with the visual evidence in the image.
5. Practical Guidance: Return clear, concise, actionable guidance for treatment, prevention, watering, fertilizer, and additional care.`;

    const interaction = await withRetry(() =>
      ai.interactions.create(
        {
          model: FAST_VISION_MODEL,
          system_instruction: systemInstruction,
          input: [
            {
              type: 'image',
              mime_type: normalizedMime,
              data: cleanBase64,
            },
            {
              type: 'text',
              text: `Analyze this plant image for common name, scientific species, health status, disease identification, visible symptoms, causes, severity, treatment, prevention, watering, fertilizer, and additional care. ${farmerNotes}`,
            },
          ],
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: plantAnalysisSchema,
          },
          store: false,
        },
        { timeout: AI_VISION_TIMEOUT_MS }
      )
    );

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(
        requestId,
        '/api/analyze-plant',
        'GEMINI_RESPONSE_ERROR',
        502,
        200,
        durationMs,
        'Empty output_text'
      );
      sendJson(res, 502, {
        code: 'GEMINI_RESPONSE_ERROR',
        retryable: true,
        requestId,
        error: 'The AI vision model returned an empty response. Please click Retry Analysis.',
      });
      return;
    }

    const parsed = safeParseJsonObject(rawOutput);
    if (!parsed) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(
        requestId,
        '/api/analyze-plant',
        'GEMINI_RESPONSE_ERROR',
        502,
        200,
        durationMs,
        'Unreadable JSON output'
      );
      sendJson(res, 502, {
        code: 'GEMINI_RESPONSE_ERROR',
        retryable: true,
        requestId,
        error: 'The AI vision model returned an unreadable format. Please click Retry Analysis.',
      });
      return;
    }

    const sanitized = sanitizeAnalysisPayload(parsed);
    const durationMs = Date.now() - startMs;
    console.info(
      `[${requestId}] route=/api/analyze-plant status=200 model=${FAST_VISION_MODEL} durationMs=${durationMs}`
    );
    sendJson(res, 200, { analysis: sanitized, requestId });
  } catch (err) {
    const durationMs = Date.now() - startMs;
    if (err instanceof BodyReadError) {
      const code = err.code === 'PAYLOAD_TOO_LARGE' ? 'IMAGE_TOO_LARGE' : 'INVALID_IMAGE';
      logServerDiagnostic(requestId, '/api/analyze-plant', code, err.status, null, durationMs, err.message);
      sendJson(res, err.status, {
        code: err.code === 'PAYLOAD_TOO_LARGE' ? 'IMAGE_TOO_LARGE' : err.code,
        retryable: false,
        requestId,
        error: err.message,
      });
      return;
    }
    const formatted = formatGeminiError(err, requestId);
    const extracted = extractGeminiErrorDetails(err);
    logServerDiagnostic(
      requestId,
      '/api/analyze-plant',
      formatted.code,
      formatted.status,
      formatted.providerStatus,
      durationMs,
      extracted.message
    );
    sendJson(res, formatted.status, {
      code: formatted.code,
      retryable: formatted.retryable,
      ...(formatted.retryAfterSeconds ? { retryAfterSeconds: formatted.retryAfterSeconds } : {}),
      requestId,
      error: formatted.message,
    });
  }
}

export async function handleTranslateReport(req: ServerlessRequest, res: ServerResponse): Promise<void> {
  const requestId = createRequestId();
  const startMs = Date.now();
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.', requestId });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    sendJson(res, 503, {
      code: 'MISSING_API_KEY',
      retryable: false,
      requestId,
      error: 'Report translation requires a configured GEMINI_API_KEY on the server.',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const { analysis, targetLanguage, fieldNotes } = body;

    if (targetLanguage !== 'ur' && targetLanguage !== 'roman-ur' && targetLanguage !== 'sd') {
      sendJson(res, 400, {
        code: 'INVALID_LANGUAGE',
        requestId,
        error: 'Invalid targetLanguage. Supported translation targets are: ur, roman-ur, sd.',
      });
      return;
    }

    if (!analysis || typeof analysis !== 'object' || Array.isArray(analysis)) {
      sendJson(res, 400, {
        code: 'INVALID_ANALYSIS_OBJECT',
        requestId,
        error: 'Valid plant analysis object is required for translation.',
      });
      return;
    }

    const sourceAnalysis = analysis as Record<string, unknown>;
    const trimmedNotes = typeof fieldNotes === 'string' ? fieldNotes.trim().slice(0, 500) : '';

    const languageGuides: Record<'ur' | 'roman-ur' | 'sd', string> = {
      ur: `Target Language: Natural Pakistani Urdu (اردو) in proper Arabic/Nastaliq Urdu script.
- Use fluent, everyday Pakistani agricultural Urdu that growers read comfortably (e.g. "آپ کے پودے کے پتوں پر بیماری کی علامات ظاہر ہو رہی ہیں۔").
- Avoid stiff literal word-for-word phrasing. Use natural Pakistani terms such as پودا، پتے، دھبے، پھپھوندی، آبپاشی، کھاد، بچاؤ، دیکھ بھال.`,
      'roman-ur': `Target Language: Natural Pakistani Roman Urdu written strictly in English/Latin script.
- Use authentic Pakistani conversational phrasing (e.g. "Aap ke poday ke pattay par bemari ki alamat nazar aa rahi hain.").
- NEVER use formal Hindi vocabulary (avoid words like roga, upchar, lakshan, urvarak, sinchai, paudha/vraksha). Use natural Pakistani Roman Urdu words: poda/poday, pattay, bemari, alamat, ilaj, bachao, pani, khaad, zameen, phaphoondi.`,
      sd: `Target Language: Pure, natural Sindhi (سنڌي) written STRICTLY in standard Arabic-based Sindhi script.
- Every single Sindhi word and vowel MUST use Arabic-script letters ONLY (ا، آ، او، اي، ٻ، ڀ، ٽ، ٺ، ڄ، ڃ، ڇ، ڌ، ڏ، ڍ، ڦ، ڪ، ک، ڳ، ڻ، ۽، پ، چ، ژ، گ). NEVER use any Devanagari letters (such as अ, आ, ओ, ज, प).
- Use authentic Sindhi vocabulary and grammar (e.g. "توهان جي ٻوٽي جي پنن تي بيماري جون نشانيون نظر اچي رهيون آهن.") with pure Sindhi postpositions and verbs (۾، تي، جي، جو، جون، آهي، آهن، ڪريو) — never mix Urdu phrasing.
- Translate measurement units accurately (e.g. "cm" -> "سينٽي ميٽر", "mm" -> "ملي ميٽر", never "centigrade").`,
    };

    const systemInstruction = `You are a specialist agricultural localization translator for Pakistani farmers.
Translate the ENTIRE structured plant diagnostic report accurately into the requested target language while keeping strict agronomic fidelity.

${languageGuides[targetLanguage]}

CRITICAL INTEGRITY RULES:
1. Preserve Diagnostic Accuracy: Never change the diagnosis meaning, health condition severity, or certainty level. Never add new symptoms, causes, or treatments that are not in the English source.
2. Preserve Scientific Names & Numbers: Keep the scientific Latin species name (${String(sourceAnalysis.species || '')}) exact and unchanged in Latin characters. In diseaseIdentification and possibleDiseases, preserve any scientific pathogen Latin name in parentheses while translating the condition name and explanation. Keep all numbers, measurements, percentages, N-P-K ratios, days, and units accurate.
3. Complete Translation: Translate EVERY human-readable field—common plant name, healthStatusLabel, diseaseIdentification, diseaseSeverityLabel, diagnosisConfidenceLabel, summary, every item in possibleDiseases, visibleSymptoms, possibleCauses, recommendedTreatment, preventionMethods, wateringRecommendations, fertilizerRecommendations, additionalCare, and translatedNotes (if fieldNotes provided, else empty string).`;

    const payloadToTranslate = {
      plantName: sourceAnalysis.plantName,
      species: sourceAnalysis.species,
      healthCondition: sourceAnalysis.healthCondition,
      diseaseIdentification: sourceAnalysis.diseaseIdentification,
      diseaseSeverity: sourceAnalysis.diseaseSeverity,
      diagnosisConfidence: sourceAnalysis.diagnosisConfidence,
      summary: sourceAnalysis.summary,
      possibleDiseases: sourceAnalysis.possibleDiseases,
      visibleSymptoms: sourceAnalysis.visibleSymptoms,
      possibleCauses: sourceAnalysis.possibleCauses,
      recommendedTreatment: sourceAnalysis.recommendedTreatment,
      preventionMethods: sourceAnalysis.preventionMethods,
      wateringRecommendations: sourceAnalysis.wateringRecommendations,
      fertilizerRecommendations: sourceAnalysis.fertilizerRecommendations,
      additionalCare: sourceAnalysis.additionalCare,
      fieldNotes: trimmedNotes,
    };

    const interaction = await withRetry(() =>
      ai.interactions.create(
        {
          model: FAST_VISION_MODEL,
          system_instruction: systemInstruction,
          input: `Translate this complete plant diagnostic report JSON into the target language:\n${JSON.stringify(payloadToTranslate)}`,
          generation_config: {
            thinking_level: 'minimal',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: translationSchema,
          },
          store: false,
        },
        { timeout: AI_TRANSLATE_TIMEOUT_MS }
      )
    );

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(
        requestId,
        '/api/translate-report',
        'GEMINI_RESPONSE_ERROR',
        502,
        200,
        durationMs,
        'Empty output_text'
      );
      sendJson(res, 502, {
        code: 'GEMINI_RESPONSE_ERROR',
        retryable: true,
        requestId,
        error: 'Translation service returned an empty response. Please click Retry Translation.',
      });
      return;
    }

    const parsed = safeParseJsonObject(rawOutput);
    if (!parsed) {
      const durationMs = Date.now() - startMs;
      logServerDiagnostic(
        requestId,
        '/api/translate-report',
        'GEMINI_RESPONSE_ERROR',
        502,
        200,
        durationMs,
        'Unreadable JSON output'
      );
      sendJson(res, 502, {
        code: 'GEMINI_RESPONSE_ERROR',
        retryable: true,
        requestId,
        error: 'Translation service returned an unreadable format. Please click Retry Translation.',
      });
      return;
    }

    const translation = sanitizeTranslationPayload(parsed, sourceAnalysis, trimmedNotes);
    if (targetLanguage === 'sd') {
      translation.plantName = ensureArabicSindhiScript(translation.plantName);
      translation.healthStatusLabel = ensureArabicSindhiScript(translation.healthStatusLabel);
      translation.diseaseIdentification = ensureArabicSindhiScript(translation.diseaseIdentification);
      translation.diseaseSeverityLabel = ensureArabicSindhiScript(translation.diseaseSeverityLabel);
      translation.diagnosisConfidenceLabel = ensureArabicSindhiScript(translation.diagnosisConfidenceLabel);
      translation.summary = ensureArabicSindhiScript(translation.summary);
      translation.possibleDiseases = translation.possibleDiseases.map(ensureArabicSindhiScript);
      translation.visibleSymptoms = translation.visibleSymptoms.map(ensureArabicSindhiScript);
      translation.possibleCauses = translation.possibleCauses.map(ensureArabicSindhiScript);
      translation.recommendedTreatment = translation.recommendedTreatment.map(ensureArabicSindhiScript);
      translation.preventionMethods = translation.preventionMethods.map(ensureArabicSindhiScript);
      translation.wateringRecommendations = ensureArabicSindhiScript(translation.wateringRecommendations);
      translation.fertilizerRecommendations = ensureArabicSindhiScript(translation.fertilizerRecommendations);
      translation.additionalCare = ensureArabicSindhiScript(translation.additionalCare);
      translation.translatedNotes = ensureArabicSindhiScript(translation.translatedNotes);
    }

    sendJson(res, 200, { translation, requestId });
  } catch (err) {
    const durationMs = Date.now() - startMs;
    if (err instanceof BodyReadError) {
      logServerDiagnostic(requestId, '/api/translate-report', err.code, err.status, null, durationMs, err.message);
      sendJson(res, err.status, { code: err.code, retryable: false, requestId, error: err.message });
      return;
    }
    const formatted = formatGeminiError(err, requestId);
    const extracted = extractGeminiErrorDetails(err);
    logServerDiagnostic(
      requestId,
      '/api/translate-report',
      formatted.code,
      formatted.status,
      formatted.providerStatus,
      durationMs,
      extracted.message
    );
    sendJson(res, formatted.status, {
      code: formatted.code,
      retryable: formatted.retryable,
      requestId,
      error: formatted.message,
    });
  }
}

export async function handleAgriBot(req: ServerlessRequest, res: ServerResponse): Promise<void> {
  const requestId = createRequestId();
  const startMs = Date.now();
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.', requestId });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    sendJson(res, 503, {
      code: 'MISSING_API_KEY',
      retryable: false,
      requestId,
      error:
        'AgriBot requires a configured GEMINI_API_KEY on the server. Add GEMINI_API_KEY in Vercel Environment Variables or Settings > Secrets.',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const rawMessages = body.messages;
    const farmContext = typeof body.farmContext === 'string' ? body.farmContext : '';

    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      sendJson(res, 400, { code: 'INVALID_MESSAGES', requestId, error: 'Messages array is required.' });
      return;
    }

    const validMessages = rawMessages
      .filter(
        (m): m is { role: 'user' | 'assistant'; content: string } =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'assistant') &&
          typeof (m as { content?: unknown }).content === 'string' &&
          (m as { content: string }).content.trim().length > 0
      )
      .slice(-12);

    if (validMessages.length === 0) {
      sendJson(res, 400, {
        code: 'INVALID_MESSAGES',
        requestId,
        error: 'At least one valid text message is required.',
      });
      return;
    }

    const transcript = validMessages
      .map((m) => `${m.role === 'user' ? 'Farmer' : 'AgriBot'}: ${m.content.trim().slice(0, 2000)}`)
      .join('\n\n');

    const systemInstruction = `You are AgriBot – Your Smart Farming Assistant, an approachable, deeply knowledgeable agricultural advisor.
Help farmers and growers with:
- Plant diseases and integrated pest management (IPM)
- Crop cultivation and planting schedules
- Soil health, composting, and pH management
- Fertilizers and plant nutrition
- Precision irrigation and water conservation
- Seed selection and weather mitigation
- Modern farming techniques

Formatting rules:
- Give clear, practical, plain-language answers a farmer can apply immediately.
- Use short structured paragraphs or concise bullet points with bold lead-ins.
- Never claim lab-confirmed diagnosis from descriptions alone; highlight signs to verify.
${farmContext.trim() ? `\nGrower Farm Profile Context: ${farmContext.trim().slice(0, 500)}` : ''}`;

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const stream = await withRetry(() =>
      ai.interactions.create(
        {
          model: FAST_VISION_MODEL,
          system_instruction: systemInstruction,
          input: `Conversation so far:\n${transcript}\n\nProvide AgriBot's helpful next response:`,
          generation_config: {
            thinking_level: 'minimal',
          },
          stream: true,
          store: false,
        },
        { timeout: AI_VISION_TIMEOUT_MS }
      )
    );

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ type: 'delta', text: event.delta.text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    res.end();
  } catch (err) {
    const durationMs = Date.now() - startMs;
    if (err instanceof BodyReadError) {
      logServerDiagnostic(requestId, '/api/agribot', err.code, err.status, null, durationMs, err.message);
      sendJson(res, err.status, { code: err.code, retryable: false, requestId, error: err.message });
      return;
    }
    const formatted = formatGeminiError(err, requestId);
    const extracted = extractGeminiErrorDetails(err);
    logServerDiagnostic(
      requestId,
      '/api/agribot',
      formatted.code,
      formatted.status,
      formatted.providerStatus,
      durationMs,
      extracted.message
    );
    if (!res.headersSent) {
      sendJson(res, formatted.status, {
        code: formatted.code,
        retryable: formatted.retryable,
        requestId,
        error: formatted.message,
      });
    } else {
      res.write(`data: ${JSON.stringify({ type: 'error', error: formatted.message })}\n\n`);
      res.end();
    }
  }
}

export function wrapVercelHandler(
  routeHandler: (req: ServerlessRequest, res: ServerResponse) => Promise<void>
) {
  return async function vercelHandler(req: ServerlessRequest, res: ServerResponse): Promise<void> {
    const startMs = Date.now();
    try {
      if (applyCorsAndSecurityHeaders(req, res)) {
        return;
      }
      await routeHandler(req, res);
    } catch (err) {
      const requestId = createRequestId();
      const durationMs = Date.now() - startMs;
      const message = err instanceof Error ? err.message : 'Unhandled serverless error';
      logServerDiagnostic(
        requestId,
        req.url || '/api',
        'INTERNAL_SERVER_ERROR',
        500,
        null,
        durationMs,
        message
      );
      if (!res.headersSent) {
        sendJson(res, 500, {
          code: 'INTERNAL_SERVER_ERROR',
          retryable: true,
          requestId,
          error: `Serverless request failed (${requestId}). Please try again.`,
        });
      }
    }
  };
}
