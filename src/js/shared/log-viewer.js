// Log Viewer UI — Slide-up panel showing activity & error logs in real-time

import { log } from './logger.js';

let panel = null;
let entriesContainer = null;
let isOpen = false;
let autoScroll = true;
let activeFilters = new Set(['info', 'action', 'api', 'warn', 'error']);
let searchQuery = '';
let errorBadge = null;
let errorCountSinceOpen = 0;

const LEVEL_LABELS = {
  info: 'INFO',
  action: 'ACT',
  api: 'API',
  warn: 'WARN',
  error: 'ERR',
};

export function initLogViewer() {
  createToggleButton();
  createPanel();

  // Subscribe to new log entries
  log.subscribe((entry) => {
    if (!entry) {
      // Log cleared
      renderAllEntries();
      updateStatus();
      return;
    }
    appendEntry(entry, true);
    updateStatus();

    // Update error badge when panel is closed
    if (!isOpen && (entry.level === 'error' || entry.level === 'warn')) {
      errorCountSinceOpen++;
      updateErrorBadge();
    }
  });

  // Render existing entries
  renderAllEntries();
}

function createToggleButton() {
  const navbar = document.querySelector('.navbar');
  if (!navbar) return;

  const btn = document.createElement('button');
  btn.className = 'log-toggle-btn';
  btn.innerHTML = `<span>⚡ Log</span><span class="error-badge" id="log-error-badge">0</span>`;
  btn.title = 'Toggle Activity Log (Ctrl+`)';
  btn.addEventListener('click', togglePanel);

  // Insert before hamburger
  const hamburger = navbar.querySelector('.hamburger');
  if (hamburger) {
    navbar.insertBefore(btn, hamburger);
  } else {
    navbar.appendChild(btn);
  }

  errorBadge = btn.querySelector('.error-badge');

  // Keyboard shortcut: Ctrl+` to toggle
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === '`') {
      e.preventDefault();
      togglePanel();
    }
  });
}

function createPanel() {
  panel = document.createElement('div');
  panel.className = 'log-viewer';
  panel.innerHTML = `
    <div class="log-viewer-resize" id="log-resize-handle"></div>
    <div class="log-viewer-toolbar">
      <span class="log-title">Activity Log</span>
      <button class="log-filter-btn active" data-filter="info">Info</button>
      <button class="log-filter-btn active" data-filter="action">Actions</button>
      <button class="log-filter-btn active" data-filter="api">API</button>
      <button class="log-filter-btn active" data-filter="warn">Warn</button>
      <button class="log-filter-btn active" data-filter="error">Errors</button>
      <input type="text" class="log-search" placeholder="Search logs..." id="log-search-input">
      <button class="log-action-btn" id="log-export-btn" title="Export as JSON">Export</button>
      <button class="log-action-btn" id="log-clear-btn" title="Clear all logs">Clear</button>
      <button class="log-action-btn" id="log-close-btn" title="Close panel">✕</button>
    </div>
    <div class="log-entries" id="log-entries"></div>
    <div class="log-viewer-status">
      <span id="log-status-text">0 entries</span>
      <label class="log-autoscroll">
        <input type="checkbox" id="log-autoscroll-check" checked> Auto-scroll
      </label>
    </div>
  `;

  document.body.appendChild(panel);
  entriesContainer = panel.querySelector('#log-entries');

  // Wire up filter buttons
  panel.querySelectorAll('.log-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      if (activeFilters.has(filter)) {
        activeFilters.delete(filter);
        btn.classList.remove('active');
      } else {
        activeFilters.add(filter);
        btn.classList.add('active');
      }
      renderAllEntries();
    });
  });

  // Search
  const searchInput = panel.querySelector('#log-search-input');
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.toLowerCase();
    renderAllEntries();
  });

  // Export
  panel.querySelector('#log-export-btn').addEventListener('click', () => {
    log.exportJSON();
  });

  // Clear
  panel.querySelector('#log-clear-btn').addEventListener('click', () => {
    log.clear();
  });

  // Close
  panel.querySelector('#log-close-btn').addEventListener('click', () => {
    togglePanel();
  });

  // Auto-scroll toggle
  panel.querySelector('#log-autoscroll-check').addEventListener('change', (e) => {
    autoScroll = e.target.checked;
  });

  // Resize handle
  setupResize();
}

