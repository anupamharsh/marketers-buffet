import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";

/*
 * Find and replace for the writing editor: highlights every match, steps through
 * them, replaces one or all. Matches are found inside each block's text, so a word
 * split by bold or a link is still found.
 */

export const findKey = new PluginKey<FindState>("mb-find");
type Match = { from: number; to: number };
type FindState = { query: string; matchCase: boolean; matches: Match[]; current: number; deco: DecorationSet };

function search(doc: PMNode, query: string, matchCase: boolean): Match[] {
  if (!query) return [];
  const out: Match[] = [];
  const needle = matchCase ? query : query.toLowerCase();
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // Map each character of the block's text back to a document position.
    let text = "";
    const at: number[] = [];
    node.forEach((child, offset) => {
      if (child.isText) {
        for (let i = 0; i < child.text!.length; i++) at.push(pos + 1 + offset + i);
        text += child.text;
      } else {
        at.push(-1);
        text += "\ufffc";
      }
    });
    const hay = matchCase ? text : text.toLowerCase();
    let i = hay.indexOf(needle);
    while (i !== -1 && out.length < 2000) {
      const from = at[i];
      const to = at[i + needle.length - 1];
      if (from >= 0 && to >= 0) out.push({ from, to: to + 1 });
      i = hay.indexOf(needle, i + Math.max(1, needle.length));
    }
    return false;
  });
  return out;
}

function decorate(doc: PMNode, matches: Match[], current: number) {
  return DecorationSet.create(
    doc,
    matches.map((m, i) => Decoration.inline(m.from, m.to, { class: i === current ? "ed-find ed-find-now" : "ed-find" })),
  );
}

function recompute(state: Pick<EditorState, "doc">, query: string, matchCase: boolean, current = 0): FindState {
  const matches = search(state.doc, query, matchCase);
  const c = matches.length ? Math.min(current, matches.length - 1) : 0;
  return { query, matchCase, matches, current: c, deco: decorate(state.doc, matches, c) };
}

type Meta = { query?: string; matchCase?: boolean; current?: number };

export const FindReplace = Extension.create({
  name: "findReplace",
  addProseMirrorPlugins() {
    return [
      new Plugin<FindState>({
        key: findKey,
        state: {
          init: () => ({ query: "", matchCase: false, matches: [], current: 0, deco: DecorationSet.empty }),
          apply(tr: Transaction, prev, _old, next) {
            const meta = tr.getMeta(findKey) as Meta | undefined;
            if (meta) return recompute(next, meta.query ?? prev.query, meta.matchCase ?? prev.matchCase, meta.current ?? 0);
            if (tr.docChanged && prev.query) return recompute(next, prev.query, prev.matchCase, prev.current);
            return prev;
          },
        },
        props: { decorations: (state) => findKey.getState(state)?.deco },
      }),
    ];
  },
});

/** Commands used by the find panel (they take the editor's view). */
type View = { state: EditorState; dispatch: (tr: Transaction) => void; focus: () => void };

export const find = {
  state: (v: View) => findKey.getState(v.state)!,
  set(v: View, query: string, matchCase: boolean) {
    v.dispatch(v.state.tr.setMeta(findKey, { query, matchCase, current: 0 }));
  },
  go(v: View, step: 1 | -1) {
    const s = findKey.getState(v.state);
    if (!s?.matches.length) return;
    const current = (s.current + step + s.matches.length) % s.matches.length;
    const m = s.matches[current];
    v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, m.from, m.to)).scrollIntoView().setMeta(findKey, { current }));
  },
  replace(v: View, text: string) {
    const s = findKey.getState(v.state);
    const m = s?.matches[s.current];
    if (!m) return;
    v.dispatch(v.state.tr.insertText(text, m.from, m.to).setMeta(findKey, { current: s.current }));
  },
  replaceAll(v: View, text: string) {
    const s = findKey.getState(v.state);
    if (!s?.matches.length) return 0;
    const tr = v.state.tr;
    // From the end, so earlier positions stay right.
    for (const m of [...s.matches].reverse()) tr.insertText(text, m.from, m.to);
    v.dispatch(tr.setMeta(findKey, { current: 0 }));
    return s.matches.length;
  },
  clear(v: View) {
    v.dispatch(v.state.tr.setMeta(findKey, { query: "", current: 0 }));
  },
};
