import DataLoader from "dataloader";
import { query } from "./db.js";

export type CharacterStats = {
  totalMessages: number;
  avgResponseLength: number;
  rank: number;
};

/**
 * Batches per-character stats into a single SQL query.
 *
 * Before: a `characters { stats { … } }` query runs N+1 SQL calls — one for
 * the list, one stats query per character.
 *
 * After: one query for the list, one query for all stats.
 *
 * Rank is computed globally across *all* characters (not just the loaded
 * batch) via a CTE with RANK() — so the rank a character shows is stable
 * regardless of which subset was requested.
 */
function makeCharacterStatsLoader() {
  return new DataLoader<string, CharacterStats>(async (ids) => {
    const { rows } = await query<{
      id: string;
      total_messages: string;
      avg_response_length: string | null;
      rank: string;
    }>(
      `WITH stats AS (
         SELECT
           c.id,
           COUNT(m.*)::int AS total_messages,
           COALESCE(
             AVG(LENGTH(m.content)) FILTER (WHERE m.role = 'assistant'),
             0
           )::float AS avg_response_length
         FROM characters c
         LEFT JOIN conversations conv ON conv.character_id = c.id
         LEFT JOIN messages      m    ON m.conversation_id = conv.id
         GROUP BY c.id
       ),
       ranked AS (
         SELECT
           id,
           total_messages,
           avg_response_length,
           RANK() OVER (ORDER BY total_messages DESC, id ASC)::int AS rank
         FROM stats
       )
       SELECT * FROM ranked WHERE id = ANY($1::text[])`,
      [ids],
    );

    const byId = new Map<string, CharacterStats>(
      rows.map((r) => [
        r.id,
        {
          totalMessages: Number(r.total_messages),
          avgResponseLength: Number(r.avg_response_length ?? 0),
          rank: Number(r.rank),
        },
      ]),
    );

    return ids.map(
      (id) =>
        byId.get(id) ?? {
          totalMessages: 0,
          avgResponseLength: 0,
          rank: 0,
        },
    );
  });
}

export type Loaders = {
  characterStats: ReturnType<typeof makeCharacterStatsLoader>;
};

export function makeLoaders(): Loaders {
  return {
    characterStats: makeCharacterStatsLoader(),
  };
}
