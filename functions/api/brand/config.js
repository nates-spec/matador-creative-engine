// GET /api/brand/config — Brand system configuration

export async function onRequestGet() {
  const config = {
    colors: {
      red: '#EC1B34',
      ember: '#FF4D00',
      orange: '#FF7340',
      charcoal: '#1a1a1a',
      bone: '#f5f0eb',
      ash: '#888888',
    },
    fonts: {
      heading: { family: 'Clarendon', weights: [400, 700], fallback: 'Georgia, serif' },
      body: { family: 'Cabinet Grotesk', weights: [400, 500, 600, 700], fallback: 'Inter, sans-serif' },
    },
    textures: ['fine-grain', 'coarse-grain', 'crosshatch', 'diagonal-lines', 'dot-matrix'],
    logos: {
      dark: '/logos/matador-logo-dark.svg',
      red: '/logos/matador-logo-red.svg',
      light: '/logos/matador-logo-light.svg',
    },
    voice: {
      tone: 'calm_confidence',
      rules: [
        'Direct and factual, never fear-mongering',
        'Use active voice',
        'Lead with capability, not catastrophe',
      ],
    },
    defaults: {
      texture: 'fine-grain',
      textureOpacity: 0.08,
      logoPosition: 'bottom_right',
      logoSize: 0.08,
    },
  };

  return new Response(JSON.stringify(config), {
    headers: { 'Content-Type': 'application/json' },
  });
}
