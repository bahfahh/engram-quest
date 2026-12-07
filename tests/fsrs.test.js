import { describe, it, expect, vi, afterEach } from "vitest";
import { W, computeFsrs, initStability, initDifficulty, retrievability, intervalFromRetention, normalizeFsrsCard } from "../src/fsrs/index.js";

const SETTINGS = { requestedRetention: 0.9, maxInterval: 36500 };

// ── output shape ─────────────────────────────────────────────────────────────
describe("computeFsrs output shape", () => {
  it("returns all required fields for a new card", () => {
    const r = computeFsrs(3, null, SETTINGS);
    expect(r).toHaveProperty("due");
    expect(r).toHaveProperty("interval");
    expect(r).toHaveProperty("stability");
    expect(r).toHaveProperty("difficulty");
    expect(r).toHaveProperty("state");
    expect(r).toHaveProperty("repetitions");
  });

  it("due is a YYYY-MM-DD string", () => {
    const r = computeFsrs(3, null, SETTINGS);
    expect(r.due).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("interval >= 1", () => {
    for (const rating of [1, 2, 3, 4]) {
      expect(computeFsrs(rating, null, SETTINGS).interval).toBeGreaterThanOrEqual(1);
    }
  });

  it("stability > 0", () => {
    for (const rating of [1, 2, 3, 4]) {
      expect(computeFsrs(rating, null, SETTINGS).stability).toBeGreaterThan(0);
    }
  });

  it("difficulty in [1, 10]", () => {
    for (const rating of [1, 2, 3, 4]) {
      const d = computeFsrs(rating, null, SETTINGS).difficulty;
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(10);
    }
  });
});

// ── new card (state 0) ────────────────────────────────────────────────────────
describe("new card ratings", () => {
  it("rating 4 (Easy) gives interval > 1", () => {
    expect(computeFsrs(4, null, SETTINGS).interval).toBeGreaterThan(1);
  });

  it("rating 1 (Again) gives interval = 1", () => {
    expect(computeFsrs(1, null, SETTINGS).interval).toBe(1);
  });

  it("state becomes 2 (Review) after first rating", () => {
    for (const rating of [1, 2, 3, 4]) {
      expect(computeFsrs(rating, null, SETTINGS).state).toBe(2);
    }
  });

  it("repetitions increments to 1", () => {
    expect(computeFsrs(3, null, SETTINGS).repetitions).toBe(1);
  });
});

// ── review card (state 2) ─────────────────────────────────────────────────────
describe("review card state transitions", () => {
  const reviewCard = { state: 2, stability: 10, difficulty: 5, interval: 10, repetitions: 3, elapsedDays: 10 };

  it("rating 1 (Again) moves to state 3 (Relearning)", () => {
    expect(computeFsrs(1, reviewCard, SETTINGS).state).toBe(3);
  });

  it("rating 2/3/4 stays in state 2 (Review)", () => {
    for (const rating of [2, 3, 4]) {
      expect(computeFsrs(rating, reviewCard, SETTINGS).state).toBe(2);
    }
  });

  it("Easy (4) gives longer interval than Good (3)", () => {
    const good = computeFsrs(3, reviewCard, SETTINGS).interval;
    const easy = computeFsrs(4, reviewCard, SETTINGS).interval;
    expect(easy).toBeGreaterThanOrEqual(good);
  });

  it("Again (1) resets interval to 1", () => {
    expect(computeFsrs(1, reviewCard, SETTINGS).interval).toBe(1);
  });
});

// ── relearning card (state 3): a card whose last rating was Again ─────────────
// The first review after a lapse is an ordinary review: a correct answer grows the stability, only Again
// is a new lapse. It used to apply the forgetting formula whatever the rating (stability 1.2 became 0.525
// even for Easy), so the answer the learner gave made no difference.
describe("relearning card (state 3)", () => {
  const lapsed = { state: 3, stability: 1.2, difficulty: 7, interval: 1, repetitions: 5 };
  const rate = (rating, card = lapsed) => computeFsrs(rating, card, SETTINGS);

  it("a correct answer does not lower the stability the lapse left", () => {
    for (const rating of [2, 3, 4]) {
      expect(rate(rating).stability).toBeGreaterThan(lapsed.stability);
    }
  });

  it("the rating decides the outcome: Again < Hard < Good < Easy", () => {
    const stabilities = [1, 2, 3, 4].map((rating) => rate(rating).stability);
    expect([...stabilities].sort((a, b) => a - b)).toEqual(stabilities);
    expect(new Set(stabilities).size).toBe(4);
  });

  it("Easy is scheduled further out than Good, and Good no sooner than Hard", () => {
    const [, hard, good, easy] = [1, 2, 3, 4].map((rating) => rate(rating).interval);
    expect(easy).toBeGreaterThan(good);
    expect(good).toBeGreaterThanOrEqual(hard);
  });

  it("a correct answer returns the card to review (2); Again is a new lapse and keeps it relearning (3)", () => {
    expect(rate(1).state).toBe(3);
    for (const rating of [2, 3, 4]) expect(rate(rating).state).toBe(2);
  });

  it("Again gives a one-day interval, like a lapse from review", () => {
    expect(rate(1).interval).toBe(1);
  });

  it("is scheduled the way a review card with the same numbers is", () => {
    for (const rating of [1, 2, 3, 4]) {
      const { due, ...relearning } = rate(rating);
      const { due: _due, ...review } = rate(rating, { ...lapsed, state: 2 });
      expect(relearning).toEqual({ ...review, state: rating === 1 ? 3 : 2 });
    }
  });
});

// ── maxInterval cap ───────────────────────────────────────────────────────────
describe("maxInterval cap", () => {
  it("interval never exceeds maxInterval", () => {
    const highStability = { state: 2, stability: 9999, difficulty: 1, interval: 9999, repetitions: 100, elapsedDays: 9999 };
    const r = computeFsrs(4, highStability, { requestedRetention: 0.9, maxInterval: 365 });
    expect(r.interval).toBeLessThanOrEqual(365);
  });
});

// ── normalizeFsrsCard ─────────────────────────────────────────────────────────
describe("normalizeFsrsCard", () => {
  it("returns default new card for null input", () => {
    const c = normalizeFsrsCard(null);
    expect(c.state).toBe(0);
    expect(c.stability).toBe(1);
  });

  it("a card with no dates counts its scheduled interval as the days elapsed", () => {
    const c = normalizeFsrsCard({ state: 2, stability: 5, difficulty: 5, interval: 7, repetitions: 2 });
    expect(c.elapsedDays).toBe(7);
  });

  it("a reviewed record without a stability takes it from its interval", () => {
    const c = normalizeFsrsCard({ state: 2, interval: 3, repetitions: 4 });
    expect(c.state).toBe(2);
    expect(c.stability).toBeCloseTo(2.7, 5);
  });

  it("a record with a state but neither stability nor interval is a new card that keeps its count", () => {
    const c = normalizeFsrsCard({ state: 2, repetitions: 4 });
    expect(c.state).toBe(0);
    expect(c.repetitions).toBe(4);
  });

  it("a difficulty outside 1-10 is brought back into range", () => {
    expect(normalizeFsrsCard({ state: 2, stability: 5, difficulty: 14, interval: 7 }).difficulty).toBe(10);
  });

  // Elapsed days are counted from the last review, not taken from the scheduled interval.
  const base = { state: 2, stability: 5, difficulty: 5, interval: 7, repetitions: 2 };
  it("counts from lastReview", () => {
    expect(normalizeFsrsCard({ ...base, due: "2026-12-10", lastReview: "2026-12-03" }, "2026-12-05").elapsedDays).toBe(2);
    expect(normalizeFsrsCard({ ...base, due: "2026-12-10", lastReview: "2026-12-03" }, "2026-12-20").elapsedDays).toBe(17);
  });

  it("a card rated before lastReview existed is counted from its review log", () => {
    const card = { ...base, due: "2026-12-10", log: [{ d: "2026-11-20", r: 3 }, { d: "2026-12-01", r: 3 }] };
    expect(normalizeFsrsCard(card, "2026-12-05").elapsedDays).toBe(4);
  });

  it("with no log either, it is counted from due minus interval", () => {
    expect(normalizeFsrsCard({ ...base, due: "2026-12-10" }, "2026-12-05").elapsedDays).toBe(2);
    expect(normalizeFsrsCard({ ...base, due: "2026-03-03", interval: 7 }, "2026-03-01").elapsedDays).toBe(5);
  });

  it("never goes below zero", () => {
    expect(normalizeFsrsCard({ ...base, lastReview: "2026-12-09" }, "2026-12-05").elapsedDays).toBe(0);
    expect(normalizeFsrsCard({ ...base, interval: -2 }, "2026-12-05").elapsedDays).toBe(0);
  });

  it("lastReview wins over the log; an unreadable lastReview falls back to the log", () => {
    const log = [{ d: "2026-12-01", r: 3 }];
    expect(normalizeFsrsCard({ ...base, lastReview: "2026-12-04", log }, "2026-12-05").elapsedDays).toBe(1);
    expect(normalizeFsrsCard({ ...base, lastReview: "2026-12-04T10:00:00.000Z", log }, "2026-12-05").elapsedDays).toBe(4);
  });
});

// ── helper functions ──────────────────────────────────────────────────────────
describe("helpers", () => {
  it("retrievability decreases as time increases", () => {
    const r10 = retrievability(10, 10);
    const r20 = retrievability(20, 10);
    expect(r10).toBeGreaterThan(r20);
  });

  it("intervalFromRetention returns integer >= 1", () => {
    const i = intervalFromRetention(10, 0.9);
    expect(Number.isInteger(i)).toBe(true);
    expect(i).toBeGreaterThanOrEqual(1);
  });

  it("initStability rating 4 > rating 1", () => {
    expect(initStability(4)).toBeGreaterThan(initStability(1));
  });

  it("initDifficulty rating 1 > rating 4", () => {
    expect(initDifficulty(1)).toBeGreaterThan(initDifficulty(4));
  });
});

// ── FSRS-5 reference values ───────────────────────────────────────────────────
// Produced by the official implementation, ts-fsrs 4.7.1 ("FSRS-5.0"), default weights, retention 0.9:
//   new FSRSAlgorithm({ enable_short_term: true }).next_state(memory, t, g), chained, then
//   next_interval(stability) for ivl. t = days since the previous review, g = rating.
// The plugin rounds stability and difficulty to three decimals at each step, hence the tolerance.
const REFERENCE = {
  // ordinary reviews, a lapse, and the reviews after it
  steady: [{t:0,g:3,s:3.173,d:5.2824,ivl:3},{t:3,g:3,s:10.7389,d:5.273,ivl:11},{t:8,g:3,s:28.5786,d:5.2635,ivl:29},{t:20,g:1,s:3.292,d:6.7842,ivl:3},{t:1,g:3,s:5.2738,d:6.7679,ivl:5},{t:3,g:4,s:21.6635,d:6.2295,ivl:22}],
  // a second and third review on the same day (t = 0)
  sameDay: [{t:0,g:1,s:0.4026,d:7.1949,ivl:1},{t:1,g:2,s:0.8337,d:7.6297,ivl:1},{t:2,g:3,s:3.8806,d:7.6095,ivl:4},{t:0,g:3,s:5.4631,d:7.5893,ivl:5},{t:0,g:1,s:2.7371,d:8.348,ivl:3},{t:1,g:3,s:4.0029,d:8.3244,ivl:4}],
  // reviewed 11 days early, then 29 days late
  earlyLate: [{t:0,g:4,s:15.6911,d:3.2245,ivl:16},{t:5,g:3,s:30.8377,d:3.2245,ivl:31},{t:60,g:2,s:63.8646,d:4.3189,ivl:64},{t:30,g:1,s:4.5209,d:6.1491,ivl:5},{t:0,g:4,s:10.6682,d:5.5136,ivl:11}],
  // a lapse after a long gap, then Again a second time
  lapses: [{t:0,g:2,s:1.1839,d:6.4883,ivl:1},{t:2,g:2,s:2.1482,d:7.0405,ivl:2},{t:4,g:4,s:22.1913,d:6.5449,ivl:22},{t:100,g:1,s:4.8181,d:7.6458,ivl:5},{t:1,g:1,s:1.1192,d:8.386,ivl:1},{t:1,g:3,s:2.4316,d:8.3622,ivl:2}],
};

describe("FSRS-5 reference values (ts-fsrs 4.7.1)", () => {
  afterEach(() => vi.useRealTimers());

  it("has the 19 default weights", () => {
    expect(W).toEqual([0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621]);
  });

  for (const [name, steps] of Object.entries(REFERENCE)) {
    it(`${name}: stability, difficulty and interval match after every rating`, () => {
      vi.useFakeTimers();
      const day = new Date(2026, 0, 10, 9);
      let card = null;
      for (const step of steps) {
        day.setDate(day.getDate() + step.t);
        vi.setSystemTime(day);
        // What is stored is the record without the fields a pre-lastReview card lacks: both must agree.
        const { lastReview, ...legacy } = card || {};
        const result = computeFsrs(step.g, card, SETTINGS);
        if (card && step.t > 0) expect(computeFsrs(step.g, legacy, SETTINGS)).toEqual(result);
        expect(Math.abs(result.stability - step.s)).toBeLessThan(0.01);
        expect(Math.abs(result.difficulty - step.d)).toBeLessThan(0.005);
        if (step.g === 1) expect(result.interval).toBe(1);
        else if (step.ivl >= 4) expect(result.interval).toBe(step.ivl);
        else expect(result.interval).toBeGreaterThanOrEqual(step.ivl);
        card = result;
      }
    });
  }
});

describe("scheduling in whole days", () => {
  it("a new card: Again 1 day, then Hard < Good < Easy from the initial stability", () => {
    expect([1, 2, 3, 4].map((rating) => computeFsrs(rating, null, SETTINGS).interval)).toEqual([1, 2, 3, 16]);
  });

  it("a new card follows the target retention", () => {
    const lower = computeFsrs(3, null, { ...SETTINGS, requestedRetention: 0.8 }).interval;
    expect(lower).toBeGreaterThan(computeFsrs(3, null, SETTINGS).interval);
  });

  it("Hard < Good < Easy for a reviewed card, whatever its numbers", () => {
    for (const stability of [0.05, 0.5, 3, 40]) {
      const card = { state: 2, stability, difficulty: 9.5, interval: 1, repetitions: 4 };
      const [hard, good, easy] = [2, 3, 4].map((rating) => computeFsrs(rating, card, SETTINGS).interval);
      expect(hard).toBeLessThan(good);
      expect(good).toBeLessThan(easy);
    }
  });

  // Forgetting an easy, barely learned card long after it was due: the forgetting formula alone gives
  // 1.334, more than the 0.3 it had. ts-fsrs 4.7.1 gives 0.2131 = S / e^(w17 * w18).
  it("a lapse never leaves the card more stable than it was", () => {
    const card = { state: 2, stability: 0.3, difficulty: 1, interval: 400, repetitions: 4 };
    expect(computeFsrs(1, card, SETTINGS).stability).toBe(0.213);
    expect(0.3 / Math.exp(W[17] * W[18])).toBeCloseTo(0.2131, 4);
  });

  it("stability stays within 0.01 and 36500 days", () => {
    const huge = { state: 2, stability: 1e7, difficulty: 1, interval: 10, repetitions: 9 };
    expect(computeFsrs(4, huge, SETTINGS).stability).toBe(36500);
    const tiny = { state: 2, stability: 0.011, difficulty: 10, interval: 0, repetitions: 9, lastReview: computeFsrs(3, null, SETTINGS).lastReview };
    expect(computeFsrs(1, tiny, SETTINGS).stability).toBe(0.01);
  });

  it("just after midnight, lastReview and due are local dates", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 8, 0, 30));
    const result = computeFsrs(3, null, SETTINGS);
    vi.useRealTimers();
    expect(result.lastReview).toBe("2026-03-08");
    expect(result.due).toBe("2026-03-11");
  });

  it("returns the day of the review as lastReview", () => {
    expect(computeFsrs(3, null, SETTINGS).lastReview).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("a card migrated from SM-2 while still learning (state 1) keeps its stability", () => {
    const card = { state: 1, stability: 2.7, difficulty: 6, interval: 3, repetitions: 2, _migratedFromSM2: true };
    // Restarting it as a new card would give the initial stability, 3.173.
    expect(computeFsrs(3, card, SETTINGS).stability).toBe(9.334);
  });
});
