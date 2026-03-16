// Step 1: Reference Photos — Upload, BG removal, category filter, Drive import, product grid

import { api } from '../shared/api-client.js';
import { showToast } from '../shared/toast.js';
import { removeBackground, checkBgRemovalCapability, preloadBgRemovalModel } from '../pipeline/bg-removal.js';
import { readFileAsDataUrl } from '../shared/image-utils.js';
import { onStepActivated } from './app-controller.js';
import { BRAND, categorizeByName } from '../brand/brand-system.js';
import { log } from '../shared/logger.js';

let products = [];
let activeCategory = 'all';
let uploadCategory = 'barrel_system';

export function initStepReferences() {
  log.info('references', 'Initializing Step 1: Reference Photos');
  setupUploadZone();
  setupCategoryFilters();
  setupUploadCategorySelect();
  setupDriveImport();
  loadProducts();

  // Reload products when switching to this tab
  onStepActivated(1, () => {
    log.action('references', 'Step 1 activated');
    loadProducts();
  });

  // Preload BG removal model in background
  log.info('references', 'Preloading BG removal model...');
  preloadBgRemovalModel().then(ok => {
    log.info('references', ok ? 'BG removal model preloaded' : 'BG removal model preload skipped (no client backend)');
  }).catch(() => {
    log.warn('references', 'BG removal model preload failed');
  });
}

// ===== Category Filters (generated from BRAND.products) =====
function setupCategoryFilters() {
  const container = document.querySelector('.category-filters');
  if (!container) return;

  // Generate buttons from BRAND.products
  const categories = Object.entries(BRAND.products);
  container.innerHTML = `
    <button class="category-btn active" data-category="all">All</button>
    ${categories.map(([key, cat]) =>
      `<button class="category-btn" data-category="${key}">${cat.label}</button>`
    ).join('')}
  `;

  container.querySelectorAll('.category-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.dataset.category;
      renderProductGrid();
    });
  });
}

function setupUploadCategorySelect() {
  const container = document.getElementById('upload-category-select');
  if (!container) return;

  // Generate buttons from BRAND.products
  const categories = Object.entries(BRAND.products);
  const firstKey = categories[0]?.[0] || 'barrel_system';
  uploadCategory = firstKey;

  container.innerHTML = categories.map(([key, cat], i) =>
    `<button class="category-btn ${i === 0 ? 'active' : ''}" data-upload-category="${key}">${cat.label}</button>`
  ).join('');

  container.querySelectorAll('[data-upload-category]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      container.querySelectorAll('[data-upload-category]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      uploadCategory = btn.dataset.uploadCategory;
    });
  });
}

// ===== Upload Zone =====
function setupUploadZone() {
  const zone = document.getElementById('upload-zone');
  const input = document.getElementById('file-input');
  if (!zone || !input) return;

  // Click to browse
  zone.addEventListener('click', (e) => {
    if (e.target.closest('.category-btn')) return; // Don't trigger on category buttons
    input.click();
  });

  // File selection
  input.addEventListener('change', () => {
    if (input.files.length) handleFiles(Array.from(input.files));
    input.value = '';
  });

  // Drag and drop
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    if (files.length) handleFiles(files);
  });
}

// ===== File Handling =====
async function handleFiles(files) {
  log.action('references', `Processing ${files.length} file(s) for upload`);
  for (const file of files) {
    if (file.size > 20 * 1024 * 1024) {
      log.warn('references', `File "${file.name}" exceeds 20MB limit (${(file.size / 1024 / 1024).toFixed(1)}MB)`);
      showToast(`${file.name} exceeds 20MB limit`, 'error');
      continue;
    }

    log.info('references', `Reading file "${file.name}" (${(file.size / 1024).toFixed(0)}KB)`);
    const dataUrl = await readFileAsDataUrl(file);

    // Add to local state immediately with "processing" status
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const product = {
      id: tempId,
      name: file.name.replace(/\.[^.]+$/, ''),
      category: uploadCategory,
      status: 'processing',
      originalUrl: dataUrl,
      cutoutUrl: null,
    };
    products.unshift(product);
    renderProductGrid();

    // Upload to server (fire and forget for now)
    processFile(file, product);
  }
}

