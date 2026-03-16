// Step 3: Gallery — View, download, and delete finished composites

import { api } from '../shared/api-client.js';
import { showToast } from '../shared/toast.js';
import { onStepActivated } from './app-controller.js';
import { log } from '../shared/logger.js';

let composites = [];

export function initStepGallery() {
  log.info('gallery', 'Initializing Step 3: Gallery');
  setupLightbox();
  onStepActivated(3, () => {
    log.action('gallery', 'Step 3 activated');
    loadGallery();
  });
}

async function loadGallery() {
  const grid = document.getElementById('gallery-grid');
  const empty = document.getElementById('gallery-empty');
  if (!grid) return;

  try {
    log.info('gallery', 'Loading gallery composites...');
    const result = await api.listGallery({ sort: 'newest' });
    composites = result?.composites || [];
    log.info('gallery', `Loaded ${composites.length} composites`);
  } catch (err) {
    log.warn('gallery', `Could not load gallery: ${err.message}`);
    composites = [];
  }

  if (composites.length === 0) {
    grid.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }

  if (empty) empty.style.display = 'none';

  grid.innerHTML = composites.map(item => `
    <div class="product-card" data-id="${item.id}" data-url="${item.url || ''}">
      <div class="product-card-image" style="background: #1a1a1a;">
        <img src="${item.thumbnailUrl || item.url || ''}" alt="Composite" style="max-width:100%; max-height:100%; object-fit:contain;">
      </div>
      <div class="product-card-info">
        <div class="product-card-name">${item.mood || 'Composite'}</div>
        <div class="product-card-category">${formatDate(item.createdAt)}</div>
      </div>
      <div class="product-card-actions">
        <button data-action="view">View</button>
        <button data-action="download">Download</button>
        <button class="btn-delete" data-action="delete" title="Delete">✕</button>
      </div>
    </div>
  `).join('');

  // Wire up actions
  grid.querySelectorAll('[data-action="view"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      openLightbox(card.dataset.url);
    });
  });

  grid.querySelectorAll('[data-action="download"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      downloadImage(card.dataset.url);
    });
  });

  grid.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const card = btn.closest('.product-card');
      const id = card.dataset.id;
      if (!confirm('Delete this composite?')) return;
      log.action('gallery', `Deleting composite ${id}`);
      try {
        await api.deleteGalleryItem(id);
        composites = composites.filter(c => c.id !== id);
        loadGallery();
        log.info('gallery', `Composite ${id} deleted`);
        showToast('Composite deleted', 'success');
      } catch (err) {
        log.error('gallery', `Failed to delete composite ${id}: ${err.message}`);
        showToast('Failed to delete', 'error');
      }
    });
  });
}

function setupLightbox() {
  const lightbox = document.getElementById('lightbox');
  if (!lightbox) return;

  document.getElementById('lightbox-close')?.addEventListener('click', closeLightbox);
  document.getElementById('lightbox-download')?.addEventListener('click', () => {
    const img = document.getElementById('lightbox-image');
    if (img?.src) downloadImage(img.src);
  });
  document.getElementById('lightbox-delete')?.addEventListener('click', async () => {
    // Find the currently viewed composite
    const img = document.getElementById('lightbox-image');
    const composite = composites.find(c => c.url === img?.src);
    if (!composite) return;
    if (!confirm('Delete this composite?')) return;
    try {
      await api.deleteGalleryItem(composite.id);
      closeLightbox();
      loadGallery();
      showToast('Composite deleted', 'success');
    } catch (err) {
      showToast('Failed to delete', 'error');
    }
  });

  // Close on backdrop click
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
}

function openLightbox(url) {
  if (!url) return;
  const lightbox = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-image');
  if (!lightbox || !img) return;

  img.src = url;
  lightbox.style.display = 'flex';
}

function closeLightbox() {
  const lightbox = document.getElementById('lightbox');
  if (lightbox) lightbox.style.display = 'none';
}

function downloadImage(url) {
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = `matador-composite-${Date.now()}.png`;
  a.click();
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return dateStr;
  }
}
