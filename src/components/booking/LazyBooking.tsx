"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Booking } from "./Booking";

/**
 * Homepage Book a Call calendar (round 2). The cal.id embed is heavy, so it only
 * loads when the section comes within about a screen of view. Until then, and if
 * the browser cannot watch the scroll, a white card holds a button to the booking page.
 */
export function LazyBooking() {
  const box = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="min-w-0">
      {show ? (
        <>
          <Booking only="intro" />
          <p className="mt-4 text-[0.95rem]">
            Want the 30-minute ₹99 deep dive instead?{" "}
            <Link href="/book-a-call" className="link">
              See both calls
            </Link>
          </p>
        </>
      ) : (
        <div className="card !bg-white grid min-h-[480px] place-items-center p-8 text-center">
          <div>
            <p className="h4">Pick a time for a free 30-minute intro call.</p>
            <Link href="/book-a-call" className="btn btn-main mt-5">
              Open the booking page
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
