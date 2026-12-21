import type { ReportLanguage } from '../types/agri';

export interface LanguageOption {
  code: ReportLanguage;
  label: string;
  nativeLabel: string;
  flag: string;
  dir: 'ltr' | 'rtl';
  fontClass: string;
}

export const REPORT_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    flag: '🇬🇧',
    dir: 'ltr',
    fontClass: '',
  },
  {
    code: 'ur',
    label: 'Urdu',
    nativeLabel: 'اردو',
    flag: '🇵🇰',
    dir: 'rtl',
    fontClass: 'font-urdu',
  },
  {
    code: 'roman-ur',
    label: 'Roman Urdu',
    nativeLabel: 'Roman Urdu',
    flag: '🇵🇰',
    dir: 'ltr',
    fontClass: '',
  },
  {
    code: 'sd',
    label: 'Sindhi',
    nativeLabel: 'سنڌي',
    flag: '🇵🇰',
    dir: 'rtl',
    fontClass: 'font-sindhi',
  },
];

export interface ReportUiStrings {
  selectLanguageHeading: string;
  translatingLabel: string;
  retryTranslation: string;
  analysisComplete: string;
  savedToHistory: string;
  downloadPdf: string;
  printReport: string;
  scanAnother: string;
  askAgriBot: string;
  plantIdentification: string;
  commonNameLabel: string;
  scientificNameLabel: string;
  aiSummaryLabel: string;
  healthStatus: string;
  confidenceLabel: string;
  severityLabel: string;
  diseaseDetection: string;
  possibleCauses: string;
  noCausesNote: string;
  visibleSymptoms: string;
  noSymptomsNote: string;
  fieldObservationsLabel: string;
  treatmentTitle: string;
  preventionTitle: string;
  wateringGuide: string;
  fertilizerGuide: string;
  additionalCare: string;
  uncertainHeading: string;
}

