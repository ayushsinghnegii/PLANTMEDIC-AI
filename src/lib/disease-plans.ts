/**
 * Disease Treatment Metadata
 * =====================================================================
 * Structured treatment plans + medicine metadata per disease.
 * Used by:
 *   - /api/treatment-plan (returns disease-specific timeline + medicines)
 *   - TreatmentTimeline component (dynamic cards)
 *   - MedicineComparator component (organic vs chemical cards)
 *
 * Each disease entry contains:
 *   - timeline: ordered list of treatment steps (day-relative)
 *   - medicines: organic + chemical options with full metadata
 *
 * The "default" entry is used when no specific disease matches.
 */

export type MedicineType = "organic" | "chemical";
export type SafetyLevel = "Safe" | "Moderate" | "Caution" | "High Caution";
export type TimeOfDay = "Morning" | "Evening" | "Either";

export interface Medicine {
  name: string;
  type: MedicineType;
  effectiveness: number;        // 0..100 (mapped to stars)
  recoveryDays: number;
  costEstimate: string;         // e.g. "₹120 / litre"
  dosage: string;
  repeatInterval: string;       // e.g. "Every 7 days"
  bestTime: TimeOfDay;
  safety: SafetyLevel;
  advantages: string[];
  disadvantages: string[];
  suitableWeather: string[];
  unsuitableWeather: string[];
  sideEffects: string[];
  availability: string;
  aiRecommended?: boolean;      // highlight badge
}

export interface TimelineStep {
  day: number;                  // 0 = today, 1 = day 1, etc.
  dayLabel: string;             // "Today", "Day 1", "Day 3"...
  title: string;
  description: string;
  medicine?: string;
  dosage?: string;
  bestTime?: TimeOfDay;
  safety?: string;
  expectedResult: string;
}

export interface DiseasePlan {
  /** Match key — lowercased substring of diseaseName */
  matchKeys: string[];
  timeline: TimelineStep[];
  medicines: Medicine[];
  recoveryDays: number;
}

// =====================================================================
// Disease-specific plans
// =====================================================================

const EARLY_BLIGHT: DiseasePlan = {
  matchKeys: ["early blight", "alternaria"],
  recoveryDays: 14,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Infected Leaves",
      description:
        "Prune and destroy all leaves showing concentric ring lesions. Do not compost — burn or bag securely to prevent spore spread.",
      expectedResult: "Reduced spore load by ~40%, slowing the outbreak.",
    },
    {
      day: 1,
      dayLabel: "Day 1",
      title: "Spray Neem Oil",
      description:
        "Apply a 0.5% neem oil emulsion to both leaf surfaces. Neem disrupts fungal cell membranes and deters spore germination.",
      medicine: "Neem Oil",
      dosage: "5 ml per litre of water + 1 drop dish soap (wetter)",
      bestTime: "Morning",
      safety: "Wear gloves; avoid spray on beneficial pollinators.",
      expectedResult: "Coats leaves with antifungal azadirachtin layer.",
    },
    {
      day: 3,
      dayLabel: "Day 3",
      title: "Inspect New Leaves",
      description:
        "Check the newest growth for fresh lesions. Early blight spreads upward — flag any new ring patterns with dark centres.",
      expectedResult: "Confirm whether outbreak is stabilising or advancing.",
    },
    {
      day: 5,
      dayLabel: "Day 5",
      title: "Apply Mancozeb",
      description:
        "If new lesions appeared, switch to Mancozeb contact fungicide. Cover both leaf surfaces thoroughly.",
      medicine: "Mancozeb 75% WP",
      dosage: "2.5 g per litre of water",
      bestTime: "Morning",
      safety: "Wear mask + gloves. Do not spray within 7 days of harvest.",
      expectedResult: "Halts spore germination on contact for 5-7 days.",
    },
    {
      day: 10,
      dayLabel: "Day 10",
      title: "Re-scan Plant",
      description:
        "Use PlantMedic to re-scan a leaf. The AI will compare lesion count and severity against the original photo.",
      expectedResult: "Quantitative progress check — recovery confirmed or further action needed.",
    },
    {
      day: 14,
      dayLabel: "Day 14",
      title: "Recovery Expected",
      description:
        "If the protocol was followed, new growth should be lesion-free. Resume a preventive copper spray every 14 days.",
      expectedResult: "Plant recovers; preventive care routine established.",
    },
  ],
  medicines: [
    {
      name: "Neem Oil",
      type: "organic",
      effectiveness: 68,
      recoveryDays: 12,
      costEstimate: "₹250 / litre",
      dosage: "5 ml per litre water",
      repeatInterval: "Every 7 days",
      bestTime: "Morning",
      safety: "Safe",
      advantages: [
        "Organic — no harvest withdrawal",
        "Safe for bees and pollinators once dry",
        "Also controls aphids and mites",
      ],
      disadvantages: [
        "Slower than chemical fungicides",
        "Can burn leaves in direct sun",
      ],
      suitableWeather: ["Cloudy", "Calm wind", "Morning humidity"],
      unsuitableWeather: ["Heavy rain", "Extreme heat", "Strong wind"],
      sideEffects: ["Mild leaf phytotoxicity if applied in full sun"],
      availability: "Widely available — nurseries, online",
    },
    {
      name: "Copper Oxychloride",
      type: "chemical",
      effectiveness: 82,
      recoveryDays: 9,
      costEstimate: "₹180 / 250 g",
      dosage: "3 g per litre water",
      repeatInterval: "Every 10 days",
      bestTime: "Evening",
      safety: "Moderate",
      advantages: [
        "Broad-spectrum fungicide",
        "Effective against bacterial spot too",
        "Affordable",
      ],
      disadvantages: [
        "Copper accumulates in soil",
        "Toxic to fish — do not spray near water",
      ],
      suitableWeather: ["Dry 24h window", "Calm wind"],
      unsuitableWeather: ["Rain expected within 6h", "High humidity"],
      sideEffects: ["Soil copper build-up over years"],
      availability: "All agri-supply stores",
    },
    {
      name: "Mancozeb 75% WP",
      type: "chemical",
      effectiveness: 91,
      recoveryDays: 5,
      costEstimate: "₹220 / 500 g",
      dosage: "2.5 g per litre water",
      repeatInterval: "Every 7 days (max 4 sprays)",
      bestTime: "Morning",
      safety: "Caution",
      advantages: [
        "Highest effectiveness for early blight",
        "Fast visible recovery (3-5 days)",
        "Prevents spore germination on contact",
      ],
      disadvantages: [
        "7-day pre-harvest interval",
        "Requires PPE (mask, gloves)",
        "Resistance risk if overused",
      ],
      suitableWeather: ["Dry 4h window", "Calm wind", "Morning temp <28°C"],
      unsuitableWeather: ["Rain within 4h", "Extreme heat", "Wind >10 kph"],
      sideEffects: ["Mild skin irritation", "Eye irritation if sprayed"],
      availability: "All agri-supply stores",
      aiRecommended: true,
    },
  ],
};

