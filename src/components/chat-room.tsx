"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Send } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Message = { id: string; sender_id: string; body: string; created_at: string };
type ConnectionStatus = "connecting" | "connected" | "offline";

function mergeMessages(current: Message[], incoming: Message[]) {
  const messagesById = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => messagesById.set(message.id, message));
  return [...messagesById.values()].sort((left, right) =>
    left.created_at.localeCompare(right.created_at) || left.id.localeCompare(right.id),
  );
}

export function ChatRoom({ conversationId, currentUserId, initialMessages }: {
  conversationId: string;
  currentUserId: string;
  initialMessages: Message[];
}) {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(configured ? "connecting" : "offline");
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    let active = true;
    const channel = supabase.channel(`conversation:${conversationId}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      }, (payload) => {
        setMessages((current) => mergeMessages(current, [payload.new as Message]));
      })
      .subscribe(async (status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setConnectionStatus("connected");
          setError("");
          const { data, error: historyError } = await supabase.from("messages")
            .select("id,sender_id,body,created_at")
            .eq("conversation_id", conversationId)
            .order("created_at", { ascending: true });
          if (!active) return;
          if (historyError) {
            setError("Live updates are connected, but recent messages could not be refreshed.");
            return;
          }
          setMessages((current) => mergeMessages(current, data ?? []));
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setConnectionStatus("offline");
          setError("Live updates are reconnecting. Your messages remain saved; this page will retry automatically.");
        } else {
          setConnectionStatus("connecting");
        }
      });
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [conversationId]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = body.trim();
    if (!content || content.length > 4000) return;
    startTransition(async () => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setError("Chat is not configured.");
        return;
      }
      setError("");
      const { data: sentMessage, error: sendError } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: currentUserId,
        body: content,
      }).select("id,sender_id,body,created_at").single();
      if (sendError) {
        setError("Your message couldn't be sent. Check that the consultation is active and try again.");
        return;
      }
      setMessages((current) => mergeMessages(current, [sentMessage]));
      setBody("");
    });
  }

  return <section className="chat-panel" aria-label="Private consultation chat">
    <div className="chat-status" role="status">
      <i className={`chat-status-dot chat-status-${connectionStatus}`} />
      {connectionStatus === "connected" ? "Live updates connected" : connectionStatus === "connecting" ? "Connecting to live updates…" : "Live updates unavailable"}
    </div>
    <div className="chat-messages" aria-live="polite">
      {messages.map((message) => <article className={`chat-message ${message.sender_id === currentUserId ? "chat-own" : ""}`} key={message.id}>
        <p>{message.body}</p><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
      </article>)}
      {!messages.length && <p className="chat-empty">Your private conversation is ready. Say hello when you&apos;re ready.</p>}
      <div ref={bottom} />
    </div>
    {(error || !configured) && <p className="form-message form-error chat-error" role="alert">{error || "Chat is not configured. Add your Supabase project settings."}</p>}
    <form className="chat-compose" onSubmit={sendMessage}>
      <label className="sr-only" htmlFor="chat-message">Your message</label>
      <input id="chat-message" maxLength={4000} onChange={(event) => setBody(event.target.value)} placeholder="Write a message…" value={body} />
      <button aria-label="Send message" className="button button-primary" disabled={pending || !body.trim()} type="submit"><Send size={16} /></button>
    </form>
  </section>;
}
