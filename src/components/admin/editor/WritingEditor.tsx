"use client";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { TextAlign } from "@tiptap/extension-text-align";
import { Highlight } from "@tiptap/extension-highlight";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import { Placeholder } from "@tiptap/extensions";
import { TextSelection } from "@tiptap/pm/state";
import type { Doc } from "@/content/doc";
import { Icon } from "@/components/ui/Icon";
import { toast } from "@/components/ui/Toaster";
import { LayoutAttrs, Spacer, TextBox, StickerNode, BeforeAfterNode, ButtonNode, Callout, CaptionTable, Column, Columns, DownloadNode, Figure, Legacy, Prompt, Takeaways, VideoNode } from "./nodes";
import { FindReplace, find } from "./findReplace";
import { cleanPastedHtml, plainParagraphs } from "./paste";
import { insertBox, toggleColumns, toggleDetails, toggleTextBox, toggleWrapper } from "./commands";
import { dataUrlToBlob, usePictureImport, usePictureUpload } from "../pictures/upload";
import { PictureDialog } from "../pictures/PictureDialog";
import { StickerPicker } from "../stickers/lib";

/*
 * The writing editor (round 2): one big page like Google Docs. Paste the whole draft,
 * then select text and format it. Built on Tiptap. The toolbar stays at the top while
 * scrolling; a small toolbar appears beside selected text; "/" opens the special boxes.
 */

export type WritingHandle = { busy: () => number; focus: () => void; doc: () => Doc | null };

const own = (src: string) => src.startsWith("/") || /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src);

type Action = { id: string; label: string; hint?: string; words?: string; icon?: Parameters<typeof Icon>[0]["name"]; run: (e: Editor, ui: { picture: () => void; sticker: () => void }) => void };

/** The "Special" list, also shown by typing "/". */
const SPECIAL: Action[] = [
  { id: "prompt", label: "Prompt box", hint: "With a Copy button", words: "prompt ai copy", icon: "sparkles", run: (e) => toggleTextBox(e, "prompt") },
  { id: "tip", label: "Callout: tip", hint: "Mint box", words: "callout tip note", icon: "bolt", run: (e) => toggleWrapper(e, "callout", { variant: "tip" }) },
  { id: "warning", label: "Callout: warning", hint: "Pink box", words: "callout warning watch out", icon: "bolt", run: (e) => toggleWrapper(e, "callout", { variant: "warning" }) },
  { id: "example", label: "Callout: example", hint: "Lilac box", words: "callout example", icon: "bolt", run: (e) => toggleWrapper(e, "callout", { variant: "example" }) },
  { id: "code", label: "Code box", hint: "With a Copy button", words: "code formula script", icon: "copy", run: (e) => toggleTextBox(e, "codeBlock") },
  { id: "quote", label: "Big quote", hint: "Yellow box", words: "quote pull", icon: "message-circle", run: (e) => toggleWrapper(e, "blockquote") },
  { id: "takeaways", label: "Key takeaways", hint: "White box with a label", words: "takeaways summary key points", icon: "star", run: (e) => toggleWrapper(e, "takeaways") },
  { id: "beforeAfter", label: "Before and after", hint: "Drag to compare two pictures", words: "before after compare slider", icon: "photo", run: (e) => insertBox(e, "beforeAfter") },
  { id: "button", label: "Button", hint: "A link that looks like a button", words: "button cta link", icon: "arrow-right", run: (e) => insertBox(e, "button") },
  { id: "download", label: "File download", hint: "PDF, ZIP, Docs, Sheets…", words: "file download pdf", icon: "download", run: (e) => insertBox(e, "download") },
  { id: "video", label: "Video", hint: "YouTube or a video link", words: "video youtube", icon: "player-play", run: (e) => insertBox(e, "video") },
  { id: "columns2", label: "Two columns", words: "columns side by side", icon: "layout-grid", run: (e) => toggleColumns(e, 2) },
  { id: "columns3", label: "Three columns", words: "columns", icon: "layout-grid", run: (e) => toggleColumns(e, 3) },
  { id: "details", label: "Opens on click", hint: "Text that opens when tapped", words: "details faq toggle accordion opens click", icon: "chevron-down", run: (e) => toggleDetails(e) },
];