const POWDERY_MILDEW: DiseasePlan = {
  matchKeys: ["powdery mildew"],
  recoveryDays: 14,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Infected Leaves",
      description:
        "Prune leaves with white powdery patches. Powdery mildew spreads quickly in still, humid air — improve plant spacing for airflow.",
      expectedResult: "Removes 50% of active spores; slows colony growth.",
    },
    {
      day: 2,
      dayLabel: "Day 2",
      title: "Sulfur Spray",
      description:
        "Apply wettable sulfur at sunset. Sulfur volatilises overnight and disrupts fungal respiration. Avoid sulfur on cucurbits above 32°C.",
      medicine: "Wettable Sulfur 80% WP",
      dosage: "3 g per litre of water",
      bestTime: "Evening",
      safety: "Wear mask. Do not mix with horticultural oils.",
      expectedResult: "Kills surface mycelium within 48 hours.",
    },
    {
      day: 5,
      dayLabel: "Day 5",
      title: "Avoid Overhead Watering",
      description:
        "Switch to drip or soil-level irrigation. Powdery mildew thrives on leaf wetness. Water in the morning so any splash dries by midday.",
      expectedResult: "Reduces leaf wetness humidity below 70%.",
    },
    {
      day: 8,
      dayLabel: "Day 8",
      title: "Inspect Fungus Spread",
      description:
        "Check the underside of upper leaves for new white colonies. Powdery mildew climbs rapidly — early detection of new colonies is critical.",
      expectedResult: "Identify whether a second sulfur spray is required.",
    },
    {
      day: 14,
      dayLabel: "Day 14",
      title: "Recovery",
      description:
        "New growth should be clean. Apply a preventive potassium bicarbonate spray weekly to maintain a hostile leaf surface.",
      expectedResult: "Plant recovers; future outbreaks suppressed.",
    },
  ],
  medicines: [
    {
      name: "Potassium Bicarbonate",
      type: "organic",
      effectiveness: 74,
      recoveryDays: 11,
      costEstimate: "₹320 / 500 g",
      dosage: "5 g per litre water",
      repeatInterval: "Every 7-10 days",
      bestTime: "Morning",
      safety: "Safe",
      advantages: [
        "Organic — approved for organic certification",
        "Kills spores on contact by pH shift",
        "Safe for pollinators",
      ],
      disadvantages: [
        "Slightly slower than sulfur",
        "Requires thorough leaf coverage",
      ],
      suitableWeather: ["Dry 4h window", "Calm wind"],
      unsuitableWeather: ["Rain within 4h"],
      sideEffects: ["Mild leaf edge burn if over-concentrated"],
      availability: "Organic agri-supply, online",
    },
    {
      name: "Wettable Sulfur 80% WP",
      type: "chemical",
      effectiveness: 89,
      recoveryDays: 7,
      costEstimate: "₹160 / 500 g",
      dosage: "3 g per litre water",
      repeatInterval: "Every 7 days (max 3 sprays)",
      bestTime: "Evening",
      safety: "Caution",
      advantages: [
        "Highly effective on powdery mildew",
        "Low cost per spray",
        "Also controls mites",
      ],
      disadvantages: [
        "Phytotoxic above 32°C",
        "Sulfur smell",
        "Cannot mix with oils",
      ],
      suitableWeather: ["Evening temp <30°C", "Dry overnight"],
      unsuitableWeather: ["Hot days >32°C", "Rain within 6h"],
      sideEffects: ["Leaf burn if sprayed in heat"],
      availability: "All agri-supply stores",
      aiRecommended: true,
    },
    {
      name: "Myclobutanil",
      type: "chemical",
      effectiveness: 93,
      recoveryDays: 5,
      costEstimate: "₹380 / 250 ml",
      dosage: "1 ml per litre water",
      repeatInterval: "Every 10-14 days",
      bestTime: "Morning",
      safety: "Caution",
      advantages: [
        "Systemic — moves into leaf tissue",
        "Highest effectiveness rating",
        "Longer spray interval",
      ],
      disadvantages: [
        "Resistance risk if used alone",
        "Higher cost",
        "14-day pre-harvest interval",
      ],
      suitableWeather: ["Dry 6h window", "Calm wind"],
      unsuitableWeather: ["Rain within 6h", "Extreme heat"],
      sideEffects: ["Mild skin irritation"],
      availability: "Specialty agri-supply",
    },
  ],
};

