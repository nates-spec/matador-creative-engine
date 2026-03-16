// GET /api/objects — List all objects
// POST /api/objects — Create object entry (alternative to /api/upload)

export async function onRequestGet(context) {
  const { env } = context;

  try {
    // List all object keys from KV
    const list = await env.CREATIVE_META.list({ prefix: 'object:' });
    const objects = [];

    for (const key of list.keys) {
      const data = await env.CREATIVE_META.get(key.name, 'json');
      if (data) {
        objects.push({
          id: data.id,
          name: data.name,
          category: data.category,
          subtype: data.subtype,
          thumbnailUrl: data.thumbnailKey ? `/r2/${data.thumbnailKey}` : null,
          cutoutUrl: data.cutoutKey ? `/r2/${data.cutoutKey}` : null,
          uploadedAt: data.uploadedAt,
        });
      }
    }

    // Sort by most recent first
    objects.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));

    return jsonResponse({ objects, total: objects.length }, 200);
  } catch (err) {
    console.error('List objects error:', err);
    return jsonResponse({ success: false, error: 'Failed to list objects' }, 500);
  }
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
