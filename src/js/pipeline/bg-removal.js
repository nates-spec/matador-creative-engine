// Background removal using Transformers.js + RMBG-1.4
// Fallback chain: WebGPU → WebGL → Server-side API

import { getBestBackend } from '../shared/webgpu-check.js';
import { api } from '../shared/api-client.js';
import { log } from '../shared/logger.js';

let pipeline = null;
let loadingPromise = null;
let currentBackend = null;

const MODEL_ID = 'briaai/RMBG-1.4';

/**
 * Load the segmentation model using the best available backend.
 * Caches the pipeline for reuse across calls.
 * @param {function} [onProgress] - Progress callback ({ status, progress, file })
 * @returns {Promise<object>} The loaded pipeline
 */
async function loadModel(onProgress) {
  if (pipeline) return pipeline;

  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const backend = await getBestBackend();
    currentBackend = backend;
    log.info('bg-removal', `Best backend detected: ${backend}`);

    if (backend === 'cpu') {
      log.warn('bg-removal', 'CPU backend too slow, will use server fallback');
      throw new Error('NO_CLIENT_BACKEND');
    }

    log.info('bg-removal', `Loading RMBG-1.4 model on ${backend}...`);
    const loadStart = performance.now();

    // Dynamic import to avoid loading the large library unless needed
    const { pipeline: createPipeline, env } = await import('@huggingface/transformers');

    // Configure backend
    env.backends.onnx.wasm.proxy = true;
    if (backend === 'webgpu') {
      env.backends.onnx.wasm.numThreads = 1; // WebGPU handles parallelism
    }

    const model = await createPipeline('image-segmentation', MODEL_ID, {
      device: backend,
      progress_callback: onProgress || undefined,
    });

    const loadDuration = Math.round(performance.now() - loadStart);
    log.info('bg-removal', `Model loaded in ${loadDuration}ms on ${backend}`);

    pipeline = model;
    return model;
  })();

  try {
    return await loadingPromise;
  } catch (err) {
    loadingPromise = null;
    throw err;
  }
}

/**
 * Remove background from an image using client-side ML.
 * @param {string|HTMLImageElement|Blob} input - Image source (URL, element, or Blob)
 * @param {object} [options]
 * @param {function} [options.onProgress] - Model loading progress callback
 * @returns {Promise<{ blob: Blob, maskBlob: Blob, width: number, height: number }>}
 */
async function removeBackgroundClient(input, options = {}) {
  const model = await loadModel(options.onProgress);

  // Convert input to a URL string the pipeline can consume
  let imageUrl;
  let revokeUrl = false;

  if (typeof input === 'string') {
    imageUrl = input;
  } else if (input instanceof Blob) {
    imageUrl = URL.createObjectURL(input);
    revokeUrl = true;
  } else if (input instanceof HTMLImageElement) {
    imageUrl = input.src;
  } else {
    throw new Error('Invalid input: provide a URL string, Blob, or HTMLImageElement');
  }

  try {
    const results = await model(imageUrl);

    // RMBG-1.4 returns a single mask for the foreground
    const maskResult = results[0];
    if (!maskResult || !maskResult.mask) {
      throw new Error('No segmentation mask returned');
    }

    // The mask is a RawImage — convert to canvas to apply
    const mask = maskResult.mask;
    const width = mask.width;
    const height = mask.height;

    // Create canvas with the original image
    const img = typeof input === 'string' || input instanceof HTMLImageElement
      ? (input instanceof HTMLImageElement ? input : await loadImg(imageUrl))
      : await loadImg(imageUrl);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Draw original image
    ctx.drawImage(img, 0, 0, width, height);

    // Apply mask as alpha channel
    const imageData = ctx.getImageData(0, 0, width, height);
    const maskData = mask.data; // Uint8Array of mask pixel values

    for (let i = 0; i < maskData.length; i++) {
      // maskData contains grayscale values (0-255)
      // Apply as alpha: white = foreground (keep), black = background (remove)
      imageData.data[i * 4 + 3] = maskData[i];
    }

    ctx.putImageData(imageData, 0, 0);

    // Export cutout and mask as blobs
    const [blob, maskBlob] = await Promise.all([
      canvasToBlob(canvas, 'image/png'),
      maskToBlob(mask),
    ]);

    return { blob, maskBlob, width, height };
  } finally {
    if (revokeUrl) URL.revokeObjectURL(imageUrl);
  }
}

