// Cleanup Engine — Canvas-based BG cleanup with zoom/pan and mask editing
// Renders an image on a checkerboard with editable alpha mask

export class CleanupEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // Image data
    this.image = null;          // HTMLImageElement
    this.imageData = null;      // ImageData (original pixels)
    this.maskData = null;       // Uint8Array (editable alpha mask)
    this.originalMask = null;   // Uint8Array (auto-BG-removal mask — for restore brush)

    // View state
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.minZoom = 0.25;
    this.maxZoom = 8;

    // Offscreen canvases
    this.checkerCanvas = null;
    this.checkerPattern = null;
    this.offscreen = null;
    this.offCtx = null;

    // Brush cursor
    this.cursorX = -1;
    this.cursorY = -1;
    this.cursorRadius = 20;
    this.cursorVisible = false;

    this._createCheckerboard();
    this._setupResizeObserver();
  }

  /** Load an image and its BG-removal mask. */
  async loadImage(imageUrl, maskBlob) {
    // Load the original image
    this.image = await this._loadImg(imageUrl);

    // Get original pixel data
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = this.image.width;
    tmpCanvas.height = this.image.height;
    const tmpCtx = tmpCanvas.getContext('2d');
    tmpCtx.drawImage(this.image, 0, 0);
    this.imageData = tmpCtx.getImageData(0, 0, this.image.width, this.image.height);

    // If we have a mask blob, use it. Otherwise create fully opaque mask.
    if (maskBlob) {
      const maskImg = await this._loadImg(URL.createObjectURL(maskBlob));
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = this.image.width;
      maskCanvas.height = this.image.height;
      const maskCtx = maskCanvas.getContext('2d');
      maskCtx.drawImage(maskImg, 0, 0, this.image.width, this.image.height);
      const maskImageData = maskCtx.getImageData(0, 0, this.image.width, this.image.height);

      // Extract alpha from mask (grayscale — use red channel)
      this.maskData = new Uint8Array(this.image.width * this.image.height);
      for (let i = 0; i < this.maskData.length; i++) {
        this.maskData[i] = maskImageData.data[i * 4]; // R channel as mask
      }
      URL.revokeObjectURL(maskImg.src);
    } else {
      // If no mask, use the existing alpha channel from the cutout image
      this.maskData = new Uint8Array(this.image.width * this.image.height);
      for (let i = 0; i < this.maskData.length; i++) {
        this.maskData[i] = this.imageData.data[i * 4 + 3]; // alpha channel
      }
    }

    // Save a copy of the original mask for restore brush
    this.originalMask = new Uint8Array(this.maskData);

    // Create offscreen canvas for compositing
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.image.width;
    this.offscreen.height = this.image.height;
    this.offCtx = this.offscreen.getContext('2d');

    // Fit to view
    this.zoomToFit();
    this.render();
  }

  /** Apply brush at image coordinates. mode: 'erase' | 'restore' */
  applyBrush(imgX, imgY, radius, mode) {
    if (!this.maskData) return;

    const w = this.image.width;
    const h = this.image.height;
    const r2 = radius * radius;

    const minX = Math.max(0, Math.floor(imgX - radius));
    const maxX = Math.min(w - 1, Math.ceil(imgX + radius));
    const minY = Math.max(0, Math.floor(imgY - radius));
    const maxY = Math.min(h - 1, Math.ceil(imgY + radius));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - imgX;
        const dy = y - imgY;
        if (dx * dx + dy * dy <= r2) {
          const idx = y * w + x;
          if (mode === 'erase') {
            this.maskData[idx] = 0;
          } else if (mode === 'restore') {
            this.maskData[idx] = this.originalMask[idx];
          }
        }
      }
    }

    this.render();
  }

  /** Get a snapshot of the current mask for undo/redo. */
  getMaskSnapshot() {
    return new Uint8Array(this.maskData);
  }

  /** Restore a mask snapshot. */
  restoreMaskSnapshot(snapshot) {
    this.maskData = new Uint8Array(snapshot);
    this.render();
  }

  /** Export the cleaned image as a PNG Blob. */
  async getCleanedBlob() {
    if (!this.imageData || !this.maskData) return null;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = this.image.width;
    exportCanvas.height = this.image.height;
    const ctx = exportCanvas.getContext('2d');

    // Apply mask to image data
    const data = new ImageData(
      new Uint8ClampedArray(this.imageData.data),
      this.image.width,
      this.image.height
    );
    for (let i = 0; i < this.maskData.length; i++) {
      data.data[i * 4 + 3] = this.maskData[i];
    }
    ctx.putImageData(data, 0, 0);

    return new Promise(resolve => exportCanvas.toBlob(resolve, 'image/png'));
  }

  // ===== View Controls =====

  setZoom(level) {
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, level));
    this.render();
  }

  zoomToFit() {
    if (!this.image) return;
    const scaleX = this.canvas.width / this.image.width;
    const scaleY = this.canvas.height / this.image.height;
    this.zoom = Math.min(scaleX, scaleY) * 0.9;
    this.panX = (this.canvas.width - this.image.width * this.zoom) / 2;
    this.panY = (this.canvas.height - this.image.height * this.zoom) / 2;
    this.render();
  }

  zoomAtPoint(screenX, screenY, delta) {
    const oldZoom = this.zoom;
    const newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * (1 + delta)));

    // Zoom centered on cursor position
    const ratio = newZoom / oldZoom;
    this.panX = screenX - (screenX - this.panX) * ratio;
    this.panY = screenY - (screenY - this.panY) * ratio;
    this.zoom = newZoom;
    this.render();
  }

  pan(dx, dy) {
    this.panX += dx;
    this.panY += dy;
    this.render();
  }

  /** Convert screen coordinates to image coordinates. */
  screenToImage(screenX, screenY) {
    return {
      x: (screenX - this.panX) / this.zoom,
      y: (screenY - this.panY) / this.zoom,
    };
  }

  /** Update brush cursor position for rendering. */
  setCursor(screenX, screenY, radius) {
    this.cursorX = screenX;
    this.cursorY = screenY;
    this.cursorRadius = radius;
    this.cursorVisible = true;
    this.render();
  }

  hideCursor() {
    this.cursorVisible = false;
    this.render();
  }

  // ===== Rendering =====

  render() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Draw checkerboard background (full canvas)
    if (this.checkerPattern) {
      ctx.fillStyle = this.checkerPattern;
      ctx.fillRect(0, 0, w, h);
    }

    if (!this.image || !this.maskData) return;

    // Composite the masked image onto offscreen canvas
    const imgData = new ImageData(
      new Uint8ClampedArray(this.imageData.data),
      this.image.width,
      this.image.height
    );
    for (let i = 0; i < this.maskData.length; i++) {
      imgData.data[i * 4 + 3] = this.maskData[i];
    }
    this.offCtx.clearRect(0, 0, this.offscreen.width, this.offscreen.height);
    this.offCtx.putImageData(imgData, 0, 0);

    // Draw the masked image at current zoom/pan
    ctx.save();
    ctx.translate(this.panX, this.panY);
    ctx.scale(this.zoom, this.zoom);

    // Draw a subtle border around the image area
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1 / this.zoom;
    ctx.strokeRect(0, 0, this.image.width, this.image.height);

    // Draw the image
    ctx.drawImage(this.offscreen, 0, 0);
    ctx.restore();

    // Draw brush cursor
    if (this.cursorVisible && this.cursorX >= 0) {
      const brushScreenRadius = this.cursorRadius * this.zoom;
      ctx.beginPath();
      ctx.arc(this.cursorX, this.cursorY, brushScreenRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(this.cursorX, this.cursorY, brushScreenRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
  }

  // ===== Internal =====

  _createCheckerboard() {
    const size = 16;
    this.checkerCanvas = document.createElement('canvas');
    this.checkerCanvas.width = size * 2;
    this.checkerCanvas.height = size * 2;
    const ctx = this.checkerCanvas.getContext('2d');
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, size * 2, size * 2);
    ctx.fillStyle = '#3a3a3a';
    ctx.fillRect(0, 0, size, size);
    ctx.fillRect(size, size, size, size);
    // Pattern will be created after canvas is ready
    this._updateCheckerPattern();
  }

  _updateCheckerPattern() {
    if (this.checkerCanvas && this.ctx) {
      this.checkerPattern = this.ctx.createPattern(this.checkerCanvas, 'repeat');
    }
  }

  _setupResizeObserver() {
    const ro = new ResizeObserver(() => {
      this.canvas.width = this.canvas.clientWidth;
      this.canvas.height = this.canvas.clientHeight;
      this._updateCheckerPattern();
      this.render();
    });
    ro.observe(this.canvas);
  }

  _loadImg(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      img.src = src;
    });
  }
}
