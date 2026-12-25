import type { Editor } from "@tiptap/react";
import type { Node as PMNode } from "@tiptap/pm/model";
import { toast } from "@/components/ui/Toaster";

/*
 * "Any special style works on text already written: select it, click the style, done.
 * Clicking again turns it back into normal text." These are those toggles.
 */

/** Prompt box and code box: the selected lines become one box; inside one, it turns back into paragraphs. */
export function toggleTextBox(editor: Editor, type: "prompt" | "codeBlock", attrs: Record<string, unknown> = {}) {
  const { state, view } = editor;
  const { schema } = state;
  const { $from, $to } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === type) {
      const pos = $from.before(d);
      const paras = node.textContent.split("\n").map((t) => schema.nodes.paragraph.create(null, t ? schema.text(t) : null));
      view.dispatch(state.tr.replaceWith(pos, pos + node.nodeSize, paras).scrollIntoView());
      editor.commands.focus();
      return;
    }
  }
  const range = $from.blockRange($to);
  if (!range) return;
  const lines: string[] = [];
  state.doc.nodesBetween(range.start, range.end, (n) => {
    if (n.isTextblock) {
      lines.push(n.textContent);
      return false;
    }
    return true;
  });
  const text = lines.join("\n");
  const box = schema.nodes[type].create(attrs, text ? schema.text(text) : null);
  if (!range.parent.canReplaceWith(range.startIndex, range.endIndex, box.type)) {
    toast("That box can't go here (for example inside a list). Move the text out first.");
    return;
  }
  view.dispatch(state.tr.replaceWith(range.start, range.end, box).scrollIntoView());
  editor.commands.focus();
}

/** Callout, key takeaways, big quote: wrap the selected blocks, or unwrap. A callout of another kind just changes kind. */
export function toggleWrapper(editor: Editor, name: "callout" | "takeaways" | "blockquote", attrs?: Record<string, unknown>) {
  if (name === "callout" && attrs && editor.isActive("callout") && !editor.isActive("callout", attrs)) {
    editor.chain().focus().updateAttributes("callout", attrs).run();
    return;
  }
  if (editor.isActive(name)) {
    editor.chain().focus().lift(name).run();
    return;
  }
  if (!editor.chain().focus().wrapIn(name, attrs).run()) toast("That box can't go here. Try it on a normal paragraph.");
}

/** Columns: the selected blocks go in the first column, with empty ones beside it; inside columns, they go back to one column. */
export function toggleColumns(editor: Editor, count: 2 | 3) {
  const { state, view } = editor;
  const { schema } = state;
  const { $from, $to } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === "columns") {
      const pos = $from.before(d);
      const inner: PMNode[] = [];
      node.forEach((col) => col.forEach((b) => (b.type.name === "paragraph" && !b.textContent && !b.childCount ? null : inner.push(b))));
      view.dispatch(state.tr.replaceWith(pos, pos + node.nodeSize, inner.length ? inner : [schema.nodes.paragraph.create()]));
      editor.commands.focus();
      return;
    }
  }
  const range = $from.blockRange($to);
  if (!range || range.depth !== 0) {
    toast("Columns go between paragraphs, not inside a list or box.");
    return;
  }
  const picked: PMNode[] = [];
  for (let i = range.startIndex; i < range.endIndex; i++) picked.push(range.parent.child(i));
  const empty = () => schema.nodes.column.create(null, schema.nodes.paragraph.create());
  const cols = [schema.nodes.column.create(null, picked.length ? picked : [schema.nodes.paragraph.create()]), ...Array.from({ length: count - 1 }, empty)];
  view.dispatch(state.tr.replaceWith(range.start, range.end, schema.nodes.columns.create(null, cols)).scrollIntoView());
  editor.commands.focus();
}

/** Opens-on-click text (details). */
export function toggleDetails(editor: Editor) {
  if (editor.isActive("details")) editor.chain().focus().unsetDetails().run();
  else if (!editor.chain().focus().setDetails().run()) toast("Select a paragraph first.");
}

/** Inserts a filled-in box (button, download, video, before and after) after the current block. */
export function insertBox(editor: Editor, type: "button" | "download" | "video" | "beforeAfter", attrs: Record<string, unknown> = {}) {
  const { state } = editor;
  const selected = state.doc.textBetween(state.selection.from, state.selection.to, " ").trim();
  if (type === "button" && selected) attrs = { label: selected.slice(0, 80), ...attrs };
  const $pos = state.selection.$to;
  const after = $pos.depth > 0 ? $pos.after(1) : $pos.pos;
  editor.chain().focus().insertContentAt(after, { type, attrs }).run();
}