export const REPORT_UI_STRINGS: Record<ReportLanguage, ReportUiStrings> = {
  en: {
    selectLanguageHeading: 'Select Report Language',
    translatingLabel: 'Translating report...',
    retryTranslation: 'Retry Translation',
    analysisComplete: 'Analysis complete',
    savedToHistory: 'Saved to Scan History',
    downloadPdf: 'Download PDF',
    printReport: 'Print Report',
    scanAnother: 'Scan Another Plant',
    askAgriBot: 'Ask AgriBot About This Plant',
    plantIdentification: 'Plant Identification',
    commonNameLabel: 'Common Name',
    scientificNameLabel: 'Scientific Name',
    aiSummaryLabel: 'AI Analysis Summary',
    healthStatus: 'Health Status',
    confidenceLabel: 'Assessment confidence',
    severityLabel: 'Severity',
    diseaseDetection: 'Disease Detection',
    possibleCauses: 'Possible Causes',
    noCausesNote: 'No stress or pathogen causes identified.',
    visibleSymptoms: 'Visible Symptoms',
    noSymptomsNote: 'Foliage displays uniform coloration without visible spots or distortion.',
    fieldObservationsLabel: 'Field observations factored',
    treatmentTitle: 'Treatment Recommendations',
    preventionTitle: 'Prevention Methods',
    wateringGuide: 'Watering Recommendations',
    fertilizerGuide: 'Fertilizer Recommendations',
    additionalCare: 'Additional Care Instructions',
    uncertainHeading: 'Uncertain Identification — Clearer Photo Needed',
  },
  ur: {
    selectLanguageHeading: 'رپورٹ کی زبان منتخب کریں',
    translatingLabel: 'رپورٹ کا اردو میں ترجمہ ہو رہا ہے...',
    retryTranslation: 'دوبارہ ترجمہ کریں',
    analysisComplete: 'تجزیہ مکمل ہو گیا',
    savedToHistory: 'اسکین ہسٹری میں محفوظ ہو گیا',
    downloadPdf: 'PDF ڈاؤن لوڈ کریں',
    printReport: 'رپورٹ پرنٹ کریں',
    scanAnother: 'نیا پودا اسکین کریں',
    askAgriBot: 'ایگری بوٹ سے اس پودے کے بارے میں پوچھیں',
    plantIdentification: 'پودے کی شناخت',
    commonNameLabel: 'عام نام',
    scientificNameLabel: 'سائنسی نام',
    aiSummaryLabel: 'مصنوعی ذہانت کا خلاصہ',
    healthStatus: 'پودے کی صحت کی صورتحال',
    confidenceLabel: 'تشخیص کا اعتماد',
    severityLabel: 'شدت',
    diseaseDetection: 'بیماری کی تشخیص',
    possibleCauses: 'ممکنہ وجوہات',
    noCausesNote: 'کسی بیماری یا دباؤ کی کوئی وجہ ظاہر نہیں ہوئی۔',
    visibleSymptoms: 'ظاہری علامات',
    noSymptomsNote: 'پتوں کا رنگ یکساں ہے اور کسی دھبے یا خرابی کے آثار نہیں ہیں۔',
    fieldObservationsLabel: 'کسان کے مشاہدات شامل ہیں',
    treatmentTitle: 'علاج کی سفارشات',
    preventionTitle: 'بچاؤ کے طریقے',
    wateringGuide: 'پانی دینے کی رہنمائی',
    fertilizerGuide: 'کھاد کی سفارشات',
    additionalCare: 'اضافی دیکھ بھال کی ہدایات',
    uncertainHeading: 'شناخت غیر یقینی ہے — واضح تصویر درکار ہے',
  },
  'roman-ur': {
    selectLanguageHeading: 'Select Report Language (Zuban Chunein)',
    translatingLabel: 'Report Roman Urdu mein translate ho rahi hai...',
    retryTranslation: 'Dobara Translate Karein',
    analysisComplete: 'Tajziya mukammal ho gaya',
    savedToHistory: 'Scan History mein save ho gaya',
    downloadPdf: 'PDF Download Karein',
    printReport: 'Report Print Karein',
    scanAnother: 'Doosra Poda Scan Karein',
    askAgriBot: 'AgriBot se is poday ke baray mein poochein',
    plantIdentification: 'Poday ki Shanakht',
    commonNameLabel: 'Aam Naam',
    scientificNameLabel: 'Scientific Naam',
    aiSummaryLabel: 'AI Tajziya Khulasa',
    healthStatus: 'Poday ki Sehat',
    confidenceLabel: 'Tashkhees ka bharosa',
    severityLabel: 'Shiddat',
    diseaseDetection: 'Bemari ki Tashkhees',
    possibleCauses: 'Mumkina Wajoohaat',
    noCausesNote: 'Kisi bemari ya dabao ki koi wajah nazar nahi aayi.',
    visibleSymptoms: 'Zahiri Alamat',
    noSymptomsNote: 'Pattay bilkul saaf aur ek jaise sabz rang ke hain.',
    fieldObservationsLabel: 'Khet ke mushahidat shamil hain',
    treatmentTitle: 'Ilaj ki Sifarishat',
    preventionTitle: 'Bachao ke Tareeqay',
    wateringGuide: 'Pani Dene ki Hidayat',
    fertilizerGuide: 'Khaad ki Sifarishat',
    additionalCare: 'Izafi Dekh-Bhaal ki Hidayat',
    uncertainHeading: 'Shanakht Yaqeeni Nahi — Saaf Tasveer Upload Karein',
  },
  sd: {
    selectLanguageHeading: 'رپورٽ جي ٻولي چونڊيو',
    translatingLabel: 'رپورٽ سنڌيءَ ۾ ترجمو ٿي رهي آهي...',
    retryTranslation: 'ٻيهر ترجمو ڪريو',
    analysisComplete: 'تجزيو مڪمل ٿيو',
    savedToHistory: 'اسڪين هسٽري ۾ محفوظ ٿيو',
    downloadPdf: 'PDF ڊائون لوڊ ڪريو',
    printReport: 'رپورٽ پرنٽ ڪريو',
    scanAnother: 'ٻيو ٻوٽو اسڪين ڪريو',
    askAgriBot: 'ايگري بوٽ کان هن ٻوٽي بابت پڇو',
    plantIdentification: 'ٻوٽي جي سڃاڻپ',
    commonNameLabel: 'عام نالو',
    scientificNameLabel: 'سائنسي نالو',
    aiSummaryLabel: 'AI تجزيي جو خلاصو',
    healthStatus: 'ٻوٽي جي صحت جي حالت',
    confidenceLabel: 'تجزئي جو درجو',
    severityLabel: 'شدت',
    diseaseDetection: 'بيماري جي سڃاڻپ',
    possibleCauses: 'ممڪن سبب',
    noCausesNote: 'بيماري يا دٻاءُ جو ڪو به سبب ظاهر ناهي ٿيو.',
    visibleSymptoms: 'ظاهري نشانيون',
    noSymptomsNote: 'پنن جو رنگ هڪجهڙو آهي ۽ ڪنهن داغ يا خرابي جون نشانيون ناهن.',
    fieldObservationsLabel: 'زميني مشاهدا شامل ڪيا ويا',
    treatmentTitle: 'علاج جون سفارشون',
    preventionTitle: 'بچاءَ جا طريقا',
    wateringGuide: 'پاڻي ڏيڻ جون هدايتون',
    fertilizerGuide: 'ڀاڻ جون سفارشون',
    additionalCare: 'وڌيڪ سنڀال جون هدايتون',
    uncertainHeading: 'سڃاڻپ پڪي ناهي — صاف تصوير گھرجي',
  },
};
