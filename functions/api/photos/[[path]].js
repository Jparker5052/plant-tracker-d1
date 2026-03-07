// Serve R2 photos through the API (avoids needing a public R2 bucket)
// GET /api/photos/plants/1/abc123.jpg
export async function onRequestGet(context) {
  try {
    const pathParts = context.params.path;
    const key = Array.isArray(pathParts) ? pathParts.join('/') : pathParts;

    if (!key) {
      return new Response('Not found', { status: 404 });
    }

    const object = await context.env.PHOTOS.get(key);

    if (!object) {
      return new Response('Photo not found', { status: 404 });
    }

    const contentType = object.httpMetadata?.contentType || 'image/jpeg';

    return new Response(object.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'ETag': object.httpEtag || ''
      }
    });
  } catch (error) {
    return new Response('Error loading photo', { status: 500 });
  }
}
