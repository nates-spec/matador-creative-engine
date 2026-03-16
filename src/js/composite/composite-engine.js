// Composite Engine — Canvas-based compositing for product ads
// Layers: background → tint → shadow → product → texture → text → logo

import { getMoodPreset } from './mood-styles.js';
import { BRAND, getCanvasFont, selectLogoVariant } from '../brand/brand-system.js';
import { renderTexture } from '../brand/texture-renderer.js';
import { getRegionLuminance } from '../shared/image-utils.js';

export class CompositeEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // State
    this.background = null;         // HTMLImageElement
    this.backgroundGradient = null;  // Gradient key (for built-in templates)
    this.product = null;             // HTMLImageElement (cutout)
    this.productX = 0;
    this.productY = 0;
    this.productW = 0;
    this.productH = 0;
    this.tagline = '';
    this.mood = 'urgent';
    this.isDragging = false;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;

    this._setupInteraction();
  }

  setSize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
    if (this.product) this._centerProduct();
    this.render();
  }

  async setBackground(src) {
    if (!src) {
      this.background = null;
      this.backgroundGradient = null;
      this.render();
      return;
    }

    // Check if it's a gradient key
    if (src.startsWith('gradient:')) {
      this.backgroundGradient = src.replace('gradient:', '');
      this.background = null;
      this.render();
      return;
    }

    this.backgroundGradient = null;
    this.background = await this._loadImg(src);
    this.render();
  }

  async setProduct(src) {
    if (!src) {
      this.product = null;
      this.render();
      return;
    }
    this.product = await this._loadImg(src);
    this._centerProduct();
    this.render();
  }

  setTagline(text) {
    this.tagline = text || '';
    this.render();
  }

  setMood(moodId) {
    this.mood = moodId;
    this.render();
  }

  _centerProduct() {
    if (!this.product) return;
    const scale = Math.min(
      (this.canvas.width * 0.45) / this.product.width,
      (this.canvas.height * 0.45) / this.product.height,
      1
    );
    this.productW = Math.round(this.product.width * scale);
    this.productH = Math.round(this.product.height * scale);
    this.productX = Math.round((this.canvas.width - this.productW) / 2);
    this.productY = Math.round((this.canvas.height - this.productH) / 2);
  }

  // ===== Rendering =====

  render() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const mood = getMoodPreset(this.mood);

    ctx.clearRect(0, 0, w, h);

    // 1. Background
    this._drawBackground(mood);

    // 2. Background tint
    this._drawTint(mood);

    // 3. Contact shadow under product
    if (this.product) {
      this._drawContactShadow(mood);
    }

    // 4. Product
    if (this.product) {
      ctx.drawImage(this.product, this.productX, this.productY, this.productW, this.productH);
    }

    // 5. Texture overlay
    if (mood.texture && mood.texture !== 'none') {
      renderTexture(ctx, w, h, mood.texture, mood.textureOpacity);
    }

    // 6. Tagline text
    if (this.tagline) {
      this._drawTagline(mood);
    }

    // 7. Logo
    this._drawLogo(mood);
  }

  _drawBackground(mood) {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    if (this.background) {
      // Draw image covering the canvas
      const scale = Math.max(w / this.background.width, h / this.background.height);
      const sw = this.background.width * scale;
      const sh = this.background.height * scale;
      ctx.drawImage(this.background, (w - sw) / 2, (h - sh) / 2, sw, sh);
    } else if (this.backgroundGradient) {
      this._drawGradientBackground(this.backgroundGradient);
    } else {
      // Default: dark gray
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(0, 0, w, h);
    }
  }

  _drawGradientBackground(key) {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    const gradients = {
      'studio-white': () => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
        g.addColorStop(0, '#f0f0f0');
        g.addColorStop(1, '#c0c0c0');
        return g;
      },
      'residential': () => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#87CEEB');
        g.addColorStop(0.5, '#B0D4E8');
        g.addColorStop(1, '#5D7B3A');
        return g;
      },
      'wildfire': () => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#8B2500');
        g.addColorStop(0.3, '#FF4500');
        g.addColorStop(0.6, '#FF6A00');
        g.addColorStop(1, '#2a1a0a');
        return g;
      },
      'fire-station': () => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#4a4a4a');
        g.addColorStop(0.5, '#3a3a3a');
        g.addColorStop(1, '#2a2a2a');
        return g;
      },
      'california': () => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#6AAFCF');
        g.addColorStop(0.4, '#A8D0B0');
        g.addColorStop(1, '#8B7355');
        return g;
      },
      'dark-minimal': () => {
        const g = ctx.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, w * 0.6);
        g.addColorStop(0, '#2a2a2a');
        g.addColorStop(1, '#0d0d0d');
        return g;
      },
    };

    const makeGrad = gradients[key];
    if (makeGrad) {
      ctx.fillStyle = makeGrad();
      ctx.fillRect(0, 0, w, h);
    }
  }

  _drawTint(mood) {
    const { ctx, canvas } = this;
    const t = mood.backgroundTint;
    if (!t || t.a <= 0) return;
    ctx.fillStyle = `rgba(${t.r}, ${t.g}, ${t.b}, ${t.a})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  _drawContactShadow(mood) {
    const { ctx } = this;
    const cx = this.productX + this.productW / 2;
    const cy = this.productY + this.productH - 5;
    const rx = this.productW * 0.4;
    const ry = 12;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = mood.contactShadowColor;
    ctx.filter = 'blur(8px)';
    ctx.fill();
    ctx.filter = 'none';
    ctx.restore();
  }

  _drawTagline(mood) {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    const fontSize = Math.round(w * BRAND.defaults.headlineFontSizeFraction);
    const fontStr = `${mood.fontWeight} ${fontSize}px ${BRAND.fonts.heading.family}, ${BRAND.fonts.heading.fallback}`;

    ctx.font = fontStr;
    ctx.textAlign = 'center';

    const text = mood.textTransform === 'uppercase' ? this.tagline.toUpperCase() : this.tagline;

    // Word wrap
    const maxWidth = w * 0.8;
    const lines = this._wrapText(text, maxWidth);
    const lineHeight = fontSize * 1.15;
    const totalHeight = lines.length * lineHeight;
    const startY = h - totalHeight - h * 0.08;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], w / 2 + 2, startY + i * lineHeight + 2);
    }

    // Text
    ctx.fillStyle = mood.textColor;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], w / 2, startY + i * lineHeight);
    }
  }

  _drawLogo(mood) {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    // Logo position: bottom-right
    const logoSize = Math.round(w * BRAND.defaults.logoSizeFraction);
    const margin = Math.round(w * BRAND.defaults.logoMarginFraction);
    const lx = w - logoSize * 3 - margin;
    const ly = h - logoSize - margin;

    // Sample luminance to pick variant
    const luminance = getRegionLuminance(ctx, lx, ly, logoSize * 3, logoSize);
    const variant = selectLogoVariant(luminance);

    // Text-based logo fallback (since SVG files may not be available)
    const logoFontSize = Math.round(logoSize * 0.6);
    ctx.font = `700 ${logoFontSize}px ${BRAND.fonts.heading.family}, ${BRAND.fonts.heading.fallback}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = variant === 'dark' ? '#1A1A1A' : variant === 'red' ? '#EC1B34' : '#F5F0EB';
    ctx.fillText('MATADOR', w - margin, h - margin);
  }

  _wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let current = '';

    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      const width = this.ctx.measureText(test).width;
      if (width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  // ===== Interaction (drag product) =====

  _setupInteraction() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.product) return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      if (x >= this.productX && x <= this.productX + this.productW &&
          y >= this.productY && y <= this.productY + this.productH) {
        this.isDragging = true;
        this.dragOffsetX = x - this.productX;
        this.dragOffsetY = y - this.productY;
        this.canvas.style.cursor = 'grabbing';
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      this.productX = Math.round(x - this.dragOffsetX);
      this.productY = Math.round(y - this.dragOffsetY);
      this.render();
    });

    this.canvas.addEventListener('pointerup', () => {
      this.isDragging = false;
      this.canvas.style.cursor = 'grab';
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.isDragging = false;
      this.canvas.style.cursor = '';
    });
  }

  // ===== Export =====

  async exportBlob() {
    return new Promise(resolve => this.canvas.toBlob(resolve, 'image/png'));
  }

  // ===== Util =====

  _loadImg(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load: ${src}`));
      img.src = src;
    });
  }
}