const LATE_BLIGHT: DiseasePlan = {
  matchKeys: ["late blight", "phytophthora"],
  recoveryDays: 21,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Infected Plants",
      description:
        "Late blight is explosive — destroy all infected plant material. In severe cases, remove entire plants. Do NOT compost.",
      expectedResult: "Removes the primary inoculum source.",
    },
    {
      day: 1,
      dayLabel: "Day 1",
      title: "Apply Copper-Based Fungicide",
      description:
        "Spray copper oxychloride preventatively on remaining plants. Late blight spores spread via water — protect uninfected tissue.",
      medicine: "Copper Oxychloride 50% WP",
      dosage: "3 g per litre of water",
      bestTime: "Morning",
      safety: "Wear mask + gloves. Toxic to fish.",
      expectedResult: "Creates protective copper barrier on leaf surface.",
    },
    {
      day: 4,
      dayLabel: "Day 4",
      title: "Apply Cymoxanil + Mancozeb",
      description:
        "If rain is forecast, switch to a systemic + contact combo. Cymoxanil penetrates leaf tissue; Mancozeb protects the surface.",
      medicine: "Cymoxanil 8% + Mancozeb 64% WP",
      dosage: "2 g per litre of water",
      bestTime: "Morning",
      safety: "Full PPE required. 7-day pre-harvest interval.",
      expectedResult: "Rain-fast protection for 5-7 days.",
    },
    {
      day: 7,
      dayLabel: "Day 7",
      title: "Inspect for Lesion Spread",
      description:
        "Late blight lesions are water-soaked with white spore rings on the underside. Check stems — late blight can girdle and kill in 48h.",
      expectedResult: "Detect any breakthrough infections early.",
    },
    {
      day: 14,
      dayLabel: "Day 14",
      title: "Second Preventive Spray",
      description:
        "Re-apply copper fungicide. Late blight pressure remains high for 2-3 weeks after initial outbreak.",
      medicine: "Copper Oxychloride 50% WP",
      dosage: "3 g per litre of water",
      bestTime: "Morning",
      safety: "Wear mask + gloves.",
      expectedResult: "Maintains protective copper barrier.",
    },
    {
      day: 21,
      dayLabel: "Day 21",
      title: "Recovery Expected",
      description:
        "If no new lesions for 7 days, the outbreak is contained. Resume monitoring — late blight can return in wet weather.",
      expectedResult: "Plant stabilised. Monitor weekly during wet seasons.",
    },
  ],
  medicines: [
    {
      name: "Copper Oxychloride 50% WP",
      type: "chemical",
      effectiveness: 78,
      recoveryDays: 12,
      costEstimate: "₹180 / 250 g",
      dosage: "3 g per litre water",
      repeatInterval: "Every 7 days",
      bestTime: "Morning",
      safety: "Moderate",
      advantages: [
        "Preventative contact fungicide",
        "Affordable and widely available",
        "Some bacterial suppression",
      ],
      disadvantages: [
        "Does not cure existing infection",
        "Copper accumulates in soil",
        "Toxic to aquatic life",
      ],
      suitableWeather: ["Dry 6h window", "Calm wind"],
      unsuitableWeather: ["Rain within 6h", "High humidity"],
      sideEffects: ["Soil copper build-up over years"],
      availability: "All agri-supply stores",
      aiRecommended: true,
    },
    {
      name: "Cymoxanil + Mancozeb",
      type: "chemical",
      effectiveness: 90,
      recoveryDays: 8,
      costEstimate: "₹420 / 250 g",
      dosage: "2 g per litre water",
      repeatInterval: "Every 7 days (max 4 sprays)",
      bestTime: "Morning",
      safety: "Caution",
      advantages: [
        "Systemic + contact dual action",
        "Rain-fast within 2 hours",
        "Curative on early infections",
      ],
      disadvantages: [
        "Higher cost",
        "Resistance risk — rotate mode of action",
        "7-day pre-harvest interval",
      ],
      suitableWeather: ["Dry 2h window then rain-safe", "Calm wind"],
      unsuitableWeather: ["Wind >12 kph"],
      sideEffects: ["Skin/eye irritation"],
      availability: "Specialty agri-supply",
    },
    {
      name: "Bacillus subtilis",
      type: "organic",
      effectiveness: 64,
      recoveryDays: 16,
      costEstimate: "₹540 / 250 g",
      dosage: "5 g per litre water",
      repeatInterval: "Every 5-7 days",
      bestTime: "Evening",
      safety: "Safe",
      advantages: [
        "Biological — zero pre-harvest interval",
        "Colonises leaf surface, outcompetes pathogen",
        "Safe for pollinators",
      ],
      disadvantages: [
        "Slower than chemicals",
        "Less effective in active outbreaks",
        "Requires frequent re-application",
      ],
      suitableWeather: ["Evening humidity", "Calm wind"],
      unsuitableWeather: ["UV-heavy midday", "Rain within 4h"],
      sideEffects: ["None reported"],
      availability: "Organic agri-supply, online",
    },
  ],
};