/** Extra items for the "/" menu. */
const SLASH: Action[] = [
  { id: "h2", label: "Heading 2", words: "heading title h2", run: (e) => e.chain().focus().setHeading({ level: 2 }).run() },
  { id: "h3", label: "Heading 3", words: "heading h3", run: (e) => e.chain().focus().setHeading({ level: 3 }).run() },
  { id: "h4", label: "Heading 4", words: "heading h4", run: (e) => e.chain().focus().setHeading({ level: 4 }).run() },
  { id: "bullets", label: "Bullets", words: "list bullets", run: (e) => e.chain().focus().toggleBulletList().run() },
  { id: "numbers", label: "Numbers", words: "list numbered ordered", run: (e) => e.chain().focus().toggleOrderedList().run() },
  { id: "checklist", label: "Checklist", words: "todo checklist tasks", run: (e) => e.chain().focus().toggleTaskList().run() },
  { id: "picture", label: "Picture", words: "image picture photo", run: (_e, ui) => ui.picture() },
  { id: "sticker", label: "Sticker", hint: "From the sticker library", words: "sticker", run: (_e, ui) => ui.sticker() },
  { id: "table", label: "Table", words: "table grid", run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { id: "divider", label: "Divider", words: "line divider rule", run: (e) => e.chain().focus().setHorizontalRule().run() },
  ...SPECIAL,
];

function Btn({ on, label, onClick, children, disabled }: { on?: boolean; label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" className="ed-tool" aria-pressed={on} aria-label={label} title={label} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {children}
    </button>
  );
}

const Glyph = ({ t, className = "" }: { t: string; className?: string }) => <span className={`text-[0.95rem] font-extrabold leading-none ${className}`}>{t}</span>;

export const WritingEditor = forwardRef<
  WritingHandle,
  {
    value: Doc;
    onChange: (doc: Doc) => void;
    /** Pictures still being copied in from a paste. */
    onBusy?: (n: number) => void;
    focusMode?: boolean;
    onFocusMode?: (on: boolean) => void;
    /** Toolbar's sticky offset from the top of the scrolling area. */
    stickyTop?: number;
    compact?: boolean;
    placeholder?: string;
    label: string;
  }
>(function WritingEditor({ value, onChange, onBusy, focusMode = false, onFocusMode, stickyTop = 0, compact = false, placeholder, label }, ref) {
  const upload = usePictureUpload();
  const importPic = usePictureImport();
  const inflight = useRef(new Set<string>());
  const [busy, setBusy] = useState(0);
  const [picOpen, setPicOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [special, setSpecial] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [q, setQ] = useState("");
  const [rep, setRep] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [words, setWords] = useState(0);
  const [slash, setSlash] = useState<{ query: string; x: number; y: number; index: number } | null>(null);
  const slashRef = useRef(slash);
  slashRef.current = slash;
  const changeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);

  const slashItems = useMemo(() => {
    if (!slash) return [];
    const t = slash.query.toLowerCase().trim();
    return SLASH.filter((a) => !t || `${a.label} ${a.words ?? ""}`.toLowerCase().includes(t)).slice(0, 12);
  }, [slash]);
  const slashItemsRef = useRef(slashItems);
  slashItemsRef.current = slashItems;

  const bump = useCallback(
    (d: number) =>
      setBusy((n) => {
        const next = Math.max(0, n + d);
        onBusy?.(next);
        return next;
      }),
    [onBusy],
  );

  /** Points every picture that used `old` at the copy in the site's storage. */
  const replaceSrc = useCallback((old: string, attrs: Record<string, unknown>) => {
    const ed = editorRef.current;
    if (!ed) return;
    const tr = ed.state.tr;
    ed.state.doc.descendants((n, pos) => {
      if (n.type.name === "image" && n.attrs.src === old) tr.setNodeMarkup(pos, undefined, { ...n.attrs, ...attrs });
    });
    if (tr.docChanged) ed.view.dispatch(tr.setMeta("addToHistory", false));
  }, []);

  /** Pasted pictures that live elsewhere are copied into the site's own storage. */
  const sweep = useCallback(
    (ed: Editor) => {
      const todo: { src: string; alt: string }[] = [];
      ed.state.doc.descendants((n) => {
        const src = n.type.name === "image" ? (n.attrs.src as string | null) : null;
        if (src && !own(src) && !inflight.current.has(src)) todo.push({ src, alt: n.attrs.alt || "" });
      });
      for (const { src, alt } of todo) {
        inflight.current.add(src);
        bump(1);
        (async () => {
          try {
            let m;
            if (src.startsWith("data:")) {
              const blob = dataUrlToBlob(src);
              if (!blob) throw new Error("type");
              m = await upload(blob, { name: "pasted-picture", alt });
            } else if (src.startsWith("https://")) m = await importPic(src, alt);
            else throw new Error("local");
            replaceSrc(src, { src: m.url, w: m.width, h: m.height });
          } catch {
            replaceSrc(src, { src: null, alt: alt || "A pasted picture didn't copy. Click Change to upload it." });
            toast("A pasted picture couldn't be copied. Upload it again where it says so.");
          } finally {
            inflight.current.delete(src);
            bump(-1);
          }
        })();
      }
    },
    [bump, importPic, replaceSrc, upload],
  );

  const insertFiles = useCallback(
    async (files: File[], pos?: number) => {
      const ed = editorRef.current;
      if (!ed) return;
      for (const f of files) {
        bump(1);
        try {
          const m = await upload(f, { name: f.name });
          const at = pos ?? ed.state.selection.to;
          ed.chain().focus().insertContentAt(at, { type: "image", attrs: { src: m.url, alt: m.alt || "", w: m.width, h: m.height, size: "full" } }).run();
          toast("Picture added. Click it to write its alt text.");
        } catch (e) {
          toast(e instanceof Error ? e.message : "That picture didn't upload.");
        } finally {
          bump(-1);
        }
      }
    },
    [bump, upload],
  );

  const runSlash = useCallback((a: Action) => {
    const ed = editorRef.current;
    if (!ed) return;
    const { $from } = ed.state.selection;
    // Remove the "/word" that opened the menu, then apply.
    ed.chain().focus().deleteRange({ from: $from.start(), to: $from.pos }).run();
    setSlash(null);
    a.run(ed, { picture: () => setPicOpen(true), sticker: () => setStickerOpen(true) });
  }, []);

  // Tiptap compares its options on every render and reconfigures when they differ, so the
  // options stay the same objects; the handlers read the latest code through `live`.
  const live = useRef({ insertFiles, runSlash, sweep, onChange });
  live.current = { insertFiles, runSlash, sweep, onChange };
  const initial = useRef(value);

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer", target: null } },
        dropcursor: { color: "#2b4bea", width: 3 },
      }),
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right"] }),
      Highlight,
      TaskList,
      TaskItem.configure({ nested: true }),
      CaptionTable.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Details.configure({ persist: true, HTMLAttributes: { class: "ed-details" } }),
      DetailsSummary,
      DetailsContent,
      Placeholder.configure({ placeholder: placeholder ?? "Write here, or paste the whole draft. Type / for boxes and more." }),
      Prompt,
      Callout,
      Takeaways,
      Figure,
      BeforeAfterNode,
      ButtonNode,
      DownloadNode,
      VideoNode,
      Columns,
      Column,
      Legacy,
      StickerNode,
      TextBox,
      Spacer,
      LayoutAttrs,
      FindReplace,
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const editorProps = useMemo(
    () => ({
      attributes: { class: `ed-page reading ${compact ? "ed-compact" : ""}`, spellcheck: "true", "aria-label": label },
      transformPastedHTML: cleanPastedHtml,
      handlePaste: (_view: unknown, event: ClipboardEvent) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length && !event.clipboardData?.getData("text/html")) {
          void live.current.insertFiles(files);
          return true;
        }
        return false;
      },
      handleDrop: (view: { posAtCoords: (c: { left: number; top: number }) => { pos: number } | null }, event: DragEvent, _slice: unknown, moved: boolean) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (moved || !files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void live.current.insertFiles(files, pos);
        return true;
      },
      handleKeyDown: (_view: unknown, event: KeyboardEvent) => {
        const s = slashRef.current;
        if (s) {
          const items = slashItemsRef.current;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setSlash({ ...s, index: (s.index + (event.key === "ArrowDown" ? 1 : -1) + Math.max(1, items.length)) % Math.max(1, items.length) });
            return true;
          }
          if (event.key === "Enter" && items[s.index]) {
            event.preventDefault();
            live.current.runSlash(items[s.index]);
            return true;
          }
          if (event.key === "Escape") {
            setSlash(null);
            return true;
          }
        }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          setLink(editorRef.current?.getAttributes("link").href ?? "");
          return true;
        }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
          event.preventDefault();
          setFindOpen(true);
          return true;
        }
        return false;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions,
    content: initial.current,
    editorProps: editorProps as never,
    onCreate: ({ editor: ed }) => {
      editorRef.current = ed;
      setWords(ed.state.doc.textContent.split(/\s+/).filter(Boolean).length);
      live.current.sweep(ed);
    },
    onUpdate: ({ editor: ed }) => {
      live.current.sweep(ed);
      if (changeTimer.current) clearTimeout(changeTimer.current);
      changeTimer.current = setTimeout(() => {
        live.current.onChange(ed.getJSON() as Doc);
        setWords(ed.state.doc.textContent.split(/\s+/).filter(Boolean).length);
      }, 250);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      const { $from, empty } = ed.state.selection;
      if (!empty || $from.parent.type.name !== "paragraph") return setSlash(null);
      const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
      const m = before.match(/^\/([\p{L}\d ]{0,24})$/u);
      if (!m) return setSlash(null);
      const at = ed.view.coordsAtPos($from.pos);
      const frame = box.current?.getBoundingClientRect();
      setSlash((s) => ({ query: m[1], x: at.left - (frame?.left ?? 0), y: at.bottom - (frame?.top ?? 0) + 6, index: s && s.query === m[1] ? s.index : 0 }));
    },
  });

  // A new function here would make the bubble menu re-register on every render (an endless loop).
  const bubbleShow = useCallback(
    ({ editor: e, state }: { editor: Editor; state: Editor["state"] }) => !state.selection.empty && state.selection instanceof TextSelection && !e.isActive("prompt") && !e.isActive("codeBlock"),
    [],
  );

  // Flush the last change when leaving.
  useEffect(
    () => () => {
      if (changeTimer.current && editorRef.current) {
        clearTimeout(changeTimer.current);
        live.current.onChange(editorRef.current.getJSON() as Doc);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useImperativeHandle(ref, () => ({
    busy: () => inflight.current.size + busy,
    focus: () => editorRef.current?.commands.focus(),
    doc: () => (editorRef.current ? (editorRef.current.getJSON() as Doc) : null),
  }));

  if (!editor) return <div className="ed-page reading min-h-[50vh]" />;

  const style = editor.isActive("heading", { level: 2 }) ? "h2" : editor.isActive("heading", { level: 3 }) ? "h3" : editor.isActive("heading", { level: 4 }) ? "h4" : "p";
  const inTable = editor.isActive("table");
  const view = editor.view;
  const fstate = find.state(view);

  function applyLink(href: string) {
    const ed = editorRef.current!;
    const h = href.trim();
    if (!h) ed.chain().focus().extendMarkRange("link").unsetLink().run();
    else {
      const url = /^(https?:|mailto:|\/|#)/i.test(h) ? h : `https://${h}`;
      if (ed.state.selection.empty && !ed.isActive("link")) ed.chain().focus().insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }).run();
      else ed.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    }
    setLink(null);
  }

  async function pastePlain() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) return toast("The clipboard is empty.");
      editor!.chain().focus().insertContent(plainParagraphs(text)).run();
    } catch {
      toast("The browser blocked reading the clipboard. Press Ctrl+Shift+V (Cmd+Shift+V on a Mac) to paste as plain text.");
    }
  }

  return (
    <div ref={box} className={`ed-wrap relative ${focusMode ? "is-focus" : ""}`}>
      {focusMode ? null : (
        <div role="toolbar" aria-label={`${label}: formatting`} className="ed-toolbar sticky z-20" style={{ top: stickyTop }}>
          <select
            className="ed-select !min-h-9"
            aria-label="Text style"
            value={style}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "p") editor.chain().focus().setParagraph().run();
              else editor.chain().focus().setHeading({ level: Number(v.slice(1)) as 2 | 3 | 4 }).run();
            }}
          >
            <option value="p">Normal text</option>
            <option value="h2">Heading 2</option>
            <option value="h3">Heading 3</option>
            <option value="h4">Heading 4</option>
          </select>
          <span className="ed-sep" />
          <Btn label="Bold (Ctrl+B)" on={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
            <Glyph t="B" />
          </Btn>
          <Btn label="Italic (Ctrl+I)" on={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
            <Glyph t="I" className="italic" />
          </Btn>
          <Btn label="Underline (Ctrl+U)" on={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
            <Glyph t="U" className="underline" />
          </Btn>
          <Btn label="Strike" on={editor.isActive("strike")} onClick={() => editor.chain().focus().toggleStrike().run()}>
            <Glyph t="S" className="line-through" />
          </Btn>
          <Btn label="Highlight" on={editor.isActive("highlight")} onClick={() => editor.chain().focus().toggleHighlight().run()}>
            <span className="rounded bg-paleyellow px-1 text-[0.85rem] font-extrabold">H</span>
          </Btn>
          <Btn label="Link (Ctrl+K)" on={editor.isActive("link")} onClick={() => setLink(editor.getAttributes("link").href ?? "")}>
            <Icon name="link" size={17} />
          </Btn>
          <span className="ed-sep" />
          <Btn label="Bullets" on={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
            <Glyph t="•≡" />
          </Btn>
          <Btn label="Numbers" on={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
            <Glyph t="1." />
          </Btn>
          <Btn label="Checklist" on={editor.isActive("taskList")} onClick={() => editor.chain().focus().toggleTaskList().run()}>
            <Icon name="check" size={17} />
          </Btn>
          <span className="ed-sep" />
          {(["left", "center", "right"] as const).map((a) => (
            <Btn key={a} label={`Align ${a === "center" ? "centre" : a}`} on={a === "left" ? !editor.isActive({ textAlign: "center" }) && !editor.isActive({ textAlign: "right" }) : editor.isActive({ textAlign: a })} onClick={() => (a === "left" ? editor.chain().focus().unsetTextAlign().run() : editor.chain().focus().setTextAlign(a).run())}>
              <Glyph t={a === "left" ? "⇤" : a === "center" ? "↔" : "⇥"} />
            </Btn>
          ))}
          <span className="ed-sep" />
          <Btn label="Picture" onClick={() => setPicOpen(true)}>
            <Icon name="photo" size={17} />
          </Btn>
          <Btn label="Sticker" onClick={() => setStickerOpen(true)}>
            <Icon name="star" size={17} />
          </Btn>
          <Btn label="Table" on={inTable} onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
            <Icon name="layout-grid" size={17} />
          </Btn>
          <Btn label="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
            <Glyph t="—" />
          </Btn>
          <span className="ed-sep" />
          <Btn label="Undo (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
            <Glyph t="↶" />
          </Btn>
          <Btn label="Redo (Ctrl+Shift+Z)" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
            <Glyph t="↷" />
          </Btn>
          <Btn label="Find and replace (Ctrl+F)" on={findOpen} onClick={() => setFindOpen((v) => !v)}>
            <Icon name="search" size={17} />
          </Btn>
          <Btn label="Clear formatting" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}>
            <Glyph t="T̸" />
          </Btn>
          <span className="ed-sep" />
          <div className="relative">
            <button type="button" className="ed-tool !w-auto !px-3 text-[0.85rem] font-extrabold" aria-expanded={special} onMouseDown={(e) => e.preventDefault()} onClick={() => setSpecial((v) => !v)}>
              Special ▾
            </button>
            {special ? (
              <div className="ed-menu absolute left-0 top-full z-30 mt-1 w-[280px]" role="menu" onMouseLeave={() => setSpecial(false)}>
                {SPECIAL.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="menuitem"
                    className="ed-menuitem"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSpecial(false);
                      a.run(editor, { picture: () => setPicOpen(true), sticker: () => setStickerOpen(true) });
                    }}
                  >
                    <span className="font-bold">{a.label}</span>
                    {a.hint ? <span className="text-xs text-indigo/65">{a.hint}</span> : null}
                  </button>
                ))}
                <p className="px-3 py-2 text-xs text-indigo/65">Select text first to turn it into a box. Click again to turn it back.</p>
              </div>
            ) : null}
          </div>
          <button type="button" className="ed-tool !w-auto !px-3 text-[0.8rem] font-bold" onMouseDown={(e) => e.preventDefault()} onClick={pastePlain} title="Paste as plain text (Ctrl+Shift+V)">
            Paste as plain text
          </button>
          {onFocusMode ? (
            <button type="button" className="ed-tool ml-auto !w-auto !px-3 text-[0.8rem] font-bold" onClick={() => onFocusMode(true)}>
              Focus
            </button>
          ) : null}

          {link !== null ? (
            <form
              className="ed-subbar"
              onSubmit={(e) => {
                e.preventDefault();
                applyLink(link);
              }}
            >
              <label className="flex flex-1 items-center gap-2 text-sm font-bold">
                Link
                <input autoFocus className="adm-field !min-h-9 flex-1" value={link} placeholder="https://… or /blog/…" onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setLink(null)} />
              </label>
              <button type="submit" className="adm-btn !min-h-9">
                Apply
              </button>
              {editor.isActive("link") ? (
                <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => applyLink("")}>
                  Remove link
                </button>
              ) : null}
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => setLink(null)}>
                Cancel
              </button>
            </form>
          ) : null}

          {findOpen ? (
            <div className="ed-subbar">
              <input
                autoFocus
                className="adm-field !min-h-9 max-w-[220px]"
                placeholder="Find"
                aria-label="Find"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  find.set(view, e.target.value, matchCase);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    find.go(view, e.shiftKey ? -1 : 1);
                  }
                  if (e.key === "Escape") {
                    setFindOpen(false);
                    find.clear(view);
                  }
                }}
              />
              <input className="adm-field !min-h-9 max-w-[220px]" placeholder="Replace with" aria-label="Replace with" value={rep} onChange={(e) => setRep(e.target.value)} />
              <span className="text-sm font-semibold text-indigo/65" aria-live="polite">
                {q ? (fstate.matches.length ? `${fstate.current + 1} of ${fstate.matches.length}` : "Not found") : ""}
              </span>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => find.go(view, -1)} aria-label="Previous match">
                ↑
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => find.go(view, 1)} aria-label="Next match">
                ↓
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" disabled={!fstate.matches.length} onClick={() => find.replace(view, rep)}>
                Replace
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" disabled={!fstate.matches.length} onClick={() => toast(`Replaced ${find.replaceAll(view, rep)}.`)}>
                Replace all
              </button>
              <label className="flex items-center gap-1.5 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={matchCase}
                  onChange={(e) => {
                    setMatchCase(e.target.checked);
                    find.set(view, q, e.target.checked);
                  }}
                  className="accent-[#1a0b4b]"
                />
                Match case
              </label>
              <button
                type="button"
                className="adm-btn adm-btn-quiet !min-h-9 ml-auto"
                onClick={() => {
                  setFindOpen(false);
                  find.clear(view);
                }}
              >
                Close
              </button>
            </div>
          ) : null}

          {inTable ? (
            <div className="ed-subbar">
              <span className="text-sm font-extrabold">Table</span>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => editor.chain().focus().addRowAfter().run()}>
                + Row
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => editor.chain().focus().addColumnAfter().run()}>
                + Column
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => editor.chain().focus().deleteRow().run()}>
                − Row
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => editor.chain().focus().deleteColumn().run()}>
                − Column
              </button>
              <button type="button" className="adm-btn adm-btn-quiet !min-h-9" onClick={() => editor.chain().focus().toggleHeaderRow().run()}>
                Header row on/off
              </button>
              <input className="adm-field !min-h-9 max-w-[260px]" placeholder="Caption under the table" aria-label="Table caption" value={String(editor.getAttributes("table").caption ?? "")} onChange={(e) => editor.chain().updateAttributes("table", { caption: e.target.value }).run()} />
              <button type="button" className="adm-btn adm-btn-danger !min-h-9" onClick={() => editor.chain().focus().deleteTable().run()}>
                Delete table
              </button>
            </div>
          ) : null}
        </div>
      )}

      <BubbleMenu
        editor={editor}
        shouldShow={bubbleShow}
        className="ed-bubble"
      >
        <Btn label="Bold" on={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Glyph t="B" />
        </Btn>
        <Btn label="Italic" on={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Glyph t="I" className="italic" />
        </Btn>
        <Btn label="Underline" on={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <Glyph t="U" className="underline" />
        </Btn>
        <Btn label="Highlight" on={editor.isActive("highlight")} onClick={() => editor.chain().focus().toggleHighlight().run()}>
          <span className="rounded bg-paleyellow px-1 text-[0.85rem] font-extrabold">H</span>
        </Btn>
        <Btn label="Link" on={editor.isActive("link")} onClick={() => setLink(editor.getAttributes("link").href ?? "")}>
          <Icon name="link" size={16} />
        </Btn>
        <Btn label="Inline code" on={editor.isActive("code")} onClick={() => editor.chain().focus().toggleCode().run()}>
          <Glyph t="</>" className="text-[0.75rem]" />
        </Btn>
        <span className="ed-sep" />
        <button type="button" className="ed-tool !w-auto !px-2 text-[0.78rem] font-bold" onMouseDown={(e) => e.preventDefault()} onClick={() => toggleTextBox(editor, "prompt")}>
          Prompt box
        </button>
        <button type="button" className="ed-tool !w-auto !px-2 text-[0.78rem] font-bold" onMouseDown={(e) => e.preventDefault()} onClick={() => toggleWrapper(editor, "callout", { variant: "tip" })}>
          Callout
        </button>
        <button type="button" className="ed-tool !w-auto !px-2 text-[0.78rem] font-bold" onMouseDown={(e) => e.preventDefault()} onClick={() => toggleWrapper(editor, "blockquote")}>
          Quote
        </button>
      </BubbleMenu>

      {slash && slashItems.length ? (
        <div className="ed-menu absolute z-30 w-[260px]" style={{ left: Math.max(0, slash.x), top: slash.y }} role="listbox" aria-label="Insert">
          {slashItems.map((a, i) => (
            <button key={a.id} type="button" role="option" aria-selected={i === slash.index} className={`ed-menuitem ${i === slash.index ? "is-on" : ""}`} onMouseDown={(e) => e.preventDefault()} onClick={() => runSlash(a)}>
              <span className="font-bold">{a.label}</span>
              {a.hint ? <span className="text-xs text-indigo/65">{a.hint}</span> : null}
            </button>
          ))}
        </div>
      ) : null}

      <EditorContent editor={editor} />

      <p className="ed-status" aria-live="polite">
        {words.toLocaleString("en-IN")} words · {Math.max(1, Math.round(words / 220))} min read{busy ? ` · copying ${busy} picture${busy === 1 ? "" : "s"}…` : ""}
      </p>

      <StickerPicker
        open={stickerOpen}
        onClose={() => setStickerOpen(false)}
        onPick={(st) => {
          const ed = editorRef.current!;
          const $pos = ed.state.selection.$to;
          const after = $pos.depth > 0 ? $pos.after(1) : $pos.pos;
          ed.chain().focus().insertContentAt(after, { type: "sticker", attrs: { sticker: st.id } }).run();
        }}
      />
      <PictureDialog
        open={picOpen}
        slot="inline"
        onClose={() => setPicOpen(false)}
        onSave={(p) => editor.chain().focus().insertContent({ type: "image", attrs: { src: p.src, alt: p.alt, w: p.w ?? null, h: p.h ?? null, caption: p.caption ?? null, size: p.size ?? "full" } }).run()}
      />
    </div>
  );
});
