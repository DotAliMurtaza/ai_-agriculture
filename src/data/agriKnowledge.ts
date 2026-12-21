import type {
  CropInfo,
  DiseaseInfo,
  CareGuideItem,
  FarmingTip,
} from '../types/agri';

export const CROP_LIBRARY: CropInfo[] = [
  {
    id: 'heirloom-tomato',
    name: 'Heirloom Tomato',
    species: 'Solanum lycopersicum',
    category: 'Vegetable',
    imageUrl: '/src/assets/images/scanner_specimen_healthy_1797580085651.jpg',
    idealPh: '6.0 – 6.8',
    sunlight: 'Full Sun (6–8 hrs/day)',
    waterNeeds: '25–38 mm / week (drip preferred)',
    growthCycleDays: '70 – 85 days',
    soilPreference: 'Deep, well-drained sandy loam rich in organic compost',
    temperatureRange: '18°C – 29°C',
    nutrientProfile: 'Moderate N early, elevated P & K during flowering and fruit set',
    overview:
      'High-value solanaceous crop sensitive to foliar moisture and soil-borne fungi. Consistent root-zone drip irrigation prevents blossom-end rot and foliar blight.',
    careHighlights: [
      'Prune lower suckers up to 30 cm above soil line to improve airflow',
      'Mulch base with straw to stop soil splash onto lower leaves',
      'Supplement calcium nitrate during rapid fruit expansion if soil pH dips',
    ],
  },
  {
    id: 'winter-wheat',
    name: 'Winter Wheat',
    species: 'Triticum aestivum',
    category: 'Cereal & Grain',
    imageUrl: '/src/assets/images/library_wheat_crop_1797580086415.jpg',
    idealPh: '6.0 – 7.0',
    sunlight: 'Full Sun',
    waterNeeds: '350 – 500 mm seasonal total',
    growthCycleDays: '210 – 240 days (overwintering)',
    soilPreference: 'Medium-textured clay loam with strong water retention',
    temperatureRange: '12°C – 24°C active growth',
    nutrientProfile: 'Split nitrogen application at tillering and stem elongation',
    overview:
      'Cool-season staple cereal requiring vernalization. Timely top-dress nitrogen and flag-leaf rust scouting safeguard grain protein and kernel fill.',
    careHighlights: [
      'Scout flag leaves weekly after jointing for stripe or leaf rust pustules',
      'Avoid excessive autumn nitrogen that encourages lush, winter-vulnerable growth',
      'Time harvest at 13.5%–14.5% grain moisture to minimize shatter loss',
    ],
  },
  {
    id: 'sweet-maize',
    name: 'Sweet Corn Maize',
    species: 'Zea mays',
    category: 'Cereal & Grain',
    imageUrl: '/src/assets/images/library_maize_crop_1797580085665.jpg',
    idealPh: '5.8 – 7.0',
    sunlight: 'Full Sun (8+ hrs/day)',
    waterNeeds: '40 – 55 mm / week at tasseling',
    growthCycleDays: '65 – 90 days',
    soilPreference: 'Fertile, well-aerated silt loam warmed above 15°C',
    temperatureRange: '20°C – 32°C',
    nutrientProfile: 'High nitrogen demand at V6 knee-high stage; zinc-responsive',
    overview:
      'Fast-growing C4 cereal crop where moisture stress during pollination and silking directly reduces ear kernel fill.',
    careHighlights: [
      'Plant in multi-row blocks rather than single lines to improve wind pollination',
      'Side-dress nitrogen at V6 growth stage before canopy closure',
      'Monitor whorl leaves for fall armyworm and Northern corn leaf blight lesions',
    ],
  },
  {
    id: 'irrigated-rice',
    name: 'Irrigated Paddy Rice',
    species: 'Oryza sativa',
    category: 'Cereal & Grain',
    imageUrl: '/src/assets/images/library_rice_paddy_1797580087223.jpg',
    idealPh: '5.5 – 6.5',
    sunlight: 'Full Sun',
    waterNeeds: 'Alternate Wetting & Drying (AWD)',
    growthCycleDays: '105 – 130 days',
    soilPreference: 'Impermeable clay or silty clay loam paddies',
    temperatureRange: '22°C – 34°C',
    nutrientProfile: 'Basal P & K plus split ammonium-nitrogen and silicon',
    overview:
      'Terraced and lowland staple grain. Adopting Alternate Wetting and Drying cuts water usage up to 30% while strengthening root anchorage.',
    careHighlights: [
      'Maintain shallow 2–5 cm water depth during vegetative tillering',
      'Drain paddy 10–14 days prior to harvest for uniform ripening',
      'Keep field bunds weed-free to reduce rice blast spore reservoirs',
    ],
  },
  {
    id: 'bell-pepper',
    name: 'Sweet Bell Pepper',
    species: 'Capsicum annuum',
    category: 'Vegetable',
    idealPh: '6.0 – 6.8',
    sunlight: 'Full Sun (6–8 hrs/day)',
    waterNeeds: '25 – 35 mm / week steady moisture',
    growthCycleDays: '65 – 85 days from transplant',
    soilPreference: 'Warm, loose loam enriched with aged compost',
    temperatureRange: '21°C – 29°C',
    nutrientProfile: 'Balanced 5-10-10 blend; avoid excess nitrogen during fruiting',
    overview:
      'Warm-season fruiting crop prone to sunscald and bacterial leaf spot when overhead watered in humid climates.',
    careHighlights: [
      'Provide afternoon shade cloth if temperatures exceed 34°C',
      'Stake heavy fruit-bearing branches to prevent stem snapping',
      'Rotate away from tomatoes and eggplants for at least 3 seasons',
    ],
  },
  {
    id: 'soybean',
    name: 'Field Soybean',
    species: 'Glycine max',
    category: 'Legume',
    idealPh: '6.2 – 7.0',
    sunlight: 'Full Sun',
    waterNeeds: '30 – 45 mm / week during pod fill',
    growthCycleDays: '95 – 120 days',
    soilPreference: 'Well-drained loam with Bradyrhizobium japonicum inoculant',
    temperatureRange: '20°C – 30°C',
    nutrientProfile: 'Fixes atmospheric N; prioritize phosphorus, potassium, and sulfur',
    overview:
      'Nitrogen-fixing rotation powerhouse that breaks cereal pest cycles while delivering high-protein oilseed yields.',
    careHighlights: [
      'Inoculate seed before planting on fields without recent soybean history',
      'Protect R3–R5 pod-development stages from moisture stress',
      'Check leaf undersides early for soybean rust and spider mites',
    ],
  },
  {
    id: 'arabica-coffee',
    name: 'Highland Arabica Coffee',
    species: 'Coffea arabica',
    category: 'Specialty Crop',
    idealPh: '5.5 – 6.2',
    sunlight: 'Filtered Canopy Shade (30–40%)',
    waterNeeds: '1,500 – 2,000 mm evenly distributed',
    growthCycleDays: 'Perennial (9 months cherry maturation)',
    soilPreference: 'Deep, porous volcanic loam rich in humus',
    temperatureRange: '16°C – 24°C',
    nutrientProfile: 'High potassium during cherry expansion, boron & zinc micronutrients',
    overview:
      'Shade-adapted agroforestry perennial sensitive to coffee leaf rust under prolonged warm humidity.',
    careHighlights: [
      'Prune vertical suckers after harvest to maintain an open canopy',
      'Interplant nitrogen-fixing shade trees to moderate microclimate heat',
      'Clear fallen infected leaves promptly to suppress Hemileia vastatrix spores',
    ],
  },
  {
    id: 'chickpea',
    name: 'Desi & Kabuli Chickpea',
    species: 'Cicer arietinum',
    category: 'Legume',
    idealPh: '6.0 – 7.5',
    sunlight: 'Full Sun',
    waterNeeds: 'Low–Moderate (200 – 350 mm)',
    growthCycleDays: '95 – 110 days',
    soilPreference: 'Well-drained sandy loam; intolerant of waterlogging',
    temperatureRange: '15°C – 28°C',
    nutrientProfile: 'Low starter N, adequate phosphorus and molybdenum',
    overview:
      'Drought-tolerant cool-season pulse crop ideal for dryland rotations and soil organic nitrogen replenishment.',
    careHighlights: [
      'Avoid poorly drained low spots to prevent Ascochyta blight and root rot',
      'Ensure clean seedbed to reduce early weed competition',
      'Harvest when 85% of pods turn straw-yellow and rattle',
    ],
  },
];

