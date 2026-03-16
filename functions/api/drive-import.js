// POST /api/drive-import — List image files from a public Google Drive folder
// Expects JSON body: { folderUrl: "https://drive.google.com/drive/folders/FOLDER_ID" }
// Returns: { success: true, files: [{ id, name, mimeType, thumbnailUrl, downloadUrl }] }

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const { folderUrl } = await request.json();
    if (!folderUrl) {
      return jsonResponse({ success: false, error: 'No folder URL provided' }, 400);
    }

    // Extract folder ID from various Google Drive URL formats
    const folderId = extractFolderId(folderUrl);
    if (!folderId) {
      return jsonResponse({ success: false, error: 'Invalid Google Drive folder URL' }, 400);
    }

    // Google Drive API key (set via: npx wrangler secret put GOOGLE_API_KEY)
    const apiKey = env.GOOGLE_API_KEY;
    if (!apiKey) {
      return jsonResponse({
        success: false,
        error: 'Google API key not configured. Set GOOGLE_API_KEY secret in Cloudflare.',
      }, 500);
    }

    // List image files in the folder
    const files = await listDriveImages(folderId, apiKey);

    return jsonResponse({ success: true, files, folderId }, 200);
  } catch (err) {
    console.error('Drive import error:', err);
    return jsonResponse({ success: false, error: err.message || 'Failed to import from Drive' }, 500);
  }
}

// POST /api/drive-import/download — Download a single Drive file and upload to R2
// Expects JSON body: { fileId, fileName, mimeType, category }
export async function onRequestPut(context) {
  const { request, env } = context;

  try {
    const { fileId, fileName, mimeType, category } = await request.json();
    if (!fileId) {
      return jsonResponse({ success: false, error: 'No fileId provided' }, 400);
    }

    const apiKey = env.GOOGLE_API_KEY;
    if (!apiKey) {
      return jsonResponse({ success: false, error: 'Google API key not configured' }, 500);
    }

    // Download the file from Google Drive
    const downloadUrl = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&key=${apiKey}`;
    const fileRes = await fetch(downloadUrl);
    if (!fileRes.ok) {
      return jsonResponse({ success: false, error: `Failed to download file: ${fileRes.status}` }, 502);
    }

    const contentType = mimeType || fileRes.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await fileRes.arrayBuffer();

    // Validate size (20MB)
    if (arrayBuffer.byteLength > 20 * 1024 * 1024) {
      return jsonResponse({ success: false, error: 'File exceeds 20MB limit' }, 400);
    }

    // Generate unique ID and store in R2
    const id = `obj_${crypto.randomUUID().slice(0, 12)}`;
    const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
    const r2Key = `objects/${id}/original.${ext}`;

    await env.CREATIVE_ASSETS.put(r2Key, arrayBuffer, {
      httpMetadata: { contentType },
    });

    // Create KV metadata entry
    const cleanName = (fileName || 'Untitled').replace(/\.[^.]+$/, '');
    const metadata = {
      id,
      name: cleanName,
      originalKey: r2Key,
      contentType,
      fileSizeBytes: arrayBuffer.byteLength,
      uploadedAt: new Date().toISOString(),
      category: category || null,
      subtype: null,
      cutoutKey: null,
      thumbnailKey: null,
      source: 'google_drive',
      sourceFileId: fileId,
    };

    await env.CREATIVE_META.put(`object:${id}`, JSON.stringify(metadata));

    return jsonResponse({
      success: true,
      object: {
        id,
        name: cleanName,
        category: metadata.category,
        uploadedAt: metadata.uploadedAt,
        fileSizeBytes: metadata.fileSizeBytes,
      },
    }, 200);

  } catch (err) {
    console.error('Drive download error:', err);
    return jsonResponse({ success: false, error: 'Failed to download file from Drive' }, 500);
  }
}

/**
 * Extract folder ID from various Google Drive URL formats.
 */
function extractFolderId(url) {
  // Format: https://drive.google.com/drive/folders/FOLDER_ID
  // Format: https://drive.google.com/drive/folders/FOLDER_ID?usp=sharing
  // Format: https://drive.google.com/drive/u/0/folders/FOLDER_ID
  const patterns = [
    /\/folders\/([a-zA-Z0-9_-]+)/,
    /id=([a-zA-Z0-9_-]+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }

  // Maybe it's just a raw folder ID
  if (/^[a-zA-Z0-9_-]{10,}$/.test(url.trim())) {
    return url.trim();
  }

  return null;
}

/**
 * List image files in a public Google Drive folder using the Drive API v3.
 */
async function listDriveImages(folderId, apiKey) {
  const imageTypes = "mimeType='image/jpeg' or mimeType='image/png' or mimeType='image/webp'";
  const query = `'${folderId}' in parents and (${imageTypes}) and trashed=false`;

  const params = new URLSearchParams({
    q: query,
    key: apiKey,
    fields: 'files(id,name,mimeType,size,thumbnailLink)',
    pageSize: '100',
    orderBy: 'name',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google Drive API error: ${res.status} ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  const files = (data.files || []).map(f => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    size: f.size ? parseInt(f.size, 10) : null,
    thumbnailUrl: f.thumbnailLink || null,
  }));

  return files;
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, PUT, OPTIONS',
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
