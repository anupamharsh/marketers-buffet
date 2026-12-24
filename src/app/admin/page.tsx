import type { Metadata } from "next";
import Link from "next/link";
import { AdminApp } from "@/components/admin/AdminApp";
import { LogoIcon } from "@/components/brand/Logo";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

/** Admin (handoff): plain and sober. Same colours and font, no characters, thin light lines. */
export default function AdminPage() {
  return (
    <div className="min-h-screen bg-offwhite">
      <div className="shell pb-24 pt-8 md:pt-10">
        <div className="mb-8 flex items-center gap-3">
          <Link href="/" aria-label="Back to the site">
            <LogoIcon className="h-9 w-auto" />
          </Link>
          <h1 className="text-[1.5rem] font-extrabold tracking-[-0.02em]">Dashboard</h1>
        </div>
        <AdminApp />
      </div>
    </div>
  );
}
