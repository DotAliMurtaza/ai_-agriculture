import type { ChatMessage, ScanRecord, UserProfile } from '../types/agri';

/**
 * Documented Database & Storage Integration Point
 * ----------------------------------------------
 * When a cloud database (Firestore, PostgreSQL, or Supabase) is configured,
 * swap the LocalStorageAdapter methods below with API/SDK calls implementing
 * the StorageAdapter contract:
 *
 * interface StorageAdapter {
 *   getScans(): Promise<ScanRecord[]>;
 *   saveScan(record: ScanRecord): Promise<void>;
 *   deleteScan(id: string): Promise<void>;
 *   getProfile(): Promise<UserProfile>;
 *   saveProfile(profile: UserProfile): Promise<void>;
 * }
 *
 * Large binary hero video uploads are stored in browser IndexedDB
 * ("VerdantAIVideoDB") so they persist locally without exceeding localStorage quotas.
 */

const SCANS_KEY = 'verdantai_scan_history_v1';
const PROFILE_KEY = 'verdantai_user_profile_v1';
const CHAT_KEY = 'verdantai_agribot_messages_v1';

const VIDEO_DB_NAME = 'VerdantAIVideoDB';
const VIDEO_STORE_NAME = 'heroVideos';
const VIDEO_RECORD_KEY = 'customHeroVideo';

export const DEFAULT_PROFILE: UserProfile = {
  farmerName: 'Elena Vance',
  farmName: 'Greenridge Precision Acres',
  region: 'Temperate Valley · Zone 7b',
  primaryCrops: 'Heirloom Tomatoes, Sweet Maize, Winter Wheat',
  soilType: 'Silty Clay Loam (pH 6.4)',
  farmSizeAcres: 42,
  unitSystem: 'metric',
  theme: 'dark',
  preferredReportLanguage: 'en',
};

const VALID_REPORT_LANGUAGES = new Set(['en', 'ur', 'roman-ur', 'sd']);
const MAX_HERO_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB

export function loadScans(): ScanRecord[] {
  try {
    const raw = localStorage.getItem(SCANS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ScanRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as { id?: unknown }).id === 'string' &&
          typeof (item as { plantName?: unknown }).plantName === 'string'
      )
      .map((item) => ({
        ...item,
        possibleDiseases: Array.isArray(item.possibleDiseases) ? item.possibleDiseases : [],
        visibleSymptoms: Array.isArray(item.visibleSymptoms) ? item.visibleSymptoms : [],
        possibleCauses: Array.isArray(item.possibleCauses) ? item.possibleCauses : [],
        recommendedTreatment: Array.isArray(item.recommendedTreatment) ? item.recommendedTreatment : [],
        preventionMethods: Array.isArray(item.preventionMethods) ? item.preventionMethods : [],
      }));
  } catch {
    return [];
  }
}

export function saveScans(scans: ScanRecord[]): void {
  try {
    localStorage.setItem(SCANS_KEY, JSON.stringify(scans.slice(0, 50)));
  } catch (err) {
    console.warn('Unable to persist scan history locally:', err);
  }
}

export function addScanRecord(record: ScanRecord): ScanRecord[] {
  const existing = loadScans();
  const updated = [record, ...existing].slice(0, 50);
  saveScans(updated);
  return updated;
}

export function deleteScanRecord(id: string): ScanRecord[] {
  const updated = loadScans().filter((s) => s.id !== id);
  saveScans(updated);
  return updated;
}

export function clearScanRecords(): void {
  localStorage.removeItem(SCANS_KEY);
}

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_PROFILE;
    }
    const p = parsed as Partial<UserProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...p,
      farmSizeAcres:
        typeof p.farmSizeAcres === 'number' && Number.isFinite(p.farmSizeAcres) && p.farmSizeAcres > 0
          ? p.farmSizeAcres
          : DEFAULT_PROFILE.farmSizeAcres,
      unitSystem: p.unitSystem === 'imperial' ? 'imperial' : 'metric',
      theme: p.theme === 'light' ? 'light' : 'dark',
      preferredReportLanguage:
        typeof p.preferredReportLanguage === 'string' &&
        VALID_REPORT_LANGUAGES.has(p.preferredReportLanguage)
          ? p.preferredReportLanguage
          : 'en',
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (err) {
    console.warn('Unable to save profile locally:', err);
  }
}

