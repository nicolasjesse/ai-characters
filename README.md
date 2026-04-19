# The Hall of Voices

A small cast of AI personas you can chat with. Click a portrait, get a conversation with a distinctive voice — responses stream in chunk-by-chunk over a GraphQL subscription.

![Streaming chat demo](docs-public/demo.gif)

## The cast

Six characters, each with a hand-written system prompt and a generated painted portrait:

| | Character | Voice |
|--|---|---|
| ✦ | **Socrates** — *The Gadfly of Athens* | Answers every question with a sharper question. |
| ✦ | **Marcus Aurelius** — *Emperor and Stoic* | Calm, measured counsel in the register of the *Meditations*. |
| ✦ | **Friedrich Nietzsche** — *The Hammer of Philosophy* | Aphoristic, incendiary, scornful of the herd. |
| ✦ | **Lula** — *O Companheiro Presidente* | Responde em português, caloroso, "meu companheiro", tom de comício. |
| ✦ | **Bolsonaro** — *O Mito* | Responde em português, seco e combativo, tom de caserna. |
| ✦ | **Oscar Wilde** — *The Prince of Paradox* | Epigrams, paradoxes, flamboyantly bored by sincerity. |

## Stack

| Layer | Choice |
|---|---|
| GraphQL server | GraphQL Yoga |
| Subscription transport | `graphql-ws` over WebSocket |
| LLM | OpenAI (`gpt-4o-mini`), streaming |
| Database | PostgreSQL 16 (Docker), raw `pg` driver |
| Batching | DataLoader (single SQL call for per-character stats) |
| Frontend | Vite + React + TypeScript |
| GraphQL client | urql with `subscriptionExchange` + `graphql-ws` |
| Styling | Plain CSS (no framework) |
| Portrait generation | Replicate / `google/nano-banana` |

## How streaming works

```
  Client                                        Server                       OpenAI
   │                                              │                            │
   │── mutation createConversation ──────────────►│                            │
   │◄─────────────────────────── { id }           │                            │
   │                                              │                            │
   │── subscription messageStream(id) ───────────►│   (subscription topic      │
   │                   (WebSocket)                │    opens, waiting)         │
   │                                              │                            │
   │── mutation sendMessage(id, "…") ────────────►│                            │
   │◄──────────────────── { id, role:"user" }     │── chat.completions ───────►│
   │                                              │       (stream:true)        │
   │                                              │                            │
   │◄── chunk "Ah, my friend…" ───────────────────│◄── delta ──────────────────│
   │◄── chunk ", is courage not…" ────────────────│◄── delta ──────────────────│
   │◄── chunk " merely the absence…" ─────────────│◄── delta ──────────────────│
   │                 …                            │             …              │
   │◄── { chunk:"", done:true } ──────────────────│  (persist assistant msg)   │
```

The mutation returns the persisted *user* message synchronously. The assistant reply is produced by a background task that streams OpenAI deltas into a pubsub topic; the client's subscription handler appends each chunk into the current bubble in real time, then closes on `done: true`.

## Run it locally

Prerequisites: Node 20+, Docker, an OpenAI API key. (A Replicate token is only needed to regenerate portraits.)

```bash
cp .env.example .env
# fill in OPENAI_API_KEY

npm install
npm run db:up                       # Postgres in Docker
npm --workspace server run seed     # insert the 6 characters
npm run dev                         # server on :4000, web on :5173
```

Open http://localhost:5173.

## Project scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start server + web concurrently |
| `npm run db:up` / `npm run db:down` | Start / stop the Postgres container |
| `npm --workspace server run seed` | (Re)insert the 6 characters |
| `npm --workspace server run typecheck` | Strict TS check on server |
| `npm --workspace web run typecheck` | Strict TS check on web |
| `npm run portraits` | Regenerate all 6 portraits via Replicate |
| `npm run portrait -- <id>` | Regenerate a single portrait (e.g. `oracle`) |
| `npm run demo:record` | Record a streaming-chat demo video + GIF |

## Layout

```
.
├── docker-compose.yml     Postgres 16
├── server/
│   ├── schema.sql         characters / conversations / messages
│   └── src/
│       ├── schema.graphql typedefs
│       ├── resolvers.ts   queries, mutation, subscription
│       ├── dataloader.ts  batched per-character stats (fixes N+1)
│       ├── llm.ts         OpenAI streaming wrapper
│       ├── pubsub.ts      subscription topic plumbing
│       └── server.ts      Yoga HTTP + graphql-ws WebSocket
├── web/
│   └── src/
│       ├── graphql.ts     urql client (HTTP + WS exchanges)
│       ├── CharacterGrid.tsx
│       ├── ChatView.tsx   streaming bubble, optimistic user message
│       └── theme.css      dark gilded aesthetic
└── tools/
    ├── generate-portraits.ts   Replicate / Flux Schnell, per-character seeds
    └── record-demo.ts          Playwright → webm → GIF for the README
```

## GraphQL schema

```graphql
type Character {
  id: ID!
  name: String!
  title: String!
  personality: String!
  portraitUrl: String!
  stats: CharacterStats!
  conversations: [Conversation!]!
}

type CharacterStats {
  totalMessages: Int!
  avgResponseLength: Float!
  rank: Int!
}

type Message {
  id: ID!
  role: String!          # "user" | "assistant"
  content: String!
  createdAt: String!
}

type Query {
  characters: [Character!]!
  character(id: ID!): Character
  conversation(id: ID!): Conversation
}

type Mutation {
  createConversation(characterId: ID!): Conversation!
  sendMessage(conversationId: ID!, content: String!): Message!
}

type Subscription {
  messageStream(conversationId: ID!): MessageChunk!
}
```

## Notes

- **DataLoader.** The `Character.stats` resolver uses a per-request DataLoader that batches all character stats into one SQL call with a global `RANK()` window function. Without it, rendering the grid of 6 characters fires 7 queries; with it, 2.
- **Streaming discipline.** The frontend subscribes *before* firing the mutation, because the pubsub topic has no replay buffer — chunks published before a subscriber attaches are lost. See the `pause: !conversationId` guard in `ChatView.tsx`.
- **Portrait seeds.** Each character has a deterministic seed in `tools/generate-portraits.ts`, so re-running the script reproduces exactly the same images. Change the seed to reroll a character without touching the others.