export const DISEASE_LIBRARY: DiseaseInfo[] = [
  {
    id: 'early-blight',
    name: 'Early Blight (Alternaria solani)',
    pathogenType: 'Fungal',
    severity: 'Moderate',
    affectedCrops: ['Tomato', 'Potato', 'Eggplant'],
    symptoms: [
      'Dark brown circular lesions with concentric target-ring patterns on older lower leaves',
      'Surrounding yellow chlorotic halo expanding as lesions merge',
      'Premature defoliation exposing developing fruit to sunscald',
    ],
    favorableConditions: 'Warm temperatures (24°C–29°C) paired with alternating wet/dry humidity cycles.',
    treatment: [
      'Remove and dispose of heavily spotted lower leaves (do not compost)',
      'Apply approved copper octanoate or Bacillus subtilis bio-fungicide early',
      'Switch immediately from overhead sprinklers to morning drip irrigation',
    ],
    prevention: [
      'Maintain 3-year non-solanaceous crop rotation',
      'Apply 5–8 cm organic straw mulch to block soil-borne spores',
      'Space plants generously to accelerate morning dew evaporation',
    ],
  },
  {
    id: 'late-blight',
    name: 'Late Blight (Phytophthora infestans)',
    pathogenType: 'Oomycete',
    severity: 'High',
    affectedCrops: ['Tomato', 'Potato'],
    symptoms: [
      'Irregular water-soaked pale green to dark brown blotches on leaves and stems',
      'White downy sporulation ring visible on leaf undersides in humid mornings',
      'Rapid collapse of foliage and firm dark lesions on fruit or tubers',
    ],
    favorableConditions: 'Cool, wet, overcast weather (10°C–21°C) with >90% relative humidity.',
    treatment: [
      'Isolate and bag severely infected plants immediately to halt airborne sporangia spread',
      'Apply targeted protectant fungicides prior to forecast rain events',
      'Inspect neighboring rows daily for 10 days following detection',
    ],
    prevention: [
      'Plant certified disease-free seed tubers and resistant cultivars',
      'Eliminate volunteer potato/tomato plants before spring planting',
      'Avoid evening irrigation that keeps foliage wet overnight',
    ],
  },
  {
    id: 'powdery-mildew',
    name: 'Powdery Mildew',
    pathogenType: 'Fungal',
    severity: 'Moderate',
    affectedCrops: ['Squash', 'Cucumber', 'Wheat', 'Grapes', 'Peas'],
    symptoms: [
      'Talc-like white to gray powdery patches on upper and lower leaf surfaces',
      'Leaf curling, distortion, and reduced photosynthetic vigor',
      'Premature leaf yellowing and stunted fruit sugar development',
    ],
    favorableConditions: 'Warm dry days (20°C–27°C) with high humidity in shaded dense canopies.',
    treatment: [
      'Apply potassium bicarbonate, horticultural sulfur, or neem oil spray thoroughly',
      'Prune crowded interior shoots to restore sunlight penetration',
      'Avoid high-nitrogen foliar feeds during active outbreaks',
    ],
    prevention: [
      'Select powdery-mildew-tolerant hybrids when available',
      'Orient crop rows parallel to prevailing winds',
      'Monitor shaded lower canopies weekly starting at mid-season',
    ],
  },
  {
    id: 'northern-corn-blight',
    name: 'Northern Corn Leaf Blight',
    pathogenType: 'Fungal',
    severity: 'Moderate',
    affectedCrops: ['Sweet Corn', 'Field Maize', 'Sorghum'],
    symptoms: [
      'Long, elliptical, cigar-shaped gray-green to tan lesions (3–15 cm)',
      'Lesions begin on lower leaves and progress upward toward ear leaves',
      'Dark smoky spore dust visible inside mature lesions during damp weather',
    ],
    favorableConditions: 'Moderate temperatures (18°C–27°C) with prolonged leaf wetness or heavy dew.',
    treatment: [
      'Evaluate ear-leaf threat prior to silking; consider targeted fungicide if upper canopy is at risk',
      'Optimize potassium nutrition to reinforce leaf epidermal strength',
    ],
    prevention: [
      'Plant hybrids carrying Ht resistance genes',
      'Incorporate or rotate away from infected corn residue after harvest',
      'Rotate maize with soybeans or cover crops',
    ],
  },
  {
    id: 'bacterial-leaf-spot',
    name: 'Bacterial Leaf Spot (Xanthomonas)',
    pathogenType: 'Bacterial',
    severity: 'Moderate',
    affectedCrops: ['Bell Pepper', 'Chili Pepper', 'Tomato'],
    symptoms: [
      'Small water-soaked circular spots turning dark brown to black with greasy margins',
      'Shot-hole tearing as necrotic centers dry out and fall away',
      'Raised scab-like corky blisters on fruit surfaces',
    ],
    favorableConditions: 'Warm rainstorms, wind-driven splash, and working fields while foliage is wet.',
    treatment: [
      'Halt field cultivation and pruning whenever leaves are wet to stop mechanical spread',
      'Apply fixed copper plus mancozeb or biological bactericide if local extension permits',
      'Sanitize pruning shears with 70% isopropyl alcohol between rows',
    ],
    prevention: [
      'Use hot-water-treated or certified pathogen-free seed',
      'Employ drip irrigation exclusively rather than overhead sprinklers',
      'Remove crop debris promptly at season end',
    ],
  },
  {
    id: 'rice-blast',
    name: 'Rice Blast (Magnaporthe oryzae)',
    pathogenType: 'Fungal',
    severity: 'High',
    affectedCrops: ['Irrigated Rice', 'Upland Rice'],
    symptoms: [
      'Spindle- or diamond-shaped lesions with whitish-gray centers and dark brown borders',
      'Collar rot at leaf junctions and darkened neck nodes causing sterile white panicles',
    ],
    favorableConditions: 'High humidity, frequent drizzle, cool nights, and excessive nitrogen fertilization.',
    treatment: [
      'Reduce standing water stress and pause nitrogen top-dressing immediately',
      'Apply recommended systemic blast control at booting/heading if neck blast threatens',
    ],
    prevention: [
      'Balance nitrogen with adequate potassium and silicon amendments',
      'Avoid overly dense seeding rates that trap canopy humidity',
      'Use multi-gene resistant rice varieties suited to your watershed',
    ],
  },
];