async function processFile(file, product) {
  try {
    // Step 1: Upload
    log.action('references', `Uploading "${product.name}" to server`, { category: product.category });
    const uploadResult = await api.uploadFile(file, product.name, product.category);
    product.id = uploadResult.object.id;
    log.info('references', `Upload complete: "${product.name}" → id=${product.id}`);

    // Step 2: Background removal (client-side)
    try {
      const capability = await checkBgRemovalCapability();
      log.info('references', `BG removal capability: ${JSON.stringify(capability)}`);

      if (capability !== 'none') {
        log.action('references', `Starting client-side BG removal for "${product.name}"`);
        const startBg = performance.now();
        const dataUrl = product.originalUrl;
        const result = await removeBackground(dataUrl);
        const bgDuration = Math.round(performance.now() - startBg);

        if (result && result.blob) {
          product.cutoutUrl = URL.createObjectURL(result.blob);
          product.cutoutBlob = result.blob;
          product.maskBlob = result.maskBlob || null;
          product.status = 'ready';
          log.info('references', `BG removal complete for "${product.name}" (${bgDuration}ms, method: ${result.method || 'client'})`);
        }
      } else {
        // Server-side fallback
        log.action('references', `Using server-side BG removal for "${product.name}"`);
        await api.removeBg(product.id);
        product.status = 'ready';
        log.info('references', `Server BG removal complete for "${product.name}"`);
      }
    } catch (bgErr) {
      log.warn('references', `BG removal failed for "${product.name}", using original: ${bgErr.message}`);
      product.cutoutUrl = product.originalUrl;
      product.status = 'ready';
    }
  } catch (err) {
    log.error('references', `Upload failed for "${product.name}": ${err.message}`, { error: err.message });
    product.status = 'error';
    showToast(`Failed to upload ${product.name}`, 'error');
  }

  renderProductGrid();
}

// ===== Google Drive Import =====
function setupDriveImport() {
  const input = document.getElementById('drive-folder-input');
  const btn = document.getElementById('drive-import-btn');
  const importAllBtn = document.getElementById('drive-import-all-btn');
  if (!input || !btn) return;

  const scanFolder = async () => {
    const url = input.value.trim();
    if (!url) return;

    btn.disabled = true;
    btn.textContent = 'Scanning...';
    const resultsEl = document.getElementById('drive-import-results');
    const statusEl = document.getElementById('drive-import-status');
    const gridEl = document.getElementById('drive-file-grid');
    const actionsEl = document.getElementById('drive-import-actions');

    try {
      log.action('references', `Scanning Drive folder: ${url}`);
      const result = await api.listDriveFolder(url);

      if (!result.files || result.files.length === 0) {
        statusEl.textContent = 'No image files found in this folder.';
        resultsEl.style.display = 'block';
        gridEl.innerHTML = '';
        actionsEl.style.display = 'none';
        return;
      }

      statusEl.textContent = `Found ${result.files.length} image(s). Select files and adjust categories before importing.`;
      resultsEl.style.display = 'block';
      actionsEl.style.display = 'flex';

      // Build category <option> list
      const categoryOptions = Object.entries(BRAND.products)
        .map(([key, cat]) => `<option value="${key}">${cat.label}</option>`)
        .join('');

      // Render file cards with auto-categorization
      gridEl.innerHTML = result.files.map(file => {
        const guessedCategory = categorizeByName(file.name);
        return `
          <div class="drive-file-card selected" data-file-id="${file.id}" data-name="${file.name}" data-mime="${file.mimeType}">
            <div class="drive-file-thumb">
              ${file.thumbnailUrl
                ? `<img src="${file.thumbnailUrl}" alt="${file.name}">`
                : `<span style="color:var(--ash); font-size:0.7rem;">No preview</span>`
              }
            </div>
            <div class="drive-file-info">
              <div class="drive-file-name" title="${file.name}">${file.name}</div>
              <select class="drive-file-category" data-file-id="${file.id}">
                ${categoryOptions.replace(
                  `value="${guessedCategory}"`,
                  `value="${guessedCategory}" selected`
                )}
              </select>
            </div>
          </div>
        `;
      }).join('');

      // Toggle selection on click
      gridEl.querySelectorAll('.drive-file-card').forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target.tagName === 'SELECT') return; // Don't toggle when changing category
          card.classList.toggle('selected');
          updateImportCount();
        });
      });

      updateImportCount();

    } catch (err) {
      log.error('references', `Drive scan failed: ${err.message}`);
      statusEl.textContent = `Error: ${err.message}`;
      resultsEl.style.display = 'block';
      gridEl.innerHTML = '';
      actionsEl.style.display = 'none';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Scan Folder';
    }
  };

  btn.addEventListener('click', scanFolder);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') scanFolder();
  });

  // Import selected files
  if (importAllBtn) {
    importAllBtn.addEventListener('click', importSelectedDriveFiles);
  }
}

