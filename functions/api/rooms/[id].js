export async function onRequestPatch(context) {
  try {
    const id = context.params.id;
    const { name } = await context.request.json();

    if (!name || !name.trim()) {
      return Response.json({ error: 'Room name is required' }, { status: 400 });
    }

    // Check for duplicate name
    const existing = await context.env.DB.prepare(
      "SELECT id FROM rooms WHERE name = ? AND id != ?"
    ).bind(name.trim(), id).first();

    if (existing) {
      return Response.json({ error: 'A room with that name already exists' }, { status: 400 });
    }

    await context.env.DB.prepare(
      "UPDATE rooms SET name = ? WHERE id = ?"
    ).bind(name.trim(), id).run();

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
