-- Marketers Buffet database schema. Safe to run more than once.
-- Tables live in their own "mb" schema: Supabase's public Data API doesn't
-- expose it, so the browser can never read these tables directly. Only the
-- site's server routes (with the database password) can.

create schema if not exists mb;
create extension if not exists pgcrypto;

-- Newsletter subscribers (own copy of the list; Brevo is synced from here)
create table if not exists mb.subscribers (
  email text primary key,
  source text not null,
  utm jsonb,
  brevo_synced boolean not null default false,
  unsubscribed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Comments: every comment waits for approval (status = 'pending')
create table if not exists mb.comments (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('blog','automations','ai-edge')),
  slug text not null,
  name text not null,
  position text,
  company text,
  body text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  user_id uuid,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists comments_page_idx on mb.comments (kind, slug, status, created_at);

-- Rate limiting: one row per form submission, per IP hash and per device
create table if not exists mb.rate_events (
  id bigserial primary key,
  bucket text not null,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_idx on mb.rate_events (bucket, key, created_at);

-- Blocked commenters / spammers (IP hash or device id)
create table if not exists mb.blocked (
  key text primary key,
  reason text,
  created_at timestamptz not null default now()
);

-- Template orders (Razorpay)
create table if not exists mb.orders (
  id uuid primary key default gen_random_uuid(),
  razorpay_order_id text unique not null,
  razorpay_payment_id text,
  template_slug text not null,
  amount integer not null, -- paise
  currency text not null default 'INR',
  email text,
  user_id uuid,
  status text not null default 'created' check (status in ('created','paid','failed','refunded')),
  emailed boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists orders_user_idx on mb.orders (user_id, status);
create index if not exists orders_email_idx on mb.orders (lower(email), status);

-- Free downloads
create table if not exists mb.downloads (
  id bigserial primary key,
  template_slug text not null,
  email text,
  user_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists downloads_user_idx on mb.downloads (user_id, created_at desc);

-- Account features
create table if not exists mb.bookmarks (
  user_id uuid not null,
  kind text not null,
  slug text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, slug)
);
create table if not exists mb.views (
  user_id uuid not null,
  kind text not null,
  slug text not null,
  viewed_at timestamptz not null default now(),
  primary key (user_id, kind, slug)
);
create table if not exists mb.profiles (
  user_id uuid primary key,
  name text,
  position text,
  company text,
  newsletter boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Booked calls, filled by the Cal ID webhook (Account › My calls)
create table if not exists mb.calls (
  uid text primary key,
  email text not null,
  name text,
  title text,
  start_at timestamptz,
  end_at timestamptz,
  status text not null default 'booked' check (status in ('booked','rescheduled','cancelled')),
  updated_at timestamptz not null default now()
);
create index if not exists calls_email_idx on mb.calls (lower(email), start_at desc);

-- ── Admin dashboard content ──────────────────────────────────────
-- Blog posts, automations, AI pages and templates. "data" holds the same JSON
-- shape as src/content/types.ts. If a kind has no rows yet, the site falls back
-- to the starter content in src/content/*.ts.
create table if not exists mb.content (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('blog','automations','ai-edge','templates')),
  slug text not null,
  status text not null default 'draft' check (status in ('draft','published')),
  publish_at timestamptz, -- published items with a future date go live then
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  unique (kind, slug)
);
create index if not exists content_kind_idx on mb.content (kind, status);

-- Editable text: site info, homepage copy, page intros, legal pages (key → value)
create table if not exists mb.copy (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now(),
  updated_by text
);

-- Uploaded images (public "media" bucket)
create table if not exists mb.media (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  url text not null,
  alt text,
  mime text,
  size integer,
  created_at timestamptz not null default now(),
  created_by text
);

-- Daily ping target so the free Supabase project never pauses
create table if not exists mb.keepalive (
  id integer primary key default 1,
  pinged_at timestamptz not null default now()
);
insert into mb.keepalive (id) values (1) on conflict (id) do nothing;
-- One order can hold several items (sticker packs now, e-books later), so small
-- ₹39 orders can be combined. Old template orders keep template_slug and have no rows here.
alter table mb.orders alter column template_slug drop not null;
create table if not exists mb.order_items (
  id bigserial primary key,
  order_id uuid not null references mb.orders (id) on delete cascade,
  kind text not null check (kind in ('template','sticker_pack')),
  slug text not null,
  name text not null,
  amount integer not null, -- paise
  created_at timestamptz not null default now()
);
create index if not exists order_items_order_idx on mb.order_items (order_id);
create index if not exists order_items_slug_idx on mb.order_items (kind, slug);
-- For you (step 3).
-- Anonymous read counts per day, for "most read in the last 28 days". No user, IP or cookie stored.
create table if not exists mb.reads (
  day date not null default current_date,
  kind text not null,
  slug text not null,
  n integer not null default 1,
  primary key (day, kind, slug)
);
-- Answers in groups for the dashboard ("For you answers in groups"): counts only, never the free text.
create table if not exists mb.for_you_counts (
  day date not null default current_date,
  question text not null,
  answer text not null,
  n integer not null default 1,
  primary key (day, question, answer)
);
-- Signed-in answers live on the profile. for_you_asked: the one prompt after sign up was shown.
alter table mb.profiles add column if not exists for_you jsonb;
alter table mb.profiles add column if not exists for_you_asked boolean not null default false;
-- Buff AI (step 4). One row per question: the admin log, per-visitor daily limits and the caps.
-- `who` is the same salted IP hash used for rate limits; emails and phone numbers are removed
-- from `question`. Rows are deleted after 90 days by the daily cron.
create table if not exists mb.buff_log (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  who text not null,
  intent text not null,
  question text,
  path text,
  status text not null, -- ai | plain | limited | capped | off | error
  tokens integer not null default 0
);
create index if not exists buff_log_who_idx on mb.buff_log (who, created_at);
create index if not exists buff_log_time_idx on mb.buff_log (created_at);
-- Bundle discount on the order (paise). orders.amount is what was charged, after the discount.
alter table mb.orders add column if not exists discount integer not null default 0;

-- Email source labels (round 2, step 3). One email is one person (mb.people); every time
-- they come in through a form adds a row to mb.email_sources with where, what, campaign
-- details and whether they agreed to emails, with the exact wording they agreed to.
-- mb.subscribers is kept, read-only, as the record from before labels.
create table if not exists mb.people (
  email text primary key,          -- always lower case
  user_id uuid,
  first_source text not null,
  latest_source text not null,
  newsletter boolean not null default false, -- on the newsletter list right now
  brevo_synced boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists people_created_idx on mb.people (created_at desc);
create table if not exists mb.email_sources (
  id bigserial primary key,
  email text not null references mb.people (email) on delete cascade,
  source text not null check (source in ('signup','newsletter','popup','masterclass_waitlist','masterclass_purchase',
    'template_free','template_purchase','sticker_purchase','ebook_purchase','call','comment','host')),
  page text,
  item text,
  utm jsonb,
  consent boolean not null default false,
  consent_text text,
  ref text,   -- outside id (order, booking) so a retried webhook is saved once
  note text,
  created_at timestamptz not null default now()
);
create index if not exists email_sources_email_idx on mb.email_sources (email, created_at);
create index if not exists email_sources_source_idx on mb.email_sources (source, created_at);
create unique index if not exists email_sources_ref_idx on mb.email_sources (source, ref) where ref is not null;
-- Checkout remembers the tick box and page until the payment arrives.
alter table mb.orders add column if not exists newsletter boolean not null default false;
alter table mb.orders add column if not exists page text;
alter table mb.orders add column if not exists utm jsonb;

-- Backfill from before labels. Safe to run again: each insert skips what is already there.
-- Old newsletter sign-ups (homepage, newsletter page, waitlist) were newsletter forms; no wording was saved then.
insert into mb.people (email, first_source, latest_source, newsletter, brevo_synced, created_at, updated_at)
select lower(s.email),
  case when s.source = 'masterclass_waitlist' then 'masterclass_waitlist' when s.source = 'template' then 'template_free' when s.source = 'account' then 'newsletter' else 'newsletter' end,
  case when s.source = 'masterclass_waitlist' then 'masterclass_waitlist' when s.source = 'template' then 'template_free' when s.source = 'account' then 'newsletter' else 'newsletter' end,
  -- Free-template emails were only told about the newsletter (no tick box), so they are not counted as agreed.
  (not s.unsubscribed and s.source <> 'template'), s.brevo_synced, s.created_at, s.created_at
from mb.subscribers s
on conflict (email) do nothing;
insert into mb.email_sources (email, source, utm, consent, consent_text, note, created_at)
select lower(s.email),
  case when s.source = 'masterclass_waitlist' then 'masterclass_waitlist' when s.source = 'template' then 'template_free' else 'newsletter' end,
  s.utm,
  s.source <> 'template',
  case when s.source = 'account' then 'Account settings newsletter switch (wording not saved before labels)'
       when s.source <> 'template' then 'Newsletter sign-up form (wording not saved before labels)' end,
  'Before labels. Old label: ' || s.source,
  s.created_at
from mb.subscribers s
where s.source <> 'template'
  and not exists (select 1 from mb.email_sources e where e.email = lower(s.email) and e.created_at = s.created_at);
-- Free template downloads, with the template.
insert into mb.people (email, first_source, latest_source, created_at, updated_at)
select distinct on (lower(d.email)) lower(d.email), 'template_free', 'template_free', d.created_at, d.created_at
from mb.downloads d where d.email is not null order by lower(d.email), d.created_at
on conflict (email) do nothing;
insert into mb.email_sources (email, source, item, consent, note, created_at)
select lower(d.email), 'template_free', d.template_slug, false,
  'Before labels. Shown: "You''ll also get the fortnightly newsletter. Unsubscribe in one click." (no tick box)', d.created_at
from mb.downloads d
where d.email is not null
  and not exists (select 1 from mb.email_sources e where e.email = lower(d.email) and e.source = 'template_free' and e.created_at = d.created_at);
-- Paid orders.
insert into mb.people (email, first_source, latest_source, user_id, created_at, updated_at)
select distinct on (lower(o.email)) lower(o.email),
  case when exists (select 1 from mb.order_items i where i.order_id = o.id and i.kind = 'sticker_pack') then 'sticker_purchase' else 'template_purchase' end,
  case when exists (select 1 from mb.order_items i where i.order_id = o.id and i.kind = 'sticker_pack') then 'sticker_purchase' else 'template_purchase' end,
  o.user_id, coalesce(o.paid_at, o.created_at), coalesce(o.paid_at, o.created_at)
from mb.orders o where o.status = 'paid' and o.email is not null order by lower(o.email), o.paid_at
on conflict (email) do nothing;
insert into mb.email_sources (email, source, item, ref, consent, note, created_at)
select lower(o.email),
  case when exists (select 1 from mb.order_items i where i.order_id = o.id and i.kind = 'sticker_pack') then 'sticker_purchase' else 'template_purchase' end,
  coalesce((select string_agg(i.slug, ', ' order by i.id) from mb.order_items i where i.order_id = o.id), o.template_slug),
  o.razorpay_order_id, false, 'Before labels', coalesce(o.paid_at, o.created_at)
from mb.orders o where o.status = 'paid' and o.email is not null
on conflict do nothing;
-- Booked calls.
insert into mb.people (email, first_source, latest_source, created_at, updated_at)
select distinct on (c.email) c.email, 'call', 'call', c.updated_at, c.updated_at
from mb.calls c order by c.email, c.updated_at
on conflict (email) do nothing;
insert into mb.email_sources (email, source, item, ref, consent, note, created_at)
select c.email, 'call', c.title, c.uid, false, 'Before labels', c.updated_at from mb.calls c
on conflict do nothing;
-- Accounts (Supabase sign-ups).
insert into mb.people (email, user_id, first_source, latest_source, created_at, updated_at)
select lower(u.email), u.id, 'signup', 'signup', u.created_at, u.created_at
from auth.users u where u.email is not null
on conflict (email) do update set user_id = coalesce(mb.people.user_id, excluded.user_id);
insert into mb.email_sources (email, source, consent, note, created_at)
select lower(u.email), 'signup', false, 'Before labels', u.created_at
from auth.users u
where u.email is not null
  and not exists (select 1 from mb.email_sources e where e.email = lower(u.email) and e.source = 'signup');
-- First and latest source follow the dates, now that everything is in.
update mb.people p set
  first_source = f.source,
  latest_source = l.source,
  created_at = least(p.created_at, f.created_at),
  updated_at = greatest(p.updated_at, l.created_at)
from (select distinct on (email) email, source, created_at from mb.email_sources order by email, created_at, id) f,
     (select distinct on (email) email, source, created_at from mb.email_sources order by email, created_at desc, id desc) l
where f.email = p.email and l.email = p.email
  and (p.first_source <> f.source or p.latest_source <> l.source or p.created_at > f.created_at or p.updated_at < l.created_at);

-- Writing editor (round 2, step 4).
-- draft: the working copy of a published item. Autosave writes here, so visitors keep seeing
-- `data` until "Update the live page". Null means the working copy is `data` itself.
alter table mb.content add column if not exists draft jsonb;
alter table mb.content add column if not exists draft_at timestamptz;
alter table mb.content add column if not exists draft_by text;
-- Private preview and share link for a draft (random, can be replaced to switch the old link off).
alter table mb.content add column if not exists preview_token text;
create unique index if not exists content_preview_idx on mb.content (preview_token) where preview_token is not null;
-- Version history, kept 90 days (daily cron).
create table if not exists mb.content_versions (
  id bigserial primary key,
  kind text not null,
  slug text not null,
  data jsonb not null,
  name text,
  reason text not null default 'autosave', -- autosave | publish | named | restore
  created_at timestamptz not null default now(),
  created_by text
);
create index if not exists content_versions_item_idx on mb.content_versions (kind, slug, created_at desc);
-- Picture library: size, file name for search, and which upload a crop came from.
alter table mb.media add column if not exists width integer;
alter table mb.media add column if not exists height integer;
alter table mb.media add column if not exists name text;
alter table mb.media add column if not exists parent uuid;
update mb.media set name = regexp_replace(path, '^.*/[0-9a-f]{8}-', '') where name is null;

-- Round 2, step 5: search, request box, comments on all four sections.
-- Comments now also on templates; slug 'index' is the section page itself.
alter table mb.comments drop constraint if exists comments_kind_check;
alter table mb.comments add constraint comments_kind_check check (kind in ('blog','automations','ai-edge','templates'));
-- What visitors ask for. Checked by Harsh before it shows (pending → open), then Planned or Done with a link.
create table if not exists mb.requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('blog','automations','ai-edge','templates')),
  body text not null,
  name text,
  user_id uuid,
  ip_hash text,
  status text not null default 'pending' check (status in ('pending','open','planned','done','rejected')),
  link text,
  votes integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists requests_kind_idx on mb.requests (kind, status, votes desc);
-- One vote per browser per request (voter = hash of the device id, or of the IP without one).
create table if not exists mb.request_votes (
  request_id uuid not null references mb.requests (id) on delete cascade,
  voter text not null,
  created_at timestamptz not null default now(),
  primary key (request_id, voter)
);
-- Every search and how many results it found. No names, no IPs: the empty ones are a content plan.
create table if not exists mb.searches (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  q text not null,
  kind text,
  results integer not null,
  meaning boolean not null default false
);
create index if not exists searches_time_idx on mb.searches (created_at desc);
-- Meaning search: one embedding per item, remade when its text changes (hash).
create table if not exists mb.embeddings (
  kind text not null,
  slug text not null,
  hash text not null,
  vec real[] not null,
  updated_at timestamptz not null default now(),
  primary key (kind, slug)
);

-- Newsletter page (round 2, step 6): the optional "What do you work on?" answer after signing up.
alter table mb.people add column if not exists works_on text;

-- Belt and braces: block the public API roles from this schema entirely.
revoke all on schema mb from anon, authenticated;
revoke all on all tables in schema mb from anon, authenticated;