function updateImportCount() {
  const selected = document.querySelectorAll('.drive-file-card.selected:not(.imported)');
  const countEl = document.querySelector('.drive-import-count');
  const btn = document.getElementById('drive-import-all-btn');

  if (btn) {
    btn.textContent = `Import Selected (${selected.length})`;
    btn.disabled = selected.length === 0;
  }
}

async function importSelectedDriveFiles() {
  const cards = document.querySelectorAll('.drive-file-card.selected:not(.imported)');
  if (cards.length === 0) return;

  const btn = document.getElementById('drive-import-all-btn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Importing...';
  }

  let imported = 0;
  let failed = 0;

  for (const card of cards) {
    const fileId = card.dataset.fileId;
    const fileName = card.dataset.name;
    const mimeType = card.dataset.mime;
    const categorySelect = card.querySelector('.drive-file-category');
    const category = categorySelect ? categorySelect.value : 'barrel_system';

    try {
      log.action('references', `Importing Drive file: ${fileName}`, { fileId, category });
      const result = await api.importDriveFile(fileId, fileName, mimeType, category);

      if (result.success) {
        // Add to local products list
        products.unshift({
          id: result.object.id,
          name: result.object.name,
          category: result.object.category || category,
          status: 'ready',
          originalUrl: null, // Will load from server on next refresh
          cutoutUrl: null,
        });
        card.classList.add('imported');
        card.classList.remove('selected');
        imported++;
      }
    } catch (err) {
      log.error('references', `Failed to import "${fileName}": ${err.message}`);
      failed++;
    }
  }

  renderProductGrid();
  updateImportCount();

  if (btn) {
    btn.disabled = false;
    btn.textContent = `Import Selected (0)`;
  }

  if (imported > 0) showToast(`Imported ${imported} file(s)`, 'success');
  if (failed > 0) showToast(`${failed} file(s) failed to import`, 'error');

  // Reload from server to get proper URLs
  loadProducts();
}

// ===== Load Products from Server =====
async function loadProducts() {
  log.info('references', 'Loading products from server...');
  try {
    const result = await api.listObjects();
    if (result && result.objects) {
      // Merge server products with local ones (keep locally processed ones)
      const serverProducts = result.objects.map(obj => ({
        id: obj.id,
        name: obj.name,
        category: obj.category || 'barrel_system',
        status: 'ready',
        originalUrl: obj.originalUrl || null,
        cutoutUrl: obj.cutoutUrl || obj.originalUrl || null,
      }));

      // Keep any locally-processing products, add server ones that aren't already local
      const localIds = new Set(products.filter(p => p.status === 'processing').map(p => p.id));
      const merged = [
        ...products.filter(p => p.status === 'processing'),
        ...serverProducts.filter(p => !localIds.has(p.id)),
      ];
      products = merged;
      log.info('references', `Loaded ${serverProducts.length} products from server, ${products.length} total`);
    }
  } catch (err) {
    // Server not available (dev mode without wrangler) — just use local products
    log.warn('references', `Could not load products from server: ${err.message}`);
  }
  renderProductGrid();
}

