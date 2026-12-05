// Deleting a deck rewrites the user's note and clears the schedule and hints of the cards it removed.
// A card the delete cannot remove (a cloze card has no single line to cut out) is still in the note, so
// its schedule and hints stay.
import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { deleteDeckCards } = require("../src/review/edit.js");
const { parseFlashcards } = require("../src/review/helpers.js");

const NOTE = "Study/js.md";
const SR_PATH = "engram-review/sr/Study__js.json";
const HINTS_PATH = "engram-review/hints/Study__js.json";
const rec = (interval) => ({ due: "2026-12-20", interval, stability: interval, difficulty: 5, state: 2, repetitions: 3, log: [{ d: "2026-12-05", r: 3 }] });

function makeVault(content) {
  const files = {
    [SR_PATH]: JSON.stringify({ "What is a closure?": rec(9), "The [...] chain": rec(4), "Kept?": rec(2) }),
    [HINTS_PATH]: JSON.stringify({ note: NOTE, cards: { "What is a closure?": { l1: "scope" }, "The [...] chain": { l1: "inheritance" } } }),
  };
  const state = { content, files, trashed: [] };
  state.app = {
    vault: {
      getAbstractFileByPath: (p) => (p === NOTE || p in files ? { path: p } : null),
      read: async () => state.content,
      modify: async (_f, c) => { state.content = c; },
      adapter: {
        async exists(p) { return p in files; },
        async read(p) { if (!(p in files)) throw new Error(`ENOENT ${p}`); return files[p]; },
        async write(p, c) { files[p] = c; },
        async mkdir() {},
      },
    },
    fileManager: { trashFile: async (f) => { state.trashed.push(f.path); delete files[f.path]; } },
  };
  return state;
}

const deckOf = (content) => ({ cards: parseFlashcards(content).map((card) => ({ ...card, notePath: NOTE })) });

describe("deleteDeckCards on a note that also has a cloze card", () => {
  const note = "What is a closure? :: A function with its scope\nThe {{c1::prototype}} chain\n";

  it("cuts out the cards it can and leaves the cloze card in the note", async () => {
    const state = makeVault(note);
    await deleteDeckCards(state.app, deckOf(note));
    expect(state.content).toBe("The {{c1::prototype}} chain\n");
  });

  it("keeps the schedule and hints of the card that is still in the note", async () => {
    const state = makeVault(note);
    await deleteDeckCards(state.app, deckOf(note));
    expect(state.trashed).not.toContain(SR_PATH);
    const sr = JSON.parse(state.files[SR_PATH]);
    expect(sr["The [...] chain"]).toEqual(rec(4));
    expect(sr["What is a closure?"]).toBeUndefined();
    expect(sr["Kept?"]).toEqual(rec(2));
    expect(JSON.parse(state.files[HINTS_PATH]).cards).toEqual({ "The [...] chain": { l1: "inheritance" } });
  });
});

describe("deleteDeckCards on a note whose cards are all removed", () => {
  const note = "What is a closure? :: A function with its scope\n";

  it("still trashes the whole schedule file", async () => {
    const state = makeVault(note);
    await deleteDeckCards(state.app, deckOf(note));
    expect(state.content).toBe("");
    expect(state.trashed).toContain(SR_PATH);
  });
});
