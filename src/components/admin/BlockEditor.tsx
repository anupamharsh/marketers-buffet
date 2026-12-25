"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { TOOLS } from "@/content/tools";
import { Icon } from "@/components/ui/Icon";
import { Chips, Field, move, Select, TextArea, TextInput, type Item } from "./kit";
import { ImageField } from "./Media";

const TOOL_OPTIONS = Object.entries(TOOLS).map(([value, t]) => ({ value, label: t.label }));

const TYPES: { type: string; label: string; hint: string }[] = [
  { type: "p", label: "Text", hint: "A paragraph. **bold**, `code` and [links](https://…) work." },
  { type: "h2", label: "Heading", hint: "A section heading. Shows in the contents list." },
  { type: "h3", label: "Subheading", hint: "A smaller heading." },
  { type: "image", label: "Image", hint: "One image with a caption." },
  { type: "gallery", label: "Gallery", hint: "Several images, for example outputs." },
  { type: "beforeAfter", label: "Before / after slider", hint: "Drag to compare two images." },
  { type: "video", label: "Video", hint: "A YouTube link or a direct video link." },
  { type: "prompt", label: "Prompt box", hint: "A prompt with a Copy button, and its output." },
  { type: "flow", label: "Flow diagram", hint: "Tool logos joined in order." },
  { type: "steps", label: "Numbered steps", hint: "Step-by-step instructions." },
  { type: "code", label: "Code or formula", hint: "With a Copy button." },
  { type: "table", label: "Table", hint: "For example a tool comparison." },
  { type: "quote", label: "Pull quote", hint: "A large highlighted line." },
  { type: "list", label: "List", hint: "Bulleted or numbered." },
  { type: "callout", label: "Callout box", hint: "A tip or a warning." },
];

const blank = (type: string): Item => {
  switch (type) {
    case "gallery":
      return { type, items: [{ alt: "" }] };
    case "beforeAfter":
      return { type, before: { alt: "", label: "Before" }, after: { alt: "", label: "After" } };
    case "flow":
      return { type, steps: [{ tool: "chatgpt", label: "" }], caption: "" };
    case "steps":
      return { type, items: [{ title: "", text: "" }] };
    case "table":
      return { type, head: ["", ""], rows: [["", ""]], caption: "" };
    case "list":
      return { type, items: [""], ordered: false };
    case "image":
      return { type, alt: "" };
    case "video":
      return { type, title: "", url: "", caption: "" };
    case "prompt":
      return { type, prompt: "", output: "", tool: "chatgpt" };
    case "code":
      return { type, code: "", lang: "" };
    default:
      return { type, text: "" };
  }
};

const label = (t: string) => TYPES.find((x) => x.type === t)?.label ?? t;