const LEAF_SPOT: DiseasePlan = {
  matchKeys: ["leaf spot", "septoria", "cercospora"],
  recoveryDays: 12,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Infected Lower Leaves",
      description:
        "Leaf spot starts on the lowest leaves and splashes upward. Remove all leaves with dark circular spots, especially those within 30cm of soil.",
      expectedResult: "Removes the splash-inoculum source.",
    },
    {
      day: 1,
      dayLabel: "Day 1",
      title: "Mulch Around Base",
      description:
        "Apply a 5cm straw or dried-leaf mulch. This blocks rain splash — the primary vector for leaf spot fungi.",
      expectedResult: "Reduces splash dispersal by ~70%.",
    },
    {
      day: 3,
      dayLabel: "Day 3",
      title: "Spray Copper Fungicide",
      description:
        "Apply copper oxychloride to the lower 60% of the plant. Focus on leaf undersides where spores germinate.",
      medicine: "Copper Oxychloride 50% WP",
      dosage: "3 g per litre of water",
      bestTime: "Morning",
      safety: "Wear gloves. Avoid fish ponds.",
      expectedResult: "Kills germinating spores on contact.",
    },
    {
      day: 7,
      dayLabel: "Day 7",
      title: "Inspect for New Spots",
      description:
        "Look for new circular lesions with darker borders. If spread has stopped, no further spray needed. If active, repeat copper in 10 days.",
      expectedResult: "Decision point — repeat spray or hold off.",
    },
    {
      day: 12,
      dayLabel: "Day 12",
      title: "Recovery Expected",
      description:
        "New growth should be spot-free. Maintain mulch and avoid overhead watering for the rest of the season.",
      expectedResult: "Outbreak contained; plant resumes healthy growth.",
    },
  ],
  medicines: [
    {
      name: "Neem Oil",
      type: "organic",
      effectiveness: 62,
      recoveryDays: 14,
      costEstimate: "₹250 / litre",
      dosage: "5 ml per litre water",
      repeatInterval: "Every 7 days",
      bestTime: "Morning",
      safety: "Safe",
      advantages: [
        "Organic, no withdrawal",
        "Dual antifungal + insecticidal",
      ],
      disadvantages: ["Slower than copper", "Phytotoxic in heat"],
      suitableWeather: ["Cloudy", "Calm wind"],
      unsuitableWeather: ["Heat >30°C", "Rain within 4h"],
      sideEffects: ["Mild leaf burn if over-concentrated"],
      availability: "Widely available",
    },
    {
      name: "Copper Oxychloride 50% WP",
      type: "chemical",
      effectiveness: 85,
      recoveryDays: 8,
      costEstimate: "₹180 / 250 g",
      dosage: "3 g per litre water",
      repeatInterval: "Every 10 days",
      bestTime: "Morning",
      safety: "Moderate",
      advantages: [
        "Effective on leaf spot",
        "Affordable",
        "Bacterial suppression bonus",
      ],
      disadvantages: ["Soil accumulation", "Toxic to fish"],
      suitableWeather: ["Dry 6h window"],
      unsuitableWeather: ["Rain within 6h"],
      sideEffects: ["Soil copper build-up"],
      availability: "All agri-supply stores",
      aiRecommended: true,
    },
    {
      name: "Chlorothalonil",
      type: "chemical",
      effectiveness: 88,
      recoveryDays: 6,
      costEstimate: "₹290 / 250 g",
      dosage: "2 g per litre water",
      repeatInterval: "Every 7-10 days (max 4 sprays)",
      bestTime: "Morning",
      safety: "Caution",
      advantages: [
        "Broad-spectrum contact",
        "Low resistance risk",
        "Effective on multiple leaf spot fungi",
      ],
      disadvantages: [
        "7-day pre-harvest interval",
        "Requires PPE",
        "Toxic to aquatic invertebrates",
      ],
      suitableWeather: ["Dry 4h window"],
      unsuitableWeather: ["Rain within 4h", "Heat >32°C"],
      sideEffects: ["Skin/eye irritation"],
      availability: "All agri-supply stores",
    },
  ],
};

