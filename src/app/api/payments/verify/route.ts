import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const schema = z.object({
  bookingId: z.string().uuid(),
  razorpayOrderId: z.string().min(1).max(100),
  razorpayPaymentId: z.string().min(1).max(100),
  razorpaySignature: z.string().regex(/^[a-f0-9]{64}$/i),
});

export async function POST(request: Request) {
  const auth = await createSupabaseServerClient();
  if (!auth) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user }, error: authError } = await auth.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to verify this payment." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Payment details are invalid." }, { status: 400 });

  const secret = process.env.RAZORPAY_KEY_SECRET;
  const admin = createSupabaseAdminClient();
  if (!secret || !process.env.RAZORPAY_KEY_ID || !admin) return NextResponse.json({ error: "Payment verification is not configured." }, { status: 503 });
  const { data: withinLimit, error: rateLimitError } = await consumeRateLimit(admin, "payment-verify", user.id, 10, 600);
  if (rateLimitError) return NextResponse.json({ error: "Payment verification is temporarily unavailable." }, { status: 503 });
  if (!withinLimit) return NextResponse.json({ error: "Too many verification attempts. Please wait and try again." }, { status: 429 });
  const { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;

  const { data: booking, error: bookingError } = await admin.from("bookings")
    .select("id,customer_id,astrologer_id,status,payments(razorpay_order_id,amount_paise,status)")
    .eq("id", bookingId).eq("customer_id", user.id).maybeSingle();
  if (bookingError) return NextResponse.json({ error: "We couldn't find this booking." }, { status: 500 });
  if (!booking) return NextResponse.json({ error: "This booking was not found." }, { status: 404 });
  const payment = Array.isArray(booking.payments) ? booking.payments[0] : booking.payments;
  if (!payment || payment.razorpay_order_id !== razorpayOrderId) return NextResponse.json({ error: "The payment order does not match this booking." }, { status: 400 });
  if (payment.status === "paid" && booking.status === "requested") {
    const { data: conversation, error: conversationError } = await admin.from("conversations")
      .select("id").eq("booking_id", bookingId).single();
    if (conversationError || !conversation) {
      return NextResponse.json({ error: "Payment is confirmed, but the consultation chat is still being prepared." }, { status: 503 });
    }
    return NextResponse.json({ bookingId, conversationId: conversation.id, status: "requested" });
  }
  if (payment.status !== "created" || booking.status !== "pending_payment") return NextResponse.json({ error: "This booking is no longer awaiting payment." }, { status: 409 });

  const expected = createHmac("sha256", secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest();
  const supplied = Buffer.from(razorpaySignature, "hex");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });

  try {
    const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: secret });
    const captured = await razorpay.payments.fetch(razorpayPaymentId);
    if (captured.order_id !== razorpayOrderId || captured.amount !== payment.amount_paise || captured.currency !== "INR" || captured.status !== "captured") {
      return NextResponse.json({ error: "The payment has not been captured for this booking." }, { status: 400 });
    }
  } catch (error) {
    console.error("Could not confirm Razorpay payment status", error);
    return NextResponse.json({ error: "We couldn't confirm the payment status. Please retry shortly." }, { status: 502 });
  }

  const { error: confirmationError } = await admin.rpc("confirm_paid_booking", {
    p_booking_id: bookingId,
    p_order_id: razorpayOrderId,
    p_payment_id: razorpayPaymentId,
    p_amount_paise: payment.amount_paise,
  });
  if (confirmationError) {
    console.error("Could not atomically confirm the paid booking", confirmationError);
    return NextResponse.json({ error: "Payment was received but booking confirmation needs support." }, { status: 500 });
  }
  const { data: conversation, error: conversationError } = await admin.from("conversations")
    .select("id").eq("booking_id", bookingId).single();
  if (conversationError || !conversation) {
    console.error("Could not load conversation after payment confirmation:", conversationError?.message ?? "Conversation not found");
    return NextResponse.json({ error: "Payment was received but the consultation chat could not be opened yet." }, { status: 500 });
  }
  return NextResponse.json({ bookingId, conversationId: conversation.id, status: "requested" });
}
