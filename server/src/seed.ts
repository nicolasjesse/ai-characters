import { pool, query } from "./db.js";
import { characters } from "./characters.js";

async function main() {
  console.log(`Seeding ${characters.length} characters...`);

  const keepIds = characters.map((c) => c.id);
  const removed = await query<{ id: string }>(
    `DELETE FROM characters WHERE id <> ALL($1::text[]) RETURNING id`,
    [keepIds],
  );
  for (const r of removed.rows) {
    console.log(`  ✗ removed ${r.id}`);
  }

  for (const c of characters) {
    await query(
      `INSERT INTO characters (id, name, title, personality, system_prompt, portrait_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET
         name          = EXCLUDED.name,
         title         = EXCLUDED.title,
         personality   = EXCLUDED.personality,
         system_prompt = EXCLUDED.system_prompt,
         portrait_url  = EXCLUDED.portrait_url`,
      [c.id, c.name, c.title, c.personality, c.systemPrompt, c.portraitUrl],
    );
    console.log(`  ✓ ${c.name} (${c.title})`);
  }

  await pool.end();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
