// WebGPU feature detection

/**
 * Check if WebGPU is available in the current browser.
 * @returns {Promise<boolean>}
 */
export async function isWebGPUAvailable() {
  if (!navigator.gpu) return false;

  try {
    const adapter = await navigator.gpu.requestAdapter();
    return adapter !== null;
  } catch {
    return false;
  }
}

/**
 * Check if WebGL2 is available (fallback for ONNX Runtime).
 * @returns {boolean}
 */
export function isWebGL2Available() {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * Get the best available compute backend for ML inference.
 * @returns {Promise<'webgpu'|'webgl'|'cpu'>}
 */
export async function getBestBackend() {
  if (await isWebGPUAvailable()) return 'webgpu';
  if (isWebGL2Available()) return 'webgl';
  return 'cpu';
}
