import Link from "next/link";
import { Character } from "@/components/brand/Character";

/** End of every reading page (design 07): pink band, Kabu, one line, Get the newsletter. */
export function EndBand() {
  return (
    <section className="band on-pink pad" aria-labelledby="end-title">
      <div className="shell grid items-center gap-8 sm:grid-cols-[auto_1fr] sm:gap-12">
        <div className="w-[120px] sm:ml-[clamp(0px,3vw,40px)] sm:w-[130px]">
          <Character id="kabu" />
        </div>
        <div>
          <h2 id="end-title" className="h2">
            Liked it? Kabu brings more.
          </h2>
          <p className="mt-3">Every two weeks. Five minutes. No spam in the satchel.</p>
          <div className="mt-6">
            <Link href="/newsletter" className="btn btn-main">
              Get the newsletter
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