function togglePanel() {
  isOpen = !isOpen;
  panel.classList.toggle('open', isOpen);
  document.body.classList.toggle('log-viewer-open', isOpen);

  if (isOpen) {
    errorCountSinceOpen = 0;
    updateErrorBadge();
    renderAllEntries();
    scrollToBottom();
  }
}

function renderAllEntries() {
  if (!entriesContainer) return;

  const filtered = getFilteredEntries();
  entriesContainer.innerHTML = filtered.map(entry => buildEntryHTML(entry, false)).join('');
  updateStatus();

  if (autoScroll) scrollToBottom();
}

function appendEntry(entry, isNew) {
  if (!entriesContainer) return;
  if (!matchesFilters(entry)) return;

  const div = document.createElement('div');
  div.innerHTML = buildEntryHTML(entry, isNew);
  const el = div.firstElementChild;
  entriesContainer.appendChild(el);

  if (autoScroll && isOpen) scrollToBottom();
}

function buildEntryHTML(entry, isNew) {
  const time = formatTime(entry.ts);
  const levelClass = entry.level;
  const levelLabel = LEVEL_LABELS[entry.level] || entry.level;
  const message = escapeHtml(entry.message);
  const category = escapeHtml(entry.category);
  const newClass = isNew ? ' new' : '';
  const levelRowClass = `level-${entry.level}`;

  let dataHTML = '';
  if (entry.data !== undefined && entry.data !== null) {
    const dataStr = typeof entry.data === 'string' ? entry.data : JSON.stringify(entry.data);
    if (dataStr && dataStr !== '{}') {
      dataHTML = `<div class="log-entry-data" title="Click to expand">${escapeHtml(dataStr)}</div>`;
    }
  }

  return `
    <div class="log-entry ${levelRowClass}${newClass}">
      <span class="log-entry-time">${time}</span>
      <span class="log-entry-level ${levelClass}">${levelLabel}</span>
      <span class="log-entry-category">${category}</span>
      <span class="log-entry-message">${message}</span>
      ${dataHTML}
    </div>
  `;
}

function getFilteredEntries() {
  return log.getEntries().filter(entry => matchesFilters(entry));
}

function matchesFilters(entry) {
  if (!activeFilters.has(entry.level)) return false;
  if (searchQuery) {
    const haystack = `${entry.category} ${entry.message} ${JSON.stringify(entry.data || '')}`.toLowerCase();
    if (!haystack.includes(searchQuery)) return false;
  }
  return true;
}

function updateStatus() {
  const statusEl = panel?.querySelector('#log-status-text');
  if (!statusEl) return;

  const all = log.getEntries();
  const filtered = getFilteredEntries();
  const errors = all.filter(e => e.level === 'error').length;
  const warns = all.filter(e => e.level === 'warn').length;

  let text = `${filtered.length} shown / ${all.length} total`;
  if (errors > 0) text += ` · ${errors} error${errors > 1 ? 's' : ''}`;
  if (warns > 0) text += ` · ${warns} warning${warns > 1 ? 's' : ''}`;

  statusEl.textContent = text;
}

function updateErrorBadge() {
  if (!errorBadge) return;
  errorBadge.textContent = errorCountSinceOpen;
  errorBadge.classList.toggle('visible', errorCountSinceOpen > 0);
}

function scrollToBottom() {
  if (entriesContainer) {
    entriesContainer.scrollTop = entriesContainer.scrollHeight;
  }
}

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setupResize() {
  const handle = panel?.querySelector('#log-resize-handle');
  if (!handle) return;

  let startY, startHeight;

  handle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    startY = e.clientY;
    startHeight = panel.offsetHeight;
    document.addEventListener('mousemove', onResize);
    document.addEventListener('mouseup', stopResize);
  });

  function onResize(e) {
    const dy = startY - e.clientY;
    const newHeight = Math.max(200, Math.min(window.innerHeight * 0.85, startHeight + dy));
    panel.style.height = `${newHeight}px`;
  }

  function stopResize() {
    document.removeEventListener('mousemove', onResize);
    document.removeEventListener('mouseup', stopResize);
  }
}
