// Step 2: Create Composite — Product select, background, tagline, mood, canvas preview

import { CompositeEngine } from '../composite/composite-engine.js';
import { getReadyProducts } from './step-references.js';
import { showToast } from '../shared/toast.js';
import { api } from '../shared/api-client.js';
import { onStepActivated } from './app-controller.js';
import { readFileAsDataUrl } from '../shared/image-utils.js';
import { log } from '../shared/logger.js';
import { MOOD_PRESETS, getMoodPreset, interpretMood } from '../composite/mood-styles.js';

let engine = null;
let selectedProductId = null;
let selectedBg = 'gradient:dark-minimal';
let selectedMood = 'urgent';
let autoSuggestBg = true; // auto-switch background when mood changes

const BACKGROUND_TEMPLATES = [
  { id: 'gradient:studio-white', label: 'Product Studio', gradient: 'linear-gradient(135deg, #f0f0f0, #c0c0c0)' },
  { id: 'gradient:residential', label: 'Residential', gradient: 'linear-gradient(180deg, #87CEEB 0%, #5D7B3A 100%)' },
  { id: 'gradient:wildfire', label: 'Wildfire', gradient: 'linear-gradient(180deg, #8B2500, #FF4500 50%, #2a1a0a)' },
  { id: 'gradient:fire-station', label: 'Fire Station', gradient: 'linear-gradient(180deg, #4a4a4a, #2a2a2a)' },
  { id: 'gradient:california', label: 'California', gradient: 'linear-gradient(180deg, #6AAFCF, #8B7355)' },
  { id: 'gradient:dark-minimal', label: 'Dark Minimal', gradient: 'radial-gradient(circle, #2a2a2a, #0d0d0d)' },
];

export function initStepComposite() {
  log.info('composite', 'Initializing Step 2: Create Composite');
  const canvas = document.getElementById('composite-canvas');
  if (!canvas) return;

  engine = new CompositeEngine(canvas);

  setupBackgroundGrid();
  setupMoodCards();
  setupCustomMoodInput();
  setupTaglineInput();
  setupSizeSelector();
  setupExportButton();
  setupBgUpload();

  // Refresh product list when entering step 2
  onStepActivated(2, () => {
    log.action('composite', 'Step 2 activated');
    refreshProductSelect();
  });

  // Initial render
  engine.setMood('urgent');
  engine.setBackground('gradient:dark-minimal');
}

// ===== Product Selection =====
function refreshProductSelect() {
  const grid = document.getElementById('product-select-grid');
  const noMsg = document.getElementById('no-products-msg');
  if (!grid) return;

  const products = getReadyProducts();

  if (products.length === 0) {
    grid.innerHTML = '';
    if (noMsg) noMsg.style.display = 'block';
    return;
  }
  if (noMsg) noMsg.style.display = 'none';

  grid.innerHTML = products.map(p => `
    <div class="product-select-item ${p.id === selectedProductId ? 'selected' : ''}" data-id="${p.id}">
      <img src="${p.cutoutUrl || p.originalUrl || ''}" alt="${p.name}">
    </div>
  `).join('');

  grid.querySelectorAll('.product-select-item').forEach(item => {
    item.addEventListener('click', async () => {
      selectedProductId = item.dataset.id;
      log.action('composite', `Selected product: ${selectedProductId}`);
      grid.querySelectorAll('.product-select-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');

      const product = products.find(p => p.id === selectedProductId);
      if (product) {
        await engine.setProduct(product.cutoutUrl || product.originalUrl);
        updateExportButton();
      }
    });
  });
}

// ===== Background Selection =====
function setupBackgroundGrid() {
  const grid = document.getElementById('bg-select-grid');
  if (!grid) return;

  grid.innerHTML = BACKGROUND_TEMPLATES.map(bg => `
    <div class="bg-select-item ${bg.id === selectedBg ? 'selected' : ''}" data-bg="${bg.id}">
      <div class="bg-gradient" style="background: ${bg.gradient};"></div>
      <span class="bg-select-label">${bg.label}</span>
    </div>
  `).join('');

  grid.querySelectorAll('.bg-select-item').forEach(item => {
    item.addEventListener('click', () => {
      selectedBg = item.dataset.bg;
      autoSuggestBg = false; // user manually chose, stop auto-suggesting
      log.action('composite', `Selected background: ${selectedBg} (auto-suggest disabled)`);
      grid.querySelectorAll('.bg-select-item').forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      engine.setBackground(selectedBg);
      updateExportButton();
    });
  });
}

function setupBgUpload() {
  const input = document.getElementById('bg-file-input');
  if (!input) return;

  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    selectedBg = dataUrl;
    autoSuggestBg = false; // user uploaded custom, stop auto-suggesting

    // Deselect all template items
    document.querySelectorAll('.bg-select-item').forEach(i => i.classList.remove('selected'));

    await engine.setBackground(dataUrl);
    updateExportButton();
    showToast('Custom background loaded', 'success');
    input.value = '';
  });
}

