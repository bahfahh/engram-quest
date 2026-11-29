// The bottom row of the chapter window (ticket-085). In a narrow window a button was pushed out of
// the window and the window scrolled sideways: the row kept the width of a hidden "Previous" beside
// a label that could not wrap. The row now holds only the buttons that exist, and the stylesheet
// lets the row and its labels wrap.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { openQuestChapterModal } = require("../src/quest/modal.js");
const { Modal } = require("obsidian");
const css = require("../src/styles/index.js");

// Stands in for an Obsidian element and keeps what was drawn.
class Drawn {
  constructor(tag = "div", opts = {}) {
    this.tag = tag;
    this.children = [];
    this.textContent = opts.text || "";
    this.cls = new Set(String(opts.cls || "").split(" ").filter(Boolean));
    this.attrs = opts.attr || {};
    this.listeners = {};
    this.style = {};
    this.classList = { add: (...names) => names.forEach((name) => this.cls.add(name)), remove: (...names) => names.forEach((name) => this.cls.delete(name)), contains: (name) => this.cls.has(name) };
  }
  createEl(tag, opts) { const el = new Drawn(tag, opts); this.children.push(el); return el; }
  empty() { this.children = []; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
}
const all = (el) => el.children.flatMap((child) => [child, ...all(child)]);

const DEPS = { getQuestTheme: () => ({ g1: "#60a5fa", g2: "#2563eb" }), getLanguage: () => "en", renderQuestChallenge: () => {} };
const APP = { vault: { adapter: { exists: async () => false } } };

// Opens the chapter window on `nodes` at `index` and returns a way to read its bottom row as drawn now.
function openChapters(nodes, index = 0) {
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {}, setTimeout });
  vi.spyOn(Modal.prototype, "open").mockImplementation(function open() { this.contentEl = new Drawn(); });
  openQuestChapterModal(APP, nodes, index, "ocean", "medium", {}, "engram-quest/quests/q/meta.json", DEPS, () => {});
  const modal = Modal.lastCreated;
  return () => {
    const row = all(modal.contentEl).find((el) => el.cls.has("qm-foot"));
    return { row, buttons: row.children.filter((el) => el.tag === "button") };
  };
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("chapter window bottom row", () => {
  const chapters = [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }];
  const labels = (footer) => footer().buttons.map((button) => button.textContent);

  it("draws no Previous on the first chapter, so nothing unseen takes up width", () => {
    const footer = openChapters(chapters);
    expect(labels(footer)).toEqual(["Next"]);
    expect(footer().row.children).toHaveLength(1);
  });

  it("draws Previous from the second chapter on, and it goes back", () => {
    const footer = openChapters(chapters);
    footer().buttons.at(-1).listeners.click();
    expect(labels(footer)).toEqual(["Previous", "Next"]);
    footer().buttons.at(-1).listeners.click();
    expect(labels(footer)).toEqual(["Previous", "Done"]);
    footer().buttons[0].listeners.click();
    footer().buttons[0].listeners.click();
    expect(labels(footer)).toEqual(["Next"]);
  });

  it("opens a mission page, as the map does, with only the locked button in the row", () => {
    const footer = openChapters([{ id: "m", title: "Mission", type: "html", html: "nodes/m.html" }]);
    const { buttons } = footer();
    expect(buttons.map((button) => button.textContent)).toEqual(["Complete to continue"]);
    expect(buttons[0].disabled).toBe(true);
    expect([...buttons[0].cls]).toEqual(expect.arrayContaining(["qm-foot-next", "qm-locked"]));
  });

  it("lets the row and its labels wrap, with the forward button kept at the right", () => {
    const rule = (selector) => (css.split("\n").find((line) => line.startsWith(selector + " {")) || "");
    ["display:flex", "flex-wrap:wrap"].forEach((declaration) => expect(rule(".qm-foot")).toContain(declaration));
    const button = rule(".qm-foot button");
    ["max-width:100%", "white-space:normal", "height:auto", "min-height:var(--input-height)"].forEach((declaration) => expect(button).toContain(declaration));
    // The inline end, so a right-to-left interface gets it on its own forward side.
    expect(rule(".qm-foot-next")).toContain("margin-inline-start:auto");
  });
});
