// GET /api/gallery — List composites

export async function onRequestGet(context) {
  const { env, request } = context;
  const url = new URL(request.url);
  const sort = url.searchParams.get('sort') || 'newest';
  const limit = parseInt(url.searchParams.get('limit') || '50');

  try {
    const list = await env.CREATIVE_META.list({ prefix: 'composite:' });
    const composites = [];

    for (const key of list.keys) {
      const data = await env.CREATIVE_META.get(key.name, 'json');
      if (data) {
        composites.push({
          id: data.id,
          finalUrl: data.finalUrl,
          previewUrl: data.previewUrl,
          thumbnailUrl: data.thumbnailUrl,
          scenePreset: data.scenePreset,
          createdAt: data.createdAt,
          cost_usd: data.cost_usd,
        });
      }
    }

    composites.sort((a, b) => {
      const dateA = new Date(a.createdAt);
      const dateB = new Date(b.createdAt);
      return sort === 'newest' ? dateB - dateA : dateA - dateB;
    });

    return new Response(JSON.stringify({ composites: composites.slice(0, limit) }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('List gallery error:', err);
    return new Response(JSON.stringify({ success: false, error: 'Failed to list gallery' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
