// A card's schedule and hints are stored under its front. Two cards in one file can have the same
// front (they then share one schedule), so deleting one of them, or changing its front, must not take
// the schedule or hints away from the one that stays.
import { describe, it, expect } from "vitest";
import { deleteTagSourceCard, saveTagSourceCard } from "../src/review/edit.js";

const NOTE = "engram-review/ai-cards/Study__Web.md";
const SR_PATH = "engram-review/sr/engram-review__ai-cards__Study__Web.json";
const HINTS_PATH = "engram-review/hints/Study__Web.json";
const FRONT = "Which port does HTTPS use?";
const schedule = { due: "2026-12-20", interval: 15, stability: 15.2, difficulty: 4.8, state: 2, repetitions: 4, log: [{ d: "2026-12-05", r: 3 }] };

function makeApp(content) {
  const files = {
    [SR_PATH]: JSON.stringify({ [FRONT]: schedule, "Another card?": schedule }),
    [HINTS_PATH]: JSON.stringify({ note: "Study/Web.md", cards: { [FRONT]: { l1: "A well-known number" }, "Another card?": { l1: "x" } } }),
  };
  const state = { content, files };
  const adapter = {
    async exists(p) { return p in files; },
    async read(p) { if (!(p in files)) throw new Error(`ENOENT ${p}`); return files[p]; },
    async write(p, c) { files[p] = c; },
    async mkdir() {},
  };
  state.app = {
    vault: {
      getAbstractFileByPath: (p) => (p === NOTE ? { path: p } : null),
      read: async () => state.content,
      modify: async (_f, c) => { state.content = c; },
      adapter,
    },
  };
  return state;
}

const srKeys = (state) => Object.keys(JSON.parse(state.files[SR_PATH]));
const hintKeys = (state) => Object.keys(JSON.parse(state.files[HINTS_PATH]).cards);

describe("deleteTagSourceCard when another card in the file has the same front", () => {
  const twoCards = `${FRONT} :: 443\n${FRONT} :: 443, and 8443 as an alternative\nAnother card? :: Yes\n`;

  it("keeps the schedule for the card that stays", async () => {
    const state = makeApp(twoCards);
    await deleteTagSourceCard(state.app, { front: FRONT, back: "443", notePath: NOTE });
    expect(state.content).toBe(`${FRONT} :: 443, and 8443 as an alternative\nAnother card? :: Yes\n`);
    expect(srKeys(state)).toContain(FRONT);
    expect(JSON.parse(state.files[SR_PATH])[FRONT]).toEqual(schedule);
  });

  it("keeps the hints for the card that stays", async () => {
    const state = makeApp(twoCards);
    await deleteTagSourceCard(state.app, { front: FRONT, back: "443", notePath: NOTE });
    expect(hintKeys(state)).toContain(FRONT);
  });

  it("also keeps them when the two cards are in different formats", async () => {
    const state = makeApp(`${FRONT} :: 443\n\n%%card%%\nQ: ${FRONT}\nA: Port 443.\n%%card%%\n`);
    await deleteTagSourceCard(state.app, { front: FRONT, back: "443", notePath: NOTE });
    expect(state.content).toContain("A: Port 443.");
    expect(srKeys(state)).toContain(FRONT);
    expect(hintKeys(state)).toContain(FRONT);
  });

  it("removes the schedule and hints once the last card with that front is deleted", async () => {
    const state = makeApp(twoCards);
    await deleteTagSourceCard(state.app, { front: FRONT, back: "443", notePath: NOTE });
    await deleteTagSourceCard(state.app, { front: FRONT, back: "443, and 8443 as an alternative", notePath: NOTE });
    expect(state.content).toBe("Another card? :: Yes\n");
    expect(srKeys(state)).toEqual(["Another card?"]);
    expect(hintKeys(state)).toEqual(["Another card?"]);
  });
});

describe("deleteTagSourceCard for a card whose front is unique", () => {
  it("still removes its schedule and hints", async () => {
    const state = makeApp(`${FRONT} :: 443\nAnother card? :: Yes\n`);
    await deleteTagSourceCard(state.app, { front: FRONT, back: "443", notePath: NOTE });
    expect(state.content).toBe("Another card? :: Yes\n");
    expect(srKeys(state)).toEqual(["Another card?"]);
    expect(hintKeys(state)).toEqual(["Another card?"]);
  });
});

describe("saveTagSourceCard when another card in the file has the same front", () => {
  const NEW_FRONT = "Which port does a TLS web server listen on?";
  const twoCards = `${FRONT} :: 443\n${FRONT} :: 8443\n`;
  const edit = (state) => saveTagSourceCard(state.app, { front: FRONT, back: "443", notePath: NOTE }, { front: NEW_FRONT, back: "443" });

  it("gives the edited card a copy of the schedule and leaves the other card's schedule where it is", async () => {
    const state = makeApp(twoCards);
    expect(await edit(state)).toBe(true);
    expect(state.content).toBe(`${NEW_FRONT} :: 443\n${FRONT} :: 8443\n`);
    const sr = JSON.parse(state.files[SR_PATH]);
    expect(sr[FRONT]).toEqual(schedule);
    expect(sr[NEW_FRONT]).toEqual(schedule);
  });

  it("does the same for the hints", async () => {
    const state = makeApp(twoCards);
    await edit(state);
    const cards = JSON.parse(state.files[HINTS_PATH]).cards;
    expect(cards[FRONT].l1).toBe("A well-known number");
    expect(cards[NEW_FRONT].l1).toBe("A well-known number");
  });

  it("still moves the schedule and hints when the front was unique", async () => {
    const state = makeApp(`${FRONT} :: 443\n`);
    await edit(state);
    expect(srKeys(state)).toEqual(["Another card?", NEW_FRONT].sort());
    expect(hintKeys(state)).toEqual(["Another card?", NEW_FRONT].sort());
  });
});
