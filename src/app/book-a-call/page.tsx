import type { Metadata } from "next";
import { getCopy, lines } from "@/lib/server/content";
import { EditablePage } from "@/components/page/EditablePage";
import { SECTIONS } from "@/content/site";
import { HEADER_LOOK } from "@/content/page-layout";
import { Booking } from "@/components/booking/Booking";

export const metadata: Metadata = {
  title: "Book a call",
  description: "A free 30-minute intro call with someone who does marketing every day.",
  alternates: { canonical: "/book-a-call" },
};

export const revalidate = 300;

/** Book a call: Tring header on mint, topics on the left, the calendar on the right. */
export default async function BookACallPage() {
  const copy = await getCopy();
  const topics = lines(copy["call.topics"]);
  return (
    <EditablePage
      page="book-a-call"
      header={{ info: SECTIONS["book-a-call"], pattern: HEADER_LOOK["book-a-call"].pattern, title: copy["home.call.title1"], intro: copy["home.call.text"], titleKey: "home.call.title1", introKey: "home.call.text", }}
      slots={{
        body: (
          <>
      <div className="on-offwhite">
        <div className="shell grid gap-12 pb-20 pt-20 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <div className="lg:sticky lg:top-8 lg:self-start">
            <h2 className="h3">What we can talk about</h2>
            <ul className="mt-5 flex flex-wrap gap-2">
              {topics.map((t) => (
                <li key={t} className="pill shadow-[inset_0_0_0_2px_rgb(26_11_75/0.15)]">
                  {t}
                </li>
              ))}
            </ul>
            <p className="mt-8 max-w-[420px]">You add your name, email and what you&apos;d like to discuss when you pick a time. The calendar invite has the video link.</p>
          </div>
          <Booking />
        </div>
      </div>
          </>
        ),
      }}
    />
  );
}
