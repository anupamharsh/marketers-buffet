import type { Metadata } from "next";
import { Receipt } from "@/components/account/Receipt";
export const metadata: Metadata = { title: "Invoice", robots: { index: false } };
export default function ReceiptPage() {
  return (
    <div className="on-offwhite">
      <div className="shell pb-20 pt-28 md:pt-32">
        <Receipt />
      </div>
    </div>
  );
}