export const CARE_GUIDES: CareGuideItem[] = [
  {
    id: 'soil-ph-balance',
    title: 'Soil pH & Nutrient Availability Calibration',
    discipline: 'Soil Science',
    readTime: '4 min guide',
    summary:
      'Most field crops absorb macro- and micronutrients efficiently only inside a 6.0–6.8 pH window. Outside that band, applied fertilizer locks up in soil chemistry.',
    targetMetrics: 'Target pH: 6.0–6.8 · Organic Matter: ≥ 3.5%',
    steps: [
      'Collect 10–15 soil cores at 15 cm root depth across uniform field zones before planting.',
      'Apply agricultural dolomitic lime in autumn if pH falls below 5.8, or elemental sulfur if alkaline above 7.4.',
      'Incorporate finished compost (10–15 tons/ha) to buffer pH swings and raise cation exchange capacity.',
      'Split nitrogen side-dressings to match active vegetative uptake rather than single heavy broadcasts.',
    ],
  },
  {
    id: 'drip-fertigation',
    title: 'Precision Drip Irrigation & Moisture Scheduling',
    discipline: 'Water Management',
    readTime: '5 min guide',
    summary:
      'Delivering water directly to the root zone slashes evaporative losses and eliminates wet-leaf conditions that trigger fungal spore germination.',
    targetMetrics: 'Water Savings: 35–48% · Morning Window: 05:00–09:00',
    steps: [
      'Schedule irrigation runs between 05:00 and 09:00 so any incidental surface moisture dries rapidly.',
      'Check root-zone moisture at 15 cm depth using a tensiometer or squeeze test before starting a cycle.',
      'Flush drip manifolds monthly to prevent mineral and biofilm emitter clogging.',
      'Pair soluble nutrients through venturi injectors during peak flowering and fruit fill.',
    ],
  },
  {
    id: 'ipm-scouting',
    title: 'Integrated Pest Management (IPM) Field Scouting',
    discipline: 'Crop Protection',
    readTime: '4 min guide',
    summary:
      'Early visual scouting combined with beneficial insect habitats keeps pest populations below economic damage thresholds without broad-spectrum sprays.',
    targetMetrics: 'Scouting Cadence: Every 5–7 days · Action Threshold Based',
    steps: [
      'Walk fields in a W-pattern inspecting upper leaves, undersides, stems, and soil collar.',
      'Use yellow sticky cards near greenhouse vents and field borders to track whiteflies and aphids early.',
      'Preserve hedgerow flowering strips (alyssum, dill, marigold) for ladybugs and parasitic wasps.',
      'Apply targeted biologicals (Bt, neem, copper) only after verifying threshold pressure.',
    ],
  },
  {
    id: 'canopy-airflow',
    title: 'Canopy Pruning, Mulching & Sanitation',
    discipline: 'Disease Prevention',
    readTime: '3 min guide',
    summary:
      'Microclimate control inside the plant canopy is the lowest-cost defense against blight, mildew, and bacterial splash.',
    targetMetrics: 'Lower Clearance: 25–30 cm · Mulch Depth: 5–8 cm',
    steps: [
      'Strip senescent or soil-touching lower leaves once plants establish 5+ true leaf sets.',
      'Lay clean straw or woven landscape fabric before summer convective rainstorms begin.',
      'Sanitize blades between suspected symptomatic plants using 70% alcohol.',
      'Remove heavily infected residues out of the field rather than tilling spores back into soil.',
    ],
  },
];

