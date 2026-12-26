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

-- Account page (round 2, step 7): profile, picture, links; replies to comments; call links.
alter table mb.profiles add column if not exists display_name text;
alter table mb.profiles add column if not exists city text;
alter table mb.profiles add column if not exists links jsonb;
alter table mb.profiles add column if not exists avatar text;      -- one of the 24 characters
alter table mb.profiles add column if not exists avatar_bg text;   -- one of six site colours
alter table mb.profiles add column if not exists photo_url text;   -- their own upload (512 px), wins over the character
alter table mb.profiles add column if not exists photo_path text;
alter table mb.comments add column if not exists reply text;
alter table mb.comments add column if not exists reply_at timestamptz;
alter table mb.calls add column if not exists join_url text;

-- Page editor (round 2, step 8). One row per editable page, plus "site" for the menu and footer.
-- data: what visitors see. draft: the working copy ({ layout, copy }) until Publish.
create table if not exists mb.pages (
  key text primary key,
  data jsonb,
  draft jsonb,
  preview_token text unique,
  updated_at timestamptz not null default now(),
  updated_by text,
  draft_at timestamptz,
  draft_by text
);
create table if not exists mb.page_versions (
  id bigserial primary key,
  key text not null,
  data jsonb not null,
  name text,
  created_at timestamptz not null default now(),
  created_by text
);
create index if not exists page_versions_key_idx on mb.page_versions (key, created_at desc);

