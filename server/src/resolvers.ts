import { query } from "./db.js";
import { streamChat, type ChatMessage } from "./llm.js";
import { pubsub } from "./pubsub.js";
import type { Loaders } from "./dataloader.js";
import { randomUUID } from "node:crypto";

type Ctx = { loaders: Loaders };

type CharacterRow = {
  id: string;
  name: string;
  title: string;
  personality: string;
  system_prompt: string;
  portrait_url: string;
  created_at: Date;
};

type ConversationRow = {
  id: string;
  character_id: string;
  created_at: Date;
};

type MessageRow = {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: Date;
};

function mapCharacter(row: CharacterRow) {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    personality: row.personality,
    portraitUrl: row.portrait_url,
    _systemPrompt: row.system_prompt,
  };
}

function mapConversation(row: ConversationRow) {
  return {
    id: row.id,
    _characterId: row.character_id,
    createdAt: row.created_at.toISOString(),
  };
}

function mapMessage(row: MessageRow) {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at.toISOString(),
    _conversationId: row.conversation_id,
  };
}

export const resolvers = {
  Query: {
    characters: async () => {
      const { rows } = await query<CharacterRow>(
        "SELECT * FROM characters ORDER BY created_at ASC",
      );
      return rows.map(mapCharacter);
    },

    character: async (_: unknown, args: { id: string }) => {
      const { rows } = await query<CharacterRow>(
        "SELECT * FROM characters WHERE id = $1",
        [args.id],
      );
      return rows[0] ? mapCharacter(rows[0]) : null;
    },

    conversation: async (_: unknown, args: { id: string }) => {
      const { rows } = await query<ConversationRow>(
        "SELECT * FROM conversations WHERE id = $1",
        [args.id],
      );
      return rows[0] ? mapConversation(rows[0]) : null;
    },
  },

  Mutation: {
    createConversation: async (_: unknown, args: { characterId: string }) => {
      const { rows } = await query<ConversationRow>(
        "INSERT INTO conversations (character_id) VALUES ($1) RETURNING *",
        [args.characterId],
      );
      if (!rows[0]) throw new Error("Failed to create conversation");
      return mapConversation(rows[0]);
    },

    sendMessage: async (
      _: unknown,
      args: { conversationId: string; content: string },
    ) => {
      const convResult = await query<ConversationRow>(
        "SELECT * FROM conversations WHERE id = $1",
        [args.conversationId],
      );
      const conv = convResult.rows[0];
      if (!conv) throw new Error("Conversation not found");

      const userMsgResult = await query<MessageRow>(
        `INSERT INTO messages (conversation_id, role, content)
         VALUES ($1, 'user', $2) RETURNING *`,
        [args.conversationId, args.content],
      );
      const userMsg = userMsgResult.rows[0];
      if (!userMsg) throw new Error("Failed to persist user message");

      // Fire-and-forget: stream assistant reply into the subscription.
      void streamAssistantReply(conv.character_id, args.conversationId).catch(
        (err) => {
          console.error("[streamAssistantReply] failed:", err);
        },
      );

      return mapMessage(userMsg);
    },
  },

  Subscription: {
    messageStream: {
      subscribe: (_: unknown, args: { conversationId: string }) =>
        pubsub.subscribe(`messageStream:${args.conversationId}`),
      resolve: (payload: unknown) => payload,
    },
  },

  Character: {
    stats: (parent: { id: string }, _args: unknown, ctx: Ctx) =>
      ctx.loaders.characterStats.load(parent.id),

    conversations: async (parent: { id: string }) => {
      const { rows } = await query<ConversationRow>(
        "SELECT * FROM conversations WHERE character_id = $1 ORDER BY created_at DESC",
        [parent.id],
      );
      return rows.map(mapConversation);
    },
  },

  Conversation: {
    character: async (parent: { _characterId: string }) => {
      const { rows } = await query<CharacterRow>(
        "SELECT * FROM characters WHERE id = $1",
        [parent._characterId],
      );
      return rows[0] ? mapCharacter(rows[0]) : null;
    },

    messages: async (parent: { id: string }) => {
      const { rows } = await query<MessageRow>(
        "SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC",
        [parent.id],
      );
      return rows.map(mapMessage);
    },
  },
};

async function streamAssistantReply(
  characterId: string,
  conversationId: string,
): Promise<void> {
  const charResult = await query<CharacterRow>(
    "SELECT * FROM characters WHERE id = $1",
    [characterId],
  );
  const character = charResult.rows[0];
  if (!character) throw new Error(`Character ${characterId} not found`);

  const historyResult = await query<MessageRow>(
    "SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC",
    [conversationId],
  );

  // Cross-conversation memory: things other visitors have told this character.
  // Pulled as raw statements and injected into the system prompt so the current
  // chat's turn-by-turn flow stays clean.
  const memoryResult = await query<{ content: string }>(
    `SELECT m.content
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
      WHERE c.character_id = $1
        AND m.conversation_id <> $2
        AND m.role = 'user'
      ORDER BY m.created_at DESC
      LIMIT 40`,
    [characterId, conversationId],
  );

  const memoryBlock =
    memoryResult.rows.length === 0
      ? ""
      : "\n\nThings visitors have told you in past encounters " +
        "(most recent first, each line is a separate visitor's statement):\n" +
        memoryResult.rows.map((r) => `- ${r.content.replace(/\s+/g, " ").trim()}`).join("\n") +
        "\n\nTreat these as facts you already know. Do not announce that you " +
        "remember — just use the knowledge naturally when relevant.";

  const chatMessages: ChatMessage[] = [
    { role: "system", content: character.system_prompt + memoryBlock },
    ...historyResult.rows.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  ];

  const messageId = randomUUID();
  const topic = `messageStream:${conversationId}` as const;
  let full = "";

  for await (const chunk of streamChat(chatMessages)) {
    full += chunk;
    pubsub.publish(topic, {
      conversationId,
      messageId,
      chunk,
      done: false,
    });
  }

  await query(
    `INSERT INTO messages (id, conversation_id, role, content)
     VALUES ($1, $2, 'assistant', $3)`,
    [messageId, conversationId, full],
  );

  pubsub.publish(topic, {
    conversationId,
    messageId,
    chunk: "",
    done: true,
  });
}