export const FARMING_TIPS: FarmingTip[] = [
  {
    id: 'tip-morning-water',
    title: 'Shift Irrigation to Pre-Dawn & Early Morning Windows',
    category: 'Irrigation',
    impactMetric: '-32% evaporative loss & lower foliar blight risk',
    description:
      'Watering at midday wastes moisture to evaporation while evening watering leaves foliage damp overnight—prime conditions for fungal spores.',
    actionChecklist: [
      'Program drip timers between 05:00 and 08:30 local time',
      'Inspect emitters weekly for pressure uniformity',
    ],
  },
  {
    id: 'tip-cover-crops',
    title: 'Inter-Season Legume & Rye Cover Cropping',
    category: 'Soil Health',
    impactMetric: '+18–25% water infiltration over 2 seasons',
    description:
      'Bare winter soil loses topsoil to wind and rain crusting. Living roots feed mycorrhizal fungi and capture residual nitrates.',
    actionChecklist: [
      'Seed crimson clover or winter rye within 14 days of harvest',
      'Terminate 2–3 weeks before spring cash-crop transplanting',
    ],
  },
  {
    id: 'tip-yellow-trap',
    title: 'Deploy Early-Warning Traps & Border Trap Crops',
    category: 'Pest Control',
    impactMetric: 'Detects vector pests 7–10 days earlier',
    description:
      'Trap crops such as nasturtium or mustard attract flea beetles and aphids away from main cash rows while signaling optimal intervention timing.',
    actionChecklist: [
      'Position sticky traps at canopy height along windward edges',
      'Log weekly insect counts before choosing any spray',
    ],
  },
  {
    id: 'tip-frost-mulch',
    title: 'Microclimate Buffering for Heatwaves & Cold Snaps',
    category: 'Climate Resilience',
    impactMetric: '3°C–5°C root-zone temperature stabilization',
    description:
      'Sudden weather swings stress roots and cause blossom drop. Organic mulch and 30% shade netting stabilize root and flower temperatures.',
    actionChecklist: [
      'Moisten soil prior to expected radiation frosts (wet soil holds more heat)',
      'Keep breathable row covers ready for sudden cold fronts',
    ],
  },
];