-- Sticker library (sticker handoff). Placements point to a sticker by id, never to a copy of the
-- picture, so Replace file changes every place at once. Deleted ones wait 30 days in the bin.
create table if not exists mb.stickers (
  id text primary key,
  name text not null,
  words text not null,
  tags text[] not null default '{}',
  src text not null,
  path text,                 -- storage key for uploads; null for the ready ones in /public
  width integer,
  height integer,
  mime text,
  seed boolean not null default false,
  versions jsonb not null default '[]'::jsonb,  -- last 5 files: { src, path, width, height, at }
  deleted_at timestamptz,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One sticker on many posts.
create table if not exists mb.sticker_rules (
  id uuid primary key default gen_random_uuid(),
  sticker_id text not null references mb.stickers (id) on delete cascade,
  kind text not null check (kind in ('blog','automations','ai-edge','templates')),
  category text,             -- one category (blog type / AI category / template type), or all
  slugs text[],              -- a picked list instead of the whole section
  place text not null,       -- p:1 … p:20, quote, end
  look jsonb not null default '{}'::jsonb,
  date_from date,
  date_until date,
  created_by text,
  created_at timestamptz not null default now()
);
-- Views and link taps per sticker per day (no names, no IPs).
create table if not exists mb.sticker_stats (
  day date not null default current_date,
  sticker_id text not null,
  views integer not null default 0,
  taps integer not null default 0,
  primary key (day, sticker_id)
);
-- The 27 ready stickers from the handoff.
insert into mb.stickers (id, name, words, tags, src, path, width, height, mime, seed) values
  ('crew-nib-my-eraser-has-opinions', 'My eraser has opinions', 'Nib says: My eraser has opinions.', array['nib', 'blog'], '/stickers/crew/nib-my-eraser-has-opinions.png', null, 900, 1228, 'image/png', true),
  ('crew-nib-version-14-obviously', 'Version 14. Obviously', 'Nib says: Version 14. Obviously.', array['nib', 'blog'], '/stickers/crew/nib-version-14-obviously.png', null, 900, 761, 'image/png', true),
  ('crew-nib-who-wrote-this-me', 'Who wrote this? Oh. Me', 'Nib says: Who wrote this? Oh. Me.', array['nib', 'blog'], '/stickers/crew/nib-who-wrote-this-me.png', null, 900, 904, 'image/png', true),
  ('crew-cog-wake-me-if-it-breaks', 'Wake me if it breaks', 'Cog says: Wake me if it breaks.', array['cog', 'automations'], '/stickers/crew/cog-wake-me-if-it-breaks.png', null, 900, 1269, 'image/png', true),
  ('crew-cog-already-automated-goodnight', 'Automated. Goodnight', 'Cog says: Automated. Goodnight.', array['cog', 'automations'], '/stickers/crew/cog-already-automated-goodnight.png', null, 900, 656, 'image/png', true),
  ('crew-cog-it-is-live-zzz', 'It’s live. Zzz', 'Cog says: It’s live. Zzz.', array['cog', 'automations'], '/stickers/crew/cog-it-is-live-zzz.png', null, 900, 1071, 'image/png', true),
  ('crew-zed-humans-are-so-weird', 'Humans are so weird', 'Zed says: Humans are so weird.', array['zed', 'ai in marketing'], '/stickers/crew/zed-humans-are-so-weird.png', null, 900, 1295, 'image/png', true),
  ('crew-zed-prompt-harder', 'Prompt harder', 'Zed says: Prompt harder.', array['zed', 'ai in marketing'], '/stickers/crew/zed-prompt-harder.png', null, 900, 1004, 'image/png', true),
  ('crew-zed-is-this-a-kpi', 'Is this a KPI?', 'Zed says: Is this a KPI?', array['zed', 'ai in marketing'], '/stickers/crew/zed-is-this-a-kpi.png', null, 900, 1744, 'image/png', true),
  ('crew-copycat-yoink', 'Yoink', 'Copycat says: Yoink.', array['copycat', 'templates'], '/stickers/crew/copycat-yoink.png', null, 900, 793, 'image/png', true),
  ('crew-copycat-nice-mine-now', 'Nice. Mine now', 'Copycat says: Nice. Mine now.', array['copycat', 'templates'], '/stickers/crew/copycat-nice-mine-now.png', null, 900, 1098, 'image/png', true),
  ('crew-copycat-borrowing-this-forever', 'Borrowing this. Forever', 'Copycat says: Borrowing this. Forever.', array['copycat', 'templates'], '/stickers/crew/copycat-borrowing-this-forever.png', null, 900, 1035, 'image/png', true),
  ('crew-miss-deck-write-that-down', 'Write that down', 'Miss Deck says: Write that down.', array['miss deck', 'masterclasses'], '/stickers/crew/miss-deck-write-that-down.png', null, 900, 743, 'image/png', true),
  ('crew-miss-deck-one-last-slide', 'One last slide', 'Miss Deck says: One last slide.', array['miss deck', 'masterclasses'], '/stickers/crew/miss-deck-one-last-slide.png', null, 900, 1032, 'image/png', true),
  ('crew-miss-deck-sit-this-is-important', 'Sit. This is important', 'Miss Deck says: Sit. This is important.', array['miss deck', 'masterclasses'], '/stickers/crew/miss-deck-sit-this-is-important.png', null, 900, 1368, 'image/png', true),
  ('crew-kabu-seen-not-replied', 'Seen. Not replied', 'Kabu says: Seen. Not replied.', array['kabu', 'newsletter'], '/stickers/crew/kabu-seen-not-replied.png', null, 900, 676, 'image/png', true),
  ('crew-kabu-fly-tiny-email-fly', 'Fly, tiny email, fly', 'Kabu says: Fly, tiny email, fly.', array['kabu', 'newsletter'], '/stickers/crew/kabu-fly-tiny-email-fly.png', null, 900, 1417, 'image/png', true),
  ('crew-kabu-spam-how-rude', 'Spam? How rude', 'Kabu says: Spam? How rude.', array['kabu', 'newsletter'], '/stickers/crew/kabu-spam-how-rude.png', null, 900, 1109, 'image/png', true),
  ('crew-tring-you-are-on-mute', 'You’re on mute', 'Tring says: You’re on mute.', array['tring', 'book a call'], '/stickers/crew/tring-you-are-on-mute.png', null, 900, 908, 'image/png', true),
  ('crew-tring-reality-calling', 'Ring ring. Reality calling', 'Tring says: Ring ring. Reality calling.', array['tring', 'book a call'], '/stickers/crew/tring-reality-calling.png', null, 900, 1062, 'image/png', true),
  ('crew-tring-pick-up-it-is-destiny', 'Pick up. It’s destiny', 'Tring says: Pick up. It’s destiny.', array['tring', 'book a call'], '/stickers/crew/tring-pick-up-it-is-destiny.png', null, 900, 667, 'image/png', true),
  ('crew-boo-kal-pakka', 'Kal pakka', 'Boo says: Kal pakka.', array['boo', 'waiting, no reply'], '/stickers/crew/boo-kal-pakka.png', null, 900, 1217, 'image/png', true),
  ('crew-boo-approved-in-spirit', 'Approved. In spirit', 'Boo says: Approved. In spirit.', array['boo', 'waiting, no reply'], '/stickers/crew/boo-approved-in-spirit.png', null, 900, 1325, 'image/png', true),
  ('crew-boo-no-reply', 'No reply', 'Boo says nothing. Three dots.', array['boo', 'waiting, no reply'], '/stickers/crew/boo-no-reply.png', null, 900, 796, 'image/png', true),
  ('crew-buff-bigger-logo-no', 'Bigger logo? No', 'Buff says: Bigger logo? No.', array['buff', 'brand'], '/stickers/crew/buff-bigger-logo-no.png', null, 900, 1223, 'image/png', true),
  ('crew-buff-no-notes-wow', 'No notes. Wow', 'Buff says: No notes. Wow.', array['buff', 'brand'], '/stickers/crew/buff-no-notes-wow.png', null, 900, 943, 'image/png', true),
  ('crew-buff-plot-twist-it-worked', 'Plot twist: it worked', 'Buff says: Plot twist: it worked.', array['buff', 'brand'], '/stickers/crew/buff-plot-twist-it-worked.png', null, 900, 730, 'image/png', true)
on conflict (id) do nothing;

-- Layouts saved in the Arrange view ("Save my own layout").
create table if not exists mb.doc_layouts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  pattern jsonb not null,
  created_by text,
  created_at timestamptz not null default now()
);

