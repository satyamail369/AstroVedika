create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create type public.profile_role as enum ('customer', 'astrologer', 'admin');
create type public.astrologer_approval_status as enum ('pending', 'approved', 'rejected');
create type public.booking_status as enum (
  'pending_payment', 'requested', 'accepted', 'rejected', 'cancelled', 'completed'
);
create type public.payment_status as enum ('created', 'paid', 'failed', 'refunded');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 100),
  role public.profile_role not null default 'customer',
  phone text check (phone is null or phone ~ '^[+0-9 ()-]{7,20}$'),
  date_of_birth date check (date_of_birth is null or date_of_birth <= current_date),
  gender text check (gender is null or gender in ('female', 'male', 'non_binary', 'prefer_not_to_say')),
  locale text not null default 'en' check (locale in ('en', 'hi', 'te')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.astrologers (
  id uuid primary key references public.profiles(id) on delete cascade,
  bio text not null default '' check (char_length(bio) <= 5000),
  qualifications text[] not null default '{}',
  experience_years integer not null default 0 check (experience_years between 0 and 80),
  languages text[] not null default array['English']::text[],
  price_per_minute_paise integer not null default 0 check (price_per_minute_paise between 0 and 10000000),
  avatar_path text,
  approval_status public.astrologer_approval_status not null default 'pending',
  is_online boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.specializations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  created_at timestamptz not null default now()
);

create table public.astrologer_specializations (
  astrologer_id uuid not null references public.astrologers(id) on delete cascade,
  specialization_id uuid not null references public.specializations(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (astrologer_id, specialization_id)
);

create table public.astrologer_availability (
  id uuid primary key default gen_random_uuid(),
  astrologer_id uuid not null references public.astrologers(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_time < end_time),
  unique (astrologer_id, day_of_week, start_time, end_time)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  astrologer_id uuid not null references public.astrologers(id) on delete restrict,
  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  duration_minutes smallint not null check (duration_minutes between 5 and 180),
  price_total_paise integer not null check (price_total_paise > 0),
  idempotency_key uuid not null,
  status public.booking_status not null default 'pending_payment',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (scheduled_end > scheduled_start),
  check (scheduled_end - scheduled_start = make_interval(mins => duration_minutes)),
  unique (customer_id, idempotency_key),
  exclude using gist (
    astrologer_id with =,
    tstzrange(scheduled_start, scheduled_end, '[)') with &&
  ) where (status in ('pending_payment', 'requested', 'accepted'))
);
create index bookings_customer_created_idx on public.bookings (customer_id, created_at desc);
create index bookings_astrologer_start_idx on public.bookings (astrologer_id, scheduled_start desc);
create index bookings_status_idx on public.bookings (status);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  astrologer_id uuid not null references public.astrologers(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_customer_idx on public.conversations (customer_id);
create index conversations_astrologer_idx on public.conversations (astrologer_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status public.payment_status not null default 'created',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  razorpay_order_id text not null references public.payments(razorpay_order_id) on delete restrict,
  razorpay_payment_id text not null unique,
  status text not null check (status in ('failed', 'captured')),
  error_code text check (error_code is null or char_length(error_code) <= 100),
  created_at timestamptz not null default now()
);
create index payment_attempts_booking_idx on public.payment_attempts (booking_id, created_at desc);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  astrologer_id uuid not null references public.astrologers(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  body text check (body is null or char_length(body) <= 2000),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
create index reviews_astrologer_created_idx on public.reviews (astrologer_id, created_at desc);

create table public.platform_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,63}$'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.api_rate_limits (
  key text primary key check (key ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);
create index api_rate_limits_updated_at_idx on public.api_rate_limits (updated_at);
alter table public.api_rate_limits enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('astrologer-photos', 'astrologer-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Approved astrologer photos are readable"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'astrologer-photos'
    and exists (
      select 1 from public.astrologers a
      where a.id = ((storage.foldername(name))[1])::uuid and a.approval_status = 'approved'
    )
  );
create policy "Astrologers upload their own photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'astrologer-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.astrologers a where a.id = (select auth.uid()))
  );
create policy "Astrologers update their own photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'astrologer-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'astrologer-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Astrologers delete their own photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'astrologer-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger astrologers_updated_at before update on public.astrologers
  for each row execute function public.set_updated_at();
create trigger availability_updated_at before update on public.astrologer_availability
  for each row execute function public.set_updated_at();
create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();
create trigger conversations_updated_at before update on public.conversations
  for each row execute function public.set_updated_at();
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();
create trigger platform_settings_updated_at before update on public.platform_settings
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.astrologers enable row level security;
alter table public.specializations enable row level security;
alter table public.astrologer_specializations enable row level security;
alter table public.astrologer_availability enable row level security;
alter table public.bookings enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.payments enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.reviews enable row level security;
alter table public.platform_settings enable row level security;

create policy "Profiles are visible to their owner and admins"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "Users create their own customer profile"
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'customer');
revoke update on public.profiles from authenticated;
grant update (full_name, phone, date_of_birth, gender, locale, updated_at)
  on public.profiles to authenticated;
create policy "Users update allowed fields on their profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and role = 'customer');
create policy "Admins manage profiles"
  on public.profiles for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Approved astrologers are public"
  on public.astrologers for select
  using (approval_status = 'approved' or id = (select auth.uid()) or (select public.is_admin()));
revoke update on public.astrologers from authenticated;
grant update (bio, qualifications, experience_years, languages, price_per_minute_paise, avatar_path, is_online, updated_at)
  on public.astrologers to authenticated;
create policy "Astrologers update their profile"
  on public.astrologers for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy "Admins manage astrologers"
  on public.astrologers for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "Specializations are public" on public.specializations for select using (true);
create policy "Admins manage specializations" on public.specializations for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Astrologer specializations are public for approved profiles"
  on public.astrologer_specializations for select using (
    exists (select 1 from public.astrologers a where a.id = astrologer_id and a.approval_status = 'approved')
    or astrologer_id = (select auth.uid()) or (select public.is_admin())
  );
create policy "Astrologers manage their specializations"
  on public.astrologer_specializations for all to authenticated
  using (astrologer_id = (select auth.uid()) or (select public.is_admin()))
  with check (astrologer_id = (select auth.uid()) or (select public.is_admin()));

create policy "Availability is public for approved astrologers"
  on public.astrologer_availability for select using (
    exists (select 1 from public.astrologers a where a.id = astrologer_id and a.approval_status = 'approved')
    or astrologer_id = (select auth.uid()) or (select public.is_admin())
  );
create policy "Astrologers manage their availability"
  on public.astrologer_availability for all to authenticated
  using (astrologer_id = (select auth.uid()) or (select public.is_admin()))
  with check (astrologer_id = (select auth.uid()) or (select public.is_admin()));

create policy "Participants and admins view bookings"
  on public.bookings for select to authenticated
  using (customer_id = (select auth.uid()) or astrologer_id = (select auth.uid()) or (select public.is_admin()));
create policy "Admins manage bookings"
  on public.bookings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Astrologers decide pending paid bookings"
  on public.bookings for update to authenticated
  using (astrologer_id = (select auth.uid()) and status = 'requested')
  with check (astrologer_id = (select auth.uid()) and status in ('accepted', 'rejected'));

create policy "Participants and admins view conversations"
  on public.conversations for select to authenticated
  using (customer_id = (select auth.uid()) or astrologer_id = (select auth.uid()) or (select public.is_admin()));
create policy "Admins manage conversations"
  on public.conversations for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Participants view messages in paid active consultations"
  on public.messages for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      join public.bookings b on b.id = c.booking_id
      join public.payments p on p.booking_id = b.id and p.status = 'paid'
      where c.id = conversation_id
        and (c.customer_id = (select auth.uid()) or c.astrologer_id = (select auth.uid()) or (select public.is_admin()))
        and b.status in ('requested', 'accepted')
    )
  );
