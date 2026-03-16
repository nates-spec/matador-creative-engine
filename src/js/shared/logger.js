// Activity & Error Logger — Captures all actions, errors, and API calls
// Stores entries in a ring buffer with sessionStorage persistence

const MAX_ENTRIES = 500;
const SESSION_KEY = 'matador_activity_log';

/** @typedef {'info'|'action'|'api'|'warn'|'error'} LogLevel */

/**
 * @typedef {Object} LogEntry
 * @property {number} ts - Timestamp (ms since epoch)
 * @property {LogLevel} level - Log level
 * @property {string} category - Module or subsystem name
 * @property {string} message - Human-readable message
 * @property {object} [data] - Extra structured data
 * @property {number} [duration] - Duration in ms (for API/timed operations)
 */

/** @type {LogEntry[]} */
let entries = [];

/** @type {Set<function>} */
const listeners = new Set();

// Restore from session on load
try {
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (saved) entries = JSON.parse(saved);
} catch { /* ignore parse errors */ }

function persist() {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch { /* sessionStorage full or unavailable */ }
}

function addEntry(level, category, message, data) {
  const entry = {
    ts: Date.now(),
    level,
    category,
    message,
    ...(data !== undefined && data !== null ? { data } : {}),
  };

  entries.push(entry);
  if (entries.length > MAX_ENTRIES) {
    entries = entries.slice(-MAX_ENTRIES);
  }

  persist();
  listeners.forEach(fn => {
    try { fn(entry); } catch { /* listener error */ }
  });

  // Also mirror to console for dev tools
  const consoleFn = level === 'error' ? console.error
    : level === 'warn' ? console.warn
    : console.log;
  consoleFn(`[${level.toUpperCase()}] [${category}] ${message}`, data ?? '');

  return entry;
}

export const log = {
  /** General info */
  info(category, message, data) {
    return addEntry('info', category, message, data);
  },

  /** User action (click, select, toggle, etc.) */
  action(category, message, data) {
    return addEntry('action', category, message, data);
  },

  /** API call (request start — use api() helper for full lifecycle) */
  api(category, message, data) {
    return addEntry('api', category, message, data);
  },

  /** Warning (non-fatal issue) */
  warn(category, message, data) {
    return addEntry('warn', category, message, data);
  },

  /** Error */
  error(category, message, data) {
    return addEntry('error', category, message, data);
  },

  /** Get all log entries */
  getEntries() {
    return [...entries];
  },

  /** Get entries filtered by level(s) */
  getByLevel(...levels) {
    return entries.filter(e => levels.includes(e.level));
  },

  /** Get entries filtered by category */
  getByCategory(category) {
    return entries.filter(e => e.category === category);
  },

  /** Clear all entries */
  clear() {
    entries = [];
    persist();
    listeners.forEach(fn => {
      try { fn(null); } catch { /* ignore */ }
    });
  },

  /** Subscribe to new entries. Returns unsubscribe function. */
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  /** Export all entries as a downloadable JSON file */
  exportJSON() {
    const blob = new Blob(
      [JSON.stringify(entries, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matador-log-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  /** Get error/warning count since a timestamp */
  errorCount(sinceTs = 0) {
    return entries.filter(e => (e.level === 'error' || e.level === 'warn') && e.ts >= sinceTs).length;
  },
};

// ===== Global Error Handlers =====

// Catch unhandled errors
window.addEventListener('error', (event) => {
  log.error('global', `Unhandled error: ${event.message}`, {
    filename: event.filename,
    lineno: event.lineno,
    colno: event.colno,
  });
});

// Catch unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  const message = reason instanceof Error ? reason.message : String(reason);
  log.error('global', `Unhandled promise rejection: ${message}`, {
    stack: reason?.stack?.slice(0, 500),
  });
});

log.info('logger', 'Activity logger initialized');
