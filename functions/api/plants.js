export async function onRequestGet(context) {
  try {
    const url = new URL(context.request.url);
    const graveyard = url.searchParams.get('graveyard') === 'true';

    const query = graveyard
      ? "SELECT * FROM plants WHERE isDead = 1 ORDER BY diedAt DESC"
      : "SELECT * FROM plants WHERE isDead = 0 OR isDead IS NULL ORDER BY species";

    const { results } = await context.env.DB.prepare(query).all();
    return Response.json(results);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const { species, nickname, roomId, lightLevel, waterIntervalDays, addedBy } = body;

    // Check plant count (only live plants count toward the limit)
    const { count } = await context.env.DB.prepare(
      "SELECT COUNT(*) as count FROM plants WHERE isDead = 0 OR isDead IS NULL"
    ).first();

    if (count >= 50) {
      return Response.json({ error: "Maximum 50 plants allowed" }, { status: 400 });
    }

    await context.env.DB.prepare(
      `INSERT INTO plants (species, nickname, roomId, lightLevel, waterIntervalDays, addedBy)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(species, nickname, roomId, lightLevel, waterIntervalDays, addedBy).run();

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
