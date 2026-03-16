// Mood System — Controls visual styling of composites
// Add new moods here; the UI generates automatically from this config.

export const MOOD_PRESETS = {
  urgent: {
    id: 'urgent',
    name: 'Urgent',
    description: 'Bold & dramatic',
    icon: '🔥',
    accentColor: '#EC1B34',
    textColor: '#FFFFFF',
    texture: 'coarse-grain',
    textureOpacity: 0.12,
    fontWeight: 700,
    textTransform: 'uppercase',
    backgroundTint: { r: 40, g: 10, b: 5, a: 0.25 },
    shadowOpacity: 0.5,
    contactShadowColor: 'rgba(0,0,0,0.4)',
    suggestedBackground: 'gradient:wildfire',
  },

  educational: {
    id: 'educational',
    name: 'Educational',
    description: 'Clean & informative',
    icon: '📘',
    accentColor: '#84C4F5',
    textColor: '#F5F0EB',
    texture: 'fine-grain',
    textureOpacity: 0.05,
    fontWeight: 400,
    textTransform: 'none',
    backgroundTint: { r: 20, g: 20, b: 25, a: 0.1 },
    shadowOpacity: 0.25,
    contactShadowColor: 'rgba(0,0,0,0.2)',
    suggestedBackground: 'gradient:studio-white',
  },

  calm: {
    id: 'calm',
    name: 'Calm',
    description: 'Soft & peaceful',
    icon: '🌿',
    accentColor: '#13BD79',
    textColor: '#F5F0EB',
    texture: 'fine-grain',
    textureOpacity: 0.06,
    fontWeight: 400,
    textTransform: 'none',
    backgroundTint: { r: 50, g: 40, b: 20, a: 0.12 },
    shadowOpacity: 0.2,
    contactShadowColor: 'rgba(0,0,0,0.15)',
    suggestedBackground: 'gradient:residential',
  },

  reassuring: {
    id: 'reassuring',
    name: 'Reassuring',
    description: 'Professional & confident',
    icon: '🛡️',
    accentColor: '#FF7340',
    textColor: '#F5F0EB',
    texture: 'crosshatch',
    textureOpacity: 0.08,
    fontWeight: 600,
    textTransform: 'none',
    backgroundTint: { r: 15, g: 20, b: 35, a: 0.15 },
    shadowOpacity: 0.3,
    contactShadowColor: 'rgba(0,0,0,0.25)',
    suggestedBackground: 'gradient:california',
  },

  powerful: {
    id: 'powerful',
    name: 'Powerful',
    description: 'Strong & commanding',
    icon: '⚡',
    accentColor: '#EC1B34',
    textColor: '#FFFFFF',
    texture: 'diagonal-lines',
    textureOpacity: 0.10,
    fontWeight: 700,
    textTransform: 'uppercase',
    backgroundTint: { r: 20, g: 5, b: 5, a: 0.30 },
    shadowOpacity: 0.6,
    contactShadowColor: 'rgba(0,0,0,0.5)',
    suggestedBackground: 'gradient:dark-minimal',
  },

  technical: {
    id: 'technical',
    name: 'Technical',
    description: 'Precise & detailed',
    icon: '🔧',
    accentColor: '#888888',
    textColor: '#F5F0EB',
    texture: 'dot-matrix',
    textureOpacity: 0.07,
    fontWeight: 500,
    textTransform: 'none',
    backgroundTint: { r: 15, g: 15, b: 20, a: 0.08 },
    shadowOpacity: 0.2,
    contactShadowColor: 'rgba(0,0,0,0.15)',
    suggestedBackground: 'gradient:fire-station',
  },

  premium: {
    id: 'premium',
    name: 'Premium',
    description: 'Luxurious & refined',
    icon: '✨',
    accentColor: '#FF7340',
    textColor: '#F5F0EB',
    texture: 'fine-grain',
    textureOpacity: 0.04,
    fontWeight: 600,
    textTransform: 'none',
    backgroundTint: { r: 10, g: 8, b: 15, a: 0.18 },
    shadowOpacity: 0.35,
    contactShadowColor: 'rgba(0,0,0,0.3)',
    suggestedBackground: 'gradient:dark-minimal',
  },

  heroic: {
    id: 'heroic',
    name: 'Heroic',
    description: 'Epic & inspiring',
    icon: '🏔️',
    accentColor: '#FF4D00',
    textColor: '#FFFFFF',
    texture: 'coarse-grain',
    textureOpacity: 0.09,
    fontWeight: 700,
    textTransform: 'uppercase',
    backgroundTint: { r: 30, g: 15, b: 5, a: 0.22 },
    shadowOpacity: 0.45,
    contactShadowColor: 'rgba(0,0,0,0.35)',
    suggestedBackground: 'gradient:wildfire',
  },
};

