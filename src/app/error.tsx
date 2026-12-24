"use client";
import Link from "next/link";
import { Character } from "@/components/brand/Character";
import { PlainHeader } from "@/components/layout/PlainHeader";

/** Error page, built like the 404: yellow, its own small header, Cog checking the wires. */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div data-own-header>
      <section className="band on-yellow">
        <PlainHeader note="Error" />
        <div className="shell grid items-center gap-10 pb-16 pt-8 md:grid-cols-[1fr_auto] md:pb-20 md:pt-10">
          <div className="max-w-[620px]">
            <h1 className="h1">Something broke on our end.</h1>
            <p className="mt-5 max-w-[440px]">Cog is checking the wires. Try again in a moment. If it keeps happening, email marketersbuffet@gmail.com.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={reset} className="btn btn-main">
                Try again
              </button>
              <Link href="/" className="btn btn-second">
                Take me home
              </Link>
            </div>
          </div>
          <div className="w-[160px] justify-self-end md:w-[210px]">
            <Character id="cog" />
          </div>
        </div>
      </section>
    </div>
  );
}
