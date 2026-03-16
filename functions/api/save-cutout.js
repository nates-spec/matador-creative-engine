// POST /api/save-cutout — Save a user-cleaned cutout PNG back to R2

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const formData = await request.formData();
    const objectId = formData.get('objectId');
    const file = formData.get('file');

    if (!objectId) {
      return jsonResponse({ success: false, error: 'Missing objectId' }, 400);
    }
    if (!file || !file.size) {
      return jsonResponse({ success: false, error: 'No file provided' }, 400);
    }

    // Verify the object exists
    const metaRaw = await env.CREATIVE_META.get(`object:${objectId}`);
    if (!metaRaw) {
      return jsonResponse({ success: false, error: 'Object not found' }, 404);
    }

    const metadata = JSON.parse(metaRaw);
    const cutoutKey = `objects/${objectId}/cutout.png`;

    // Store cleaned cutout in R2
    const arrayBuffer = await file.arrayBuffer();
    await env.CREATIVE_ASSETS.put(cutoutKey, arrayBuffer, {
      httpMetadata: { contentType: 'image/png' },
    });

    // Update KV metadata
    metadata.cutoutKey = cutoutKey;
    metadata.cutoutCleanedAt = new Date().toISOString();
    await env.CREATIVE_META.put(`object:${objectId}`, JSON.stringify(metadata));

    return jsonResponse({
      success: true,
      objectId,
      cutoutKey,
      cleanedAt: metadata.cutoutCleanedAt,
    }, 200);

  } catch (err) {
    console.error('Save cutout error:', err);
    return jsonResponse({ success: false, error: 'Failed to save cutout' }, 500);
  }
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