const RUST: DiseasePlan = {
  matchKeys: ["rust"],
  recoveryDays: 14,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Infected Leaves",
      description:
        "Rust pustules release thousands of orange spores. Carefully bag and remove infected leaves — do not shake them.",
      expectedResult: "Drastically reduces airborne spore load.",
    },
    {
      day: 1,
      dayLabel: "Day 1",
      title: "Apply Sulfur Fungicide",
      description:
        "Wettable sulfur inhibits rust spore germination. Apply in the evening to avoid phytotoxicity in hot weather.",
      medicine: "Wettable Sulfur 80% WP",
      dosage: "4 g per litre of water",
      bestTime: "Evening",
      safety: "Wear mask. Avoid mixing with oils.",
      expectedResult: "Inhibits spore germination for 5-7 days.",
    },
    {
      day: 4,
      dayLabel: "Day 4",
      title: "Improve Air Circulation",
      description:
        "Thin dense growth and stake sprawling branches. Rust thrives in still, humid microclimates. Aim for leaves to dry within 2 hours of dew.",
      expectedResult: "Reduces humidity pockets where rust germinates.",
    },
    {
      day: 7,
      dayLabel: "Day 7",
      title: "Apply Triazole Fungicide",
      description:
        "If new pustules appeared, switch to a systemic triazole. Triazoles block ergosterol synthesis in the fungal cell wall.",
      medicine: "Myclobutanil 10% WP",
      dosage: "1 g per litre of water",
      bestTime: "Morning",
      safety: "Wear gloves. 14-day pre-harvest interval.",
      expectedResult: "Systemic curative action — stops active infection.",
    },
    {
      day: 14,
      dayLabel: "Day 14",
      title: "Recovery Expected",
      description:
        "New growth should be pustule-free. Maintain sulfur every 14 days preventively during humid months.",
      expectedResult: "Outbreak controlled; preventive routine set.",
    },
  ],
  medicines: [
    {
      name: "Wettable Sulfur 80% WP",
      type: "chemical",
      effectiveness: 80,
      recoveryDays: 10,
      costEstimate: "₹160 / 500 g",
      dosage: "4 g per litre water",
      repeatInterval: "Every 7 days",
      bestTime: "Evening",
      safety: "Caution",
      advantages: [
        "Effective on rust",
        "Also controls mites",
        "Low cost",
      ],
      disadvantages: [
        "Phytotoxic above 32°C",
        "Sulfur smell",
      ],
      suitableWeather: ["Evening temp <30°C"],
      unsuitableWeather: ["Hot days >32°C", "Rain within 6h"],
      sideEffects: ["Leaf burn in heat"],
      availability: "All agri-supply stores",
      aiRecommended: true,
    },
    {
      name: "Myclobutanil 10% WP",
      type: "chemical",
      effectiveness: 92,
      recoveryDays: 6,
      costEstimate: "₹380 / 250 g",
      dosage: "1 g per litre water",
      repeatInterval: "Every 14 days",
      bestTime: "Morning",
      safety: "Caution",
      advantages: [
        "Systemic curative",
        "Long spray interval",
        "High effectiveness",
      ],
      disadvantages: [
        "Resistance risk if overused",
        "14-day pre-harvest interval",
      ],
      suitableWeather: ["Dry 6h window"],
      unsuitableWeather: ["Rain within 6h"],
      sideEffects: ["Mild skin irritation"],
      availability: "Specialty agri-supply",
    },
    {
      name: "Bacillus subtilis",
      type: "organic",
      effectiveness: 60,
      recoveryDays: 16,
      costEstimate: "₹540 / 250 g",
      dosage: "5 g per litre water",
      repeatInterval: "Every 5-7 days",
      bestTime: "Evening",
      safety: "Safe",
      advantages: [
        "Biological control",
        "Zero pre-harvest interval",
      ],
      disadvantages: [
        "Slow action",
        "Less effective in active outbreaks",
      ],
      suitableWeather: ["Evening humidity"],
      unsuitableWeather: ["UV midday", "Rain within 4h"],
      sideEffects: ["None reported"],
      availability: "Organic agri-supply",
    },
  ],
};