create policy "Participants send messages in paid active consultations"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.conversations c
      join public.bookings b on b.id = c.booking_id
      join public.payments p on p.booking_id = b.id and p.status = 'paid'
      where c.id = conversation_id
        and (c.customer_id = (select auth.uid()) or c.astrologer_id = (select auth.uid()))
        and b.status in ('requested', 'accepted')
    )
  );
create policy "Admins manage messages"
  on public.messages for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Customers view payments for their own bookings"
  on public.payments for select to authenticated
  using (
    exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = (select auth.uid()))
    or (select public.is_admin())
  );
create policy "Customers view payment attempts for their own bookings"
  on public.payment_attempts for select to authenticated
  using (
    exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = (select auth.uid()))
    or (select public.is_admin())
  );

create policy "Published reviews are public"
  on public.reviews for select using (is_published or customer_id = (select auth.uid()) or (select public.is_admin()));
create policy "Customers review their completed bookings"
  on public.reviews for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.customer_id = (select auth.uid())
        and b.astrologer_id = astrologer_id and b.status = 'completed'
    )
  );
create policy "Admins manage reviews"
  on public.reviews for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Platform settings are readable"
  on public.platform_settings for select to authenticated using (true);
create policy "Admins manage platform settings"
  on public.platform_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.profiles to authenticated;