export function BlockEditor({ blocks, onChange }: { blocks: Item[]; onChange: (b: Item[]) => void }) {
  const [adding, setAdding] = useState(false);
  const set = (i: number, patch: Item) => onChange(blocks.map((b, n) => (n === i ? { ...b, ...patch } : b)));
  const add = (type: string) => {
    onChange([...blocks, blank(type)]);
    setAdding(false);
  };

  return (
    <div className="grid grid-cols-1 gap-3">
      {blocks.length === 0 ? <p className="rounded-[14px] border border-dashed border-indigo/12 p-6 text-center text-indigo/65">No content yet. Add your first block.</p> : null}
      {blocks.map((b, i) => (
        <div key={i} className="rounded-[14px] border border-indigo/12 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="adm-pill bg-lilac">{label(b.type)}</span>
            <span className="flex items-center gap-1">
              <button type="button" className="adm-btn adm-btn-quiet !min-h-8 !w-8 !p-0" aria-label={`Move ${label(b.type)} up`} disabled={i === 0} onClick={() => onChange(move(blocks, i, i - 1))}>
                <Icon name="arrow-right" size={14} className="-rotate-90" />
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-8 !w-8 !p-0" aria-label={`Move ${label(b.type)} down`} disabled={i === blocks.length - 1} onClick={() => onChange(move(blocks, i, i + 1))}>
                <Icon name="arrow-right" size={14} className="rotate-90" />
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-8 !w-8 !p-0" aria-label="Duplicate block" onClick={() => onChange([...blocks.slice(0, i + 1), JSON.parse(JSON.stringify(b)), ...blocks.slice(i + 1)])}>
                <Icon name="copy" size={14} />
              </button>
              <button
                type="button"
                className="adm-btn adm-btn-quiet !min-h-8 !w-8 !p-0"
                aria-label={`Delete ${label(b.type)}`}
                onClick={() => {
                  if (window.confirm("Delete this block?")) onChange(blocks.filter((_, n) => n !== i));
                }}
              >
                <Icon name="x" size={14} />
              </button>
            </span>
          </div>
          <BlockFields b={b} set={(p) => set(i, p)} />
        </div>
      ))}

      {adding ? (
        <div className="rounded-[14px] border border-indigo/12 bg-white p-4">
          <p className="mb-3 text-sm font-medium">What do you want to add?</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {TYPES.map((t) => (
              <li key={t.type}>
                <button type="button" onClick={() => add(t.type)} className="h-full w-full rounded-xl border border-indigo/12 p-3 text-left hover:border-indigo/30">
                  <span className="block text-sm font-medium">{t.label}</span>
                  <span className="block text-xs text-indigo/65">{t.hint}</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="adm-btn adm-btn-quiet mt-3" onClick={() => setAdding(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => setAdding(true)}>
          + Add block
        </button>
      )}
    </div>
  );
}

export function BlockFields({ b, set }: { b: Item; set: (p: Item) => void }) {
  switch (b.type) {
    case "p":
      return <TextArea value={b.text} rows={5} max={6000} onChange={(text) => set({ text })} placeholder="Write your paragraph…" />;
    case "h2":
    case "h3":
      return <TextInput value={b.text} max={200} onChange={(text) => set({ text })} placeholder="Heading text" />;
    case "quote":
      return (
        <div className="grid grid-cols-1 gap-3">
          <TextArea value={b.text} rows={3} max={600} onChange={(text) => set({ text })} placeholder="The line to highlight" />
          <Field label="Who said it (optional)">
            <TextInput value={b.cite || ""} max={120} onChange={(cite) => set({ cite })} />
          </Field>
        </div>
      );
    case "callout":
      return (
        <div className="grid grid-cols-1 gap-3">
          <Field label="Title (optional)">
            <TextInput value={b.title || ""} max={120} onChange={(title) => set({ title })} />
          </Field>
          <TextArea value={b.text} rows={3} max={1200} onChange={(text) => set({ text })} placeholder="The note" />
        </div>
      );
    case "image":
      return (
        <div className="grid grid-cols-1 gap-3">
          <ImageField label="Image" value={b} onChange={(v) => set({ src: v.src, alt: v.alt })} />
          <Field label="Caption (optional)">
            <TextInput value={b.caption || ""} max={300} onChange={(caption) => set({ caption })} />
          </Field>
        </div>
      );
    case "gallery":
      return (
        <div className="grid grid-cols-1 gap-4">
          {b.items.map((it: Item, n: number) => (
            <div key={n} className="grid grid-cols-1 gap-3 rounded-xl border border-indigo/12 p-3">
              <ImageField label={`Image ${n + 1}`} value={it} onChange={(v) => set({ items: b.items.map((x: Item, k: number) => (k === n ? { ...x, src: v.src, alt: v.alt } : x)) })} />
              <Field label="Caption (optional)">
                <TextInput value={it.caption || ""} max={300} onChange={(caption) => set({ items: b.items.map((x: Item, k: number) => (k === n ? { ...x, caption } : x)) })} />
              </Field>
              {b.items.length > 1 ? (
                <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ items: b.items.filter((_: Item, k: number) => k !== n) })}>
                  Remove this image
                </button>
              ) : null}
            </div>
          ))}
          {b.items.length < 12 ? (
            <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ items: [...b.items, { alt: "" }] })}>
              + Add image
            </button>
          ) : null}
        </div>
      );
    case "beforeAfter":
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(["before", "after"] as const).map((side) => (
            <div key={side} className="grid grid-cols-1 gap-3 rounded-xl border border-indigo/12 p-3">
              <Field label="Label on the image">
                <TextInput value={b[side].label || ""} max={40} onChange={(label) => set({ [side]: { ...b[side], label } })} />
              </Field>
              <ImageField label={side === "before" ? "Before image" : "After image"} value={b[side]} onChange={(v) => set({ [side]: { ...b[side], src: v.src, alt: v.alt } })} />
            </div>
          ))}
        </div>
      );
    case "video":
      return (
        <div className="grid grid-cols-1 gap-3">
          <Field label="Video link" hint="A YouTube link (youtube.com or youtu.be) or a direct https link to an .mp4 file.">
            <TextInput value={b.url || ""} max={500} onChange={(url) => set({ url })} placeholder="https://www.youtube.com/watch?v=…" />
          </Field>
          <Field label="Title (describes the video)">
            <TextInput value={b.title || ""} max={160} onChange={(title) => set({ title })} />
          </Field>
          <Field label="Caption (optional)">
            <TextInput value={b.caption || ""} max={300} onChange={(caption) => set({ caption })} />
          </Field>
        </div>
      );
    case "prompt":
      return (
        <div className="grid grid-cols-1 gap-3">
          <Field label="Tool">
            <Select value={b.tool || ""} onChange={(tool) => set({ tool: tool || undefined })} options={[{ value: "", label: "No tool" }, ...TOOL_OPTIONS]} />
          </Field>
          <Field label="The prompt (visitors copy this)">
            <TextArea value={b.prompt} rows={6} max={6000} onChange={(prompt) => set({ prompt })} />
          </Field>
          <Field label="What it produced (optional)">
            <TextArea value={b.output || ""} rows={5} max={6000} onChange={(output) => set({ output })} />
          </Field>
        </div>
      );
    case "flow":
      return (
        <div className="grid grid-cols-1 gap-3">
          {b.steps.map((s: Item, n: number) => (
            <div key={n} className="grid grid-cols-1 gap-2 rounded-xl border border-indigo/12 p-3 sm:grid-cols-[200px_1fr_auto] sm:items-end">
              <Field label={`Step ${n + 1} tool`}>
                <Select value={s.tool} onChange={(tool) => set({ steps: b.steps.map((x: Item, k: number) => (k === n ? { ...x, tool } : x)) })} options={TOOL_OPTIONS} />
              </Field>
              <Field label="What happens">
                <TextInput value={s.label} max={120} onChange={(label) => set({ steps: b.steps.map((x: Item, k: number) => (k === n ? { ...x, label } : x)) })} placeholder="Pull last week's ads" />
              </Field>
              {b.steps.length > 1 ? (
                <button type="button" className="adm-btn adm-btn-quiet" onClick={() => set({ steps: b.steps.filter((_: Item, k: number) => k !== n) })}>
                  Remove
                </button>
              ) : null}
            </div>
          ))}
          {b.steps.length < 8 ? (
            <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ steps: [...b.steps, { tool: "sheets", label: "" }] })}>
              + Add step
            </button>
          ) : null}
          <Field label="Caption under the diagram (optional)">
            <TextInput value={b.caption || ""} max={300} onChange={(caption) => set({ caption })} placeholder="Every Monday 9:00" />
          </Field>
        </div>
      );
    case "steps":
      return (
        <div className="grid grid-cols-1 gap-3">
          {b.items.map((s: Item, n: number) => (
            <div key={n} className="grid grid-cols-1 gap-2 rounded-xl border border-indigo/12 p-3">
              <Field label={`Step ${n + 1} title`}>
                <TextInput value={s.title} max={160} onChange={(title) => set({ items: b.items.map((x: Item, k: number) => (k === n ? { ...x, title } : x)) })} />
              </Field>
              <Field label="Details">
                <TextArea value={s.text} rows={3} max={1500} onChange={(text) => set({ items: b.items.map((x: Item, k: number) => (k === n ? { ...x, text } : x)) })} />
              </Field>
              {b.items.length > 1 ? (
                <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ items: b.items.filter((_: Item, k: number) => k !== n) })}>
                  Remove this step
                </button>
              ) : null}
            </div>
          ))}
          <button type="button" className="adm-btn adm-btn-quiet justify-self-start" onClick={() => set({ items: [...b.items, { title: "", text: "" }] })}>
            + Add step
          </button>
        </div>
      );
    case "code":
      return (
        <div className="grid grid-cols-1 gap-3">
          <Field label="Language (optional)">
            <TextInput value={b.lang || ""} max={20} onChange={(lang) => set({ lang })} placeholder="javascript, sql, formula…" />
          </Field>
          <TextArea mono value={b.code} rows={8} max={20000} onChange={(code) => set({ code })} />
        </div>
      );
    case "table": {
      const cols = b.head.length;
      return (
        <div className="grid grid-cols-1 gap-3">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] border-separate border-spacing-2 text-sm">
              <thead>
                <tr>
                  {b.head.map((h: string, c: number) => (
                    <th key={c} className="text-left font-medium">
                      <TextInput value={h} max={80} placeholder={`Column ${c + 1}`} onChange={(v) => set({ head: b.head.map((x: string, k: number) => (k === c ? v : x)) })} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((r: string[], n: number) => (
                  <tr key={n}>
                    {b.head.map((_: string, c: number) => (
                      <td key={c}>
                        <TextInput value={r[c] ?? ""} max={400} onChange={(v) => set({ rows: b.rows.map((row: string[], k: number) => (k === n ? b.head.map((__: string, j: number) => (j === c ? v : (row[j] ?? ""))) : row)) })} />
                      </td>
                    ))}
                    <td>
                      <button type="button" className="adm-btn adm-btn-quiet" aria-label={`Remove row ${n + 1}`} onClick={() => set({ rows: b.rows.filter((_: string[], k: number) => k !== n) })}>
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="adm-btn adm-btn-quiet" onClick={() => set({ rows: [...b.rows, Array(cols).fill("")] })}>
              + Add row
            </button>
            {cols < 8 ? (
              <button type="button" className="adm-btn adm-btn-quiet" onClick={() => set({ head: [...b.head, ""], rows: b.rows.map((r: string[]) => [...r, ""]) })}>
                + Add column
              </button>
            ) : null}
            {cols > 1 ? (
              <button type="button" className="adm-btn adm-btn-quiet" onClick={() => set({ head: b.head.slice(0, -1), rows: b.rows.map((r: string[]) => r.slice(0, -1)) })}>
                Remove last column
              </button>
            ) : null}
          </div>
          <Field label="Caption (optional)">
            <TextInput value={b.caption || ""} max={200} onChange={(caption) => set({ caption })} />
          </Field>
        </div>
      );
    }
    case "list":
      return (
        <div className="grid grid-cols-1 gap-3">
          <Field label="One item per line">
            <TextArea value={(b.items || []).join("\n")} rows={6} max={8000} onChange={(v) => set({ items: v.split("\n") })} />
          </Field>
          <Chips value={b.ordered ? ["n"] : []} onChange={(v) => set({ ordered: v.includes("n") })} options={[{ value: "n", label: "Numbered list" }]} />
        </div>
      );
    default:
      return <p className="text-sm text-indigo/65">This block type can&apos;t be edited here.</p>;
  }
}