const BACTERIAL_SPOT: DiseasePlan = {
  matchKeys: ["bacterial spot", "xanthomonas"],
  recoveryDays: 16,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Infected Leaves",
      description:
        "Bacterial spot spreads via water splash. Remove all leaves with water-soaked lesions. Disinfect tools with 10% bleach between cuts.",
      expectedResult: "Removes primary inoculum.",
    },
    {
      day: 1,
      dayLabel: "Day 1",
      title: "Apply Copper + Mancozeb Tank Mix",
      description:
        "Copper alone is bacterial-static; tank-mixing with Mancozeb boosts efficacy. Spray both leaf surfaces.",
      medicine: "Copper Oxychloride + Mancozeb",
      dosage: "2 g copper + 2 g mancozeb per litre",
      bestTime: "Morning",
      safety: "Full PPE. 7-day pre-harvest interval.",
      expectedResult: "Halts bacterial multiplication on leaf surface.",
    },
    {
      day: 5,
      dayLabel: "Day 5",
      title: "Switch to Soil-Level Watering",
      description:
        "Bacterial spot splashes from soil to leaf. Move to drip irrigation or careful hand-watering at the base only.",
      expectedResult: "Eliminates splash dispersal vector.",
    },
    {
      day: 10,
      dayLabel: "Day 10",
      title: "Second Copper Spray",
      description:
        "Re-apply copper + Mancozeb if any new lesions appeared. If spread is halted, hold off to avoid copper build-up.",
      medicine: "Copper Oxychloride + Mancozeb",
      dosage: "2 g copper + 2 g mancozeb per litre",
      bestTime: "Morning",
      safety: "Full PPE.",
      expectedResult: "Maintains bacterial suppression.",
    },
    {
      day: 16,
      dayLabel: "Day 16",
      title: "Recovery Expected",
      description:
        "New growth should be spot-free. Maintain drip irrigation and avoid working with wet plants.",
      expectedResult: "Plant recovers; preventive routine established.",
    },
  ],
  medicines: [
    {
      name: "Copper Oxychloride + Mancozeb",
      type: "chemical",
      effectiveness: 86,
      recoveryDays: 10,
      costEstimate: "₹290 / set",
      dosage: "2 g + 2 g per litre",
      repeatInterval: "Every 7-10 days",
      bestTime: "Morning",
      safety: "Caution",
      advantages: [
        "Tank-mix synergy for bacteria",
        "Broad-spectrum",
      ],
      disadvantages: [
        "Copper accumulation",
        "Requires PPE",
      ],
      suitableWeather: ["Dry 6h window"],
      unsuitableWeather: ["Rain within 6h", "High humidity"],
      sideEffects: ["Soil copper build-up"],
      availability: "All agri-supply stores",
      aiRecommended: true,
    },
    {
      name: "Streptomycin Sulfate",
      type: "chemical",
      effectiveness: 78,
      recoveryDays: 12,
      costEstimate: "₹450 / 100 g",
      dosage: "1 g per litre water",
      repeatInterval: "Every 5 days (max 3 sprays)",
      bestTime: "Evening",
      safety: "High Caution",
      advantages: [
        "Antibiotic — direct bacterial kill",
        "Effective against resistant strains",
      ],
      disadvantages: [
        "Resistance risk — strict rotation",
        "Restricted use in many regions",
        "Medical antibiotic — use as last resort",
      ],
      suitableWeather: ["Evening", "Calm wind"],
      unsuitableWeather: ["UV midday", "Rain within 4h"],
      sideEffects: ["Resistance development if misused"],
      availability: "Prescription-only in some regions",
    },
    {
      name: "Bacillus subtilis",
      type: "organic",
      effectiveness: 58,
      recoveryDays: 18,
      costEstimate: "₹540 / 250 g",
      dosage: "5 g per litre water",
      repeatInterval: "Every 5 days",
      bestTime: "Evening",
      safety: "Safe",
      advantages: [
        "Biological control",
        "Safe for pollinators",
      ],
      disadvantages: [
        "Slow",
        "Limited on active outbreaks",
      ],
      suitableWeather: ["Evening humidity"],
      unsuitableWeather: ["UV midday"],
      sideEffects: ["None"],
      availability: "Organic agri-supply",
    },
  ],
};

