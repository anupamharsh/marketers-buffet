import { rich } from "@/lib/text";

/**
 * Renders the small markup used for editable pages:
 *   ## Heading · "- " bullets · blank line = new paragraph · **bold** · [label](link)
 * {email} becomes the contact email. Nothing else is interpreted, so pasted text can't inject HTML.
 */
export function Markdownish({ text, email = "" }: { text: string; email?: string }) {
  const body = text.replaceAll("{email}", email);
  const blocks = body.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((block, i) => {
        const lines = block.split("\n").map((l) => l.trim());
        // A heading can sit directly above its text with no blank line between.
        const out: React.ReactNode[] = [];
        let para: string[] = [];
        let list: string[] = [];
        const flush = (k: string) => {
          if (para.length) out.push(<p key={`${k}p`}>{rich(para.join(" "))}</p>);
          if (list.length)
            out.push(
              <ul key={`${k}l`}>
                {list.map((li, n) => (
                  <li key={n}>{rich(li)}</li>
                ))}
              </ul>,
            );
          para = [];
          list = [];
        };
        lines.forEach((l, n) => {
          if (l.startsWith("## ")) {
            flush(`${i}-${n}`);
            out.push(<h2 key={`${i}-${n}h`}>{rich(l.slice(3))}</h2>);
          } else if (l.startsWith("- ")) {
            if (para.length) flush(`${i}-${n}`);
            list.push(l.slice(2));
          } else {
            if (list.length) flush(`${i}-${n}`);
            para.push(l);
          }
        });
        flush(`${i}-end`);
        return <div key={i} className="contents">{out}</div>;
      })}
    </>
  );
}