grant update (full_name, phone, date_of_birth, gender, locale, updated_at) on public.profiles to authenticated;
grant select on public.astrologers, public.specializations, public.astrologer_specializations,
  public.astrologer_availability to anon, authenticated;
grant update (bio, qualifications, experience_years, languages, price_per_minute_paise, avatar_path, is_online, updated_at)
  on public.astrologers to authenticated;
grant insert, update, delete on public.astrologer_specializations, public.astrologer_availability to authenticated;
grant select, update on public.bookings to authenticated;
grant select on public.conversations, public.payments, public.payment_attempts to authenticated;
grant select, insert on public.messages to authenticated;
grant select on public.reviews to anon, authenticated;
grant insert on public.reviews to authenticated;
grant select on public.platform_settings to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;

create or replace function public.confirm_paid_booking(
  p_booking_id uuid,
  p_order_id text,
  p_payment_id text,
  p_amount_paise integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
  v_astrologer_id uuid;
  v_booking_status public.booking_status;
  v_payment_status public.payment_status;
begin
  select b.customer_id, b.astrologer_id, b.status, p.status
    into v_customer_id, v_astrologer_id, v_booking_status, v_payment_status
  from public.bookings b
  join public.payments p on p.booking_id = b.id
  where b.id = p_booking_id
    and p.razorpay_order_id = p_order_id
    and p.amount_paise = p_amount_paise
  for update of b, p;

  if not found then
    raise exception 'Booking payment does not match' using errcode = 'P0001';
  end if;

  if v_payment_status = 'paid' and v_booking_status = 'requested' then
    return;
  end if;
  if v_payment_status <> 'created' or v_booking_status <> 'pending_payment' then
    raise exception 'Booking is not awaiting payment' using errcode = 'P0001';
  end if;

  update public.payments
    set razorpay_payment_id = p_payment_id, status = 'paid'
    where booking_id = p_booking_id;
  insert into public.payment_attempts (booking_id, razorpay_order_id, razorpay_payment_id, status)
    values (p_booking_id, p_order_id, p_payment_id, 'captured')
    on conflict (razorpay_payment_id) do update set status = 'captured', error_code = null;
  update public.bookings set status = 'requested' where id = p_booking_id;
  insert into public.conversations (booking_id, customer_id, astrologer_id)
    values (p_booking_id, v_customer_id, v_astrologer_id)
    on conflict (booking_id) do nothing;
end;
$$;
revoke all on function public.confirm_paid_booking(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.confirm_paid_booking(uuid, text, text, integer) to service_role;

create or replace function public.consume_api_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_key !~ '^[a-f0-9]{64}$' or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit parameters' using errcode = '22023';
  end if;

  insert into public.api_rate_limits (key, window_started_at, request_count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    request_count = case
      when public.api_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
      else public.api_rate_limits.request_count + 1
    end,
    window_started_at = case
      when public.api_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
      else public.api_rate_limits.window_started_at
    end,
    updated_at = now()
  returning request_count into v_count;

  delete from public.api_rate_limits where updated_at < now() - interval '1 day';
  return v_count <= p_limit;
end;
$$;
revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;

create or replace function public.get_astrologer_earnings()
returns table (
  gross_collected_paise bigint,
  commission_basis_points integer,
  estimated_earnings_paise bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with settings as (
    select coalesce((value #>> '{}')::integer, 1500) as commission
    from public.platform_settings where key = 'commission_basis_points'
  ),
  totals as (
    select coalesce(sum(p.amount_paise), 0)::bigint as gross
    from public.bookings b
    join public.payments p on p.booking_id = b.id and p.status = 'paid'
    where b.astrologer_id = (select auth.uid())
      and exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'astrologer'
      )
  )
  select totals.gross,
    coalesce(settings.commission, 1500),
    floor(totals.gross * (10000 - coalesce(settings.commission, 1500)) / 10000.0)::bigint
  from totals left join settings on true;
$$;
revoke all on function public.get_astrologer_earnings() from public, anon;
grant execute on function public.get_astrologer_earnings() to authenticated;

insert into public.specializations (name) values
  ('Vedic Astrology'), ('Numerology'), ('Tarot Reading'), ('Horoscope'),
  ('Marriage Compatibility'), ('Career Guidance'), ('Vastu Consultation')
on conflict (name) do nothing;

insert into public.platform_settings (key, value) values
  ('commission_basis_points', '1500'::jsonb),
  ('default_locale', '"en"'::jsonb)
on conflict (key) do nothing;
