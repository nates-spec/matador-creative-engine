// GET /api/objects/:id — Get single object detail
// DELETE /api/objects/:id — Delete object and all R2 files

export async function onRequestGet(context) {
  const { params, env } = context;
  const id = params.id;

  try {
    const data = await env.CREATIVE_META.get(`object:${id}`, 'json');
    if (!data) {
      return jsonResponse({ success: false, error: 'Object not found' }, 404);
    }

    return jsonResponse({ success: true, object: data }, 200);
  } catch (err) {
    console.error('Get object error:', err);
    return jsonResponse({ success: false, error: 'Failed to get object' }, 500);
  }
}

export async function onRequestDelete(context) {
  const { params, env } = context;
  const id = params.id;

  try {
    const data = await env.CREATIVE_META.get(`object:${id}`, 'json');
    if (!data) {
      return jsonResponse({ success: false, error: 'Object not found' }, 404);
    }

    // Delete R2 files
    const keysToDelete = [data.originalKey, data.cutoutKey, data.thumbnailKey].filter(Boolean);
    for (const key of keysToDelete) {
      await env.CREATIVE_ASSETS.delete(key);
    }

    // Delete KV entry
    await env.CREATIVE_META.delete(`object:${id}`);

    return jsonResponse({ success: true }, 200);
  } catch (err) {
    console.error('Delete object error:', err);
    return jsonResponse({ success: false, error: 'Failed to delete object' }, 500);
  }
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
