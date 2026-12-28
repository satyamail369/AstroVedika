"use client";

import Script from "next/script";
import Link from "next/link";
import { useRef, useState } from "react";

type OrderResult = {
  bookingId: string;
  orderId: string;
  amount: number;
  currency: "INR";
  keyId: string;
};

type CheckoutResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type VerifyResult = { error?: string; conversationId?: string };
type CheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (result: CheckoutResult) => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => {
      open: () => void;
      on: (event: "payment.failed", callback: (response: { error?: { description?: string } }) => void) => void;
    };
  }
}

export function BookingWidget({ astrologerId }: { astrologerId: string }) {
  const [scheduledStart, setScheduledStart] = useState("");
  const [duration, setDuration] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [conversationId, setConversationId] = useState("");
  const idempotencyKey = useRef<string | null>(null);

  async function book() {
    setError("");
    setMessage("");
    if (!scheduledStart) {
      setError("Choose a date and time to continue.");
      return;
    }
    if (!window.Razorpay) {
      setError("The secure payment window is still loading. Please try again in a moment.");
      return;
    }
    setBusy(true);
    try {
      const orderResponse = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          astrologerId,
          scheduledStart: new Date(scheduledStart).toISOString(),
          durationMinutes: duration,
          idempotencyKey: idempotencyKey.current ?? (idempotencyKey.current = crypto.randomUUID()),
        }),
      });
      const order = await orderResponse.json() as Partial<OrderResult> & { error?: string };
      if (!orderResponse.ok || !order.bookingId || !order.orderId || !order.keyId || !order.amount || !order.currency) {
        setError(order.error ?? "We couldn't start your booking. Please try again.");
        return;
      }

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "AstroVedika",
        description: "Astrology consultation",
        order_id: order.orderId,
        modal: { ondismiss: () => setBusy(false) },
        handler: async (result) => {
          try {
            const verifyResponse = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                bookingId: order.bookingId,
                razorpayOrderId: result.razorpay_order_id,
                razorpayPaymentId: result.razorpay_payment_id,
                razorpaySignature: result.razorpay_signature,
              }),
            });
            const verified = await verifyResponse.json() as VerifyResult;
            if (!verifyResponse.ok || !verified.conversationId) {
              setError(verified.error ?? "We couldn't confirm the payment. Contact support before trying again.");
              return;
            }
            idempotencyKey.current = null;
            setConversationId(verified.conversationId);
            setScheduledStart("");
            setMessage("Payment verified. Your consultation request is now with the astrologer.");
          } catch {
            setError("We couldn't confirm the payment. Contact support before trying again.");
          } finally {
            setBusy(false);
          }
        },
      });
      checkout.on("payment.failed", (response) => {
        setError(response.error?.description ?? "Payment was not completed. Your booking is not confirmed.");
        setBusy(false);
      });
      checkout.open();
    } catch {
      setError("We couldn't start your booking. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="booking-widget">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <label>Date and time
        <input aria-label="Consultation date and time" type="datetime-local" value={scheduledStart} onChange={(event) => { idempotencyKey.current = null; setScheduledStart(event.target.value); }} />
      </label>
      <label>Consultation length
        <select value={duration} onChange={(event) => { idempotencyKey.current = null; setDuration(Number(event.target.value)); }}>
          <option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>60 minutes</option>
        </select>
      </label>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {conversationId && <Link className="button button-outline" href={`/conversations/${conversationId}`}>Open your private chat</Link>}
      <button className="button button-primary booking-submit" disabled={busy} onClick={book} type="button">{busy ? "Processing…" : "Continue to secure payment"}</button>
      <p className="booking-security">Payment is verified securely by AstroVedika. We never store card details.</p>
    </div>
  );
}
