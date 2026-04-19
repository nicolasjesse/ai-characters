import { useEffect, useRef, useState } from "react";
import { useMutation, useSubscription } from "urql";
import type { CharacterLite } from "./App";
import { CornerFiligree } from "./components/Filigree";

const CREATE_CONVERSATION = /* GraphQL */ `
  mutation CreateConversation($id: ID!) {
    createConversation(characterId: $id) {
      id
    }
  }
`;

const SEND_MESSAGE = /* GraphQL */ `
  mutation SendMessage($conversationId: ID!, $content: String!) {
    sendMessage(conversationId: $conversationId, content: $content) {
      id
      role
      content
      createdAt
    }
  }
`;

const MESSAGE_STREAM = /* GraphQL */ `
  subscription MessageStream($id: ID!) {
    messageStream(conversationId: $id) {
      messageId
      chunk
      done
    }
  }
`;

type LocalMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
};

export default function ChatView({
  character,
  onBack,
}: {
  character: CharacterLite;
  onBack: () => void;
}) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [, createConversation] = useMutation<{
    createConversation: { id: string };
  }>(CREATE_CONVERSATION);
  const [, sendMessage] = useMutation(SEND_MESSAGE);

  // Create a conversation on mount.
  useEffect(() => {
    let cancelled = false;
    createConversation({ id: character.id }).then((res) => {
      if (cancelled) return;
      if (res.data) setConversationId(res.data.createConversation.id);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.id]);

  // Subscribe to chunks once we have a conversation id.
  useSubscription<
    { messageStream: { messageId: string; chunk: string; done: boolean } },
    unknown
  >(
    {
      query: MESSAGE_STREAM,
      variables: { id: conversationId ?? "" },
      pause: !conversationId,
    },
    (_prev, res) => {
      const chunk = res.messageStream;
      if (!chunk) return res;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.id === chunk.messageId) {
          const updated: LocalMessage = {
            ...last,
            content: last.content + chunk.chunk,
            streaming: !chunk.done,
          };
          return [...prev.slice(0, -1), updated];
        }
        return [
          ...prev,
          {
            id: chunk.messageId,
            role: "assistant",
            content: chunk.chunk,
            streaming: !chunk.done,
          },
        ];
      });
      if (chunk.done) setSending(false);
      return res;
    },
  );

  // Auto-scroll to newest message.
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const content = input.trim();
    if (!content || !conversationId || sending) return;

    setInput("");
    setSending(true);

    // Optimistic user message.
    const localId = `local-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: localId, role: "user", content },
    ]);

    const res = await sendMessage({ conversationId, content });
    if (res.error) {
      console.error(res.error);
      setSending(false);
    }
  }

  return (
    <div className="chat">
      <CornerFiligree corner="tl" className="chat-corner tl" />
      <CornerFiligree corner="tr" className="chat-corner tr" />
      <CornerFiligree corner="bl" className="chat-corner bl" />
      <CornerFiligree corner="br" className="chat-corner br" />

      <aside className="chat-portrait-panel">
        <div className="chat-portrait-frame">
          <img
            className="chat-portrait-img"
            src={character.portraitUrl}
            alt={character.name}
          />
        </div>
        <div className="chat-portrait-plaque">
          <div className="chat-portrait-name">{character.name}</div>
          <div className="chat-portrait-title">{character.title}</div>
        </div>
      </aside>

      <div className="chat-main">
        <div className="chat-header">
          <button className="back-btn" onClick={onBack}>
            ← Return to the hall
          </button>
        </div>

        <div className="chat-scroll" ref={scrollRef}>
        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="chat-empty">
              {character.name} regards you in silence. Say something.
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`bubble bubble-${m.role}`}>
              <div className="bubble-role">
                {m.role === "user" ? "You" : character.name}
              </div>
              <div className="bubble-content">
                {m.content}
                {m.streaming && <span className="cursor">▍</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <form className="composer" onSubmit={handleSubmit}>
        <input
          className="composer-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            conversationId
              ? `Address ${character.name}...`
              : "Opening the channel..."
          }
          disabled={!conversationId || sending}
          autoFocus
        />
        <button
          type="submit"
          className="composer-send"
          disabled={!conversationId || sending || !input.trim()}
        >
          {sending ? "..." : "Send"}
        </button>
      </form>
      </div>
    </div>
  );
}
