# AstroVedika

AstroVedika is a Phase 1 astrology consultation marketplace for India, built with Next.js App Router, TypeScript, Tailwind CSS, Supabase and Razorpay.

## Architecture

- **Web:** App Router pages and route handlers; server components load public data and protected pages verify the Supabase session.
- **Auth and data:** Supabase Auth and PostgreSQL. `profiles` is the role source of truth; RLS policies limit reads and writes to the authenticated customer, assigned astrologer, or an administrator. Keep the service-role key exclusively on the server.
- **Consultations:** bookings connect a customer to an approved astrologer. A conversation belongs to a booking; RLS protects messages and Realtime subscriptions.
- **Payments:** server-created Razorpay orders; server signature verification before payment or booking state changes. Never accept a browser success result as proof of payment.
- **Media:** Supabase Storage for profile photographs (storage bucket setup is documented in the migration).
- **Growth:** language and specialization values are data, not UI enums; profile locale is ready for English, Hindi, and Telugu.

## Structure

```text
src/
  app/                 App Router pages, API routes, and styles
  components/          Reusable client UI
  lib/                 Supabase clients, validation, and catalog data
supabase/
  migrations/          PostgreSQL schema, constraints, indexes, RLS
.env.example           Local and deployment configuration
```

## Database schema

`supabase/migrations/202612270001_initial_schema.sql` creates the requested 11 tables: `profiles`, `astrologers`, `specializations`, `astrologer_specializations`, `astrologer_availability`, `bookings`, `conversations`, `messages`, `payments`, `reviews`, and `platform_settings`, plus `payment_attempts` and a private API rate-limit store. It seeds the seven catalog specializations. Apply it to a Supabase project using `supabase db push` or the SQL editor.

The migration uses `auth.uid()`-scoped RLS, restricts profile role changes, only publishes approved astrologers, and limits messages to the two participants in a paid, active consultation. A trusted administrator must assign the `admin` role outside customer-controlled routes.

The same migration creates the private `astrologer-photos` Storage bucket and adds `public.messages` to Supabase Realtime. Astrologer profiles store a bucket object key in `avatar_path`; server components use the server-only service role to create a time-limited signed URL. Photo uploads save the object key, not a public URL. Paid bookings create a conversation after server-side payment verification; the chat reads/writes `messages` through the signed-in Supabase client, with participant access enforced by the existing RLS policies. After a successful checkout, the confirmation links directly to the private chat.

If Realtime reports a connection error, confirm `messages` is in the `supabase_realtime` publication in Supabase Database → Replication, and that your project has Realtime enabled. Do not make the photo bucket public or broaden the message policies to resolve configuration issues.

After creating and confirming your first administrator account, assign the admin role once from the Supabase SQL editor using that account's exact email:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.com');
```

The SQL editor is privileged; never expose this role assignment through a public API.

## Run locally

1. Install Node.js 20.9 or newer and run `npm install`.
2. Copy `.env.example` to `.env.local`; create a Supabase project and fill in its URL, anon key, and server-only service role key.
3. Apply the migration. Configure Google OAuth in Supabase Auth if Google sign-in is needed.
4. Add Razorpay test credentials and configure the webhook URL (`/api/payments/webhook`) with the same webhook secret. Subscribe to `payment.captured`, `payment.failed`, `order.paid`, and `order.expired` events for confirmation and payment-attempt handling.
5. Run `npm run dev` and open <http://localhost:3000>.

The public directory currently uses clearly identified sample profiles until Supabase is configured and populated. Authentication, booking, chat, and payment require project credentials; no fake payment or successful booking fallback is provided.

## Deploy to Vercel

Import the repository into Vercel, configure the variables in `.env.example` as server/environment settings, apply the Supabase migration, configure the production OAuth callback URL, and deploy. Keep `SUPABASE_SERVICE_ROLE_KEY` and Razorpay secrets out of all `NEXT_PUBLIC_*` variables.

## Phase 1 status

Phase 1 includes the responsive homepage and demo catalog, live approved-profile queries, email/Google auth, customer profile/history, astrologer applications and profile/availability management, admin approval and overview tools, server-created Razorpay orders, signature plus captured-payment verification, consultation acceptance, and private Realtime chat. Customer data, appointments, messages, and payments are protected by RLS and server authorization.

**Environment-dependent validation remains:** no Supabase or Razorpay credentials were available in this workspace, so the SQL migration, OAuth provider configuration, live payment/webhook flow, RLS behavior against a running project, and end-to-end account workflows still need to be exercised in your own projects. Sample profiles and original portrait illustrations are preview-only; they are not real advisors, reviews, or marketplace statistics. Voice/video, wallets, push notifications, and customer-submitted reviews are not included in this increment.