const APPLE_SCAB: DiseasePlan = {
  matchKeys: ["apple scab", "venturia"],
  recoveryDays: 18,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Fallen Leaves",
      description:
        "Apple scab over-winters on fallen leaves. Rake and destroy all leaf litter under the tree to break the infection cycle.",
      expectedResult: "Removes primary inoculum for next season.",
    },
    {
      day: 1,
      dayLabel: "Day 1",
      title: "Apply Captan Fungicide",
      description:
        "Captan is the standard protectant for apple scab. Cover all leaf and fruit surfaces thoroughly.",
      medicine: "Captan 50% WP",
      dosage: "3 g per litre of water",
      bestTime: "Morning",
      safety: "Wear mask + gloves. Avoid spray drift.",
      expectedResult: "Protective barrier on susceptible tissue.",
    },
    {
      day: 7,
      dayLabel: "Day 7",
      title: "Inspect New Growth",
      description:
        "Check new shoots and fruit for olive-green velvety lesions. Apple scab spreads fastest during petal fall.",
      expectedResult: "Detects any breakthrough infections.",
    },
    {
      day: 10,
      dayLabel: "Day 10",
      title: "Second Captan Spray",
      description:
        "Re-apply Captan. If rain is heavy, switch to a systemic like myclobutanil for rain-fast protection.",
      medicine: "Captan 50% WP",
      dosage: "3 g per litre of water",
      bestTime: "Morning",
      safety: "Wear mask + gloves.",
      expectedResult: "Maintains protective barrier.",
    },
    {
      day: 18,
      dayLabel: "Day 18",
      title: "Recovery Expected",
      description:
        "New leaves should be scab-free. Continue protective sprays every 10-14 days until shoot growth hardens off.",
      expectedResult: "Outbreak controlled.",
    },
  ],
  medicines: [
    {
      name: "Captan 50% WP",
      type: "chemical",
      effectiveness: 84,
      recoveryDays: 12,
      costEstimate: "₹240 / 500 g",
      dosage: "3 g per litre water",
      repeatInterval: "Every 7-10 days",
      bestTime: "Morning",
      safety: "Moderate",
      advantages: [
        "Standard for apple scab",
        "Low resistance risk",
        "Multi-site action",
      ],
      disadvantages: [
        "Contact-only — needs re-application",
        "Phytotoxic on some stone fruit",
      ],
      suitableWeather: ["Dry 4h window"],
      unsuitableWeather: ["Rain within 4h"],
      sideEffects: ["Mild skin irritation"],
      availability: "Horticultural supply",
      aiRecommended: true,
    },
    {
      name: "Myclobutanil 10% WP",
      type: "chemical",
      effectiveness: 90,
      recoveryDays: 8,
      costEstimate: "₹380 / 250 g",
      dosage: "1 g per litre water",
      repeatInterval: "Every 14 days",
      bestTime: "Morning",
      safety: "Caution",
      advantages: [
        "Systemic curative",
        "Rain-fast within 2 hours",
        "Longer spray interval",
      ],
      disadvantages: [
        "Resistance risk — rotate",
        "14-day pre-harvest interval",
      ],
      suitableWeather: ["Dry 2h window then rain-safe"],
      unsuitableWeather: ["Wind >12 kph"],
      sideEffects: ["Mild skin irritation"],
      availability: "Horticultural supply",
    },
    {
      name: "Sulfur + Lime",
      type: "organic",
      effectiveness: 70,
      recoveryDays: 16,
      costEstimate: "₹200 / 500 g",
      dosage: "5 g per litre water",
      repeatInterval: "Every 7 days",
      bestTime: "Evening",
      safety: "Moderate",
      advantages: [
        "Organic-approved",
        "Multi-site action",
        "Also controls mites",
      ],
      disadvantages: [
        "Phytotoxic >30°C",
        "Sulfur smell",
      ],
      suitableWeather: ["Evening <30°C"],
      unsuitableWeather: ["Hot days", "Rain within 6h"],
      sideEffects: ["Leaf burn in heat"],
      availability: "Horticultural supply",
    },
  ],
};

