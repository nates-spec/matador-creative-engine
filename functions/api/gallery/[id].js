// GET /api/gallery/:id — Get single composite
// DELETE /api/gallery/:id — Delete composite

export async function onRequestGet(context) {
  const { params, env } = context;

  try {
    const data = await env.CREATIVE_META.get(`composite:${params.id}`, 'json');
    if (!data) {
      return jsonResponse({ success: false, error: 'Composite not found' }, 404);
    }
    return jsonResponse({ success: true, composite: data }, 200);
  } catch (err) {
    return jsonResponse({ success: false, error: 'Failed to get composite' }, 500);
  }
}

export async function onRequestDelete(context) {
  const { params, env } = context;

  try {
    const data = await env.CREATIVE_META.get(`composite:${params.id}`, 'json');
    if (!data) {
      return jsonResponse({ success: false, error: 'Composite not found' }, 404);
    }

    // Delete R2 files
    const keysToDelete = [data.finalKey, data.previewKey, data.thumbnailKey].filter(Boolean);
    for (const key of keysToDelete) {
      await env.CREATIVE_OUTPUTS.delete(key);
    }

    await env.CREATIVE_META.delete(`composite:${params.id}`);
    return jsonResponse({ success: true }, 200);
  } catch (err) {
    return jsonResponse({ success: false, error: 'Failed to delete composite' }, 500);
  }
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
