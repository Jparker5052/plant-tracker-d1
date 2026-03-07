export async function onRequestGet(context) {
  const results = {
    tables_created: [],
    columns_added: [],
    rooms_added: [],
    errors: []
  };

  try {
    // Create rooms table
    try {
      await context.env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS rooms (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          orderIndex INTEGER DEFAULT 0
        )
      `).run();
      results.tables_created.push('rooms');
    } catch (e) {
      results.errors.push(`rooms table: ${e.message}`);
    }

    // Create plants table
    try {
      await context.env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS plants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          species TEXT NOT NULL,
          nickname TEXT,
          roomId INTEGER NOT NULL,
          lightLevel TEXT NOT NULL,
          waterIntervalDays INTEGER DEFAULT 7,
          fertilizeIntervalDays INTEGER DEFAULT 30,
          lastWateredAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          lastFertilizedAt DATETIME,
          addedBy TEXT NOT NULL,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          isDead INTEGER DEFAULT 0,
          diedAt DATETIME,
          notes TEXT,
          FOREIGN KEY (roomId) REFERENCES rooms(id)
        )
      `).run();
      results.tables_created.push('plants');
    } catch (e) {
      results.errors.push(`plants table: ${e.message}`);
    }

    // Create care_events table with full schema
    try {
      await context.env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS care_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          plantId INTEGER NOT NULL,
          eventType TEXT NOT NULL,
          type TEXT,
          performedBy TEXT NOT NULL,
          role TEXT,
          performedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          soilMoisture TEXT,
          intervalDaysChosen INTEGER,
          snoozeDays INTEGER,
          notes TEXT,
          FOREIGN KEY (plantId) REFERENCES plants(id) ON DELETE CASCADE
        )
      `).run();
      results.tables_created.push('care_events');
    } catch (e) {
      results.errors.push(`care_events table: ${e.message}`);
    }

    // Migrate existing plants table — add columns if missing
    const plantMigrations = [
      'ALTER TABLE plants ADD COLUMN isDead INTEGER DEFAULT 0',
      'ALTER TABLE plants ADD COLUMN diedAt DATETIME',
      'ALTER TABLE plants ADD COLUMN notes TEXT'
    ];
    for (const sql of plantMigrations) {
      try {
        await context.env.DB.prepare(sql).run();
        results.columns_added.push(sql.split('ADD COLUMN')[1].trim().split(' ')[0]);
      } catch (e) {
        // Column already exists — that's fine
      }
    }

    // Create plant_photos table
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
      results.tables_created.push('plant_photos');
    } catch (e) {
      results.errors.push(`plant_photos table: ${e.message}`);
    }

    // Migrate existing care_events table — add columns if missing
    const eventMigrations = [
      'ALTER TABLE care_events ADD COLUMN type TEXT',
      'ALTER TABLE care_events ADD COLUMN role TEXT',
      'ALTER TABLE care_events ADD COLUMN soilMoisture TEXT',
      'ALTER TABLE care_events ADD COLUMN intervalDaysChosen INTEGER',
      'ALTER TABLE care_events ADD COLUMN snoozeDays INTEGER'
    ];
    for (const sql of eventMigrations) {
      try {
        await context.env.DB.prepare(sql).run();
        results.columns_added.push(sql.split('ADD COLUMN')[1].trim().split(' ')[0]);
      } catch (e) {
        // Column already exists — that's fine
      }
    }

    // Check if rooms already exist
    const roomCheck = await context.env.DB.prepare(
      "SELECT COUNT(*) as count FROM rooms"
    ).first();

    if (roomCheck.count === 0) {
      const defaultRooms = [
        { name: 'Living Room', order: 1 },
        { name: 'Kitchen', order: 2 },
        { name: 'Bedroom', order: 3 },
        { name: 'Bathroom', order: 4 },
        { name: 'Office', order: 5 },
        { name: 'Balcony', order: 6 },
        { name: 'Graveyard', order: 99 }
      ];

      for (const room of defaultRooms) {
        try {
          await context.env.DB.prepare(
            "INSERT INTO rooms (name, orderIndex) VALUES (?, ?)"
          ).bind(room.name, room.order).run();
          results.rooms_added.push(room.name);
        } catch (e) {
          if (!e.message.includes('UNIQUE')) {
            results.errors.push(`Adding ${room.name}: ${e.message}`);
          }
        }
      }
    } else {
      // Ensure Graveyard room exists
      try {
        await context.env.DB.prepare(
          "INSERT OR IGNORE INTO rooms (name, orderIndex) VALUES ('Graveyard', 99)"
        ).run();
        results.rooms_added.push('Graveyard (ensured)');
      } catch (e) {
        // ignore
      }
      results.rooms_added.push(`Already had ${roomCheck.count} rooms`);
    }

    // Add a sample plant if none exist
    const plantCheck = await context.env.DB.prepare(
      "SELECT COUNT(*) as count FROM plants"
    ).first();

    if (plantCheck.count === 0) {
      try {
        await context.env.DB.prepare(
          `INSERT INTO plants (species, nickname, roomId, lightLevel, waterIntervalDays, addedBy)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).bind('Snake Plant', 'Welcome Plant', 1, 'low', 14, 'System').run();
        results.sample_plant = 'Added welcome plant';
      } catch (e) {
        results.errors.push(`Sample plant: ${e.message}`);
      }
    }

    return Response.json({
      success: true,
      message: "Database initialized successfully!",
      details: results
    });

  } catch (error) {
    return Response.json({
      success: false,
      error: error.message,
      details: results
    }, { status: 500 });
  }
}
