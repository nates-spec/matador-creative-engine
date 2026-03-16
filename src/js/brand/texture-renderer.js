// Brand texture renderer for Canvas compositing
// Generates and applies brand texture patterns as overlays

import { BRAND } from './brand-system.js';

/**
 * Available texture types.
 */
export const TEXTURE_TYPES = [
  { id: 'none', label: 'No Texture' },
  { id: 'fine_grain', label: 'Fine Grain' },
  { id: 'coarse_grain', label: 'Coarse Grain' },
  { id: 'crosshatch', label: 'Crosshatch' },
  { id: 'diagonal_lines', label: 'Diagonal Lines' },
  { id: 'dot_matrix', label: 'Dot Matrix' },
];

/**
 * Render a texture pattern onto a canvas as a repeating tile.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} textureType
 * @param {number} width
 * @param {number} height
 * @param {number} [opacity] - 0-1, defaults to brand default
 */
export function renderTexture(ctx, textureType, width, height, opacity) {
  if (!textureType || textureType === 'none') return;

  const op = opacity ?? BRAND.defaults.textureOpacity;
  if (op <= 0) return;

  // Create a small tile and repeat it
  const tileSize = 64;
  const tile = createTextureTile(textureType, tileSize);

  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = op;

  const pattern = ctx.createPattern(tile, 'repeat');
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

/**
 * Create a single texture tile canvas.
 */
function createTextureTile(type, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Neutral base
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  switch (type) {
    case 'fine_grain':
      addNoise(ctx, size, 1, 15);
      break;
    case 'coarse_grain':
      addNoise(ctx, size, 3, 30);
      break;
    case 'crosshatch':
      drawLines(ctx, size, 6, 45);
      drawLines(ctx, size, 6, -45);
      break;
    case 'diagonal_lines':
      drawLines(ctx, size, 4, 45);
      break;
    case 'dot_matrix':
      drawDots(ctx, size, 5, 1.2);
      break;
  }

  return canvas;
}

function addNoise(ctx, size, scale, amplitude) {
  const imageData = ctx.getImageData(0, 0, size, size);
  const data = imageData.data;
  for (let y = 0; y < size; y += scale) {
    for (let x = 0; x < size; x += scale) {
      const noise = (Math.random() - 0.5) * amplitude;
      for (let dy = 0; dy < scale && y + dy < size; dy++) {
        for (let dx = 0; dx < scale && x + dx < size; dx++) {
          const i = ((y + dy) * size + (x + dx)) * 4;
          data[i] = 128 + noise;
          data[i + 1] = 128 + noise;
          data[i + 2] = 128 + noise;
        }
      }
    }
  }
  ctx.putImageData(imageData, 0, 0);
}

function drawLines(ctx, size, spacing, angleDeg) {
  const angleRad = angleDeg * Math.PI / 180;
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 0.5;
  ctx.translate(size / 2, size / 2);
  ctx.rotate(angleRad);
  for (let i = -size * 2; i < size * 2; i += spacing) {
    ctx.beginPath();
    ctx.moveTo(i, -size * 2);
    ctx.lineTo(i, size * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDots(ctx, size, spacing, radius) {
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  for (let y = spacing / 2; y < size; y += spacing) {
    for (let x = spacing / 2; x < size; x += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
