// Brand logo placement for Canvas compositing
// Auto-selects logo variant based on background luminance at placement position

import { BRAND, selectLogoVariant } from './brand-system.js';
import { loadImage, getRegionLuminance } from '../shared/image-utils.js';

/**
 * Logo position presets.
 */
export const LOGO_POSITIONS = [
  { id: 'none', label: 'No Logo' },
  { id: 'top_left', label: 'Top Left' },
  { id: 'top_right', label: 'Top Right' },
  { id: 'bottom_left', label: 'Bottom Left' },
  { id: 'bottom_right', label: 'Bottom Right' },
  { id: 'center_bottom', label: 'Center Bottom' },
];

/**
 * Place the brand logo on a canvas.
 * Automatically selects the right logo variant (dark/red/light) based on
 * the background luminance at the placement point.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} canvasWidth
 * @param {number} canvasHeight
 * @param {string} position - Logo position preset ID
 * @param {object} [options]
 * @param {number} [options.sizeFraction] - Logo size as fraction of canvas width
 * @param {string} [options.forceVariant] - Force a specific variant
 */
export async function placeLogo(ctx, canvasWidth, canvasHeight, position, options = {}) {
  if (!position || position === 'none') return;

  const sizeFraction = options.sizeFraction || BRAND.defaults.logoSizeFraction;
  const marginFraction = BRAND.defaults.logoMarginFraction;
  const logoSize = Math.round(canvasWidth * sizeFraction);
  const margin = Math.round(canvasWidth * marginFraction);

  // Compute position
  const pos = getLogoPosition(position, canvasWidth, canvasHeight, logoSize, margin);

  // Sample luminance to pick variant
  const variant = options.forceVariant || pickVariant(ctx, pos.x, pos.y, logoSize);

  // Try to load SVG logo
  try {
    const logoUrl = `/logos/matador-${variant}.svg`;
    const logoImg = await loadImage(logoUrl);
    ctx.drawImage(logoImg, pos.x, pos.y, logoSize, logoSize);
  } catch {
    // SVG not available — render text fallback
    renderTextLogo(ctx, pos.x, pos.y, logoSize, variant);
  }
}

function getLogoPosition(position, w, h, size, margin) {
  switch (position) {
    case 'top_left':     return { x: margin, y: margin };
    case 'top_right':    return { x: w - margin - size, y: margin };
    case 'bottom_left':  return { x: margin, y: h - margin - size };
    case 'bottom_right': return { x: w - margin - size, y: h - margin - size };
    case 'center_bottom': return { x: (w - size) / 2, y: h - margin - size };
    default:             return { x: w - margin - size, y: h - margin - size };
  }
}

function pickVariant(ctx, x, y, size) {
  try {
    const luminance = getRegionLuminance(ctx, x, y, size, size);
    return selectLogoVariant(luminance);
  } catch {
    return 'light'; // Default for dark backgrounds
  }
}

function renderTextLogo(ctx, x, y, size, variant) {
  ctx.save();

  const fontSize = Math.round(size * 0.25);
  ctx.font = `bold ${fontSize}px ${BRAND.fonts.heading.family}, ${BRAND.fonts.heading.fallback}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const textColor = variant === 'dark'
    ? BRAND.colors.charcoal.hex
    : variant === 'red'
    ? BRAND.colors.red.hex
    : BRAND.colors.bone.hex;

  ctx.fillStyle = textColor;
  ctx.fillText('MATADOR', x, y + size * 0.4);

  // Smaller subtitle
  ctx.font = `500 ${Math.round(fontSize * 0.5)}px ${BRAND.fonts.body.family}, ${BRAND.fonts.body.fallback}`;
  ctx.fillText('FIRE', x, y + size * 0.65);

  ctx.restore();
}
