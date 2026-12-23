/**
 * Every piece of editable text on the site, in one registry.
 * The admin dashboard builds its "Site text" forms from this list, and the site
 * reads each value from the database, falling back to the default written here.
 *
 *  line      one line of text
 *  text      a paragraph
 *  list      one item per line
 *  markdown  headings (## ), bullets (- ), paragraphs, **bold**, [links](url). {email} = contact email
 *  photos    a list of images (JSON, managed by the photo picker)
 */
export type CopyType = "line" | "text" | "list" | "markdown" | "photos";
export type CopyField = { key: string; label: string; group: string; type: CopyType; value: string; hint?: string };

const f = (group: string, key: string, label: string, type: CopyType, value: string, hint?: string): CopyField => ({ group, key, label, type, value, hint });

const G_SITE = "Contact and social";
const G_HOME = "Homepage and page intros";
const G_ABOUT = "About page";
const G_BOOK = "Book a call";
const G_LEGAL = "Legal pages";

export const COPY: CopyField[] = [
  // ── Contact and social ──────────────────────────────────────────
  f(G_SITE, "site.owner", "Your name", "line", "Anupam Harsh"),
  f(G_SITE, "site.role", "Role", "line", "Marketing Executive"),
  f(G_SITE, "site.company", "Company", "line", "Royal Brothers"),
  f(G_SITE, "site.city", "City", "line", "Bengaluru"),
  f(G_SITE, "site.phone", "Phone (shown on the site)", "line", "+91 94709 83868"),
  f(G_SITE, "site.email", "Contact email (shown on the site)", "line", "marketersbuffet@gmail.com"),
  f(G_SITE, "site.instagram", "Instagram link", "line", "https://www.instagram.com/marketersbuffet/"),
  f(G_SITE, "site.linkedin", "LinkedIn link", "line", "https://www.linkedin.com/in/anupamh/"),
  f(G_SITE, "site.tagline", "Tagline (footer)", "line", "The work behind the work."),
  f(G_SITE, "site.description", "Site description (Google and share previews)", "text", "A behind-the-scenes look at how marketing really works, run by Anupam Harsh. Blogs, automations, AI in marketing and templates."),

  // ── Homepage ────────────────────────────────────────────────────
  f(G_HOME, "home.hero.title1", "Hero headline, first part", "line", "The work behind"),
  f(G_HOME, "home.hero.title2", "Hero headline, second part (lilac)", "line", "the work."),
  f(G_HOME, "home.hero.line", "Hero line under the headline", "text", "How marketing really works, from the inside. Written by a working marketer in India."),
  f(G_HOME, "home.photos", "Hero photos (real work and real people, no stock)", "photos", "[]", "Up to 5 photos. The row only shows when at least one photo is added."),
  f(G_HOME, "home.about.title1", "About section headline, first part", "line", "Made by a marketer,"),
  f(G_HOME, "home.about.title2", "About section headline, second part", "line", "for marketers."),
  f(G_HOME, "home.about.text", "About section text", "text", "Marketers Buffet is a working notebook. Everything here comes from two places: real campaigns, and the learning that never stops around them. What got tested, what flopped, what moved the number, and what's worth trying next. Take what helps. Skip what doesn't."),
  f(G_HOME, "home.latest.line", "Blog intro (homepage and /blog)", "text", "Ideas, teardowns and lessons from the week's work."),
  f(G_HOME, "home.automations.title1", "Automations headline, first part", "line", "Marketing on"),
  f(G_HOME, "home.automations.title2", "Automations headline, second part", "line", "autopilot."),
  f(G_HOME, "home.automations.text", "Automations intro (homepage and /automations)", "text", "Every hour you spend on repeat work is an hour your competitor spends on strategy. The gap grows every week. These are the workflows I use to stay on the right side of it."),
  f(G_HOME, "home.ai.text", "AI in marketing intro (homepage and /ai-edge)", "text", "Every marketer has access to the same AI tools. Very few know how to get real work out of them. Here's how I use AI for research, copy, creatives and planning, tested on real projects, and experiments."),
  f(G_HOME, "home.templates.text", "Templates intro (homepage and /templates)", "text", "The fastest marketers aren't starting from zero. They're starting from a proven draft. These are the exact templates and playbooks I use for briefs, campaigns and reports, so your first version is already a good one."),
  f(G_HOME, "home.newsletter.title1", "Newsletter headline, first part", "line", "What moved in marketing"),
  f(G_HOME, "home.newsletter.title2", "Newsletter headline, second part", "line", "this fortnight."),
  f(G_HOME, "home.newsletter.text", "Newsletter text (homepage and /newsletter)", "text", "By the time a trend hits your feed, it's already old. Get what's moving in Indian marketing first: campaigns, launches, platform updates and AI, every two weeks."),
  f(G_HOME, "home.call.title1", "Book a call headline, first part", "line", "Need a second pair"),
  f(G_HOME, "home.call.title2", "Book a call headline, second part", "line", "of eyes?"),
  f(G_HOME, "home.call.text", "Book a call text (homepage and /book-a-call)", "text", "No big promises. Just an honest chat with someone who does marketing every day. Feedback, ideas or a fresh angle: if it helps, great. First 30 minutes free."),
  f(G_HOME, "home.behind.text", "Short intro next to your profile card", "text", "I do marketing every day at Royal Brothers. Marketers Buffet is where I write down what I learn."),

  // ── About ───────────────────────────────────────────────────────
  f(G_ABOUT, "about.story", "Your story (one paragraph per line break; the last paragraph is shown bold)", "markdown", `I studied Computer Science. On paper, I was supposed to end up writing code for a living.

But somewhere along the way, I got more curious about why people click, buy and stay than about how the system behind it works.

So I started freelancing. And when it was time to pick a full-time path in my fourth year, I chose a contract role as Marketing Specialist at Mimic Productions. I redesigned websites, wrote copy and SEO blogs, and built automations with n8n and Zapier. That's where my engineering side and my marketing side finally met.

Today, I do marketing at Royal Brothers, India's largest bike rental platform. CRM, influencer campaigns, performance ads, newsletters, personal branding: every week brings something new to try.

Along the way, I noticed a problem. I kept learning things at work and forgetting them by the next campaign. So I started writing them down.

Marketers Buffet is that notebook: what I tried, what worked, what didn't, shared so you can skip a few mistakes.`),
  f(G_ABOUT, "about.skills", "What I work on (one per line)", "list", "Brand Strategy\nSocial Media\nPersonal Branding\nCRM\nInfluencer campaigns\nPerformance ads\nNewsletters\nAutomation\nAI in marketing"),
  f(G_ABOUT, "about.journey", "Journey timeline (one stop per line, oldest first)", "list", "College\nMimic Productions\nRoyal Brothers"),

  // ── Book a call ─────────────────────────────────────────────────
  f(G_BOOK, "call.topics", "Topics you can talk about (one per line)", "list", "Campaign feedback\nContent strategy\nCareer guidance\nFreelance projects"),

  // ── Legal pages (draft text: replace with the final legal text) ──
  f(G_LEGAL, "legal.privacy.updated", "Privacy: last updated", "line", "19/10/26"),
  f(
    G_LEGAL,
    "legal.privacy.body",
    "Privacy policy",
    "markdown",
    `This policy explains what Marketers Buffet collects, why, where it is stored and how to get it deleted. It is written to follow India's Digital Personal Data Protection Act, 2023. We only collect what we need, and we never sell it.

## What we collect
- **Email address** when you join the newsletter, download a template, buy something, book a call or sign in.
- **Name, position and company** if you add them to a comment or your account settings.
- **Purchase records**: what you bought, the amount and the payment reference. We never see or store card or UPI details.
- **Booking details**: the time you pick and what you want to talk about.
- **Account activity** when signed in: saved items and pages you viewed, so they show in your account.
- **Security data**: a one-way hash of your IP address and a random browser ID, used only to stop spam and limit repeated form submissions. We never store your raw IP.
- **Usage data** (pages visited, device type, rough location) only if you accept analytics cookies.

## Who processes it for us
- Supabase (database, file storage and sign-in), hosted in Singapore.
- Netlify (website hosting).
- Brevo (newsletter and emails).
- Razorpay (payments).
- Cal ID (call booking).
- Cloudflare Turnstile (spam protection on forms).
- Google Analytics and Meta Pixel, only with your consent.

## How long we keep it
Newsletter data until you unsubscribe. Purchase records as long as Indian tax law requires. Comments until you ask us to remove them. Security data for up to 24 hours (rate limits) or as long as a block is in place.

## Your rights
You can ask to see, correct or delete your data, and you can withdraw consent at any time. Every newsletter has a one-click unsubscribe link. For anything else, email {email} and we'll reply within 30 days.`,
  ),
  f(G_LEGAL, "legal.terms.updated", "Terms: last updated", "line", "19/10/26"),
  f(
    G_LEGAL,
    "legal.terms.body",
    "Terms of use",
    "markdown",
    `By using Marketers Buffet, you agree to these terms. They're short on purpose.

## The content
Posts, automations and AI examples share what worked for one marketer. They are not professional, legal or financial advice. Test before you rely on anything here.

## Templates and playbooks
When you download or buy a template, you get a personal licence to use it in your own work and your clients' work. You may not resell, share or publish the files themselves.

## Payments
Prices are in Indian rupees. Payments are handled by Razorpay. Digital downloads are not refundable; see the [refund policy](/refunds).

## Comments
Comments are checked before they go live. We may edit, hide or remove comments that are spam, abusive or off-topic, and block repeat offenders.

## Accounts
Keep access to your email or Google account safe, since that is how you sign in. We may close accounts that misuse the site.

## Contact
Questions: {email}.`,
  ),
  f(G_LEGAL, "legal.refunds.updated", "Refunds: last updated", "line", "19/10/26"),
  f(
    G_LEGAL,
    "legal.refunds.body",
    "Refund policy",
    "markdown",
    `## Digital downloads
**No refunds on digital downloads.** Once a template or playbook is paid for, the files are yours to download straight away, so we can't take them back.

If a file is broken, missing or not what the page described, email us within 7 days and we'll fix it or send the right file.

## Paid calls
You can reschedule a paid call from your calendar invite up to 24 hours before it starts. If we have to cancel, you get a full refund.

## How refunds are paid
Approved refunds go back to the original payment method through Razorpay, usually within 5 to 7 working days.

Email: {email}`,
  ),
  f(G_LEGAL, "legal.cookies.updated", "Cookies: last updated", "line", "19/10/26"),
  f(
    G_LEGAL,
    "legal.cookies.body",
    "Cookie policy",
    "markdown",
    `Cookies and similar storage are small pieces of data your browser keeps for a site. Here's what this site uses. Nothing optional runs unless you say yes.

## Essential (always on)
- **Theme and cookie choice**, saved in your browser so the site remembers them.
- **Sign-in session**, if you sign in.
- **mb_did**: a random browser ID used only for spam protection and form limits.
- **Cloudflare Turnstile**, which checks that forms are sent by people.

## Analytics (optional)
Google Analytics, through Google Tag Manager, shows which pages are read. Loads only if you accept analytics.

## Marketing (optional)
Meta Pixel measures campaigns. Loads only if you accept marketing.

## Change your mind
Use the Cookie settings button above, or the link in the footer, at any time.`,
  ),
];

export const COPY_DEFAULTS: Record<string, string> = Object.fromEntries(COPY.map((c) => [c.key, c.value]));
export const COPY_GROUPS = [...new Set(COPY.map((c) => c.group))];
export type CopyMap = Record<string, string>;
