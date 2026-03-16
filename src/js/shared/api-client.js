// API client for Product Composite workflow

import { log } from './logger.js';

const API_BASE = '/api';

class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const method = options.method || 'GET';
  const startTime = performance.now();

  log.api('api-client', `${method} ${path}`, { method, path });

  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...options.headers,
      },
    });

    const duration = Math.round(performance.now() - startTime);

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: 'Unknown error' }));
      const err = new ApiError(body.error || `HTTP ${res.status}`, res.status, body.code);
      log.error('api-client', `${method} ${path} → ${res.status} ${err.message}`, {
        method, path, status: res.status, duration, error: err.message,
      });
      throw err;
    }

    log.api('api-client', `${method} ${path} → ${res.status} (${duration}ms)`, {
      method, path, status: res.status, duration,
    });
    return res.json();
  } catch (err) {
    if (!(err instanceof ApiError)) {
      const duration = Math.round(performance.now() - startTime);
      log.error('api-client', `${method} ${path} network error: ${err.message}`, {
        method, path, duration, error: err.message,
      });
    }
    throw err;
  }
}

export const api = {
  // Upload a product photo with category
  uploadFile(file, name, category) {
    log.action('api-client', `Uploading file "${name}" in category "${category}"`, {
      fileName: file.name, fileSize: file.size, category,
    });
    const formData = new FormData();
    formData.append('file', file);
    if (name) formData.append('name', name);
    if (category) formData.append('category', category);
    return request('/upload', { method: 'POST', body: formData });
  },

  // Server-side background removal fallback
  removeBg(objectId) {
    log.action('api-client', `Server-side BG removal for ${objectId}`);
    return request('/remove-bg', { method: 'POST', body: JSON.stringify({ objectId }) });
  },

  // Save a cleaned-up cutout
  saveCutout(objectId, blob) {
    log.action('api-client', `Saving cutout for ${objectId}`, { blobSize: blob.size });
    const formData = new FormData();
    formData.append('objectId', objectId);
    formData.append('file', blob, 'cutout.png');
    return request('/save-cutout', { method: 'POST', body: formData });
  },

  // Save finished composite
  saveComposite(file, metadata) {
    log.action('api-client', 'Saving composite to gallery', { metadata });
    const formData = new FormData();
    formData.append('file', file);
    formData.append('metadata', JSON.stringify(metadata));
    return request('/save-composite', { method: 'POST', body: formData });
  },

  // Objects (reference photos)
  listObjects() {
    return request('/objects');
  },

  getObject(id) {
    return request(`/objects/${id}`);
  },

  updateObject(id, data) {
    return request(`/objects/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },

  deleteObject(id) {
    log.action('api-client', `Deleting object ${id}`);
    return request(`/objects/${id}`, { method: 'DELETE' });
  },

  // Gallery (finished composites)
  listGallery(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return request(`/gallery${qs ? '?' + qs : ''}`);
  },

  getGalleryItem(id) {
    return request(`/gallery/${id}`);
  },

  deleteGalleryItem(id) {
    log.action('api-client', `Deleting gallery item ${id}`);
    return request(`/gallery/${id}`, { method: 'DELETE' });
  },

  // Google Drive import
  listDriveFolder(folderUrl) {
    log.action('api-client', `Listing Drive folder: ${folderUrl}`);
    return request('/drive-import', { method: 'POST', body: JSON.stringify({ folderUrl }) });
  },

  importDriveFile(fileId, fileName, mimeType, category) {
    log.action('api-client', `Importing Drive file: ${fileName}`, { fileId, category });
    return request('/drive-import', {
      method: 'PUT',
      body: JSON.stringify({ fileId, fileName, mimeType, category }),
    });
  },

  // Brand config
  getBrandConfig() {
    return request('/brand/config');
  },
};
