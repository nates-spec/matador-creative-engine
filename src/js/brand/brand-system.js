// Matador Fire — Complete Brand System

export const BRAND = {
  colors: {
    red:      { hex: '#EC1B34', rgb: [236, 27, 52] },
    ember:    { hex: '#FF4D00', rgb: [255, 77, 0] },
    orange:   { hex: '#FF7340', rgb: [255, 115, 64] },
    charcoal: { hex: '#1A1A1A', rgb: [26, 26, 26] },
    bone:     { hex: '#F5F0EB', rgb: [245, 240, 235] },
    ash:      { hex: '#888888', rgb: [136, 136, 136] },
  },

  // Retired colors — DO NOT USE
  retired: {
    yellow: { hex: '#FFD700', note: 'Yellow officially retired from brand palette' },
  },

  fonts: {
    heading: {
      family: 'Clarendon',
      fallback: 'Georgia, serif',
      role: 'Headlines, display text',
      weights: [400, 700],
    },
    body: {
      family: 'Cabinet Grotesk',
      fallback: 'Inter, -apple-system, sans-serif',
      role: 'Body copy, UI text',
      weights: [400, 500, 600, 700],
    },
  },

  typography: {
    h1: { font: 'heading', size: 64, weight: 700, lineHeight: 1.1, letterSpacing: -0.02 },
    h2: { font: 'heading', size: 48, weight: 700, lineHeight: 1.15, letterSpacing: -0.01 },
    h3: { font: 'heading', size: 32, weight: 700, lineHeight: 1.2, letterSpacing: 0 },
    body: { font: 'body', size: 18, weight: 400, lineHeight: 1.6, letterSpacing: 0 },
    eyebrow: { font: 'body', size: 12, weight: 700, lineHeight: 1.4, letterSpacing: 0.08, transform: 'uppercase' },
  },

  textures: ['fine-grain', 'coarse-grain', 'crosshatch', 'diagonal-lines', 'dot-matrix'],

  logos: {
    dark:  { src: '/logos/matador-logo-dark.svg',  forLuminance: [0.5, 1.0] },
    red:   { src: '/logos/matador-logo-red.svg',   forLuminance: [0.3, 0.5] },
    light: { src: '/logos/matador-logo-light.svg', forLuminance: [0.0, 0.3] },
  },

  voice: {
    tone: 'calm_confidence',
    rules: [
      'Direct and factual, never fear-mongering',
      'Use active voice',
      'Lead with capability, not catastrophe',
      'No roof sprinkler imagery without context',
    ],
    headlines: [
      'Defend What Matters',
      'Professional-Grade Protection',
      'Built to Withstand',
      'When Minutes Matter',
      'Proven Defense Technology',
    ],
    banned: [
      'Your house will burn',
      'Wildfire will destroy',
      'Before it\'s too late',
    ],
  },

  products: {
    barrel_system: {
      label: 'Barrel System',
      subtypes: ['barrel_unit', 'sprinkler_head', 'pump_system', 'control_panel'],
      keywords: ['barrel', 'sprinkler', 'pump', 'control', 'panel', 'tank', 'reservoir'],
    },
    yard_application: {
      label: 'Yard Application',
      subtypes: ['spray_unit', 'retardant_container'],
      keywords: ['yard', 'spray', 'retardant', 'application', 'lawn', 'garden', 'outdoor'],
    },
    nozzle: {
      label: 'Nozzle',
      subtypes: ['brass_nozzle', 'adjustable_nozzle', 'fire_nozzle'],
      keywords: ['nozzle', 'brass', 'adjustable', 'tip', 'head', 'fitting'],
    },
    hose: {
      label: 'Hose',
      subtypes: ['fire_hose', 'garden_hose', 'hose_reel', 'hose_kit'],
      keywords: ['hose', 'reel', 'tubing', 'line', 'connector', 'coupling'],
    },
    vents: {
      label: 'Vents',
      subtypes: ['vent_guard', 'ember_screen', 'soffit_vent', 'ridge_vent'],
      keywords: ['vent', 'ember', 'screen', 'soffit', 'ridge', 'guard', 'mesh'],
    },
  },

  defaults: {
    textureOpacity: 0.08,
    logoSizeFraction: 0.08,
    logoMarginFraction: 0.03,
    headlineFontSizeFraction: 0.06,
  },
};

/**
 * Auto-categorize a filename by matching against product keywords.
 * @param {string} filename
 * @returns {string} Best-matching category key, or first category as fallback
 */
export function categorizeByName(filename) {
  const lower = filename.toLowerCase().replace(/[_\-\.]/g, ' ');
  let bestKey = Object.keys(BRAND.products)[0];
  let bestScore = 0;

  for (const [key, cat] of Object.entries(BRAND.products)) {
    if (!cat.keywords) continue;
    let score = 0;
    for (const kw of cat.keywords) {
      if (lower.includes(kw)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      bestKey = key;
    }
  }

  return bestKey;
}

/**
 * Select the appropriate logo variant based on background luminance.
 * @param {number} luminance - 0 (black) to 1 (white)
 * @returns {string} Logo variant key ('dark', 'red', or 'light')
 */
export function selectLogoVariant(luminance) {
  for (const [key, config] of Object.entries(BRAND.logos)) {
    if (luminance >= config.forLuminance[0] && luminance < config.forLuminance[1]) {
      return key;
    }
  }
  return 'light'; // default for dark backgrounds
}

/**
 * Get CSS font string for a typography level.
 * @param {'h1'|'h2'|'h3'|'body'|'eyebrow'} level
 * @param {number} [canvasWidth=1024] - Used to scale sizes proportionally
 * @returns {string} CSS font string for Canvas ctx.font
 */
export function getCanvasFont(level, canvasWidth = 1024) {
  const typo = BRAND.typography[level];
  const fontConfig = BRAND.fonts[typo.font];
  const scaledSize = Math.round(typo.size * (canvasWidth / 1024));
  return `${typo.weight} ${scaledSize}px ${fontConfig.family}, ${fontConfig.fallback}`;
}
