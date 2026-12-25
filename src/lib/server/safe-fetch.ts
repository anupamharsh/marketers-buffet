import "server-only";
import https from "node:https";
import dns from "node:dns";
import net from "node:net";

/*
 * Fetching a link someone pasted (copying pictures from a Google Doc, checking links
 * before publishing) without letting it reach the server's own network: https only,
 * every address the name resolves to must be public, checked again on each redirect
 * and at connect time, with a size cap and a timeout.
 */

function v4Private(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

export function privateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) return v4Private(ip);
  if (!net.isIPv6(ip)) return true;
  const x = ip.toLowerCase();
  const mapped = x.match(/^(?:::ffff:|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return v4Private(mapped[1]);
  return x === "::" || x === "::1" || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x) || x.startsWith("::ffff:") || x.startsWith("2002:") || x.startsWith("64:ff9b:");
}

type LookupCb = (err: NodeJS.ErrnoException | null, address?: string | dns.LookupAddress[], family?: number) => void;

/** DNS lookup that refuses names pointing at private addresses (used at connect time). */
function guardedLookup(host: string, opts: dns.LookupOptions, cb: LookupCb) {
  dns.lookup(host, { ...opts, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const list = addrs as dns.LookupAddress[];
    if (!list.length || list.some((a) => privateAddress(a.address))) return cb(Object.assign(new Error("blocked address"), { code: "EBLOCKED" }));
    if (opts.all) cb(null, list);
    else cb(null, list[0].address, list[0].family);
  });
}

export type SafeResponse = { status: number; type: string; body: Buffer; url: string };

export class FetchBlocked extends Error {}

function once(url: URL, method: "GET" | "HEAD", maxBytes: number, timeoutMs: number): Promise<SafeResponse & { location?: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method,
        lookup: guardedLookup as unknown as typeof dns.lookup,
        timeout: timeoutMs,
        headers: { "user-agent": "MarketersBuffet/1.0 (+https://marketersbuffet.com)", accept: "*/*" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const type = String(res.headers["content-type"] ?? "");
        const location = typeof res.headers.location === "string" ? res.headers.location : undefined;
        if (method === "HEAD" || (status >= 300 && status < 400)) {
          res.resume();
          return resolve({ status, type, body: Buffer.alloc(0), url: url.toString(), location });
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > maxBytes) {
            req.destroy(new FetchBlocked("too_large"));
            return;
          }
          chunks.push(c);
        });
        res.on("end", () => resolve({ status, type, body: Buffer.concat(chunks), url: url.toString() }));
        res.on("error", reject);
      },
    );
    req.on("timeout", () => req.destroy(new FetchBlocked("timeout")));
    req.on("error", reject);
    req.end();
  });
}

/** GET or HEAD an outside https link, following up to 3 redirects, each one checked. */
export async function safeFetch(link: string, { method = "GET", maxBytes = 8 * 1024 * 1024, timeoutMs = 10_000 }: { method?: "GET" | "HEAD"; maxBytes?: number; timeoutMs?: number } = {}): Promise<SafeResponse> {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    throw new FetchBlocked("bad_url");
  }
  for (let hop = 0; hop < 4; hop++) {
    if (url.protocol !== "https:" || url.username || url.password) throw new FetchBlocked("https_only");
    if (net.isIP(url.hostname.replace(/^\[|\]$/g, "")) && privateAddress(url.hostname.replace(/^\[|\]$/g, ""))) throw new FetchBlocked("blocked address");
    const r = await once(url, method, maxBytes, timeoutMs);
    if (r.status >= 300 && r.status < 400 && r.location) {
      url = new URL(r.location, url);
      continue;
    }
    return r;
  }
  throw new FetchBlocked("too_many_redirects");
}