// ===== Render Product Grid =====
function renderProductGrid() {
  const grid = document.getElementById('product-grid');
  const empty = document.getElementById('empty-state');
  if (!grid) return;

  const filtered = activeCategory === 'all'
    ? products
    : products.filter(p => p.category === activeCategory);

  if (filtered.length === 0) {
    grid.innerHTML = '';
    if (empty) empty.style.display = 'block';
    return;
  }

  if (empty) empty.style.display = 'none';

  // Build category <option> list for the editable dropdown
  const categoryOptions = Object.entries(BRAND.products)
    .map(([key, cat]) => `<option value="${key}">${cat.label}</option>`)
    .join('');

  grid.innerHTML = filtered.map(product => {
    const imgSrc = product.cutoutUrl || product.originalUrl || '';
    const isProcessing = product.status === 'processing';

    return `
      <div class="product-card" data-id="${product.id}">
        <div class="product-card-image">
          ${isProcessing
            ? '<div class="spinner"></div>'
            : imgSrc ? `<img src="${imgSrc}" alt="${product.name}">` : '<div class="spinner"></div>'
          }
          <span class="product-status ${product.status}">${product.status === 'processing' ? 'Processing' : 'Ready'}</span>
        </div>
        <div class="product-card-info">
          <div class="product-card-name">${product.name}</div>
          <select class="product-card-category-select" data-product-id="${product.id}">
            ${categoryOptions.replace(
              `value="${product.category}"`,
              `value="${product.category}" selected`
            )}
          </select>
        </div>
        <div class="product-card-actions">
          <button class="btn-cleanup" data-action="cleanup" ${isProcessing ? 'disabled' : ''}>Clean Up</button>
          <button class="btn-delete" data-action="delete" title="Delete">✕</button>
        </div>
      </div>
    `;
  }).join('');

  // Wire up category change
  grid.querySelectorAll('.product-card-category-select').forEach(select => {
    select.addEventListener('change', async () => {
      const productId = select.dataset.productId;
      const newCategory = select.value;
      const product = products.find(p => p.id === productId);
      if (product) {
        product.category = newCategory;
        log.action('references', `Changed category for "${product.name}" → ${newCategory}`);
        // Persist to server
        try {
          await api.updateObject(productId, { category: newCategory });
        } catch {
          // Server update may fail in dev — that's ok, local state is updated
        }
      }
    });
  });

  // Wire up action buttons
  grid.querySelectorAll('[data-action="cleanup"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      const id = card?.dataset.id;
      const product = products.find(p => p.id === id);
      if (product) openCleanup(product);
    });
  });

  grid.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      const id = card?.dataset.id;
      if (id && confirm('Delete this product photo?')) deleteProduct(id);
    });
  });
}

function openCleanup(product) {
  const imageUrl = product.cutoutUrl || product.originalUrl;
  if (!imageUrl) {
    showToast('No image available', 'error');
    return;
  }
  // Navigate to cleanup page with params
  const params = new URLSearchParams({
    id: product.id,
    image: imageUrl,
  });
  if (product.maskBlob) {
    // Store mask blob temporarily in sessionStorage
    const reader = new FileReader();
    reader.onloadend = () => {
      sessionStorage.setItem('cleanup_mask', reader.result);
      window.location.href = `/cleanup.html?${params}`;
    };
    reader.readAsDataURL(product.maskBlob);
  } else {
    window.location.href = `/cleanup.html?${params}`;
  }
}

async function deleteProduct(id) {
  log.action('references', `Deleting product ${id}`);
  try {
    await api.deleteObject(id);
    products = products.filter(p => p.id !== id);
    renderProductGrid();
    log.info('references', `Product ${id} deleted successfully`);
    showToast('Product deleted', 'success');
  } catch (err) {
    log.warn('references', `Server delete failed for ${id}, removing locally: ${err.message}`);
    // If server delete fails, just remove locally
    products = products.filter(p => p.id !== id);
    renderProductGrid();
  }
}

/** Get all ready products (used by Step 2) */
export function getReadyProducts() {
  return products.filter(p => p.status === 'ready');
}