export function loadChatHistory(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        typeof m === 'object' &&
        ((m as { role?: unknown }).role === 'user' || (m as { role?: unknown }).role === 'assistant') &&
        typeof (m as { content?: unknown }).content === 'string'
    );
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: ChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-40)));
  } catch {
    // Ignore storage quota errors for transient chat cache
  }
}

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VIDEO_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
        db.createObjectStore(VIDEO_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveCustomHeroVideo(file: File): Promise<string> {
  if (!file.type.startsWith('video/')) {
    throw new Error('Please choose a valid MP4, WebM, or MOV video file.');
  }
  if (file.size > MAX_HERO_VIDEO_BYTES) {
    throw new Error('Video file exceeds the 150 MB browser storage limit.');
  }
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VIDEO_STORE_NAME, 'readwrite');
    tx.objectStore(VIDEO_STORE_NAME).put(file, VIDEO_RECORD_KEY);
    tx.oncomplete = () => {
      const url = URL.createObjectURL(file);
      resolve(url);
    };
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomHeroVideoUrl(): Promise<string | null> {
  try {
    const db = await openVideoDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE_NAME, 'readonly');
      const req = tx.objectStore(VIDEO_STORE_NAME).get(VIDEO_RECORD_KEY);
      req.onsuccess = () => {
        const blob = req.result as Blob | undefined;
        if (blob instanceof Blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearCustomHeroVideo(): Promise<void> {
  try {
    const db = await openVideoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE_NAME, 'readwrite');
      tx.objectStore(VIDEO_STORE_NAME).delete(VIDEO_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors
  }
}

export const SAMPLE_DATASET_RECORDS: ScanRecord[] = [
  {
    id: 'sample-1',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    imageDataUrl: '/src/assets/images/scanner_specimen_healthy_1797580085651.jpg',
    isClearImage: true,
    clarityMessage: '',
    plantName: 'Heirloom Tomato',
    species: 'Solanum lycopersicum',
    healthCondition: 'Healthy',
    diseaseIdentification: 'None detected',
    diseaseSeverity: 'None',
    diagnosisConfidence: 'healthy',
    summary: 'Foliage shows uniform emerald chlorophyll density, crisp venation, and intact leaf margins with no visible fungal lesions.',
    possibleDiseases: [],
    visibleSymptoms: ['Normal morning dew accumulation', 'Turgescent healthy petiole and lamina'],
    possibleCauses: ['Optimal root-zone hydration and balanced macronutrient uptake'],
    recommendedTreatment: ['No corrective chemical treatment needed; continue routine scouting'],
    preventionMethods: ['Water early at soil line', 'Prune lowest shoots once canopy fills'],
    wateringRecommendations: 'Maintain 28 mm weekly via morning drip irrigation.',
    fertilizerRecommendations: 'Continue balanced 4-6-8 organic bloom feed every 14 days.',
    additionalCare: 'Maintain greenhouse ventilation so morning dew dries within 2 hours of sunrise.',
    isSample: true,
  },
  {
    id: 'sample-2',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    imageDataUrl: '/src/assets/images/library_maize_crop_1797580085665.jpg',
    isClearImage: true,
    clarityMessage: '',
    plantName: 'Sweet Corn Maize',
    species: 'Zea mays',
    healthCondition: 'Nutrient Deficiency',
    diseaseIdentification: 'Suspected early nitrogen deficiency',
    diseaseSeverity: 'Mild',
    diagnosisConfidence: 'possible',
    summary: 'Upper leaves are vigorous, while lower leaf tips show slight chlorotic streaking suggestive of mild early-season nitrogen leaching.',
    possibleDiseases: ['Possible early nitrogen deficiency'],
    visibleSymptoms: ['Pale yellow-green tip yellowing along lower blade midrib'],
    possibleCauses: ['Recent heavy rainfall leaching soluble nitrate below shallow V4 roots'],
    recommendedTreatment: ['Side-dress slow-release nitrogen or compost tea near active root zone'],
    preventionMethods: ['Split nitrogen applications at V4 and V8 stages'],
    wateringRecommendations: 'Allow top 4 cm of loam to aerate slightly before next irrigation cycle.',
    fertilizerRecommendations: 'Apply 35 kg/ha nitrogen side-dress with trace zinc chelate.',
    additionalCare: 'Re-check new upper collar leaves 5 days after side-dressing.',
    isSample: true,
  },
  {
    id: 'sample-3',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
    imageDataUrl: '/src/assets/images/library_wheat_crop_1797580086415.jpg',
    isClearImage: true,
    clarityMessage: '',
    plantName: 'Winter Wheat',
    species: 'Triticum aestivum',
    healthCondition: 'Healthy',
    diseaseIdentification: 'None detected',
    diseaseSeverity: 'None',
    diagnosisConfidence: 'healthy',
    summary: 'Flag leaves and developing grain heads display clean structural integrity without orange rust pustules or powdery coating.',
    possibleDiseases: [],
    visibleSymptoms: ['Uniform green-gold awn maturation', 'No necrotic banding'],
    possibleCauses: ['Effective autumn planting timing and clean field rotation'],
    recommendedTreatment: ['Continue weekly flag-leaf rust checks until soft dough stage'],
    preventionMethods: ['Rotate with legume cover crops after harvest'],
    wateringRecommendations: 'Rely on seasonal rainfall unless soil tension drops below field capacity at grain fill.',
    fertilizerRecommendations: 'No further nitrogen needed past flowering stage.',
    additionalCare: 'Sample kernel moisture weekly as awns shift gold.',
    isSample: true,
  },
  {
    id: 'sample-4',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 78).toISOString(),
    imageDataUrl: '/src/assets/images/library_rice_paddy_1797580087223.jpg',
    isClearImage: true,
    clarityMessage: '',
    plantName: 'Irrigated Paddy Rice',
    species: 'Oryza sativa',
    healthCondition: 'Potentially Infected',
    diseaseIdentification: 'Possible early Rice Blast or Brown Spot',
    diseaseSeverity: 'Moderate',
    diagnosisConfidence: 'possible',
    summary: 'Localized leaf margins indicate possible early fungal leaf spot pressure under dense humid terrace conditions.',
    possibleDiseases: ['Possible early Rice Blast or Brown Spot'],
    visibleSymptoms: ['Small scattered tan specks with faint darker borders on mid-canopy blades'],
    possibleCauses: ['Prolonged morning fog combined with dense tillering and excess nitrogen'],
    recommendedTreatment: ['Pause nitrogen top-dressing and drain field briefly under AWD schedule', 'Monitor panicle neck closely'],
    preventionMethods: ['Supplement potassium and silicon before booting', 'Maintain clean field bunds'],
    wateringRecommendations: 'Cycle Alternate Wetting & Drying (allow 10 cm root aeration before re-flooding to 3 cm).',
    fertilizerRecommendations: 'Apply muriate of potash boost; hold urea until lesion spread halts.',
    additionalCare: 'Inspect panicle necks every 48 hours for darkening.',
    isSample: true,
  },
];