-- ── Round 2 suggested additions, round 1 shop and masterclasses, dashboard ──
-- New source label: free sample pages of a paid template.
alter table mb.email_sources drop constraint if exists email_sources_source_check;
alter table mb.email_sources add constraint email_sources_source_check check (source in ('signup','newsletter','popup',
  'masterclass_waitlist','masterclass_purchase','template_free','template_purchase','template_sample','sticker_purchase',
  'ebook_purchase','call','comment','host'));
-- Masterclass tickets and e-books are bought through the same checkout.
alter table mb.order_items drop constraint if exists order_items_kind_check;
alter table mb.order_items add constraint order_items_kind_check check (kind in ('template','sticker_pack','masterclass','ebook'));
-- Coupons, invoices with GST, and the one "try again" reminder.
alter table mb.orders add column if not exists coupon text;
alter table mb.orders add column if not exists invoice_no text;
alter table mb.orders add column if not exists bill jsonb;
alter table mb.orders add column if not exists tax jsonb;
alter table mb.orders add column if not exists reminded boolean not null default false;
create unique index if not exists orders_invoice_idx on mb.orders (invoice_no) where invoice_no is not null;
create sequence if not exists mb.invoice_seq;
create table if not exists mb.coupons (
  code text primary key,                 -- upper case
  kind text not null check (kind in ('percent','flat')),
  value integer not null,                -- percent, or rupees off
  starts_at timestamptz,
  expires_at timestamptz,
  max_uses integer,                      -- all buyers together
  per_user integer,                      -- per email
  products text[],                       -- 'template:slug', 'masterclass:slug'; empty = everything
  members_only boolean not null default false,
  active boolean not null default true,
  uses integer not null default 0,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);
-- "Did this help?" (one answer per browser and piece).
create table if not exists mb.helpful (
  id bigserial primary key,
  kind text not null,
  slug text not null,
  yes boolean not null,
  note text,
  voter text not null,
  created_at timestamptz not null default now(),
  unique (kind, slug, voter)
);
-- Reply emails go out once.
alter table mb.comments add column if not exists reply_emailed boolean not null default false;
alter table mb.requests add column if not exists done_emailed boolean not null default false;
-- Masterclasses, e-books and host applications.
create table if not exists mb.masterclasses (
  slug text primary key,
  status text not null default 'draft' check (status in ('draft','published')),
  data jsonb not null default '{}'::jsonb,
  announced boolean not null default false,  -- the waitlist got its email
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create table if not exists mb.mc_sent (        -- reminders and notes sent, once each
  slug text not null,
  what text not null,                          -- ticket | 24h | 1h | after | waitlist
  email text not null,
  sent_at timestamptz not null default now(),
  primary key (slug, what, email)
);
create table if not exists mb.mc_people (      -- check-in and feedback per ticket
  slug text not null,
  email text not null,
  checked_in boolean not null default false,
  rating smallint,
  next_topic text,
  course text,
  note text,
  feedback_at timestamptz,
  primary key (slug, email)
);
create table if not exists mb.interest (       -- "Want a full course on this?"
  id bigserial primary key,
  topic text not null,
  email text,
  level text,
  want text,
  price text,
  created_at timestamptz not null default now()
);
create table if not exists mb.ebooks (
  slug text primary key,
  status text not null default 'draft' check (status in ('draft','published')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create table if not exists mb.ebook_downloads (
  id bigserial primary key,
  slug text not null,
  email text,
  user_id uuid,
  created_at timestamptz not null default now()
);
create table if not exists mb.host_applications (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  data jsonb not null,
  status text not null default 'new' check (status in ('new','shortlisted','contacted','confirmed','declined')),
  note text,
  created_at timestamptz not null default now()
);
-- How far readers get down a page (10% steps; bucket 11 = a real read: 60% and 30 seconds).
create table if not exists mb.scroll (
  day date not null default current_date,
  kind text not null,
  slug text not null,
  bucket smallint not null,
  n integer not null default 0,
  primary key (day, kind, slug, bucket)
);
-- Where each sticker sits in a page, and since when (for "scroll past" before and after).
create table if not exists mb.sticker_spots (
  sticker_id text not null,
  page text not null,
  pos real not null,
  first_day date not null default current_date,
  primary key (sticker_id, page)
);
-- Dashboard: plan, questions to the AI, alerts sent.
create table if not exists mb.plan (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  reason text,
  effort text,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  metric text,
  check_on date,
  created_at timestamptz not null default now()
);
create table if not exists mb.ai_log (
  id bigserial primary key,
  question text not null,
  days integer not null,
  answer text,
  facts jsonb,
  thumbs smallint,
  created_at timestamptz not null default now()
);
create table if not exists mb.alerts (
  key text primary key,
  sent_at timestamptz not null default now()
);

-- Belt and braces: block the public API roles from this schema entirely.
revoke all on schema mb from anon, authenticated;
revoke all on all tables in schema mb from anon, authenticated;
