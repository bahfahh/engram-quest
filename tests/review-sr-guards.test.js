// The schedule file (engram-review/sr/<note>.json) is the learner's own record. Two guards:
//   1. a schedule that exists but could not be read is never replaced by a rating (it used to be
//      read as "empty", so the next rating wrote a file holding only that one card);
//   2. a card whose front is the name of something every object inherits ("constructor", "__proto__")
//      is looked up and written like any other front.
import { describe, it, expect, afterEach } from "vitest";
import { createRequire } from "node:module";

// Loaded with require so helpers.js and this file share one scan cache (the way scan-cache.test.js does).
const require = createRequire(import.meta.url);
const scanCache = require("../src/review/scan-cache.js");
const { updateSrData, loadSrData, mergeSrIntoCards, buildSrRecord } = require("../src/review/helpers.js");

const NOTE = "Notes/js.md";
const SR_PATH = "engram-review/sr/Notes__js.json";
const record = { due: "2026-12-01", interval: 6, stability: 6.1, difficulty: 5, state: 2, repetitions: 3, log: [{ d: "2026-11-25", r: 3 }] };
const result = { due: "2026-12-06", interval: 1, stability: 3.1, difficulty: 5.3, state: 2, repetitions: 1 };

// A flat { path: text } adapter whose reads can be made to fail the way a locked or syncing file does.
function adapterWith(files, { failRead = [] } = {}) {
  const adapter = {
    files,
    writes: [],
    async exists(p) { return p in files; },
    async read(p) {
      if (failRead.includes(p)) throw new Error(`EIO: read failed ${p}`);
      if (!(p in files)) throw new Error(`ENOENT ${p}`);
      return files[p];
    },
    async write(p, c) { adapter.writes.push(p); files[p] = c; },
    async mkdir() {},
  };
  return adapter;
}

describe("a schedule file that exists but cannot be read", () => {
  it("is not overwritten by a rating when the read fails", async () => {
    const original = JSON.stringify({ "Old card": record, "Other card": record });
    const adapter = adapterWith({ [SR_PATH]: original }, { failRead: [SR_PATH] });
    await expect(updateSrData(adapter, NOTE, (data) => {
      data["New card"] = buildSrRecord(data["New card"], result, 3);
      return data;
    })).rejects.toThrow();
    expect(adapter.writes).toEqual([]);
    expect(adapter.files[SR_PATH]).toBe(original);
  });

  it("is not overwritten when its text is not valid JSON", async () => {
    const adapter = adapterWith({ [SR_PATH]: '{"Old card": {"due": "2026-12-0' });
    await expect(updateSrData(adapter, NOTE, (data) => {
      data["New card"] = buildSrRecord(undefined, result, 3);
      return data;
    })).rejects.toThrow();
    expect(adapter.writes).toEqual([]);
    expect(adapter.files[SR_PATH]).toBe('{"Old card": {"due": "2026-12-0');
  });

  it("is not overwritten when it holds JSON that is not a table of cards", async () => {
    const adapter = adapterWith({ [SR_PATH]: "[]" });
    await expect(updateSrData(adapter, NOTE, (data) => {
      data["New card"] = buildSrRecord(undefined, result, 3);
      return data;
    })).rejects.toThrow();
    expect(adapter.files[SR_PATH]).toBe("[]");
  });

  it("still starts a schedule in a file that was cut to nothing, since it holds nothing to lose", async () => {
    const adapter = adapterWith({ [SR_PATH]: "" });
    await updateSrData(adapter, NOTE, (data) => {
      data["New card"] = buildSrRecord(undefined, result, 3, "2026-12-05");
      return data;
    });
    expect(Object.keys(JSON.parse(adapter.files[SR_PATH]))).toEqual(["New card"]);
  });

  it("still starts a schedule when the file really is not there", async () => {
    const adapter = adapterWith({});
    await updateSrData(adapter, NOTE, (data) => {
      data["New card"] = buildSrRecord(undefined, result, 3, "2026-12-05");
      return data;
    });
    expect(Object.keys(JSON.parse(adapter.files[SR_PATH]))).toEqual(["New card"]);
  });

  it("still reads the old name-only schedule when the path-named file is not there", async () => {
    const adapter = adapterWith({ "engram-review/sr/js.json": JSON.stringify({ "Old card": record }) });
    await updateSrData(adapter, NOTE, (data) => {
      data["New card"] = buildSrRecord(undefined, result, 3, "2026-12-05");
      return data;
    });
    expect(Object.keys(JSON.parse(adapter.files[SR_PATH])).sort()).toEqual(["New card", "Old card"]);
  });

  describe("as the Hub's scan sees it", () => {
    afterEach(() => { scanCache.setStamper(null); scanCache.clear(); });

    it("shows no schedule for it but does not remember that, so the next read tries again", async () => {
      scanCache.setStamper(() => "1700000000000:80"); // the vault index knows the file and it has not changed
      const files = { [SR_PATH]: JSON.stringify({ "Old card": record }) };
      const failing = adapterWith(files, { failRead: [SR_PATH] });
      expect(await loadSrData(failing, NOTE)).toEqual({});
      const working = adapterWith(files);
      expect(Object.keys(await loadSrData(working, NOTE))).toEqual(["Old card"]);
    });
  });
});

