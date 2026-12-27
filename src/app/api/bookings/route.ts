import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { consumeRateLimit } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  astrologerId: z.string().uuid(),
  scheduledStart: z.string().datetime({ offset: true }),
  durationMinutes: z.number().int().min(5).max(180),
  idempotencyKey: z.string().uuid(),
});

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function localSlot(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    day: weekdays.indexOf(values.weekday),
    minute: Number(values.hour) * 60 + Number(values.minute),
  };
}

export async function POST(request: Request) {
  const authClient = await createSupabaseServerClient();
  if (!authClient) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in before booking." }, { status: 401 });

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid astrologer, future time, duration, and request key." }, { status: 400 });

  const admin = createSupabaseAdminClient();
  if (!admin || !process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return NextResponse.json({ error: "Booking payments are not configured." }, { status: 503 });
  }
  const { data: withinLimit, error: rateLimitError } = await consumeRateLimit(admin, "booking-create", user.id, 5, 600);
  if (rateLimitError) return NextResponse.json({ error: "Booking service is temporarily unavailable." }, { status: 503 });
  if (!withinLimit) return NextResponse.json({ error: "Too many booking attempts. Please wait a few minutes and try again." }, { status: 429 });
  const { data: profile, error: profileError } = await authClient.from("profiles").select("role").eq("id", user.id).single();
  if (profileError || profile?.role !== "customer") return NextResponse.json({ error: "Only customer accounts can book consultations." }, { status: 403 });

  const { astrologerId, idempotencyKey, durationMinutes } = parsed.data;
  const start = new Date(parsed.data.scheduledStart);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  if (start.getTime() < Date.now() + 2 * 60_000 || start.getUTCSeconds() !== 0 || start.getUTCMilliseconds() !== 0) {
    return NextResponse.json({ error: "Choose a future consultation time on a full minute." }, { status: 400 });
  }

  const { data: priorBooking, error: priorError } = await admin.from("bookings")
    .select("id,status,astrologer_id,scheduled_start,duration_minutes,payments(razorpay_order_id,amount_paise,status)")
    .eq("customer_id", user.id).eq("idempotency_key", idempotencyKey).maybeSingle();
  if (priorError) return NextResponse.json({ error: "We couldn't check your booking request." }, { status: 500 });
  if (priorBooking) {
    const payment = Array.isArray(priorBooking.payments) ? priorBooking.payments[0] : priorBooking.payments;
    if (priorBooking.astrologer_id === astrologerId &&
      new Date(priorBooking.scheduled_start).getTime() === start.getTime() &&
      priorBooking.duration_minutes === durationMinutes &&
      priorBooking.status === "pending_payment" && payment?.status === "created" && payment.razorpay_order_id) {
      return NextResponse.json({ bookingId: priorBooking.id, orderId: payment.razorpay_order_id, amount: payment.amount_paise, currency: "INR", keyId: process.env.RAZORPAY_KEY_ID });
    }
    return NextResponse.json({ error: "That booking request was already used. Refresh and choose a new time." }, { status: 409 });
  }

  const { data: astrologer, error: astrologerError } = await admin.from("astrologers")
    .select("id,price_per_minute_paise,approval_status").eq("id", astrologerId).maybeSingle();
  if (astrologerError) return NextResponse.json({ error: "We couldn't load this astrologer's details." }, { status: 500 });
  if (!astrologer || astrologer.approval_status !== "approved" || astrologer.price_per_minute_paise <= 0) {
    return NextResponse.json({ error: "This astrologer is not accepting bookings." }, { status: 404 });
  }

  const { data: slots, error: availabilityError } = await admin.from("astrologer_availability")
    .select("day_of_week,start_time,end_time,timezone").eq("astrologer_id", astrologerId);
  if (availabilityError) return NextResponse.json({ error: "We couldn't check availability." }, { status: 500 });
  const asMinutes = (time: string) => {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
  };
  const insideAvailability = slots?.some((slot) => {
    const startSlot = localSlot(start, slot.timezone);
    const endSlot = localSlot(end, slot.timezone);
    return startSlot.day === slot.day_of_week &&
      endSlot.day === slot.day_of_week &&
      startSlot.minute >= asMinutes(slot.start_time) &&
      endSlot.minute <= asMinutes(slot.end_time);
  });
  if (!insideAvailability) {
    return NextResponse.json({ error: "That time is outside this astrologer's published availability." }, { status: 409 });
  }

  const amount = astrologer.price_per_minute_paise * durationMinutes;
  if (!Number.isSafeInteger(amount) || amount > 100_000_000) return NextResponse.json({ error: "This consultation price is invalid." }, { status: 400 });
  const { data: booking, error: bookingError } = await admin.from("bookings").insert({
    customer_id: user.id,
    astrologer_id: astrologerId,
    scheduled_start: start.toISOString(),
    scheduled_end: end.toISOString(),
    duration_minutes: durationMinutes,
    price_total_paise: amount,
    idempotency_key: idempotencyKey,
    status: "pending_payment",
  }).select("id").single();
  if (bookingError) {
    if (bookingError.code === "23P01" || bookingError.code === "23505") return NextResponse.json({ error: "That time is no longer available. Choose another slot." }, { status: 409 });
    console.error("Could not create booking", bookingError);
    return NextResponse.json({ error: "We couldn't create your booking." }, { status: 500 });
  }

  try {
    const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: booking.id,
      notes: { booking_id: booking.id },
    });
    const { error: paymentError } = await admin.from("payments").insert({
      booking_id: booking.id,
      razorpay_order_id: order.id,
      amount_paise: amount,
      currency: "INR",
      status: "created",
    });
    if (paymentError) throw paymentError;
    return NextResponse.json({ bookingId: booking.id, orderId: order.id, amount, currency: "INR", keyId: process.env.RAZORPAY_KEY_ID });
  } catch (error) {
    console.error("Could not create Razorpay order", error);
    await admin.from("bookings").update({ status: "cancelled" }).eq("id", booking.id);
    return NextResponse.json({ error: "Payment setup failed. Please try booking again." }, { status: 502 });
  }
}
