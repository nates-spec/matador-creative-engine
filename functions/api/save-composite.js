// POST /api/save-composite — Save a final composite image to R2

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const metadataStr = formData.get('metadata');

    if (!file) {
      return jsonResponse({ success: false, error: 'No file provided' }, 400);
    }

    const metadata = metadataStr ? JSON.parse(metadataStr) : {};
    const id = `comp_${crypto.randomUUID().slice(0, 12)}`;

    // Store final composite
    const finalKey = `composites/${id}/final.png`;
    const arrayBuffer = await file.arrayBuffer();
    await env.CREATIVE_OUTPUTS.put(finalKey, arrayBuffer, {
      httpMetadata: { contentType: 'image/png' },
    });

    // Create KV metadata entry
    const compositeData = {
      id,
      finalKey,
      finalUrl: `/r2-out/${finalKey}`,
      objectIds: metadata.objectIds || [],
      scenePreset: metadata.scenePreset || null,
      brandConfig: metadata.brandConfig || {},
      createdAt: new Date().toISOString(),
      cost_usd: metadata.cost_usd || 0,
    };

    await env.CREATIVE_META.put(`composite:${id}`, JSON.stringify(compositeData));

    return jsonResponse({
      success: true,
      composite: {
        id,
        finalUrl: compositeData.finalUrl,
        createdAt: compositeData.createdAt,
      },
    }, 200);

  } catch (err) {
    console.error('Save composite error:', err);
    return jsonResponse({ success: false, error: 'Failed to save composite' }, 500);
  }
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
