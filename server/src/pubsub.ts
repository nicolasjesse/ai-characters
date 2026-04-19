import { createPubSub } from "graphql-yoga";

export type MessageChunkEvent = {
  conversationId: string;
  messageId: string;
  chunk: string;
  done: boolean;
};

export const pubsub = createPubSub<{
  [topic: `messageStream:${string}`]: [MessageChunkEvent];
}>();
