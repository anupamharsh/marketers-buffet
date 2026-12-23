import "server-only";
import { getUser } from "./auth";
import { error } from "./security";

/*
 * Two roles, set with environment variables (comma-separated emails):
 *   ADMIN_EMAILS   everything: content, text, comments, files, subscribers, orders
 *   EDITOR_EMAILS  content, text, comments and files only
 * Sign-in is by email code or Google, so these emails can't be faked.
 */
export type Role = "admin" | "editor";
export type Staff = { id: string; email: string; role: Role };

const list = (v?: string) => (v || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

export async function getStaff(req: Request): Promise<Staff | null> {
  const user = await getUser(req);
  const email = user?.email?.toLowerCase();
  if (!user || !email) return null;
  if (list(process.env.ADMIN_EMAILS).includes(email)) return { id: user.id, email, role: "admin" };
  if (list(process.env.EDITOR_EMAILS).includes(email)) return { id: user.id, email, role: "editor" };
  return null;
}

/** Returns the staff member, or a ready 403 response. */
export async function requireStaff(req: Request, need: Role = "editor"): Promise<{ staff: Staff } | { res: Response }> {
  const staff = await getStaff(req);
  if (!staff || (need === "admin" && staff.role !== "admin")) return { res: error(403, "forbidden", "Not allowed.") };
  return { staff };
}
