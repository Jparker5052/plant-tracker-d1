// GET /api/plants/:id/photos — list all photos for a plant
export async function onRequestGet(context) {
  try {
    const id = context.params.id;
    const { results } = await context.env.DB.prepare(
      'SELECT * FROM plant_photos WHERE plantId = ? ORDER BY takenAt DESC'
    ).bind(id).all();
    return Response.json(results || []);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/plants/:id/photos — upload a photo (multipart/form-data)
export async function onRequestPost(context) {
  try {
    const id = context.params.id;

    // Ensure plant_photos table exists (idempotent migration)
    try {
      await context.env.PHOTOS; // check binding exists
    } catch(e) {
      return Response.json({ error: 'Photo storage not configured. Please set up an R2 bucket.' }, { status: 503 });
    }

    try {
      await context.env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS plant_photos (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          plantId INTEGER NOT NULL,
          r2Key TEXT NOT NULL,
          caption TEXT,
          takenAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          uploadedBy TEXT NOT NULL,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (plantId) REFERENCES plants(id) ON DELETE CASCADE
        )
      `).run();
    } catch(e) { /* table exists */ }

    const formData = await context.request.formData();
    const file = formData.get('photo');
    const caption = formData.get('caption') || null;
    const takenAt = formData.get('takenAt') || null;
    const uploadedBy = formData.get('uploadedBy') || 'Unknown';

    if (!file || typeof file === 'string') {
      return Response.json({ error: 'No photo provided' }, { status: 400 });
    }

    if (file.size > 8 * 1024 * 1024) {
      return Response.json({ error: 'File too large (max 8MB)' }, { status: 400 });
    }

    const contentType = file.type || 'image/jpeg';
    const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const r2Key = `plants/${id}/${timestamp}-${random}.${ext}`;

    await context.env.PHOTOS.put(r2Key, file.stream(), {
      httpMetadata: { contentType }
    });

    const takenAtExpr = takenAt
      ? `'${takenAt.replace('T', ' ').replace('Z', '').substring(0, 19)}'`
      : "datetime('now')";

    await context.env.DB.prepare(
      `INSERT INTO plant_photos (plantId, r2Key, caption, takenAt, uploadedBy)
       VALUES (?, ?, ?, ${takenAtExpr}, ?)`
    ).bind(id, r2Key, caption, uploadedBy).run();

    return Response.json({ success: true, r2Key });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
