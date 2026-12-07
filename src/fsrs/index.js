"use strict";

function getLocalDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// FSRS-5 default weights (open-spaced-repetition, ts-fsrs 4.7.1). tests/fsrs.test.js holds values that
// implementation produced; the formulas below are checked against them.
const W = [.40255,1.18385,3.173,15.69105,7.1949,.5345,1.4604,.0046,1.54575,.1192,1.01925,1.9395,.11,.29605,2.2698,.2315,2.9898,.51655,.6621];

const DECAY  = -.5;
const FACTOR = 19 / 81;
const S_MIN  = .01;
const S_MAX  = 36500;

function clampStability(s) {
  return Math.min(S_MAX, Math.max(S_MIN, s));
}

/** Retrievability after `t` days with stability `s` */
function retrievability(t, s) {
  return Math.pow(1 + FACTOR * t / s, DECAY);
}

/** Interval (days) that achieves target retention `r` given stability `s` */
function intervalFromRetention(s, r) {
  const t = s / FACTOR * (Math.pow(r, 1 / DECAY) - 1);
  return Math.max(1, Math.round(t));
}

/** Initial stability for rating 1-4 */
function initStability(rating) {
  return Math.max(.1, W[rating - 1]);
}

/** Initial difficulty for rating 1-4 */
function initDifficulty(rating) {
  return Math.min(10, Math.max(1, W[4] - Math.exp(W[5] * (rating - 1)) + 1));
}

/** Clamp difficulty to [1, 10] */
function clampDifficulty(d) {
  return Math.min(10, Math.max(1, d));
}

/** Next difficulty after a review: the change shrinks as difficulty nears 10, then reverts toward D0(Easy) */
function nextDifficulty(d, rating) {
  const damped = d - W[6] * (rating - 3) * (10 - d) / 9;
  return clampDifficulty(W[7] * initDifficulty(4) + (1 - W[7]) * damped);
}

/** Next stability after a successful review */
function nextStabilityReview(d, s, r, rating) {
  const hard = rating === 2 ? W[15] : 1;
  const easy = rating === 4 ? W[16] : 1;
  return s * (Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
}

/** Next stability after a lapse (rating = 1) */
function nextStabilityForgot(d, s, r) {
  return W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
}

/** Next stability when the card is reviewed again on the day of its last review */
function nextStabilityShortTerm(s, rating) {
  return s * Math.exp(W[17] * (rating - 3 + W[18]));
}

function dayNumber(dateStr) {
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  return Number.isNaN(ms) ? null : Math.round(ms / 864e5);
}

/**
 * Days since the card was last reviewed. Cards rated before `lastReview` existed are read from the
 * last entry of their review log, then from `due - interval`; with neither, the scheduled interval.
 */
function elapsedDaysOf(card, today) {
  const log = Array.isArray(card.log) ? card.log[card.log.length - 1] : null;
  const now = dayNumber(today);
  const last = dayNumber(card.lastReview) ?? dayNumber(log && log.d);
  if (last !== null) return Math.max(0, now - last);
  const due = dayNumber(card.due);
  if (due !== null && card.interval >= 0) return Math.max(0, now - (due - card.interval));
  return Math.max(0, Number(card.interval) || 0);
}

/**
 * Normalize a raw card record into a consistent FSRS card shape.
 * A reviewed record without a stability takes it from its interval, as a legacy SR comment does;
 * a record with neither (or none, or state 0) is a new card.
 */
function normalizeFsrsCard(card, today = getLocalDateStr()) {
  const stability = card?.stability > 0 ? card.stability : card?.interval > 0 ? card.interval * .9 : 0;
  if (!card || !card.state || !stability) {
    return { state: 0, stability: 1, difficulty: 5, interval: 0, repetitions: card?.repetitions || 0, elapsedDays: 0 };
  }
  return { ...card, stability, difficulty: clampDifficulty(card.difficulty || 5), elapsedDays: elapsedDaysOf(card, today) };
}

/** Stability and difficulty after rating a card that has been reviewed before */
function nextMemory(c, rating) {
  const difficulty = nextDifficulty(c.difficulty, rating);
  if (c.elapsedDays === 0) return { difficulty, stability: clampStability(nextStabilityShortTerm(c.stability, rating)) };
  const r = retrievability(c.elapsedDays, c.stability);
  if (rating === 1) {
    // A lapse never leaves the card more stable than it was.
    const cap = c.stability / Math.exp(W[17] * W[18]);
    return { difficulty, stability: Math.max(S_MIN, Math.min(cap, nextStabilityForgot(c.difficulty, c.stability, r))) };
  }
  return { difficulty, stability: clampStability(nextStabilityReview(c.difficulty, c.stability, r, rating)) };
}

/**
 * Compute the next FSRS card state after a review.
 *
 * Memory (stability, difficulty) follows FSRS-5. Scheduling is in whole days, as FSRS's scheduler
 * without learning steps: every interval comes from the stability and the target retention, and
 * Hard < Good < Easy always holds. Again comes back the next day (state 3) instead of after the
 * interval its new stability would give.
 *
 * @param {1|2|3|4} rating  - Again=1, Hard=2, Good=3, Easy=4
 * @param {object|null} card - current card state (null = new card)
 * @param {object} settings  - { requestedRetention?, maxInterval? }
 * @returns {{ due, interval, stability, difficulty, state, repetitions, lastReview }}
 */
function computeFsrs(rating, card, settings) {
  const retention   = settings?.requestedRetention ?? .9;
  const maxInterval = settings?.maxInterval ?? 36500;
  const now   = new Date();
  const today = getLocalDateStr(now);
  const c     = normalizeFsrsCard(card, today);
  const isNew = c.state === 0;

  const memory = (g) => isNew ? { stability: initStability(g), difficulty: initDifficulty(g) } : nextMemory(c, g);
  const days   = (g) => intervalFromRetention(memory(g).stability, retention);

  let interval = 1;
  if (rating > 1) {
    interval = Math.max(days(2), 2);
    if (rating > 2) interval = Math.max(days(3), interval + 1);
    if (rating > 3) interval = Math.max(days(4), interval + 1);
  }
  interval = Math.max(1, Math.min(interval, maxInterval));

  const { stability, difficulty } = memory(rating);
  const due = new Date(now);
  due.setDate(due.getDate() + interval);

  return {
    due: getLocalDateStr(due),
    interval,
    stability: Math.round(stability * 1000) / 1000,
    difficulty: Math.round(difficulty * 1000) / 1000,
    state: rating === 1 && !isNew ? 3 : 2,
    repetitions: (c.repetitions || 0) + 1,
    lastReview: today
  };
}

module.exports = { W, DECAY, FACTOR, getLocalDateStr, retrievability, intervalFromRetention, initStability, initDifficulty, clampDifficulty, nextDifficulty, nextStabilityReview, nextStabilityForgot, nextStabilityShortTerm, normalizeFsrsCard, computeFsrs };
