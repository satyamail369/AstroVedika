"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Send } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type Message = { id: string; sender_id: string; body: string; created_at: string };

export function ChatRoom({ conversationId, currentUserId, initialMessages }: {
  conversationId: string;
  currentUserId: string;
  initialMessages: Message[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return;
    const channel = supabase.channel(`conversation:${conversationId}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversationId}`,
      }, (payload) => {
        const message = payload.new as Message;
        setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setError("Live updates are temporarily unavailable. Try reloading this conversation.");
      });
    return () => { void supabase.removeChannel(channel); };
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
      const { error: sendError } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: currentUserId,
        body: content,
      });
      if (sendError) {
        setError("Your message couldn't be sent. Check that the consultation is active and try again.");
        return;
      }
      setBody("");
    });
  }

  return <section className="chat-panel" aria-label="Private consultation chat">
    <div className="chat-messages" aria-live="polite">
      {messages.map((message) => <article className={`chat-message ${message.sender_id === currentUserId ? "chat-own" : ""}`} key={message.id}>
        <p>{message.body}</p><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
      </article>)}
      {!messages.length && <p className="chat-empty">Your private conversation is ready. Say hello when you&apos;re ready.</p>}
      <div ref={bottom} />
    </div>
    {(error || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) && <p className="form-message form-error chat-error" role="alert">{error || "Chat is not configured. Add your Supabase project settings."}</p>}
    <form className="chat-compose" onSubmit={sendMessage}>
      <label className="sr-only" htmlFor="chat-message">Your message</label>
      <input id="chat-message" maxLength={4000} onChange={(event) => setBody(event.target.value)} placeholder="Write a message…" value={body} />
      <button aria-label="Send message" className="button button-primary" disabled={pending || !body.trim()} type="submit"><Send size={16} /></button>
    </form>
  </section>;
}
