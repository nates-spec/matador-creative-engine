// Mood System — Controls visual styling of composites (no AI generation)

export const MOOD_PRESETS = {
  urgent: {
    id: 'urgent',
    name: 'Urgent',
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
  },

  educational: {
    id: 'educational',
    name: 'Educational',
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
  },

  calm: {
    id: 'calm',
    name: 'Calm',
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
  },

  reassuring: {
    id: 'reassuring',
    name: 'Reassuring',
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
  },
};

export function getMoodPreset(moodId) {
  return MOOD_PRESETS[moodId] || MOOD_PRESETS.urgent;
}
