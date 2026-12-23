import { NextResponse } from "next/server";
import { getStaff } from "@/lib/server/roles";
import { error } from "@/lib/server/security";

/** Who is signed in, and what they may do. The dashboard shows or hides tabs from this. */
export async function GET(req: Request) {
  const staff = await getStaff(req);
  if (!staff) return error(403, "forbidden", "Not allowed.");
  return NextResponse.json({ ok: true, email: staff.email, role: staff.role });
}
