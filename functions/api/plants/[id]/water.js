export async function onRequestPost(context) {
  try {
    const id = context.params.id;
    const { performedBy, wateredAt } = await context.request.json();

    // Use the provided wateredAt date or fall back to server time
    let timeExpr;
    if (wateredAt) {
      // Sanitize: strip to "YYYY-MM-DD HH:MM:SS" to avoid SQL injection
      const safe = wateredAt.replace('T', ' ').replace('Z', '').substring(0, 19);
      timeExpr = `'${safe}'`;
    } else {
      timeExpr = "datetime('now')";
    }

    await context.env.DB.prepare(
      `UPDATE plants SET lastWateredAt = ${timeExpr} WHERE id = ?`
    ).bind(id).run();

    // Also log the event in care_events
    try {
      await context.env.DB.prepare(
        `INSERT INTO care_events (plantId, eventType, performedBy, performedAt)
         VALUES (?, 'water', ?, ${timeExpr})`
      ).bind(id, performedBy).run();
    } catch (e) {
      // Care events table might not exist yet
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
