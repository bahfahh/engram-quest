// Renaming a note moves its schedule, quest state, hints and AI cards to the new name. When a file
// already lives under that name (left by a deleted note of the same path, or kept for another note of the
// same name), the move used to write over it and delete that data. The existing file now stays, the moved
// file stays where it was, and a warning names both. This is the rule the anchors file and
// recoverMovingFiles already follow ("unless the new name is taken").
import { afterEach, describe, expect, it, vi } from "vitest";
import { followCardFilesRename, replaceFile } from "../src/review/rename-follow.js";

function memoryAdapter(files) {
  const store = { ...files };
  return {
    store,
    exists: async (p) => p in store,
    read: async (p) => { if (!(p in store)) throw new Error("ENOENT " + p); return store[p]; },
    write: async (p, text) => { store[p] = text; },
    remove: async (p) => { delete store[p]; },
  };
}

const OLD = "Study/web.md";
const NEW = "Study/web2.md";
const hints = (note) => JSON.stringify({ note, cards: { "Q?": { l1: note } } });

afterEach(() => vi.restoreAllMocks());

describe("replaceFile", () => {
  it("refuses to write over a file that already has the new name", async () => {
    const a = memoryAdapter({ "engram-review/sr/Study__web.json": "{\"mine\":1}", "engram-review/sr/Study__web2.json": "{\"theirs\":1}" });
    await expect(replaceFile(a, "engram-review/sr/Study__web.json", "engram-review/sr/Study__web2.json", "{\"mine\":1}")).rejects.toThrow(/already exists/);
    expect(a.store["engram-review/sr/Study__web2.json"]).toBe("{\"theirs\":1}");
    expect(a.store["engram-review/sr/Study__web.json"]).toBe("{\"mine\":1}");
  });

  it("still moves to a free name, and still rewrites a file in place", async () => {
    const a = memoryAdapter({ "engram-quest/state/a.json": "1" });
    await replaceFile(a, "engram-quest/state/a.json", "engram-quest/state/b.json", "1");
    expect(a.store).toEqual({ "engram-quest/state/b.json": "1" });
    await replaceFile(a, "engram-quest/state/b.json", "engram-quest/state/b.json", "2");
    expect(a.store).toEqual({ "engram-quest/state/b.json": "2" });
  });
});

describe("followCardFilesRename never overwrites existing data", () => {
  it("keeps the hints file that already has the new name, under both the path name and the note name", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const a = memoryAdapter({
      "engram-review/hints/Study__web.json": hints(OLD),
      "engram-review/hints/web.json": hints(OLD),
      "engram-review/hints/Study__web2.json": hints("Deleted/note.md"),
      "engram-review/hints/web2.json": hints("Other/web2.md"),
    });
    await followCardFilesRename(a, OLD, NEW);
    expect(JSON.parse(a.store["engram-review/hints/Study__web2.json"]).note).toBe("Deleted/note.md");
    expect(JSON.parse(a.store["engram-review/hints/web2.json"]).note).toBe("Other/web2.md");
    // What could not move is still there under its old name.
    expect(JSON.parse(a.store["engram-review/hints/Study__web.json"]).note).toBe(OLD);
    expect(JSON.parse(a.store["engram-review/hints/web.json"]).note).toBe(OLD);
    expect(warn.mock.calls.flat().join(" ")).toContain("hints/Study__web2.json");
  });

  it("moves hints to a free name and points them at the new note", async () => {
    const a = memoryAdapter({ "engram-review/hints/Study__web.json": hints(OLD) });
    await followCardFilesRename(a, OLD, NEW);
    expect(Object.keys(a.store)).toEqual(["engram-review/hints/Study__web2.json"]);
    expect(JSON.parse(a.store["engram-review/hints/Study__web2.json"]).note).toBe(NEW);
  });

  it("keeps an AI card file that already has the new name, and leaves the schedule of the card that did not move", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const a = memoryAdapter({
      "engram-review/ai-cards/Study__web.md": "Mine :: a\n",
      "engram-review/ai-cards/Study__web2.md": "Theirs :: b\n",
      "engram-review/sr/engram-review__ai-cards__Study__web.json": "{\"Mine\":{}}",
      "engram-review/sr/engram-review__ai-cards__Study__web2.json": "{\"Theirs\":{}}",
    });
    await followCardFilesRename(a, OLD, NEW);
    expect(a.store["engram-review/ai-cards/Study__web2.md"]).toBe("Theirs :: b\n");
    expect(a.store["engram-review/ai-cards/Study__web.md"]).toBe("Mine :: a\n");
    expect(a.store["engram-review/sr/engram-review__ai-cards__Study__web2.json"]).toBe("{\"Theirs\":{}}");
    expect(a.store["engram-review/sr/engram-review__ai-cards__Study__web.json"]).toBe("{\"Mine\":{}}");
  });

  it("keeps the schedule and anchors file of an AI card that already have the new name", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const a = memoryAdapter({
      "engram-review/ai-cards/Study__web.md": "Mine :: a\n",
      "engram-review/sr/engram-review__ai-cards__Study__web.json": "{\"Mine\":{}}",
      "engram-review/sr/engram-review__ai-cards__Study__web2.json": "{\"Theirs\":{}}",
      "engram-review/synapse/engram-review__ai-cards__Study__web.json": "{\"mine\":1}",
      "engram-review/synapse/engram-review__ai-cards__Study__web2.json": "{\"theirs\":1}",
    });
    await followCardFilesRename(a, OLD, NEW);
    expect(a.store["engram-review/ai-cards/Study__web2.md"]).toBe("Mine :: a\n");
    expect(a.store["engram-review/sr/engram-review__ai-cards__Study__web2.json"]).toBe("{\"Theirs\":{}}");
    expect(a.store["engram-review/synapse/engram-review__ai-cards__Study__web2.json"]).toBe("{\"theirs\":1}");
  });

  it("still moves an AI card file, its schedule and its anchors to free names", async () => {
    const a = memoryAdapter({
      "engram-review/ai-cards/Study__web.md": "Mine :: a\n",
      "engram-review/sr/engram-review__ai-cards__Study__web.json": "{\"Mine\":{}}",
      "engram-review/synapse/engram-review__ai-cards__Study__web.json": "{\"mine\":1}",
    });
    await followCardFilesRename(a, OLD, NEW);
    expect(Object.keys(a.store).sort()).toEqual([
      "engram-review/ai-cards/Study__web2.md",
      "engram-review/sr/engram-review__ai-cards__Study__web2.json",
      "engram-review/synapse/engram-review__ai-cards__Study__web2.json",
    ]);
  });
});
