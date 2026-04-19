import "./env.js";
import { createClient } from "graphql-ws";
import WebSocket from "ws";

const HTTP = "http://localhost:4000/graphql";
const WS = "ws://localhost:4000/graphql";
const CHARACTER = process.argv[2] ?? "socrates";
const PROMPT = process.argv[3] ?? "What is courage?";

async function gql(query: string, variables?: Record<string, unknown>) {
  const res = await fetch(HTTP, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await res.json()) as { data?: unknown; errors?: unknown };
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

async function main() {
  const created = (await gql(
    `mutation($id: ID!) { createConversation(characterId: $id) { id } }`,
    { id: CHARACTER },
  )) as { createConversation: { id: string } };
  const conversationId = created.createConversation.id;
  console.log(`→ conversation ${conversationId} with ${CHARACTER}`);

  const client = createClient({
    url: WS,
    webSocketImpl: WebSocket as unknown as typeof globalThis.WebSocket,
  });

  const streamDone = new Promise<void>((resolve, reject) => {
    process.stdout.write("← ");
    const unsub = client.subscribe(
      {
        query: `subscription($id: ID!) {
          messageStream(conversationId: $id) { chunk done }
        }`,
        variables: { id: conversationId },
      },
      {
        next: (msg: {
          data?: { messageStream?: { chunk: string; done: boolean } };
        }) => {
          const m = msg.data?.messageStream;
          if (!m) return;
          if (m.chunk) process.stdout.write(m.chunk);
          if (m.done) {
            process.stdout.write("\n");
            unsub();
            resolve();
          }
        },
        error: (err) => reject(err as Error),
        complete: () => resolve(),
      },
    );
  });

  // Give the subscription a moment to register before the mutation fires.
  await new Promise((r) => setTimeout(r, 300));

  await gql(
    `mutation($c: ID!, $t: String!) {
       sendMessage(conversationId: $c, content: $t) { id role }
     }`,
    { c: conversationId, t: PROMPT },
  );
  console.log(`→ sent: ${PROMPT}`);

  await streamDone;
  await client.dispose();
  console.log("✓ stream complete");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
