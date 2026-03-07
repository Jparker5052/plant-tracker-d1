// DELETE /api/plants/:id/photos/:photoId
export async function onRequestDelete(context) {
  try {
    const { id, photoId } = context.params;

    // Look up the photo to get the R2 key
    const photo = await context.env.DB.prepare(
      'SELECT * FROM plant_photos WHERE id = ? AND plantId = ?'
    ).bind(photoId, id).first();

    if (!photo) {
      return Response.json({ error: 'Photo not found' }, { status: 404 });
    }

    // Delete from R2
    try {
      await context.env.PHOTOS.delete(photo.r2Key);
    } catch(e) {
      // R2 delete errors are non-fatal — proceed to remove DB record
    }

    // Delete from D1
    await context.env.DB.prepare(
      'DELETE FROM plant_photos WHERE id = ?'
    ).bind(photoId).run();

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