/**
 * Apply the mood's suggested background (if auto-suggest is still on).
 */
function applySuggestedBackground(mood) {
  if (!autoSuggestBg) return;
  const suggested = mood.suggestedBackground;
  if (!suggested) return;

  selectedBg = suggested;
  engine.setBackground(suggested);

  // Update UI selection
  const grid = document.getElementById('bg-select-grid');
  if (grid) {
    grid.querySelectorAll('.bg-select-item').forEach(item => {
      item.classList.toggle('selected', item.dataset.bg === suggested);
    });
  }

  log.info('composite', `Auto-suggested background: ${suggested} for mood "${mood.name}"`);
}

// ===== Mood Cards (dynamic from MOOD_PRESETS) =====
function setupMoodCards() {
  const grid = document.getElementById('mood-grid');
  if (!grid) return;

  // Generate mood cards from MOOD_PRESETS
  grid.innerHTML = Object.values(MOOD_PRESETS).map(mood => `
    <div class="mood-card ${mood.id === selectedMood ? 'selected' : ''}" data-mood="${mood.id}" style="--mood-color: ${mood.accentColor};">
      <div class="mood-card-icon">${mood.icon}</div>
      <div class="mood-card-name">${mood.name}</div>
      <div class="mood-card-desc">${mood.description}</div>
    </div>
  `).join('');

  bindMoodCardClicks(grid);
}

function bindMoodCardClicks(grid) {
  grid.querySelectorAll('.mood-card').forEach(card => {
    card.addEventListener('click', () => {
      selectedMood = card.dataset.mood;
      log.action('composite', `Selected mood: ${selectedMood}`);
      grid.querySelectorAll('.mood-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');

      const mood = getMoodPreset(selectedMood);
      engine.setMood(selectedMood);
      applySuggestedBackground(mood);
    });
  });
}

// ===== Custom Mood Input =====
function setupCustomMoodInput() {
  const input = document.getElementById('custom-mood-input');
  const btn = document.getElementById('custom-mood-btn');
  if (!input || !btn) return;

  const applyCustomMood = () => {
    const value = input.value.trim();
    if (!value) return;

    const mood = interpretMood(value);
    log.action('composite', `Custom mood interpreted: "${value}" → ${JSON.stringify({ accent: mood.accentColor, texture: mood.texture, fontWeight: mood.fontWeight })}`);

    selectedMood = mood.id;
    engine.setMood(mood.id);
    applySuggestedBackground(mood);

    // Deselect preset cards
    const grid = document.getElementById('mood-grid');
    if (grid) {
      grid.querySelectorAll('.mood-card').forEach(c => c.classList.remove('selected'));
    }

    showToast(`Mood "${mood.name}" applied`, 'success');
  };

  btn.addEventListener('click', applyCustomMood);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyCustomMood();
  });
}

// ===== Tagline =====
function setupTaglineInput() {
  const input = document.getElementById('tagline-input');
  if (!input) return;

  input.addEventListener('input', () => {
    engine.setTagline(input.value);
  });
}

// ===== Size Selector =====
function setupSizeSelector() {
  const select = document.getElementById('size-select');
  if (!select) return;

  select.addEventListener('change', () => {
    const [w, h] = select.value.split('x').map(Number);
    engine.setSize(w, h);
  });
}

// ===== Export =====
function setupExportButton() {
  const btn = document.getElementById('btn-export');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    log.action('composite', 'Export initiated', { mood: selectedMood, bg: selectedBg, productId: selectedProductId });
    try {
      btn.disabled = true;
      btn.textContent = 'Exporting...';
      const exportStart = performance.now();

      const blob = await engine.exportBlob();
      if (!blob) {
        log.error('composite', 'Export produced no blob');
        showToast('Export failed', 'error');
        return;
      }

      const exportDuration = Math.round(performance.now() - exportStart);
      log.info('composite', `Export complete (${exportDuration}ms, ${(blob.size / 1024).toFixed(0)}KB)`);

      // Download the file
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `matador-composite-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);

      // Try to save to gallery
      try {
        await api.saveComposite(blob, {
          mood: selectedMood,
          tagline: engine.tagline,
          productId: selectedProductId,
          background: selectedBg,
          createdAt: new Date().toISOString(),
        });
        log.info('composite', 'Composite saved to gallery');
      } catch (err) {
        // Gallery save may fail in dev mode — that's okay
        log.warn('composite', `Could not save to gallery: ${err.message}`);
      }

      showToast('Composite exported!', 'success');
    } catch (err) {
      log.error('composite', `Export error: ${err.message}`, { error: err.message, stack: err.stack?.slice(0, 300) });
      showToast('Export failed', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Export PNG';
      updateExportButton();
    }
  });
}

function updateExportButton() {
  const btn = document.getElementById('btn-export');
  if (btn) {
    btn.disabled = !selectedProductId || !selectedBg;
  }
}
