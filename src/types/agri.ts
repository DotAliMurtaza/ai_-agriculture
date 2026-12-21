export type AppView =
  | 'home'
  | 'scanner'
  | 'agribot'
  | 'dashboard'
  | 'library'
  | 'history'
  | 'settings';

export type HealthCondition =
  | 'Healthy'
  | 'Potentially Infected'
  | 'Nutrient Deficiency'
  | 'Environmental Stress'
  | 'Uncertain Identification'
  | 'Mild Stress'
  | 'Possible Infection'
  | 'Critical Stress'
  | 'Unclear';

export type DiagnosisConfidence =
  | 'healthy'
  | 'possible'
  | 'likely'
  | 'inconclusive';

export type DiseaseSeverity = 'None' | 'Mild' | 'Moderate' | 'Severe' | 'Uncertain';

export interface PlantAnalysisResult {
  isClearImage: boolean;
  clarityMessage: string;
  plantName: string;
  species: string;
  healthCondition: HealthCondition;
  diseaseIdentification: string;
  diseaseSeverity: DiseaseSeverity;
  diagnosisConfidence: DiagnosisConfidence;
  summary: string;
  possibleDiseases: string[];
  visibleSymptoms: string[];
  possibleCauses: string[];
  recommendedTreatment: string[];
  preventionMethods: string[];
  wateringRecommendations: string;
  fertilizerRecommendations: string;
  additionalCare: string;
}

export type ReportLanguage = 'en' | 'ur' | 'roman-ur' | 'sd';

export interface LocalizedReportContent {
  plantName: string;
  species: string;
  healthStatusLabel: string;
  diseaseIdentification: string;
  diseaseSeverityLabel: string;
  diagnosisConfidenceLabel: string;
  summary: string;
  possibleDiseases: string[];
  visibleSymptoms: string[];
  possibleCauses: string[];
  recommendedTreatment: string[];
  preventionMethods: string[];
  wateringRecommendations: string;
  fertilizerRecommendations: string;
  additionalCare: string;
  translatedNotes?: string;
}

export interface ScanRecord extends PlantAnalysisResult {
  id: string;
  createdAt: string;
  imageDataUrl: string;
  notes?: string;
  isSample?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface UserProfile {
  farmerName: string;
  farmName: string;
  region: string;
  primaryCrops: string;
  soilType: string;
  farmSizeAcres: number;
  unitSystem: 'metric' | 'imperial';
  theme: 'dark' | 'light';
  preferredReportLanguage: ReportLanguage;
  customHeroVideoName?: string;
}

export interface CropInfo {
  id: string;
  name: string;
  species: string;
  category: 'Vegetable' | 'Cereal & Grain' | 'Legume' | 'Specialty Crop';
  imageUrl?: string;
  idealPh: string;
  sunlight: string;
  waterNeeds: string;
  growthCycleDays: string;
  soilPreference: string;
  temperatureRange: string;
  nutrientProfile: string;
  overview: string;
  careHighlights: string[];
}

export interface DiseaseInfo {
  id: string;
  name: string;
  pathogenType: 'Fungal' | 'Bacterial' | 'Oomycete' | 'Viral';
  severity: 'High' | 'Moderate';
  affectedCrops: string[];
  symptoms: string[];
  favorableConditions: string;
  treatment: string[];
  prevention: string[];
}

export interface CareGuideItem {
  id: string;
  title: string;
  discipline: string;
  readTime: string;
  summary: string;
  steps: string[];
  targetMetrics: string;
}

export interface FarmingTip {
  id: string;
  title: string;
  category: 'Irrigation' | 'Soil Health' | 'Pest Control' | 'Climate Resilience';
  impactMetric: string;
  description: string;
  actionChecklist: string[];
}