// Mood semantic mapping — maps mood concepts to visual parameters.
// Used by interpretMood() to derive styling for any mood name.
const MOOD_SEMANTICS = {
  // energy: 0 (calm) to 1 (intense) — affects shadow, texture opacity, tint strength
  // warmth: 0 (cool/blue) to 1 (hot/red) — affects accent color, tint color
  // formality: 0 (casual) to 1 (formal) — affects font weight, text transform
  // brightness: 0 (dark) to 1 (light) — affects background suggestion, text color
  keywords: {
    // High energy
    urgent: { energy: 1.0, warmth: 0.9, formality: 0.8, brightness: 0.2 },
    intense: { energy: 1.0, warmth: 0.8, formality: 0.7, brightness: 0.15 },
    bold: { energy: 0.9, warmth: 0.7, formality: 0.7, brightness: 0.2 },
    dramatic: { energy: 0.95, warmth: 0.8, formality: 0.6, brightness: 0.15 },
    powerful: { energy: 0.9, warmth: 0.6, formality: 0.8, brightness: 0.2 },
    heroic: { energy: 0.85, warmth: 0.7, formality: 0.7, brightness: 0.25 },
    epic: { energy: 0.9, warmth: 0.65, formality: 0.6, brightness: 0.2 },
    action: { energy: 0.95, warmth: 0.75, formality: 0.5, brightness: 0.2 },
    // Medium energy
    confident: { energy: 0.6, warmth: 0.5, formality: 0.7, brightness: 0.3 },
    professional: { energy: 0.4, warmth: 0.3, formality: 0.9, brightness: 0.35 },
    reassuring: { energy: 0.4, warmth: 0.5, formality: 0.6, brightness: 0.3 },
    premium: { energy: 0.5, warmth: 0.4, formality: 0.85, brightness: 0.2 },
    sleek: { energy: 0.5, warmth: 0.3, formality: 0.8, brightness: 0.2 },
    modern: { energy: 0.5, warmth: 0.3, formality: 0.6, brightness: 0.35 },
    technical: { energy: 0.3, warmth: 0.2, formality: 0.8, brightness: 0.3 },
    // Low energy
    calm: { energy: 0.15, warmth: 0.4, formality: 0.3, brightness: 0.4 },
    peaceful: { energy: 0.1, warmth: 0.35, formality: 0.2, brightness: 0.5 },
    serene: { energy: 0.05, warmth: 0.3, formality: 0.3, brightness: 0.55 },
    gentle: { energy: 0.1, warmth: 0.45, formality: 0.2, brightness: 0.5 },
    // Informational
    educational: { energy: 0.2, warmth: 0.2, formality: 0.5, brightness: 0.6 },
    informative: { energy: 0.2, warmth: 0.25, formality: 0.6, brightness: 0.55 },
    clean: { energy: 0.15, warmth: 0.2, formality: 0.5, brightness: 0.7 },
    minimal: { energy: 0.1, warmth: 0.2, formality: 0.7, brightness: 0.3 },
    // Warm/emotional
    warm: { energy: 0.4, warmth: 0.8, formality: 0.3, brightness: 0.4 },
    inviting: { energy: 0.35, warmth: 0.7, formality: 0.3, brightness: 0.45 },
    friendly: { energy: 0.4, warmth: 0.6, formality: 0.2, brightness: 0.5 },
    trustworthy: { energy: 0.3, warmth: 0.4, formality: 0.7, brightness: 0.35 },
  },
};

