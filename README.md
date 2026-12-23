# Marketers Buffet

Personal marketing site of Anupam Harsh: blogs, automations, AI-in-marketing examples, templates (free and paid), a fortnightly newsletter, call booking and user accounts.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Manrope (brand guide) · Supabase (Postgres, Storage, Auth) · Brevo · Razorpay · Cal ID · Cloudflare Turnstile. Hosted on Netlify.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run db:migrate           # creates/updates tables in the "mb" schema (safe to re-run)
npm run dev
```

Production check: `npx next build`, then `npx next start` (only after the build has finished).

## Where things live

| Path | What |
| --- | --- |
| `src/content/` | The starter content the site launched with (`blog.ts`, `automations.ts`, `ai-edge.ts`, `templates.ts`), the content model (`types.ts`) and every editable text with its default (`copy.ts`). The live site reads the database first and falls back to these files. |
| `src/app/` | Pages: home, blog, automations, AI edge, templates, newsletter, book a call, about, sign in, account, admin, legal, 404. |
| `src/app/api/` | Server routes: newsletter, comments, template downloads, Razorpay checkout and webhook, Cal ID webhook, account (`/api/me`), comment admin, cron keep-alive. |
| `src/lib/server/` | Database, rate limiting + Turnstile, storage links, Brevo, Razorpay, auth. Server-only. |
| `src/components/` | Shared card, block renderer, filters, share bar, comments, layout chrome. |
| `scripts/schema.sql` | Database schema. |

## Admin dashboard (`/admin`)

Everything on the site can be changed here without code. Sign in with an email listed in the environment variables:

- `ADMIN_EMAILS`: full access, including subscribers, orders and booked calls.
- `EDITOR_EMAILS`: posts, automations, AI pages, templates, site text, images and comments.

What it covers: create, edit, duplicate and delete posts, automations, AI in marketing pages and templates (block editor with text, headings, images, galleries, before/after, video, prompt boxes, flow diagrams, steps, code, tables, quotes, lists, callouts, live preview); drafts and scheduled publishing; template price, formats and private file uploads; every piece of site text (homepage, page intros, your story, contact details, legal pages, hero photos); an image library; comment moderation; subscribers, orders and calls with CSV export.

How it works: content and text are saved in the `mb` schema (`content`, `copy`, `media`). Saving clears the cache so the site updates within about a minute. Pages also refresh every 5 minutes, which is when scheduled items appear. Images and files upload straight from the browser to Supabase Storage with short-lived signed links. Every save is validated on the server (`src/lib/server/validate.ts`), so a bad save can't break a public page.

## Rules the code follows

- Motion (brand guide): navbar capsule (280ms), 200ms colour changes, 4px card lift, and a 12px rise + fade on scroll (240ms). Reduced motion turns all of it off.
- Every comment waits for approval at `/admin` (emails listed in `ADMIN_EMAILS`).
- Forms: Turnstile + 5 submissions per form per hour per IP hash and per browser ID. IPs are stored only as salted hashes.
- Tables live in the `mb` schema, which the public Supabase API can't reach. Only server routes touch the database.
- Dates are always DD/MM/YY.
- Icons come only from licensed sets in the asset pack (tabler, ionicons MIT; dashboard-icons Apache 2.0; simple-icons CC0). `canva.svg` is from the unlicensed tech-stack set: replace it before launch.
