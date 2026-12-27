import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ChatRoom } from "@/components/chat-room";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ConversationPage({ params }: PageProps<"/conversations/[id]">) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <main className="dashboard-page"><p>Supabase is not configured.</p></main>;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: conversation } = await supabase.from("conversations")
    .select("id,customer_id,astrologer_id,bookings(status)")
    .eq("id", id).maybeSingle();
  if (!conversation || (conversation.customer_id !== user.id && conversation.astrologer_id !== user.id)) notFound();
  const booking = Array.isArray(conversation.bookings) ? conversation.bookings[0] : conversation.bookings;
  if (!booking || !["requested", "accepted"].includes(booking.status)) notFound();
  const { data: messages, error } = await supabase.from("messages")
    .select("id,sender_id,body,created_at").eq("conversation_id", id).order("created_at");
  if (error) return <main className="dashboard-page"><p>We couldn&apos;t load this conversation.</p></main>;
  return <main className="dashboard-page">
    <header className="dashboard-header"><Link href="/dashboard">← Your dashboard</Link><span className="status-pill status-accepted">{booking.status.replaceAll("_", " ")}</span></header>
    <section className="chat-page"><span className="eyebrow">PRIVATE CONSULTATION</span><h1>Your conversation</h1><p className="dashboard-lede">Your messages are visible only to you and your astrologer.</p><ChatRoom conversationId={id} currentUserId={user.id} initialMessages={messages ?? []} /></section>
  </main>;
}
