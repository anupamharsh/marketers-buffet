import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <div className="shell pb-24 pt-28 md:pt-36">
      <p className="t-label mb-3">Admin</p>
      <h1 className="t-h1 mb-10 text-ink">
        Dashboard<span className="tail">.</span>
      </h1>
      <AdminApp />
    </div>
  );
}
