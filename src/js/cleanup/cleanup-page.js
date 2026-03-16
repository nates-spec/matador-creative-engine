// Cleanup Page Controller — Wires up the cleanup engine, brush tool, and UI controls

import { CleanupEngine } from './cleanup-engine.js';
import { BrushTool } from './brush-tool.js';
import { History } from '../editor/history.js';
import { showToast } from '../shared/toast.js';
import { api } from '../shared/api-client.js';
import { log } from '../shared/logger.js';
import { initLogViewer } from '../shared/log-viewer.js';

let engine, brush, history;

document.addEventListener('DOMContentLoaded', init);

async function init() {
  const canvas = document.getElementById('cleanup-canvas');
  if (!canvas) return;

  initLogViewer();
  log.info('cleanup', 'Initializing cleanup tool');

  history = new History(30);
  engine = new CleanupEngine(canvas);
  brush = new BrushTool(engine, history);
  brush.attach(canvas);

  // Read URL parameters
  const params = new URLSearchParams(window.location.search);
  const objectId = params.get('id');
  const imageUrl = params.get('image');
  const maskUrl = params.get('mask');

  log.info('cleanup', `Params: objectId=${objectId}, hasImage=${!!imageUrl}, hasMask=${!!maskUrl}`);

  if (!imageUrl) {
    log.error('cleanup', 'No image URL provided, redirecting to home');
    showToast('No image provided. Redirecting...', 'error');
    setTimeout(() => window.location.href = '/', 1500);
    return;
  }

  // Store objectId for saving
  canvas.dataset.objectId = objectId || '';

  // Load the image and mask
  try {
    document.getElementById('cleanup-loading').style.display = 'flex';
    log.info('cleanup', 'Loading image for cleanup...');
    const maskBlob = maskUrl ? await fetch(maskUrl).then(r => r.blob()) : null;
    await engine.loadImage(imageUrl, maskBlob);
    document.getElementById('cleanup-loading').style.display = 'none';
    log.info('cleanup', `Image loaded: ${engine.imageWidth}x${engine.imageHeight}`);
  } catch (err) {
    log.error('cleanup', `Failed to load image: ${err.message}`, { error: err.message });
    showToast('Failed to load image', 'error');
    document.getElementById('cleanup-loading').style.display = 'none';
  }

  // ===== Tool mode buttons =====
  document.getElementById('btn-eraser').addEventListener('click', () => setMode('erase'));
  document.getElementById('btn-restore').addEventListener('click', () => setMode('restore'));

  // ===== Brush size slider =====
  const sizeSlider = document.getElementById('brush-size');
  const sizeLabel = document.getElementById('brush-size-label');
  sizeSlider.addEventListener('input', () => {
    const val = parseInt(sizeSlider.value);
    brush.setSize(val);
    sizeLabel.textContent = `${val}px`;
  });
  brush.setSize(parseInt(sizeSlider.value));

  // ===== Zoom controls =====
  document.getElementById('btn-zoom-in').addEventListener('click', () => {
    engine.setZoom(engine.zoom * 1.3);
    updateZoomLabel();
  });
  document.getElementById('btn-zoom-out').addEventListener('click', () => {
    engine.setZoom(engine.zoom / 1.3);
    updateZoomLabel();
  });
  document.getElementById('btn-zoom-fit').addEventListener('click', () => {
    engine.zoomToFit();
    updateZoomLabel();
  });

  // ===== Undo/Redo =====
  document.getElementById('btn-undo').addEventListener('click', doUndo);
  document.getElementById('btn-redo').addEventListener('click', doRedo);

  // ===== Done button =====
  document.getElementById('btn-done').addEventListener('click', saveCutout);

  // ===== Cancel button =====
  document.getElementById('btn-cancel').addEventListener('click', () => {
    log.action('cleanup', 'Cancelled cleanup, returning to main page');
    window.location.href = '/';
  });

  // ===== Keyboard shortcuts =====
  window.addEventListener('keydown', (e) => {
    // Don't capture if typing in input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'e' || e.key === 'E') setMode('erase');
    if (e.key === 'r' || e.key === 'R') setMode('restore');
    if (e.key === '[') {
      brush.setSize(brush.size - 5);
      sizeSlider.value = brush.size;
      sizeLabel.textContent = `${brush.size}px`;
    }
    if (e.key === ']') {
      brush.setSize(brush.size + 5);
      sizeSlider.value = brush.size;
      sizeLabel.textContent = `${brush.size}px`;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      doUndo();
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
      e.preventDefault();
      doRedo();
    }
    if (e.key === '=' || e.key === '+') {
      engine.setZoom(engine.zoom * 1.2);
      updateZoomLabel();
    }
    if (e.key === '-') {
      engine.setZoom(engine.zoom / 1.2);
      updateZoomLabel();
    }
    if (e.key === '0') {
      engine.zoomToFit();
      updateZoomLabel();
    }
  });

  setMode('erase');
  updateZoomLabel();
}

function setMode(mode) {
  log.action('cleanup', `Tool mode: ${mode}`);
  brush.setMode(mode);
  document.getElementById('btn-eraser').classList.toggle('active', mode === 'erase');
  document.getElementById('btn-restore').classList.toggle('active', mode === 'restore');
}

function doUndo() {
  const snapshot = history.undo();
  if (snapshot) {
    engine.restoreMaskSnapshot(snapshot);
    log.action('cleanup', 'Undo');
  }
}

function doRedo() {
  const snapshot = history.redo();
  if (snapshot) {
    engine.restoreMaskSnapshot(snapshot);
    log.action('cleanup', 'Redo');
  }
}

function updateZoomLabel() {
  const label = document.getElementById('zoom-level');
  if (label) label.textContent = `${Math.round(engine.zoom * 100)}%`;
}

async function saveCutout() {
  const objectId = document.getElementById('cleanup-canvas')?.dataset.objectId;
  const btn = document.getElementById('btn-done');

  log.action('cleanup', `Saving cutout (objectId=${objectId || 'none'})`);

  try {
    btn.disabled = true;
    btn.textContent = 'Saving...';

    const blob = await engine.getCleanedBlob();
    if (!blob) {
      log.error('cleanup', 'No image blob to save');
      showToast('No image to save', 'error');
      return;
    }

    log.info('cleanup', `Cutout blob: ${(blob.size / 1024).toFixed(0)}KB`);

    if (objectId) {
      // Save to server
      await api.saveCutout(objectId, blob);
      log.info('cleanup', `Cutout saved to server for object ${objectId}`);
      showToast('Cutout saved successfully', 'success');
    } else {
      // Download locally if no objectId
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cutout.png';
      a.click();
      URL.revokeObjectURL(url);
      log.info('cleanup', 'Cutout downloaded locally (no objectId)');
      showToast('Cutout downloaded', 'success');
    }

    // Return to main page
    setTimeout(() => {
      window.location.href = '/';
    }, 800);

  } catch (err) {
    log.error('cleanup', `Save cutout error: ${err.message}`, { error: err.message, stack: err.stack?.slice(0, 300) });
    showToast('Failed to save cutout', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Done — Save Cutout';
  }
}