/**
 * Interpret a mood name and generate visual parameters.
 * Looks up the name in MOOD_PRESETS first, then falls back to semantic interpretation.
 * @param {string} moodName - e.g. "heroic", "sleek", "warm and inviting"
 * @returns {object} A mood preset object with all required visual properties
 */
export function interpretMood(moodName) {
  const key = moodName.toLowerCase().trim().replace(/\s+/g, '_');

  // Exact match in presets
  if (MOOD_PRESETS[key]) return MOOD_PRESETS[key];

  // Try to find best semantic match from keywords
  const words = moodName.toLowerCase().split(/[\s,_&+]+/).filter(Boolean);
  const matches = words
    .map(w => MOOD_SEMANTICS.keywords[w])
    .filter(Boolean);

  // Average the semantic dimensions from matched words
  let dims;
  if (matches.length > 0) {
    dims = {
      energy: matches.reduce((s, m) => s + m.energy, 0) / matches.length,
      warmth: matches.reduce((s, m) => s + m.warmth, 0) / matches.length,
      formality: matches.reduce((s, m) => s + m.formality, 0) / matches.length,
      brightness: matches.reduce((s, m) => s + m.brightness, 0) / matches.length,
    };
  } else {
    // Default: medium everything
    dims = { energy: 0.5, warmth: 0.5, formality: 0.5, brightness: 0.3 };
  }

  return deriveMoodFromDimensions(key, moodName, dims);
}

/**
 * Derive a full mood preset from semantic dimensions.
 */
function deriveMoodFromDimensions(id, name, dims) {
  const { energy, warmth, formality, brightness } = dims;

  // Accent color: interpolate from cool blue → brand red based on warmth
  const accentColor = warmth > 0.7 ? '#EC1B34'
    : warmth > 0.5 ? '#FF7340'
    : warmth > 0.3 ? '#FF4D00'
    : '#84C4F5';

  // Text color: white for dark backgrounds, bone for medium
  const textColor = brightness > 0.5 ? '#1A1A1A' : '#FFFFFF';

  // Texture: more energy → coarser texture
  const texture = energy > 0.7 ? 'coarse-grain'
    : energy > 0.4 ? 'crosshatch'
    : 'fine-grain';

  // Font weight: higher formality → bolder
  const fontWeight = formality > 0.7 ? 700 : formality > 0.4 ? 600 : 400;

  // Text transform: high energy + high formality = uppercase
  const textTransform = energy > 0.7 && formality > 0.5 ? 'uppercase' : 'none';

  // Background suggestion based on energy/warmth/brightness
  let suggestedBackground;
  if (brightness > 0.5) suggestedBackground = 'gradient:studio-white';
  else if (warmth > 0.7 && energy > 0.7) suggestedBackground = 'gradient:wildfire';
  else if (warmth > 0.5) suggestedBackground = 'gradient:california';
  else if (energy < 0.3) suggestedBackground = 'gradient:residential';
  else suggestedBackground = 'gradient:dark-minimal';

  // Tint: warm moods get red/orange tint, cool moods get blue tint
  const tintR = Math.round(10 + warmth * 40);
  const tintG = Math.round(10 + (1 - warmth) * 15);
  const tintB = Math.round(5 + (1 - warmth) * 30);
  const tintA = 0.08 + energy * 0.22;

  return {
    id,
    name: name.charAt(0).toUpperCase() + name.slice(1),
    description: 'Custom mood',
    icon: '🎨',
    accentColor,
    textColor,
    texture,
    textureOpacity: 0.04 + energy * 0.10,
    fontWeight,
    textTransform,
    backgroundTint: { r: tintR, g: tintG, b: tintB, a: parseFloat(tintA.toFixed(2)) },
    shadowOpacity: 0.15 + energy * 0.45,
    contactShadowColor: `rgba(0,0,0,${(0.1 + energy * 0.4).toFixed(2)})`,
    suggestedBackground,
  };
}

export function getMoodPreset(moodId) {
  return MOOD_PRESETS[moodId] || interpretMood(moodId);
}
