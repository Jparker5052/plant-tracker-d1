export async function onRequestGet(context) {
  try {
    const { results } = await context.env.DB.prepare(
      "SELECT * FROM care_events ORDER BY performedAt DESC LIMIT 1000"
    ).all();
    return Response.json(results || []);
  } catch (error) {
    return Response.json([], { status: 200 });
  }
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const {
      plantId,
      role,
      type,
      eventType,
      soilMoisture,
      intervalDaysChosen,
      snoozeDays,
      notes,
      performedBy,
      performedAt
    } = body;

    // Ensure the table has all columns (handles existing DBs with old schema)
    const alterStatements = [
      'ALTER TABLE care_events ADD COLUMN type TEXT',
      'ALTER TABLE care_events ADD COLUMN role TEXT',
      'ALTER TABLE care_events ADD COLUMN soilMoisture TEXT',
      'ALTER TABLE care_events ADD COLUMN intervalDaysChosen INTEGER',
      'ALTER TABLE care_events ADD COLUMN snoozeDays INTEGER'
    ];
    for (const sql of alterStatements) {
      try { await context.env.DB.prepare(sql).run(); } catch (e) { /* column exists */ }
    }

    // Use provided performedAt if given, otherwise server time
    const timeExpr = performedAt
      ? `'${performedAt.replace('T', ' ').replace('Z', '').substring(0, 19)}'`
      : "datetime('now')";

    await context.env.DB.prepare(`
      INSERT INTO care_events (
        plantId, eventType, type, performedBy, role,
        soilMoisture, intervalDaysChosen, snoozeDays, notes, performedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ${timeExpr})
    `).bind(
      plantId,
      eventType || type,
      type || eventType,
      performedBy || role,
      role || performedBy,
      soilMoisture || null,
      intervalDaysChosen || null,
      snoozeDays || null,
      notes || null
    ).run();

    return Response.json({ success: true });
  } catch (error) {
    console.error('Care event error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
