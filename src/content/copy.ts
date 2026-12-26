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
const G_BUFF = "Buff AI";
const G_NL = "Newsletter page";
const G_LEGAL = "Legal pages";
const G_START = "Start here page";
const G_MC = "Masterclasses and e-books";
const G_HOST = "Host a masterclass";

export const COPY: CopyField[] = [
  // ── Start here (round 2 suggested additions) ────────────────────
  f(G_START, "start.title", "Heading", "line", "New here? Start with these."),
  f(G_START, "start.intro", "Line under the heading", "text", "Five pieces that show what this site is about. Ten minutes each, give or take."),
  f(G_START, "start.picks", "The five pieces (one link per line)", "list", "/blog/why-now\n/automations\n/ai-in-marketing\n/templates/hooks-you-can-use\n/blog/the-case-for-the-ugly-ad", "Paste the page addresses, such as /blog/why-now. Up to five; the order here is the order on the page."),
  // ── Masterclasses and e-books (round 1) ─────────────────────────
  f(G_MC, "mc.hero", "Masterclasses: line under the heading", "text", "Live sessions of 60 to 90 minutes, taught by working marketers. A small ticket, a real room, and the recording to keep."),
  f(G_MC, "mc.sample", "Show the sample session card", "line", "yes", "yes or no. Turn it off once a real session is listed."),
  f(G_MC, "mc.faq", "Masterclasses: questions people ask", "markdown", "## What time are sessions?\nEvenings or weekends, India time. Every page shows the time in IST.\n## Can I get a refund?\nEach session shows its own rule beside the button. You can usually move your seat to another session.\n## Do I get the recording?\nYes, in your account after the session.\n## Is there a certificate?\nYes, a certificate of attendance in your account after the session.\n## Which language?\nEnglish, unless the session says otherwise."),
  f(G_MC, "ebooks.intro", "E-books: line under the heading", "text", "Short, practical e-books for working marketers. Read one on a commute, use it on Monday."),
  // ── Host a masterclass (round 1) ────────────────────────────────
  f(G_HOST, "host.hero", "Line under the heading", "text", "For working marketers, niche creators, freelancers and agency owners who do the work every day."),
  f(G_HOST, "host.faq", "Questions hosts ask", "markdown", "## What is the revenue share?\nYou get an agreed share of every ticket and recording sale, set in writing before the session is announced.\n## When do I get paid?\nWithin 7 days of the session, by UPI or NEFT.\n## Who owns the recording?\nYou keep the rights to your material. Marketers Buffet may sell the recording for the period agreed.\n## How much time does it take?\nAbout 4 to 6 hours: a planning call, preparing the session, and teaching live."),
  f(G_HOST, "host.g1.title", "Guide 1: title", "line", "How a Marketers Buffet masterclass works, start to finish"),
  f(G_HOST, "host.g1.summary", "Guide 1: summary", "text", "The full journey from your application to payout, so you know what to expect at each step."),
  f(G_HOST, "host.g1.body", "Guide 1: text", "markdown", "You apply with a topic and three learning outcomes. We get on a 20-minute call to shape the session. We fix a date, build the event page and start selling tickets two to three weeks ahead. You teach live for 60 to 90 minutes, including Q&A. We send the recording to attendees and pay your share within 7 days of the session."),
  f(G_HOST, "host.g2.title", "Guide 2: title", "line", "How you get paid as a host"),
  f(G_HOST, "host.g2.summary", "Guide 2: summary", "text", "Revenue share, payout timing and what you can see in your earnings report."),
  f(G_HOST, "host.g2.body", "Guide 2: text", "markdown", "You earn a fixed share of every ticket and recording sale for your session. The share is agreed in writing before we announce the event. After the session, you get a short report showing tickets sold, gross revenue, gateway fees and your payout. Payouts go to your bank account by UPI or NEFT."),
  f(G_HOST, "host.g3.title", "Guide 3: title", "line", "Planning a session people pay for"),
  f(G_HOST, "host.g3.summary", "Guide 3: summary", "text", "How to pick a topic, structure 75 minutes and keep a live room engaged."),
  f(G_HOST, "host.g3.body", "Guide 3: text", "markdown", "Pick one problem your audience faces this month, not a broad subject. Promise one clear outcome. Split the session into a short setup, two or three worked examples from your real work, and a long Q&A. Share one template or checklist attendees can use the same day."),
  // ── Contact and social ──────────────────────────────────────────
  f(G_SITE, "site.owner", "Your name", "line", "Anupam Harsh"),
  f(G_SITE, "site.role", "Role", "line", "Marketing Executive"),
  f(G_SITE, "site.company", "Company", "line", "Royal Brothers"),
  f(G_SITE, "site.city", "City", "line", "Bengaluru"),
  f(G_SITE, "site.email", "Contact email (shown on the site)", "line", "marketersbuffet@gmail.com"),
  f(G_SITE, "site.instagram", "Instagram link", "line", "https://www.instagram.com/marketersbuffet/"),
  f(G_SITE, "site.linkedin", "LinkedIn link", "line", "https://www.linkedin.com/in/anupamh/"),
  f(G_SITE, "site.tagline", "Tagline (footer)", "line", "The work behind the work."),
  f(G_SITE, "site.description", "Site description (Google and share previews)", "text", "A behind-the-scenes look at how marketing really works, run by Anupam Harsh. Blogs, automations, AI in marketing and templates."),

  // ── Newsletter page (round 2) ───────────────────────────────────
  f(G_NL, "nl.promise", "Promise line under the heading", "line", "Every two weeks. Five minutes. Free."),
  f(G_NL, "nl.again", "Line above the second email box", "line", "Still reading? You will like the letter."),
  f(G_NL, "nl.writer", "Who writes it (two lines)", "text", "I'm Anupam Harsh. I run marketing at Royal Brothers and write down what I try. The letter is the short version: what moved, what worked, what didn't."),
  f(G_NL, "nl.sample.title", "Sample issue: title", "line", "The bike that only rented on long weekends", "Shown, marked \"Sample issue\", until the first real issue is out."),
  f(G_NL, "nl.sample.intro", "Sample issue: opening", "text", "Hi. This is what lands in your inbox every two weeks. Four parts, five minutes, then back to work."),
  f(G_NL, "nl.sample.worked", "Sample issue: one thing that worked", "text", "Telling people why to book now, not why to book us. A \"long weekend in 3 days\" push beat our best brand line by a mile."),
  f(G_NL, "nl.sample.didnt", "Sample issue: one thing that didn't", "text", "A polished video ad. It looked great and nobody stopped scrolling. The ugly phone-shot version did better."),
  f(G_NL, "nl.sample.copy", "Sample issue: one thing to copy", "text", "Open every brief with one line: why would someone act today? If you can't answer it, the ad can't either."),
  f(G_NL, "nl.sample.link", "Sample issue: one link worth the click", "markdown", "[The case for the ugly ad](/blog/the-case-for-the-ugly-ad): why the scrappy version keeps winning."),

  // ── Homepage ────────────────────────────────────────────────────
  f(G_HOME, "home.hero.title", "Hero headline", "text", "The work behind\nthe work.", "Press Enter where you want a new line. Without Enter, the headline stays on one line, and only wraps on screens too narrow for it."),
  f(G_HOME, "home.hero.line", "Hero line under the headline", "text", "How marketing really works, from the inside. Including the 11 pm \"small change\" to the creative."),
  f(G_HOME, "home.photos", "Your photo for the About section", "photos", "[]", "Add one photo. Until then the frame says \"Your photo\"."),
  f(G_HOME, "home.footer.title", "Footer headline", "line", "Proud days. Meeting days."),
  f(G_HOME, "home.footer.text", "Footer sticker line", "text", "A few stickers from each pack are free to play with. Tap one to slap it on the footer. Tap again to peel it off. The rest live in ₹39 print packs."),
  f(G_HOME, "home.blog.title", "Blog headline (homepage)", "line", "Written at 1 am. Edited at 9."),
  f(G_HOME, "home.latest.line", "Blog intro (homepage)", "text", "Essays, teardowns and lessons from the week's work. Shorter than your last status meeting."),
  f(G_HOME, "home.automations.title1", "Automations headline", "line", "Do it once. Then nap."),
  f(G_HOME, "home.automations.title2", "Automations: line on the list", "line", "Running right now. Do not wake him."),
  f(G_HOME, "home.automations.text", "Automations intro (homepage)", "text", "Repeat work eats the time meant for thinking. Cog set it up once and has been asleep since."),
  f(G_HOME, "home.ai.text", "AI in Marketing intro (homepage)", "text", "Real prompts, real outputs, and an honest note on what came out weird."),
  f(G_HOME, "home.templates.text", "Templates intro (homepage)", "text", "Templates and playbooks, because a blank page has never helped anyone."),
  f(G_HOME, "home.newsletter.title1", "Newsletter headline", "line", "Delivered by pigeon. Sort of."),
  f(G_HOME, "home.masterclass.text", "Masterclasses intro (homepage)", "text", "Live masterclasses taught by working marketers, 60 to 90 minutes each. The first one is being planned. Leave your email and Miss Deck will take attendance."),
  f(G_HOME, "home.newsletter.text", "Newsletter text (homepage)", "text", "What moved in marketing, every two weeks, in five minutes. Free. Kabu does not do spam."),
  f(G_HOME, "home.newsletter.last", "Latest newsletter issue title", "line", "", "Shown under the email box with a \"Read the last one\" link. Leave empty until the first issue is out."),
  f(G_HOME, "home.newsletter.lastUrl", "Latest newsletter issue link", "line", "", "Full web link to the issue, for example the Brevo \"view in browser\" link."),
  f(G_HOME, "home.call.title1", "Book a call headline", "line", "For once, not an email."),
  f(G_HOME, "home.about.title", "About headline", "line", "The only human here."),
  f(G_HOME, "home.call.text", "Book a call text (homepage)", "text", "A free 30-minute intro call for feedback, ideas or a fresh angle. It really is 30 minutes."),
  f(G_HOME, "home.behind.text", "About text (homepage)", "text", "I'm Anupam Harsh, Marketing Executive at Royal Brothers, Bengaluru. Not an expert. Just writing down what I try, what works, and what quietly gets deleted."),

  // ── About ───────────────────────────────────────────────────────
  f(G_ABOUT, "about.story", "Your story (one paragraph per line break; the last paragraph is shown bold)", "markdown", `I studied Computer Science. On paper, I was supposed to end up writing code for a living.

But somewhere along the way, I got more curious about why people click, buy and stay than about how the system behind it works.

So I started freelancing. And when it was time to pick a full-time path in my fourth year, I chose a contract role as Marketing Specialist at Mimic Productions. I redesigned websites, wrote copy and SEO blogs, and built automations with n8n and Zapier. That's where my engineering side and my marketing side finally met.

Today, I do marketing at Royal Brothers, India's largest bike rental platform. CRM, influencer campaigns, performance ads, newsletters, personal branding: every week brings something new to try.

Along the way, I noticed a problem. I kept learning things at work and forgetting them by the next campaign. So I started writing them down.

Marketers Buffet is that notebook: what I tried, what worked, what didn't, shared so you can skip a few mistakes.`),
  f(G_ABOUT, "about.skills", "What I work on (one per line)", "list", "Brand Strategy\nSocial Media\nPersonal Branding\nCRM\nInfluencer campaigns\nPerformance ads\nNewsletters\nAutomation\nAI in marketing"),
  f(G_ABOUT, "about.journey", "Journey timeline (one stop per line, oldest first)", "list", "College\nMimic Productions\nRoyal Brothers"),

  // ── Buff AI ─────────────────────────────────────────────────────
  f(G_BUFF, "buff.enabled", "Buff AI on or off (type on or off)", "line", "on", "Off hides the AI answers. Find me a read and Pick me a template still work, because they use the site's own lists."),
  f(G_BUFF, "buff.perVisitor", "Questions per visitor per day", "line", "20"),
  f(G_BUFF, "buff.daily", "AI answers per day, whole site", "line", "1000", "The free AI plan covers about 1,200 a day. After this many, Buff answers from the site's own lists only."),
  f(G_BUFF, "buff.monthly", "AI answers per month, whole site", "line", "30000"),
  f(G_BUFF, "buff.quick", "Quick questions under the homepage bar (one per line)", "list", "Find me a read\nPick me a template\nRoast my headline"),
  f(G_BUFF, "buff.place", "Answer to What is this place?", "text", "Marketers Buffet is where Anupam Harsh writes down how marketing really works: essays, automations that save real hours, honest AI experiments and templates you can copy. Five minutes here should save you an afternoon."),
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
- **Buff AI questions**: what you ask Buff, with emails and phone numbers removed, and the page you asked from. Kept for 90 days so we can see what people need and stop misuse. Do not type personal details into the chat.
- **Security data**: a one-way hash of your IP address and a random browser ID, used only to stop spam and limit repeated form submissions. We never store your raw IP.
- **Usage data** (pages visited, device type, rough location) only if you accept analytics cookies.

## Who processes it for us
- Supabase (database, file storage and sign-in), hosted in Singapore.
- Netlify (website hosting).
- Brevo (newsletter and emails).
- Razorpay (payments).
- Cal ID (call booking).
- Cloudflare Turnstile (spam protection on forms).
- Cloudflare Workers AI (writes Buff AI's answers). It gets your question, any text you selected and the text of the page you are on. Cloudflare says it does not keep this content or use it to train AI models.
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
