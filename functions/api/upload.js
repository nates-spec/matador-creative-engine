// POST /api/upload — Upload a product photo to R2

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const name = formData.get('name') || file.name || 'Untitled';
    const category = formData.get('category') || null;

    if (!file || !file.size) {
      return jsonResponse({ success: false, error: 'No file provided' }, 400);
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return jsonResponse({ success: false, error: 'Unsupported file type. Use JPEG, PNG, or WebP.' }, 400);
    }

    // Validate file size (20MB)
    if (file.size > 20 * 1024 * 1024) {
      return jsonResponse({ success: false, error: 'File exceeds 20MB limit' }, 400);
    }

    // Generate unique ID
    const id = `obj_${crypto.randomUUID().slice(0, 12)}`;
    const ext = file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1];
    const r2Key = `objects/${id}/original.${ext}`;

    // Store in R2
    const arrayBuffer = await file.arrayBuffer();
    await env.CREATIVE_ASSETS.put(r2Key, arrayBuffer, {
      httpMetadata: { contentType: file.type },
    });

    // Create KV metadata entry
    const metadata = {
      id,
      name: name.replace(/\.[^.]+$/, ''), // strip extension from name
      originalKey: r2Key,
      contentType: file.type,
      fileSizeBytes: file.size,
      uploadedAt: new Date().toISOString(),
      category: category,
      subtype: null,
      cutoutKey: null,
      thumbnailKey: null,
    };

    await env.CREATIVE_META.put(`object:${id}`, JSON.stringify(metadata));

    return jsonResponse({
      success: true,
      object: {
        id,
        name: metadata.name,
        uploadedAt: metadata.uploadedAt,
        fileSizeBytes: metadata.fileSizeBytes,
      },
    }, 200);

  } catch (err) {
    console.error('Upload error:', err);
    return jsonResponse({ success: false, error: 'Upload failed. Please try again.' }, 500);
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
