// Brand typography renderer for Canvas compositing
// Renders headlines, body text, and eyebrow text with brand fonts

import { BRAND, getCanvasFont } from './brand-system.js';

/**
 * Render a headline on the canvas.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {object} options
 * @param {number} options.canvasWidth
 * @param {number} options.canvasHeight
 * @param {'top'|'center'|'bottom'} [options.verticalPosition='top']
 * @param {'left'|'center'|'right'} [options.align='center']
 * @param {string} [options.color='#FFFFFF']
 * @param {boolean} [options.shadow=true]
 * @param {'h1'|'h2'|'h3'} [options.level='h2']
 */
export function renderHeadline(ctx, text, options = {}) {
  const {
    canvasWidth,
    canvasHeight,
    verticalPosition = 'top',
    align = 'center',
    color = '#FFFFFF',
    shadow = true,
    level = 'h2',
  } = options;

  if (!text) return;

  ctx.save();

  const font = getCanvasFont(level, canvasWidth);
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';

  // Compute Y position
  let y;
  switch (verticalPosition) {
    case 'top': y = canvasHeight * 0.12; break;
    case 'center': y = canvasHeight * 0.5; break;
    case 'bottom': y = canvasHeight * 0.88; break;
    default: y = canvasHeight * 0.12;
  }

  // Compute X position
  let x;
  const margin = canvasWidth * 0.05;
  switch (align) {
    case 'left': x = margin; break;
    case 'right': x = canvasWidth - margin; break;
    default: x = canvasWidth / 2;
  }

  // Word wrap if needed
  const maxWidth = canvasWidth * 0.85;
  const lines = wrapText(ctx, text, maxWidth);
  const typo = BRAND.typography[level];
  const lineHeight = typo.size * typo.lineHeight * (canvasWidth / 1024);

  // Adjust Y for multi-line centering
  const totalHeight = lines.length * lineHeight;
  let startY = y - totalHeight / 2 + lineHeight / 2;

  for (const line of lines) {
    // Shadow
    if (shadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillText(line, x + 2, startY + 2);
    }

    // Main text
    ctx.fillStyle = color;
    ctx.fillText(line, x, startY);
    startY += lineHeight;
  }

  ctx.restore();
}

/**
 * Render an eyebrow label above a headline.
 */
export function renderEyebrow(ctx, text, options = {}) {
  const { canvasWidth, canvasHeight, y: customY, align = 'center', color } = options;

  if (!text) return;

  ctx.save();

  ctx.font = getCanvasFont('eyebrow', canvasWidth);
  ctx.textAlign = align;
  ctx.letterSpacing = `${BRAND.typography.eyebrow.letterSpacing}em`;

  const x = align === 'center' ? canvasWidth / 2
    : align === 'left' ? canvasWidth * 0.05
    : canvasWidth * 0.95;
  const y = customY || canvasHeight * 0.07;

  ctx.fillStyle = color || BRAND.colors.red.hex;
  ctx.fillText(text.toUpperCase(), x, y);

  ctx.restore();
}

/**
 * Word-wrap text to fit within maxWidth.
 */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let currentLine = words[0] || '';

  for (let i = 1; i < words.length; i++) {
    const testLine = currentLine + ' ' + words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth) {
      lines.push(currentLine);
      currentLine = words[i];
    } else {
      currentLine = testLine;
    }
  }
  lines.push(currentLine);

  return lines;
}
