"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

const EVENT = "mb:toast";

export function toast(message: string, ms = 3800) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { message, ms } }));
}

/** Small confirmation messages: indigo pill at the bottom. Fades only. */
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ message: string; ms: number }>).detail;
      setMsg(d.message);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(null), d.ms);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-[160] flex justify-center px-4">
      <div
        className={`flex items-center gap-2.5 rounded-full bg-indigo py-3 pl-3 pr-5 text-[0.95rem] font-bold text-white transition-opacity duration-[240ms] ${
          msg ? "opacity-100" : "opacity-0"
        }`}
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-yellow text-indigo">
          <Icon name="check" size={15} />
        </span>
        {msg ?? ""}
      </div>
    </div>
  );
}