const DEFAULT_PLAN: DiseasePlan = {
  matchKeys: [],
  recoveryDays: 14,
  timeline: [
    {
      day: 0,
      dayLabel: "Today",
      title: "Remove Infected Leaves",
      description:
        "Prune and destroy all visibly infected plant material. Reduce spore load by removing the source.",
      expectedResult: "Slows the outbreak by removing primary inoculum.",
    },
    {
      day: 1,
      dayLabel: "Day 1",
      title: "Spray Neem Oil",
      description:
        "Apply a 0.5% neem oil emulsion to both leaf surfaces. Neem disrupts fungal growth and deters pests.",
      medicine: "Neem Oil",
      dosage: "5 ml per litre of water",
      bestTime: "Morning",
      safety: "Wear gloves. Avoid spraying pollinators.",
      expectedResult: "Antifungal barrier on leaf surface.",
    },
    {
      day: 3,
      dayLabel: "Day 3",
      title: "Inspect Leaves",
      description:
        "Check for new lesions or symptom spread. Compare against your original PlantMedic scan photo.",
      expectedResult: "Decision point — escalate to chemical if needed.",
    },
    {
      day: 7,
      dayLabel: "Day 7",
      title: "Apply Fungicide",
      description:
        "If symptoms persist, apply a copper-based protectant fungicide. Cover both leaf surfaces thoroughly.",
      medicine: "Copper Oxychloride 50% WP",
      dosage: "3 g per litre of water",
      bestTime: "Morning",
      safety: "Wear mask + gloves. 7-day pre-harvest interval.",
      expectedResult: "Halts spore germination on contact.",
    },
    {
      day: 14,
      dayLabel: "Day 14",
      title: "Plant Recovery",
      description:
        "If the protocol was followed, new growth should be symptom-free. Resume a regular preventive care routine.",
      expectedResult: "Plant recovers; preventive routine established.",
    },
  ],
  medicines: [
    {
      name: "Neem Oil",
      type: "organic",
      effectiveness: 65,
      recoveryDays: 14,
      costEstimate: "₹250 / litre",
      dosage: "5 ml per litre water",
      repeatInterval: "Every 7 days",
      bestTime: "Morning",
      safety: "Safe",
      advantages: ["Organic, no withdrawal", "Safe for pollinators once dry"],
      disadvantages: ["Slower than chemicals", "Phytotoxic in full sun"],
      suitableWeather: ["Cloudy", "Calm wind"],
      unsuitableWeather: ["Heat >30°C", "Rain within 4h"],
      sideEffects: ["Mild leaf burn if over-concentrated"],
      availability: "Widely available",
      aiRecommended: true,
    },
    {
      name: "Copper Oxychloride 50% WP",
      type: "chemical",
      effectiveness: 82,
      recoveryDays: 9,
      costEstimate: "₹180 / 250 g",
      dosage: "3 g per litre water",
      repeatInterval: "Every 10 days",
      bestTime: "Morning",
      safety: "Moderate",
      advantages: ["Broad-spectrum", "Affordable", "Bacterial suppression"],
      disadvantages: ["Soil accumulation", "Toxic to fish"],
      suitableWeather: ["Dry 6h window"],
      unsuitableWeather: ["Rain within 6h"],
      sideEffects: ["Soil copper build-up"],
      availability: "All agri-supply stores",
    },
    {
      name: "Mancozeb 75% WP",
      type: "chemical",
      effectiveness: 88,
      recoveryDays: 6,
      costEstimate: "₹220 / 500 g",
      dosage: "2.5 g per litre water",
      repeatInterval: "Every 7 days (max 4 sprays)",
      bestTime: "Morning",
      safety: "Caution",
      advantages: ["High effectiveness", "Fast recovery", "Broad-spectrum"],
      disadvantages: ["7-day pre-harvest interval", "PPE required"],
      suitableWeather: ["Dry 4h window"],
      unsuitableWeather: ["Rain within 4h", "Heat >32°C"],
      sideEffects: ["Skin irritation"],
      availability: "All agri-supply stores",
    },
  ],
};

// =====================================================================
// Registry + lookup
// =====================================================================

const DISEASE_PLANS: DiseasePlan[] = [
  EARLY_BLIGHT,
  POWDERY_MILDEW,
  LATE_BLIGHT,
  LEAF_SPOT,
  RUST,
  BACTERIAL_SPOT,
  APPLE_SCAB,
];

export function findDiseasePlan(diseaseName: string | undefined | null): DiseasePlan {
  if (!diseaseName) return DEFAULT_PLAN;
  const lower = diseaseName.toLowerCase();
  if (lower === "healthy" || lower === "n/a") return DEFAULT_PLAN;
  for (const plan of DISEASE_PLANS) {
    if (plan.matchKeys.some((k) => lower.includes(k))) return plan;
  }
  return DEFAULT_PLAN;
}

export function listAllDiseases(): string[] {
  return DISEASE_PLANS.map((p) => p.matchKeys[0]);
}

export type { DiseasePlan, TimelineStep, Medicine };
