import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getMasterclass, getMasterclasses, seatsLeft, seatsTaken, toPublicMc } from "@/lib/server/events";
import { siteUrl } from "@/lib/server/mail";
import { Character } from "@/components/brand/Character";
import { CardArt } from "@/components/ui/CardArt";
import { Faq } from "@/components/ui/Faq";
import { Icon } from "@/components/ui/Icon";
import { CourseInterest, McBuy } from "@/components/events/McBuy";
import { STATE_LABEL } from "@/components/events/McCard";
import { formatPrice } from "@/lib/text";
import { endOf, mcState, priceNow, SAMPLE_MASTERCLASS, whenIST } from "@/content/events";

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getMasterclasses()).map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (slug === "sample") return { title: `${SAMPLE_MASTERCLASS.title} (sample)`, robots: { index: false } };
  const m = await getMasterclass(slug);
  if (!m) return {};
  return { title: m.title, description: m.line || `A live masterclass with ${m.guest.name}.`, alternates: { canonical: `/masterclasses/${m.slug}` }, openGraph: m.cover?.src ? { images: [m.cover.src] } : undefined };
}

function List({ title, items, tone = "bg-mint", icon = "check" as const }: { title: string; items: string[]; tone?: string; icon?: "check" | "x" }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="h3">{title}</h2>
      <ul className="mt-5 grid gap-3">
        {items.map((x) => (
          <li key={x} className="flex gap-3">
            <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${tone}`}>
              <Icon name={icon} size={14} />
            </span>
            {x}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One masterclass (functional spec, "Event detail page"). */
export default async function MasterclassPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sample = slug === "sample";
  const full = sample ? null : await getMasterclass(slug);
  if (!sample && !full) notFound();
  const m = full ? toPublicMc(full) : SAMPLE_MASTERCLASS;
  const left = full ? seatsLeft(full, (await seatsTaken([slug]))[slug] ?? 0) : null;
  const state = sample ? "upcoming" : mcState(m, left);
  const price = priceNow(m);
  const site = siteUrl();
  const ld = full
    ? {
        "@context": "https://schema.org",
        "@type": "Event",
        name: m.title,
        description: m.line,
        startDate: m.startsAt,
        endDate: new Date(endOf(m)).toISOString(),
        eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
        eventStatus: m.cancelled ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
        location: { "@type": "VirtualLocation", url: `${site}/masterclasses/${m.slug}` },
        image: m.cover?.src ? [m.cover.src] : undefined,
        performer: { "@type": "Person", name: m.guest.name },
        organizer: { "@type": "Organization", name: "Marketers Buffet", url: site },
        offers: { "@type": "Offer", price, priceCurrency: "INR", availability: state === "soldout" ? "https://schema.org/SoldOut" : "https://schema.org/InStock", url: `${site}/masterclasses/${m.slug}` },
      }
    : null;
  return (
    <>
      {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} /> : null}
      <header className="band on-yellow pattern pat-masterclasses">
        <div className="shell grid items-end gap-8 pb-10 pt-28 md:grid-cols-[1fr_auto] md:pb-12 md:pt-32">
          <div className="max-w-[760px]">
            {sample ? <p className="mb-4 inline-block rounded-full bg-white px-4 py-1.5 text-[0.95rem] font-extrabold">This is a sample to show the format.</p> : null}
            <p className="label">
              Masterclass · {sample ? "Coming soon" : STATE_LABEL[state]}
            </p>
            <h1 className="h1 mt-3">{m.title}</h1>
            {m.line ? <p className="lead mt-5 max-w-[620px]">{m.line}</p> : null}
            <p className="mt-6 font-bold">
              {sample ? "Date to be announced" : whenIST(m.startsAt)} · {m.minutes} minutes · {m.language}
              {left !== null && left > 0 && left <= 10 && state !== "ended" ? ` · ${left} seat${left === 1 ? "" : "s"} left` : ""}
            </p>
          </div>
          <div className="w-[150px] justify-self-start sm:w-[170px] md:w-[210px] md:justify-self-end">
            <Character id="miss-deck" />
          </div>
        </div>
      </header>
      <div className="on-offwhite">
        <div className="shell grid gap-12 pb-24 pt-12 md:pt-16 lg:grid-cols-[1.3fr_0.9fr] lg:gap-16">
          <div className="grid min-w-0 content-start gap-12">
            <CardArt kind="masterclasses" seed={m.slug} image={m.cover} className="card aspect-[16/9]" />
            <List title="What you'll learn" items={m.learn} />
            {m.forWho.length || m.notFor.length ? (
              <div className="grid gap-10 sm:grid-cols-2">
                <List title="Who it's for" items={m.forWho} tone="bg-lilac" />
                <List title="Who should skip it" items={m.notFor} tone="bg-pink" icon="x" />
              </div>
            ) : null}
            <section>
              <h2 className="h3">About the guest</h2>
              <div className="mt-5 flex flex-wrap items-start gap-5">
                {m.guest.photo?.src ? (
                  <Image src={m.guest.photo.src} alt={m.guest.photo.alt || m.guest.name} width={96} height={96} className="h-24 w-24 rounded-full object-cover" unoptimized={!/supabase\.co/.test(m.guest.photo.src)} />
                ) : (
                  <span aria-hidden className="grid h-24 w-24 place-items-center rounded-full bg-lilac text-[2rem] font-extrabold">
                    {m.guest.name.slice(0, 1)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="h4">{m.guest.name}</p>
                  <p className="font-semibold">{m.guest.role}</p>
                  {m.guest.bio ? <p className="mt-3 whitespace-pre-line">{m.guest.bio}</p> : null}
                  {m.guest.brands.length ? <p className="mt-3 text-[0.95rem]">Worked with: {m.guest.brands.join(", ")}</p> : null}
                  {m.guest.links.length ? (
                    <p className="mt-3 flex flex-wrap gap-3">
                      {m.guest.links.map((l) => (
                        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="link font-semibold">
                          {l.label}
                        </a>
                      ))}
                    </p>
                  ) : null}
                </div>
              </div>
            </section>
            {m.agenda.length ? (
              <section>
                <h2 className="h3">Agenda</h2>
                <ol className="mt-5 grid gap-2">
                  {m.agenda.map((a) => (
                    <li key={`${a.time}${a.text}`} className="grid grid-cols-[64px_1fr] gap-3 rounded-[16px] bg-white p-4">
                      <span className="font-extrabold">{a.time}</span>
                      {a.text}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            <List title="What you get" items={[...m.gets, ...(m.recordingDays && !m.gets.some((g) => /record/i.test(g)) ? [`The recording, for ${m.recordingDays} days`] : [])]} tone="bg-yellow" />
            {m.faq.length ? (
              <section>
                <h2 className="h3">Questions</h2>
                <Faq items={m.faq} className="mt-5" />
              </section>
            ) : null}
            <p className="rounded-[16px] bg-white p-4 text-[0.95rem]">
              <strong>Refunds and moving your seat:</strong> {m.refund}
            </p>
            {state === "ended" && full ? (
              <section className="card !bg-white p-6">
                <CourseInterest topic={m.topic} />
              </section>
            ) : null}
          </div>
          <aside id="book" className="scroll-mt-28 lg:sticky lg:top-24 lg:self-start" aria-label="Book">
            <div className="card !bg-white p-6 sm:p-7">
              <McBuy m={m} state={state} sample={sample} site={site} />
            </div>
          </aside>
        </div>
      </div>
      {state !== "ended" && state !== "cancelled" && state !== "soldout" ? (
        <a href="#book" className="btn btn-main fixed inset-x-4 bottom-4 z-40 justify-between shadow-lg lg:hidden">
          {sample ? "Get notified" : "Reserve a seat"} <span>{sample ? "" : formatPrice(price)}</span>
        </a>
      ) : null}
    </>
  );
}
