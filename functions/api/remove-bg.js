// POST /api/remove-bg — Server-side background removal fallback
// Fallback chain: Cloudflare Images → PhotoRoom API

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const { objectId } = await request.json();

    if (!objectId) {
      return jsonResponse({ success: false, error: 'objectId is required' }, 400);
    }

    // Get object metadata
    const objectData = await env.CREATIVE_META.get(`object:${objectId}`, 'json');
    if (!objectData) {
      return jsonResponse({ success: false, error: 'Object not found' }, 404);
    }

    // Get original image from R2
    const originalObj = await env.CREATIVE_ASSETS.get(objectData.originalKey);
    if (!originalObj) {
      return jsonResponse({ success: false, error: 'Original image not found in storage' }, 404);
    }

    const originalBuffer = await originalObj.arrayBuffer();
    let cutoutBuffer = null;
    let method = null;

    // Fallback 1: Cloudflare Images (if account configured)
    if (env.CF_IMAGES_ACCOUNT_HASH) {
      try {
        cutoutBuffer = await removeBgCloudflareImages(originalBuffer, objectData.contentType, env);
        method = 'cloudflare-images';
      } catch (err) {
        console.error('CF Images bg removal failed:', err.message);
      }
    }

    // Fallback 2: PhotoRoom API
    if (!cutoutBuffer && env.PHOTOROOM_API_KEY) {
      try {
        cutoutBuffer = await removeBgPhotoRoom(originalBuffer, objectData.contentType, env);
        method = 'photoroom';
      } catch (err) {
        console.error('PhotoRoom bg removal failed:', err.message);
      }
    }

    if (!cutoutBuffer) {
      return jsonResponse({
        success: false,
        error: 'No server-side background removal service available',
      }, 503);
    }

    // Store cutout in R2
    const cutoutKey = `objects/${objectId}/cutout.png`;
    await env.CREATIVE_ASSETS.put(cutoutKey, cutoutBuffer, {
      httpMetadata: { contentType: 'image/png' },
    });

    // Update object metadata with cutout info
    objectData.cutoutKey = cutoutKey;
    objectData.cutoutUrl = `/r2-assets/${cutoutKey}`;
    objectData.bgRemovalMethod = method;
    await env.CREATIVE_META.put(`object:${objectId}`, JSON.stringify(objectData));

    return jsonResponse({
      success: true,
      cutoutUrl: objectData.cutoutUrl,
      method,
    }, 200);

  } catch (err) {
    console.error('Remove bg error:', err);
    return jsonResponse({ success: false, error: 'Background removal failed' }, 500);
  }
}

/**
 * Remove background using Cloudflare Images API.
 */
async function removeBgCloudflareImages(imageBuffer, contentType, env) {
  const formData = new FormData();
  formData.append('file', new Blob([imageBuffer], { type: contentType }));

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CF_IMAGES_ACCOUNT_HASH}/images/v1`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.CF_API_TOKEN}` },
      body: formData,
    }
  );

  if (!res.ok) {
    throw new Error(`CF Images upload failed: ${res.status}`);
  }

  const data = await res.json();
  const imageId = data.result.id;

  // Fetch with background removal variant
  const bgRemovedRes = await fetch(
    `https://imagedelivery.net/${env.CF_IMAGES_ACCOUNT_HASH}/${imageId}/bg-removed`,
  );

  if (!bgRemovedRes.ok) {
    throw new Error(`CF Images bg removal variant failed: ${bgRemovedRes.status}`);
  }

  return bgRemovedRes.arrayBuffer();
}

/**
 * Remove background using PhotoRoom API.
 */
async function removeBgPhotoRoom(imageBuffer, contentType, env) {
  const formData = new FormData();
  formData.append('image_file', new Blob([imageBuffer], { type: contentType }));

  const res = await fetch('https://sdk.photoroom.com/v1/segment', {
    method: 'POST',
    headers: { 'x-api-key': env.PHOTOROOM_API_KEY },
    body: formData,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`PhotoRoom API failed: ${res.status} — ${errorText}`);
  }

  return res.arrayBuffer();
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