/**
 * Load an image element from a URL.
 */
function loadImg(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * Convert a canvas to a Blob.
 */
function canvasToBlob(canvas, type = 'image/png') {
  return new Promise(resolve => canvas.toBlob(resolve, type));
}

/**
 * Convert a RawImage mask to a PNG Blob.
 */
function maskToBlob(mask) {
  const canvas = document.createElement('canvas');
  canvas.width = mask.width;
  canvas.height = mask.height;
  const ctx = canvas.getContext('2d');
  const imageData = ctx.createImageData(mask.width, mask.height);

  for (let i = 0; i < mask.data.length; i++) {
    const v = mask.data[i];
    imageData.data[i * 4] = v;
    imageData.data[i * 4 + 1] = v;
    imageData.data[i * 4 + 2] = v;
    imageData.data[i * 4 + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvasToBlob(canvas, 'image/png');
}

/**
 * Remove background using the server-side fallback.
 * @param {string} objectId - The object ID to process
 * @returns {Promise<{ cutoutUrl: string }>}
 */
async function removeBackgroundServer(objectId) {
  const result = await api.removeBg(objectId);
  return { cutoutUrl: result.cutoutUrl };
}

/**
 * Remove background with automatic fallback chain.
 * Tries client-side first (WebGPU/WebGL), falls back to server-side.
 *
 * @param {string|Blob} input - Image source for client-side, or objectId for server
 * @param {object} [options]
 * @param {string} [options.objectId] - Object ID for server fallback
 * @param {function} [options.onProgress] - Model loading progress
 * @param {function} [options.onStageChange] - Called with 'client' | 'server' when stage changes
 * @returns {Promise<{ blob?: Blob, maskBlob?: Blob, cutoutUrl?: string, method: string, width?: number, height?: number }>}
 */
export async function removeBackground(input, options = {}) {
  // Try client-side first
  try {
    options.onStageChange?.('client');
    log.action('bg-removal', 'Starting client-side background removal');
    const startTime = performance.now();
    const result = await removeBackgroundClient(input, options);
    const duration = Math.round(performance.now() - startTime);
    log.info('bg-removal', `Client-side BG removal complete (${duration}ms, ${result.width}x${result.height}, backend: ${currentBackend})`);
    return { ...result, method: `client-${currentBackend}` };
  } catch (err) {
    log.warn('bg-removal', `Client-side BG removal failed: ${err.message}, falling back to server`);
  }

  // Fallback to server-side
  if (options.objectId) {
    try {
      options.onStageChange?.('server');
      log.action('bg-removal', `Starting server-side BG removal for ${options.objectId}`);
      const result = await removeBackgroundServer(options.objectId);
      log.info('bg-removal', 'Server-side BG removal complete');
      return { ...result, method: 'server' };
    } catch (err) {
      log.error('bg-removal', `Server-side BG removal also failed: ${err.message}`);
      throw new Error('Background removal failed on all backends');
    }
  }

  log.error('bg-removal', 'No client backend and no objectId for server fallback');
  throw new Error('Background removal failed: no client backend and no objectId for server fallback');
}

/**
 * Check what backend will be used for bg removal.
 * @returns {Promise<{ backend: string, clientCapable: boolean }>}
 */
export async function checkBgRemovalCapability() {
  const backend = await getBestBackend();
  return {
    backend,
    clientCapable: backend !== 'cpu',
  };
}

/**
 * Preload the model in the background so it's ready when needed.
 * @param {function} [onProgress] - Progress callback
 */
export async function preloadBgRemovalModel(onProgress) {
  try {
    await loadModel(onProgress);
    return true;
  } catch {
    return false;
  }
}
