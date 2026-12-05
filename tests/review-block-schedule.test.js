// A `review-deck` code block in a note shows FSRS buttons with the days each rating would give, so the
// cards in it must read their schedule back and keep the ratings, like cards in the Hub do. Cards listed
// under `cards:` have no note of their own: they use the schedule file of the note the block is in.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const obsidian = require("obsidian");
const { attachBlockSchedules } = require("../src/review/helpers.js");
const { computeFsrs } = require("../src/fsrs/index.js");
const { openReviewCardModal } = require("../src/review/modal.js");

const HOST = "Study/web.md";
const HOST_SR = "engram-review/sr/Study__web.json";
const OTHER_SR = "engram-review/sr/Other__tls.json";
const rec = (interval) => ({ due: "2026-12-20", interval, stability: interval, difficulty: 5, state: 2, repetitions: 3, log: [{ d: "2026-12-05", r: 3 }] });

function adapterWith(files) {
  return {
    files,
    async exists(p) { return p in files; },
    async read(p) { if (!(p in files)) throw new Error(`ENOENT ${p}`); return files[p]; },
    async write(p, c) { files[p] = c; },
    async mkdir() {},
  };
}

describe("cards of a review-deck block read their schedule", () => {
  it("gives cards listed in the block the schedule kept for the note the block is in", async () => {
    const adapter = adapterWith({ [HOST_SR]: JSON.stringify({ "Which port does HTTPS use?": rec(15) }) });
    const cards = [{ front: "Which port does HTTPS use?", srMeta: null, notePath: null }, { front: "Unrated?", srMeta: null, notePath: null }];
    await attachBlockSchedules(adapter, cards, HOST);
    expect(cards[0].srMeta).toEqual(rec(15));
    expect(cards[1].srMeta).toBeNull();
  });

  it("gives cards read from other notes (source: or tag:) the schedule of their own note", async () => {
    const adapter = adapterWith({
      [HOST_SR]: JSON.stringify({ "Same front?": rec(1) }),
      [OTHER_SR]: JSON.stringify({ "Same front?": rec(30) }),
    });
    const cards = [{ front: "Same front?", srMeta: null, notePath: "Other/tls.md" }];
    await attachBlockSchedules(adapter, cards, HOST);
    expect(cards[0].srMeta.interval).toBe(30);
  });

  it("leaves a card new when its schedule file cannot be read", async () => {
    const adapter = adapterWith({ [HOST_SR]: JSON.stringify({ "Q?": rec(15) }) });
    adapter.read = async () => { throw new Error("EIO"); };
    const cards = [{ front: "Q?", srMeta: null, notePath: null }];
    await attachBlockSchedules(adapter, cards, HOST);
    expect(cards[0].srMeta).toBeNull();
  });
});

// The mock Obsidian elements do not dispatch events: record the handlers and call them.
const proto = Object.getPrototypeOf(new obsidian.Modal({}).contentEl);
const originalAdd = proto.addEventListener;
afterEach(() => { proto.addEventListener = originalAdd; vi.restoreAllMocks(); });

function recordClicks() {
  const handlers = [];
  proto.addEventListener = function (type, fn) { if (type === "click") handlers.push({ cls: this.dataset.class, fn }); };
  return handlers;
}

describe("rating a card of a review-deck block", () => {
  const deps = { computeFsrs, translate: (_s, key) => key };

  async function rate(card, adapter, ratingIndex) {
    const handlers = recordClicks();
    openReviewCardModal({ vault: { adapter } }, card, null, {}, deps);
    handlers.filter((h) => h.cls.includes("rd-action-btn")).pop().fn(); // show the answer
    const buttons = handlers.filter((h) => h.cls.includes("rd-rating-btn"));
    await buttons[ratingIndex].fn();
  }

  it("keeps the rating of a card listed in the block in the schedule file of the note the block is in", async () => {
    const adapter = adapterWith({});
    const card = { front: "Which port does HTTPS use?", back: "443", srMeta: null, notePath: null, scheduleNote: HOST };
    await rate(card, adapter, 2);
    const saved = JSON.parse(adapter.files[HOST_SR]);
    expect(saved["Which port does HTTPS use?"].log).toHaveLength(1);
    expect(saved["Which port does HTTPS use?"].log[0].r).toBe(3);
  });

  it("says so when the rating could not be saved, and leaves an unreadable schedule file as it is", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter = adapterWith({ [HOST_SR]: "{\"Other?\":" }); // cut off in the middle
    const original = obsidian.Notice;
    const notices = [];
    obsidian.Notice = class { constructor(message) { notices.push(message); } };
    try {
      await rate({ front: "Q?", back: "A", srMeta: null, notePath: null, scheduleNote: HOST }, adapter, 2);
    } finally { obsidian.Notice = original; }
    expect(notices).toEqual(["RATING_SAVE_FAILED"]);
    expect(adapter.files[HOST_SR]).toBe("{\"Other?\":");
  });

  it("still writes a card read from another note into that note's schedule file", async () => {
    const adapter = adapterWith({});
    await rate({ front: "Q?", back: "A", srMeta: null, notePath: "Other/tls.md" }, adapter, 2);
    expect(Object.keys(JSON.parse(adapter.files[OTHER_SR]))).toEqual(["Q?"]);
  });
});
