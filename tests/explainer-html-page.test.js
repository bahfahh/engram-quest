// A Deep Dive written as its own html file (the "layered" route) is shown as is, in the viewer's
// sandboxed iframe. Two things in its meta decide how: `notes` lists the notes the page may open,
// and `format: "layered"` says the page paints its own background. The tests open the real modal
// and send it the same messages the iframe would.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { vaultAdapter } from "./helpers/vault-adapter.js";
import { EXPLAINER_DIR } from "../src/explainer/data.js";

const require = createRequire(import.meta.url);

// compose.js reads the bundled page runtime from a build-time global when it first loads, and a
// spec page cannot be composed without it. Set before the modal (and so compose.js) is required.
vi.stubGlobal("__EXPLAINER_PAGE__", { css: "/*css*/", runtime: "/*runtime*/" });
const { ExplainerViewerModal } = require("../src/explainer/viewer-modal.js");

// Stands in for an Obsidian element and keeps what was drawn.
class FakeEl {
  constructor(tag = "div", opts = {}) {
    if (typeof opts === "string") opts = { cls: opts };
    this.tag = tag;
    this.children = [];
    this.text = opts.text ?? "";
    this.cls = new Set(String(opts.cls || "").split(" ").filter(Boolean));
    this.attrs = { ...(opts.attr || {}) };
    this.listeners = {};
    this.style = {};
    this.classList = {
      add: (...names) => names.forEach((name) => this.cls.add(name)),
      remove: (...names) => names.forEach((name) => this.cls.delete(name)),
      toggle: (name, on = !this.cls.has(name)) => { if (on) this.cls.add(name); else this.cls.delete(name); return on; },
      contains: (name) => this.cls.has(name),
    };
    if (tag === "iframe") this.contentWindow = { postMessage: vi.fn() };
  }
  createEl(tag, opts) { const el = new FakeEl(tag, opts); this.children.push(el); return el; }
  createSpan(opts) { return this.createEl("span", opts); }
  appendChild(child) { this.children.push(child); return child; }
  empty() { this.children = []; }
  addClass(...names) { names.forEach((name) => this.cls.add(name)); }
  toggleClass(name, on) { if (on) this.cls.add(name); else this.cls.delete(name); }
  setAttribute(key, value) { this.attrs[key] = value; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
}

const SPEC = {
  id: "p",
  title: "為什麼會這樣",
  hook: "一句話",
  origin: "這張卡少了前提",
  points: [{ lead: "第一", body: "原因一" }, { lead: "第二", body: "原因二" }],
  anchor: { line: "一個畫面", note: "日常的例子" },
  card: { q: "問題", a: "答案" },
  form: "reading",
  edges: { holds: ["成立"], breaks: ["不成立"] },
};

// Opens the modal on a page whose files are `files`, and returns what the test needs to act on it.
async function openPage(meta, files) {
  const handlers = [];
  vi.stubGlobal("window", { addEventListener: (type, fn) => handlers.push([type, fn]), removeEventListener() {} });
  const openLinkText = vi.fn();
  const app = {
    vault: { adapter: vaultAdapter(files) },
    workspace: { on: () => ({}), offref() {}, openLinkText },
    metadataCache: { getFirstLinkpathDest: () => null },
  };
  const hub = { _minimize: vi.fn() };
  const modal = new ExplainerViewerModal(app, { settings: { language: "en" } }, { id: "p", _viewed: true, ...meta }, null, hub);
  modal.modalEl = new FakeEl();
  modal.contentEl = new FakeEl();
  modal.close = vi.fn();
  modal.onOpen();
  await vi.waitFor(() => expect(modal._iframe).not.toBeNull());
  const iframe = modal._iframe;
  // What the iframe does when its page asks to open a note.
  const openNote = (note) => handlers.find(([type]) => type === "message")[1]({ source: iframe.contentWindow, data: { type: "engram-quest-open-note", note } });
  return { iframe, modal, hub, openLinkText, openNote };
}

const htmlFiles = { [`${EXPLAINER_DIR}/p.html`]: "<html><body>page</body></html>" };
// A frame gets its white only from the eq-white-frame class; without it nothing is painted behind the page.
const background = (iframe) => (iframe.cls.has("eq-white-frame") ? "white" : "transparent");

afterEach(() => vi.unstubAllGlobals());

describe("a Deep Dive written as its own html file: notes it may open", () => {
  it("opens a note its meta lists and ignores one it does not", async () => {
    const { openNote, openLinkText, modal, hub } = await openPage({ notes: ["a.md", "b"] }, htmlFiles);

    openNote("c.md");
    expect(openLinkText).not.toHaveBeenCalled();
    expect(modal.close).not.toHaveBeenCalled();

    openNote("a.md");
    expect(openLinkText).toHaveBeenCalledWith("a.md", "", false);
    openNote("b");
    expect(openLinkText).toHaveBeenLastCalledWith("b", "", false);
    expect(openLinkText).toHaveBeenCalledTimes(2);
    // The note opens behind the modals otherwise, so the viewer and the Hub step aside first.
    expect(modal.close).toHaveBeenCalledTimes(2);
    expect(hub._minimize).toHaveBeenCalledTimes(2);
  });

  it("opens no note when the meta lists none, as before", async () => {
    for (const meta of [{}, { notes: "a.md" }, { notes: { "a.md": true } }]) {
      const { openNote, openLinkText } = await openPage(meta, htmlFiles);
      openNote("a.md");
      expect(openLinkText, JSON.stringify(meta)).not.toHaveBeenCalled();
    }
  });

  it("lists only strings", async () => {
    const { openNote, openLinkText } = await openPage({ notes: ["a.md", 7, null] }, htmlFiles);
    openNote(7);
    openNote(null);
    expect(openLinkText).not.toHaveBeenCalled();
  });
});

describe("a Deep Dive written as its own html file: background", () => {
  it("is transparent when the meta says the page is layered", async () => {
    const { iframe } = await openPage({ format: "layered" }, htmlFiles);
    expect(background(iframe)).toBe("transparent");
  });

  it("is white without a format, and for any other format, because older pages assume white", async () => {
    expect(background((await openPage({}, htmlFiles)).iframe)).toBe("white");
    expect(background((await openPage({ format: "react-bundle" }, htmlFiles)).iframe)).toBe("white");
  });

  it("is transparent for a page composed from a spec", async () => {
    const { iframe } = await openPage({}, { [`${EXPLAINER_DIR}/p.spec.json`]: JSON.stringify(SPEC) });
    expect(background(iframe)).toBe("transparent");
    expect(iframe.attrs.srcdoc).toContain("/*runtime*/"); // the composed page, not the older html file
  });
});
