import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type WebhookEvent = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; amount?: number | string; currency?: string; error_code?: string } };
    order?: { entity?: { id?: string } };
  };
};

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const admin = createSupabaseAdminClient();
  if (!secret || !keyId || !keySecret || !admin) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });

  const body = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const expected = createHmac("sha256", secret).update(body).digest();
  const supplied = /^[a-f0-9]{64}$/i.test(signature) ? Buffer.from(signature, "hex") : Buffer.alloc(0);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  let event: WebhookEvent;
  try {
    event = JSON.parse(body) as WebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
  const entity = event.payload?.payment?.entity;
  const orderId = entity?.order_id ?? event.payload?.order?.entity?.id;
  if (!orderId) return NextResponse.json({ error: "Webhook does not contain a payment order." }, { status: 400 });

  const { data: payment, error: paymentLookupError } = await admin.from("payments")
    .select("booking_id,amount_paise,status").eq("razorpay_order_id", orderId).maybeSingle();
  if (paymentLookupError) return NextResponse.json({ error: "Could not load payment record." }, { status: 500 });
  if (!payment) return NextResponse.json({ error: "Payment order not found." }, { status: 404 });

  if (event.event === "payment.captured" || event.event === "order.paid") {
    let capturedEntity = entity;
    if (event.event === "order.paid" && !capturedEntity?.id) {
      try {
        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const orderPayments = await razorpay.orders.fetchPayments(orderId);
        const captured = orderPayments.items.find((item) => item.status === "captured");
        if (captured) {
          capturedEntity = {
            id: captured.id,
            order_id: captured.order_id,
            amount: captured.amount,
            currency: captured.currency,
          };
        }
      } catch (error) {
        console.error("Could not load paid order transactions", error);
        return NextResponse.json({ error: "Payment status could not be confirmed." }, { status: 502 });
      }
    }
    if (!capturedEntity?.id || Number(capturedEntity.amount) !== payment.amount_paise || capturedEntity.currency !== "INR") {
      return NextResponse.json({ error: "Captured amount does not match the booking." }, { status: 400 });
    }
    try {
      const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const captured = await razorpay.payments.fetch(capturedEntity.id);
      if (captured.order_id !== orderId || Number(captured.amount) !== payment.amount_paise || captured.currency !== "INR" || captured.status !== "captured") {
        return NextResponse.json({ error: "Payment is not captured." }, { status: 400 });
      }
    } catch (error) {
      console.error("Could not confirm webhook payment status", error);
      return NextResponse.json({ error: "Payment status could not be confirmed." }, { status: 502 });
    }
    const { error } = await admin.rpc("confirm_paid_booking", {
      p_booking_id: payment.booking_id,
      p_order_id: orderId,
      p_payment_id: capturedEntity.id,
      p_amount_paise: payment.amount_paise,
    });
    if (error) {
      console.error("Could not confirm booking from payment webhook", error);
      return NextResponse.json({ error: "Could not confirm the paid booking." }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  }

  if (event.event === "payment.failed") {
    if (entity?.id) {
      const { error } = await admin.from("payment_attempts").upsert({
        booking_id: payment.booking_id,
        razorpay_order_id: orderId,
        razorpay_payment_id: entity.id,
        status: "failed",
        error_code: entity.error_code ?? null,
      }, { onConflict: "razorpay_payment_id" });
      if (error) return NextResponse.json({ error: "Could not record the failed payment attempt." }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  }

  if (event.event === "order.expired") {
    if (payment.status !== "created") return NextResponse.json({ received: true });
    const { error: updatePaymentError } = await admin.from("payments").update({
      status: "failed",
      ...(entity?.id ? { razorpay_payment_id: entity.id } : {}),
    }).eq("booking_id", payment.booking_id).eq("status", "created");
    if (updatePaymentError) return NextResponse.json({ error: "Could not record the failed payment." }, { status: 500 });
    const { error: cancelBookingError } = await admin.from("bookings").update({ status: "cancelled" })
      .eq("id", payment.booking_id).eq("status", "pending_payment");
    if (cancelBookingError) return NextResponse.json({ error: "Could not cancel the unpaid booking." }, { status: 500 });
    return NextResponse.json({ received: true });
  }

  return NextResponse.json({ received: true });
}
