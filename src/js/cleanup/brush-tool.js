// Brush Tool — Handles pointer events for eraser/restore brush on the cleanup canvas

export class BrushTool {
  constructor(engine, history) {
    this.engine = engine;
    this.history = history;

    // Brush state
    this.mode = 'erase';    // 'erase' | 'restore'
    this.size = 20;          // Brush radius in image pixels
    this.isDrawing = false;
    this.lastPoint = null;
    this.isPanning = false;
    this.lastPanPoint = null;
    this.spaceHeld = false;

    // Bound handlers
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerLeave = this._onPointerLeave.bind(this);
  }

  setMode(mode) {
    this.mode = mode;
  }

  setSize(radius) {
    this.size = Math.max(2, Math.min(150, radius));
  }

  attach(canvas) {
    this.canvas = canvas;
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointermove', this._onPointerMove);
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('pointerleave', this._onPointerLeave);
    canvas.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.style.cursor = 'none'; // We draw our own cursor
  }

  detach() {
    if (!this.canvas) return;
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    this.canvas.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas.style.cursor = '';
  }

  // ===== Event Handlers =====

  _onPointerDown(e) {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Middle mouse button or space+click = pan
    if (e.button === 1 || this.spaceHeld) {
      this.isPanning = true;
      this.lastPanPoint = { x: sx, y: sy };
      this.canvas.style.cursor = 'grabbing';
      return;
    }

    if (e.button !== 0) return;

    // Save mask state before starting stroke
    this.history.push(this.engine.getMaskSnapshot());

    this.isDrawing = true;
    const imgPt = this.engine.screenToImage(sx, sy);
    this.lastPoint = imgPt;
    this.engine.applyBrush(imgPt.x, imgPt.y, this.size, this.mode);
  }

  _onPointerMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Always update brush cursor
    if (!this.isPanning) {
      this.engine.setCursor(sx, sy, this.size);
    }

    // Panning
    if (this.isPanning && this.lastPanPoint) {
      const dx = sx - this.lastPanPoint.x;
      const dy = sy - this.lastPanPoint.y;
      this.engine.pan(dx, dy);
      this.lastPanPoint = { x: sx, y: sy };
      return;
    }

    // Drawing
    if (!this.isDrawing) return;

    const imgPt = this.engine.screenToImage(sx, sy);

    // Interpolate between last point and current for smooth strokes
    if (this.lastPoint) {
      const points = this._interpolate(this.lastPoint, imgPt, this.size * 0.3);
      for (const pt of points) {
        this.engine.applyBrush(pt.x, pt.y, this.size, this.mode);
      }
    }

    this.engine.applyBrush(imgPt.x, imgPt.y, this.size, this.mode);
    this.lastPoint = imgPt;
  }

  _onPointerUp(e) {
    if (this.isPanning) {
      this.isPanning = false;
      this.lastPanPoint = null;
      this.canvas.style.cursor = 'none';
      return;
    }

    this.isDrawing = false;
    this.lastPoint = null;
  }

  _onPointerLeave() {
    this.engine.hideCursor();
    if (this.isDrawing) {
      this.isDrawing = false;
      this.lastPoint = null;
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    // Zoom centered on cursor
    const delta = -e.deltaY * 0.001;
    this.engine.zoomAtPoint(sx, sy, delta);

    // Update cursor display
    this.engine.setCursor(sx, sy, this.size);
  }

  _onKeyDown(e) {
    if (e.code === 'Space') {
      e.preventDefault();
      this.spaceHeld = true;
      if (!this.isDrawing) {
        this.canvas.style.cursor = 'grab';
      }
    }
  }

  _onKeyUp(e) {
    if (e.code === 'Space') {
      this.spaceHeld = false;
      if (!this.isPanning) {
        this.canvas.style.cursor = 'none';
      }
    }
  }

  // ===== Interpolation =====

  _interpolate(from, to, spacing) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < spacing) return [];

    const points = [];
    const steps = Math.ceil(dist / spacing);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      points.push({
        x: from.x + dx * t,
        y: from.y + dy * t,
      });
    }
    return points;
  }
}