describe("cards whose front is a name objects inherit", () => {
  it("a card named 'constructor' without a schedule is still new", () => {
    const cards = [{ front: "constructor", srMeta: null }, { front: "toString", srMeta: null }, { front: "__proto__", srMeta: null }];
    mergeSrIntoCards(cards, JSON.parse("{}"));
    expect(cards.map((c) => c.srMeta)).toEqual([null, null, null]);
  });

  it("a card named 'constructor' gets its own schedule", () => {
    const cards = [{ front: "constructor", srMeta: null }, { front: "Other", srMeta: null }];
    mergeSrIntoCards(cards, JSON.parse(JSON.stringify({ constructor: record })));
    expect(cards[0].srMeta).toEqual(record);
    expect(cards[1].srMeta).toBeNull();
  });

  it("a rating for a card named '__proto__' is written to the file", async () => {
    const adapter = adapterWith({});
    await updateSrData(adapter, NOTE, (data) => {
      data["__proto__"] = buildSrRecord(data["__proto__"], result, 3, "2026-12-05");
      return data;
    });
    const saved = JSON.parse(adapter.files[SR_PATH]);
    expect(Object.keys(saved)).toEqual(["__proto__"]);
    expect(saved["__proto__"].interval).toBe(1);
  });

  it("a front that is only inherited is not found by a delete-style lookup either", async () => {
    const adapter = adapterWith({ [SR_PATH]: JSON.stringify({ Other: record }) });
    let seen;
    await updateSrData(adapter, NOTE, (data) => { seen = data["constructor"]; return null; });
    expect(seen).toBeUndefined();
  });
});

describe("a note that was never reviewed", () => {
  it("is read with the two reads that fail and no further call about the files", async () => {
    // Opening the Hub reads the schedule of every deck note; most have none yet, and on a phone each call
    // is a trip through the native bridge. "No such file" already says the file is not there.
    const adapter = adapterWith({});
    let existsCalls = 0;
    const exists = adapter.exists;
    adapter.exists = async (p) => { existsCalls++; return exists(p); };
    expect(await loadSrData(adapter, NOTE)).toEqual({});
    expect(existsCalls).toBe(0);
  });
});

describe("moving old <!--SR:--> comments into schedule files", () => {
  const { migrateSrCommentsToJson } = require("../src/review/decks.js");
  const NOTE_TEXT = "What is X? :: It is X.\n<!--SR:!2026-12-10,6,6.1,5,2-->\n";

  function vaultWith(files, { failRead = [] } = {}) {
    const adapter = adapterWith(files, { failRead });
    const notes = { [NOTE]: NOTE_TEXT };
    return {
      notes,
      adapter,
      app: {
        vault: {
          adapter,
          getMarkdownFiles: () => Object.keys(notes).map((path) => ({ path })),
          read: async (file) => notes[file.path],
          modify: async (file, text) => { notes[file.path] = text; },
        },
      },
    };
  }

  it("writes the schedule, removes the comment and records that the move is done", async () => {
    const { app, notes, adapter } = vaultWith({});
    await migrateSrCommentsToJson(app);
    expect(JSON.parse(adapter.files[SR_PATH])["What is X?"].interval).toBe(6);
    expect(notes[NOTE]).toBe("What is X? :: It is X.\n");
    expect(JSON.parse(adapter.files["engram-review/config.json"]).srMigrated).toBe(true);
  });

  it("keeps the comment in the note and leaves the file alone when the schedule file exists but cannot be read", async () => {
    const original = JSON.stringify({ "Old card": record });
    const { app, notes, adapter } = vaultWith({ [SR_PATH]: original }, { failRead: [SR_PATH] });
    await migrateSrCommentsToJson(app);
    expect(notes[NOTE]).toBe(NOTE_TEXT);
    expect(adapter.files[SR_PATH]).toBe(original);
    // Not retried at every start: that would read the whole vault each time for a file that stays damaged.
    expect(JSON.parse(adapter.files["engram-review/config.json"]).srMigrated).toBe(true);
  });
});
