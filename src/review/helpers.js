"use strict";
const scanCache = require("./scan-cache");

function getLocalDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const advancedSrPattern = /<!--SR:!(\d{4}-\d{2}-\d{2}),(\d+),([\d.]+),([\d.]+),(\d)-->/;
const legacySrPattern = /<!--SR:!(\d{4}-\d{2}-\d{2}),(\d+),(\d+)-->/;
const anySrPattern = /<!--SR:![\d\-.,]+-->/;

function parseSrComment(comment) {
  let advancedMatch = comment.match(advancedSrPattern);
  if (advancedMatch) {
    return {
      due: advancedMatch[1],
      interval: parseInt(advancedMatch[2]),
      stability: parseFloat(advancedMatch[3]),
      difficulty: parseFloat(advancedMatch[4]),
      state: parseInt(advancedMatch[5]),
      repetitions: parseInt(advancedMatch[2]) <= 1 ? 1 : 2
    };
  }

  let legacyMatch = comment.match(legacySrPattern);
  if (!legacyMatch) return null;

  let interval = parseInt(legacyMatch[2]);
  let ease = parseInt(legacyMatch[3]);
  let stability = Math.max(0.5, Math.round(interval * 0.9 * 1e3) / 1e3);
  let difficulty = Math.round(Math.min(10, Math.max(1, 13 - ease / 30)) * 1e3) / 1e3;
  let state = interval >= 6 ? 2 : 1;

  return {
    due: legacyMatch[1],
    interval,
    stability,
    difficulty,
    state,
    repetitions: interval <= 1 ? 1 : interval <= 6 ? 2 : 3,
    _migratedFromSM2: true
  };
}

function getReviewStatus(srMeta) {
  if (!srMeta || srMeta.state === 0) return "unseen";
  let today = getLocalDateStr();
  if (srMeta.due <= today) return "due";
  if (srMeta.state === 1 || srMeta.state === 3) return "learning";
  return (srMeta.stability ?? srMeta.interval) >= 21 ? "mastered" : "learning";
}

function makeReviewCard(front, back) {
  return { front, back, emoji: "", hint_l1: "", hint_l2: "", hint_l3: "", srMeta: null, srComment: "", notePath: null };
}

// Parse Q:/A: cards from a fenced block — blank lines never terminate a card.
// Only the next Q: line or end-of-block ends the current card.
function parseFencedQA(text) {
  const lines = text.split("\n");
  const cards = [];
  let i = 0;
  while (i < lines.length) {
    const qaMatch = lines[i].match(/^\s*Q:\s*(.+)/i);
    if (!qaMatch) { i++; continue; }

    // Collect question lines until A:
    const frontLines = [qaMatch[1]];
    i++;
    // A new Q: ends the search: a Q: that never got an A: is dropped, not glued onto the next question.
    while (i < lines.length && !/^\s*A:\s*/i.test(lines[i]) && !/^\s*Q:\s*/i.test(lines[i])) {
      frontLines.push(lines[i]);
      i++;
    }
    while (frontLines.length > 0 && frontLines[frontLines.length - 1].trim() === "") frontLines.pop();

    const aMatch = i < lines.length ? lines[i].match(/^\s*A:\s*(.*)/i) : null;
    if (!aMatch) continue;

    // Collect answer lines until next Q: or end of block
    const backLines = [aMatch[1]];
    i++;
    while (i < lines.length && !/^\s*Q:\s*/i.test(lines[i])) {
      backLines.push(lines[i]);
      i++;
    }
    while (backLines.length > 0 && backLines[backLines.length - 1].trim() === "") backLines.pop();

    const front = frontLines.join("\n").trim();
    const back = backLines.join("\n").trim();
    if (front && back) {
      cards.push(makeReviewCard(front, back));
    }
  }
  return cards;
}

// Parse %%card%% blocks for long pasted answers. The two markers are bookends: inside them, only the
// closing %%card%% marker ends the answer; markdown separators like --- are content.
function parseCommentCardBlock(text) {
  const lines = text.split("\n");
  let qIndex = -1;
  let aIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    if (qIndex === -1 && /^\s*Q:\s*/i.test(lines[i])) {
      qIndex = i;
      continue;
    }
    if (qIndex !== -1 && /^\s*A:\s*/i.test(lines[i])) {
      aIndex = i;
      break;
    }
  }

  if (qIndex === -1 || aIndex === -1 || aIndex <= qIndex) return null;

  const qMatch = lines[qIndex].match(/^\s*Q:\s*(.*)/i);
  const aMatch = lines[aIndex].match(/^\s*A:\s*(.*)/i);
  const frontLines = [qMatch ? qMatch[1] : "", ...lines.slice(qIndex + 1, aIndex)];
  const backLines = [aMatch ? aMatch[1] : "", ...lines.slice(aIndex + 1)];

  while (frontLines.length > 0 && frontLines[frontLines.length - 1].trim() === "") frontLines.pop();
  while (backLines.length > 0 && backLines[backLines.length - 1].trim() === "") backLines.pop();

  const front = frontLines.join("\n").trim();
  const back = backLines.join("\n").trim();
  if (!front || !back) return null;
  return makeReviewCard(front, back);
}

// Match `%%card%%`, `%% card %%`, `%%CARD%%`, `%% Card %%` etc.
// Spaces around `card` are tolerated because Obsidian's Ctrl+/ comment toggle
// inserts `%% %%` and users often type `card` with the surrounding spaces left in.
const cardFencePattern = /^\s*%%\s*card\s*%%\s*$/i;

// True when `lines[fenceIdx]` is a `---` that opens a fenced Q:/A: block —
// i.e. the next non-blank line is a `Q:`. Both the loader (parseFlashcards)
// and the editor (collectQaCards) must agree on this so they extract the
// same card.back; keep them on this single helper to prevent drift.
function isFencedQaOpener(lines, fenceIdx) {
  let peek = fenceIdx + 1;
  while (peek < lines.length && lines[peek].trim() === "") peek++;
  return peek < lines.length && /^\s*Q:\s*/i.test(lines[peek]);
}

// Writers always emit this canonical no-space form so files normalize on the next save.
const CARD_FENCE = "%%card%%";

function parseFlashcards(markdown) {
  markdown = markdown.replace(/\r\n/g, "\n");
  let lines = markdown.split("\n");
  let cards = [];
  let inHtmlComment = false;

  for (let index = 0; index < lines.length; index++) {
    let line = lines[index];

    if (cardFencePattern.test(line)) {
      const blockLines = [];
      let j = index + 1;
      while (j < lines.length && !cardFencePattern.test(lines[j])) {
        blockLines.push(lines[j]);
        j++;
      }
      if (j >= lines.length) {
        // Never closed. Obsidian shows a lone `%%card%%` as a comment that closes itself, so the line is
        // skipped and what follows is read as ordinary text: stopping here hid every card after it.
        continue;
      }
      const card = parseCommentCardBlock(blockLines.join("\n"));
      if (card) cards.push(card);
      index = j;
      continue;
    }

    // --- fenced card block: --- \n Q: ... \n A: ... \n ---
    // Only triggers when the --- is followed (possibly after blank lines) by a Q: line.
    // Plain horizontal rules (--- not followed by Q:) are ignored.
    if (/^---\s*$/.test(line)) {
      if (!isFencedQaOpener(lines, index)) continue; // plain horizontal rule
      // Collect lines until closing ---
      const fencedLines = [];
      let j = index + 1;
      while (j < lines.length && !/^---\s*$/.test(lines[j])) {
        fencedLines.push(lines[j]);
        j++;
      }
      index = j; // skip past closing ---

      // Parse Q:/A: cards within the fenced block (no blank-line termination)
      const fencedText = fencedLines.join("\n");
      const fencedCards = parseFencedQA(fencedText);
      cards.push(...fencedCards);
      continue;
    }

    // Skip fenced code blocks (``` or ~~~) — match opening/closing pair
    const fenceMatch = /^[ \t]*(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      index++;
      while (index < lines.length && !lines[index].trimStart().startsWith(fence)) index++;
      continue;
    }

    // Skip HTML comments (but not <!--SR: scheduling comments)
    if (inHtmlComment) {
      if (line.includes("-->")) inHtmlComment = false;
      continue;
    }
    if (line.trimStart().startsWith("<!--") && !line.trimStart().startsWith("<!--SR:")) {
      if (!line.includes("-->")) inHtmlComment = true;
      continue;
    }

    // Q/A style: Q: question \n A: answer (multi-line question & answer supported)
    const qaMatch = line.match(/^\s*Q:\s*(.+)/i);
    if (qaMatch) {
      // Collect multi-line question: Q: line + any lines before A: (allow single blank lines)
      let frontLines = [qaMatch[1]];
      let aLineIdx = index + 1;
      let qBlankRun = 0;
      while (aLineIdx < lines.length) {
        if (/^\s*A:\s*/i.test(lines[aLineIdx])) break;
        if (/^\s*Q:\s*/i.test(lines[aLineIdx])) break; // a lone Q: is dropped, not glued onto the next question
        if (lines[aLineIdx].trim() === "") {
          qBlankRun++;
          if (qBlankRun >= 2) break; // two blank lines = card boundary
          aLineIdx++;
        } else {
          qBlankRun = 0;
          frontLines.push(lines[aLineIdx]);
          aLineIdx++;
        }
      }
      // Remove trailing blank captures
      while (frontLines.length > 0 && frontLines[frontLines.length - 1].trim() === "") frontLines.pop();
      const aMatch = aLineIdx < lines.length ? lines[aLineIdx].match(/^\s*A:\s*(.*)/i) : null;
      if (aMatch) {
        let backLines = [aMatch[1]];
        let j = aLineIdx + 1;
        let blankRun = 0;
        let inCodeBlock = false;
        let codeBlockFenceChar = "";
        let codeBlockFenceLen = 0;
        while (j < lines.length) {
          const codeFenceMatch = lines[j].match(/^[ \t]*(`{3,}|~{3,})/);
          if (codeFenceMatch) {
            const fenceChar = codeFenceMatch[1][0];
            const fenceLen = codeFenceMatch[1].length;
            if (!inCodeBlock) {
              inCodeBlock = true;
              codeBlockFenceChar = fenceChar;
              codeBlockFenceLen = fenceLen;
            } else if (fenceChar === codeBlockFenceChar && fenceLen >= codeBlockFenceLen) {
              inCodeBlock = false;
            }
            backLines.push(lines[j]);
            blankRun = 0;
            j++;
            continue;
          }
          if (inCodeBlock) {
            backLines.push(lines[j]);
            j++;
            continue;
          }
          if (/^\s*Q:\s*/i.test(lines[j])) break;
          if (/^---\s*$/.test(lines[j])) break; // fenced block boundary
          if (cardFencePattern.test(lines[j])) break; // a %%card%% block starts here
          if (/\{\{c\d+::/.test(lines[j])) break; // cloze card on next line — stop here
          if (lines[j].trim() === "") {
            blankRun++;
            if (blankRun >= 2) break; // two blank lines = card boundary
            backLines.push(lines[j]);
            j++;
          } else {
            blankRun = 0;
            backLines.push(lines[j]);
            j++;
          }
        }
        while (backLines.length > 0 && backLines[backLines.length - 1].trim() === "") backLines.pop();
        const back = backLines.join("\n").trim();
        if (back) {
          cards.push(makeReviewCard(frontLines.join("\n").trim(), back));
          index = j - 1;
          continue;
        }
      }
    }

    // Cloze deletion: {{c1::text}} or {{c1::text::hint}}
    if (/\{\{c\d+::/.test(line)) {
      const clozeRe = /\{\{c(\d+)::([^}:]*?)(?:::([^}]*?))?\}\}/g;
      const clozeMatches = [...line.matchAll(clozeRe)];
      const groups = [...new Set(clozeMatches.map(m => m[1]))];
      for (const group of groups) {
        const front = line.replace(clozeRe, (_, g, text, hint) => g === group ? (hint ? `[${hint}]` : "[...]") : text);
        const back = line.replace(clozeRe, (_, _g, text) => text);
        if (front.trim() && back.trim()) {
          cards.push(makeReviewCard(front.trim(), back.trim()));
        }
      }
      continue;
    }

    let separatorIndex = line.indexOf("::");
    if (separatorIndex < 1) continue;

    // Skip lines where :: is inside inline code
    const beforeSep = line.slice(0, separatorIndex);
    const backticksBefore = (beforeSep.match(/`/g) || []).length;
    if (backticksBefore % 2 !== 0) continue;

    // Skip lines that look like cloze (already handled above, guard against partial match)
    if (/\{\{c\d+::/.test(beforeSep)) continue;

    const stripMd = s => s.replace(/^[*_=]+|[*_=]+$/g, "").trim();
    const rawFront = beforeSep.trim();
    const rawBack = line.slice(separatorIndex + 2).trim();
    let front = stripMd(rawFront);
    let back = stripMd(rawBack);
    if (!front || !back) continue;

    cards.push({
      ...makeReviewCard(front, back),
      rawFront,
      rawBack
    });
  }

  return cards;
}

function srFileName(notePath) {
  // Use full path as key to avoid collision between same-name notes in different folders
  return notePath.replace(/\//g, "__").replace(/\.md$/i, "");
}

// Review schedules are written in the background (a rating moves straight on to the next card), so
// every read-modify-write of one sr/ file goes through a queue for that file: two quick ratings of
// cards in the same note cannot overwrite each other, and a read waits for the writes already queued
// for its file, so the Hub never shows a schedule older than the last rating.
const srQueue = new Map(); // sr/ path -> tail of that file's queue
// sr/ path -> how many writes have been queued for it. A read remembers what it gave only when no
// write was queued while it ran: that write caches what it wrote, and on a phone the file's stamp may
// not change, so a slower read would otherwise put the schedule from before the rating back.
const srWriteGen = new Map();
const srPathOf = (notePath) => `engram-review/sr/${srFileName(notePath)}.json`;

async function loadSrData(adapter, notePath) {
  const key = srPathOf(notePath);
  const pending = srQueue.get(key);
  if (pending) await pending;
  // Unchanged since the last read (or our own last write): no disk access (scan-cache.js).
  const stamp = scanCache.stampOf(key);
  const hit = scanCache.get("sr", key, stamp);
  if (hit !== undefined) return hit;
  const gen = srWriteGen.get(key) || 0;
  let data;
  try {
    data = await readSrData(adapter, notePath);
  } catch (err) {
    // The file is there but not usable right now: its cards show as having no schedule, and that is
    // not remembered, so the next scan reads the file again instead of keeping the empty answer.
    console.warn("review-deck: could not read the schedule file", err);
    return {};
  }
  if ((srWriteGen.get(key) || 0) === gen) scanCache.put("sr", key, stamp, data);
  return data;
}

/** Queues `mutate(data)` on a note's schedule file and writes what it returns; returning null or
 *  undefined leaves the file as it is. Resolves once written; rejects if the read or write failed.
 *  A schedule file that exists but cannot be read or understood is never replaced (see readSrData). */
function updateSrData(adapter, notePath, mutate) {
  const key = srPathOf(notePath);
  srWriteGen.set(key, (srWriteGen.get(key) || 0) + 1);
  const run = (srQueue.get(key) || Promise.resolve()).then(async () => {
    const next = mutate(await readSrData(adapter, notePath));
    if (next) {
      try {
        await saveSrData(adapter, notePath, next);
      } catch (err) {
        scanCache.drop("sr", key);
        throw err;
      }
      // What we just wrote is what the file holds, whether or not the index has seen the write yet.
      scanCache.put("sr", key, scanCache.stampOf(key), next);
    }
    return next;
  });
  const tail = run.then(() => {}, () => {});
  srQueue.set(key, tail);
  tail.then(() => { if (srQueue.get(key) === tail) srQueue.delete(key); });
  return run;
}

/** Resolves when every queued schedule write has finished (failed ones included). */
function srWritesSettled() {
  return Promise.all([...srQueue.values()]).then(() => {});
}

// Whether a file whose read just failed is there at all. A "no such file" error says it is not (the usual
// case for a note never reviewed, so it costs no second call); any other failure is checked with exists().
// When that cannot be found out, the file counts as there: it is then left alone rather than replaced.
const missingFileError = /ENOENT|no such file|does not exist|not found/i;
async function fileIsThere(adapter, path, failure) {
  if (failure && (failure.code === "ENOENT" || missingFileError.test(String(failure.message || failure)))) return false;
  if (typeof adapter.exists !== "function") return false;
  try { return !!(await adapter.exists(path)); } catch { return true; }
}

// The schedules are a table keyed by card front. It has no prototype, so a card whose front is the name of
// something every object has ("constructor", "__proto__") is looked up and written like any other front.
function parseSrFile(raw, path) {
  if (!String(raw).trim()) return Object.create(null); // a file cut to nothing holds no schedule to lose
  let data;
  try { data = JSON.parse(raw); } catch (err) { throw new Error(`schedule file is not valid JSON: ${path}`, { cause: err }); }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`schedule file is not a table of cards: ${path}`);
  return Object.assign(Object.create(null), data);
}

/** The schedule table of a note: {} when it has none yet. Throws when a schedule file exists but cannot be read
 *  or understood (locked or mid-sync, an I/O error, cut-off or damaged text): reading that as "empty" let the
 *  next rating write a file holding one card over everything the learner had in it. */
async function readSrData(adapter, notePath) {
  // read+catch instead of exists+read: halves the adapter round-trips, which matters on
  // mobile where every FS call is a native-bridge hop and this runs once per deck note.
  const newPath = `engram-review/sr/${srFileName(notePath)}.json`;
  let raw = null;
  let failure = null;
  try { raw = await adapter.read(newPath); } catch (err) { failure = err; }
  if (raw != null) {
    // New-path file exists: damaged text is an error, NOT "missing" — it must not fall through to
    // the legacy file, which could belong to a same-named note in another folder.
    return parseSrFile(raw, newPath);
  }
  if (await fileIsThere(adapter, newPath, failure)) throw new Error(`schedule file could not be read: ${newPath}`, { cause: failure });
  // Legacy fallback: old files were named by noteName only (before path-based fix)
  const legacyPath = `engram-review/sr/${notePath.split("/").pop().replace(/\.md$/i, "")}.json`;
  let legacyRaw = null;
  let legacyFailure = null;
  try { legacyRaw = await adapter.read(legacyPath); } catch (err) { legacyFailure = err; }
  if (legacyRaw != null) {
    // A legacy file that is only damaged is left where it is and the note starts a new schedule; one that
    // cannot be read right now must not be skipped, or the new file would hide it for good.
    try { return parseSrFile(legacyRaw, legacyPath); } catch { return Object.create(null); }
  }
  if (await fileIsThere(adapter, legacyPath, legacyFailure)) throw new Error(`schedule file could not be read: ${legacyPath}`, { cause: legacyFailure });
  return Object.create(null);
}

// Hints for the cards in one file. A note's hints are named like its sr/ file (full path), so two
// same-name notes in different folders no longer share one. An AI card file keeps its own name: the
// ai-cards folder is flat, so that name is already unique, and it equals the key of the note the
// cards were made from, which lets a note and its AI cards share one hints file.
const HINTS_DIR = "engram-review/hints";
const AI_CARDS_DIR = "engram-review/ai-cards";
function baseNoteName(notePath) {
  return notePath.split("/").pop().replace(/\.md$/i, "");
}
function hintsPath(notePath) {
  const key = notePath.startsWith(`${AI_CARDS_DIR}/`) ? baseNoteName(notePath) : srFileName(notePath);
  return `${HINTS_DIR}/${key}.json`;
}
// Names are compared the way Windows and macOS disks do (case and Unicode form ignored); the read itself
// still decides, so a case-sensitive disk is not fooled.
const nameKey = (path) => String(path).normalize("NFC").toLowerCase();
/** The hints files that exist, as a Set of name keys — one directory listing a scan shares across its notes, so a
 *  note with no hints file costs no read. Empty when the folder does not exist; null when it cannot be listed
 *  (callers then probe by reading). */
async function listHintFiles(adapter) {
  try {
    if (adapter.exists && !(await adapter.exists(HINTS_DIR))) return new Set();
    const listed = await adapter.list(HINTS_DIR);
    return new Set((listed.files || []).map((f) => nameKey(`${HINTS_DIR}/${String(f).split("/").pop()}`)));
  } catch { return null; }
}
/** { path, data } of the hints in use for a file, or null. Hints written before full-path names are read as a fallback.
 *  `known` (from listHintFiles) skips names that are not on disk. */
async function loadHints(adapter, notePath, known = null) {
  for (const path of [...new Set([hintsPath(notePath), `${HINTS_DIR}/${baseNoteName(notePath)}.json`])]) {
    if (known && !known.has(nameKey(path))) continue;
    const stamp = scanCache.stampOf(path);
    const hit = scanCache.get("hints", path, stamp);
    if (hit) return hit.corrupt ? null : { path, data: hit.data };
    let raw;
    try { raw = await adapter.read(path); } catch { continue; }
    // A file that exists but doesn't parse is corrupt, not missing: don't fall back to a file
    // that may belong to a same-name note elsewhere.
    try {
      const data = JSON.parse(raw);
      scanCache.put("hints", path, stamp, { data });
      return { path, data };
    } catch {
      scanCache.put("hints", path, stamp, { corrupt: true });
      return null;
    }
  }
  return null;
}
/** After the plugin writes a hints file itself, so the next scan reads it again. */
function forgetHints(path) { scanCache.drop("hints", path); }

// Run fn over items with at most `limit` in flight. Used by the hub-open scans so per-file
// I/O overlaps instead of paying one sequential round-trip per file on mobile.
// NOTE: a rejection from fn rejects the whole mapLimit call — wrap fn in try/catch if one
// bad item must not abort the scan (all current callers do).
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

// The folder is made once per adapter: on a phone each adapter call is a trip through the native bridge.
const srDirMade = new WeakSet();
async function saveSrData(adapter, notePath, srData) {
  const srPath = srPathOf(notePath);
  if (!srDirMade.has(adapter)) {
    await adapter.mkdir("engram-review/sr").catch(() => {});
    srDirMade.add(adapter);
  }
  try {
    await adapter.write(srPath, JSON.stringify(srData, null, 2));
  } catch (err) {
    // The folder may have been deleted since it was made: make it again and retry once.
    srDirMade.delete(adapter);
    await adapter.mkdir("engram-review/sr").catch(() => {});
    srDirMade.add(adapter);
    await adapter.write(srPath, JSON.stringify(srData, null, 2));
  }
}

// One rated card, counted into the achievement stats kept in data.json (`_stats`): the total, the
// per-day log and the day streak. Returns the stats object it was given, updated.
function recordReviewDay(stats, now = new Date()) {
  const st = stats || {};
  const today = getLocalDateStr(now);
  const dayBefore = new Date(now);
  dayBefore.setDate(dayBefore.getDate() - 1);
  const yesterday = getLocalDateStr(dayBefore);
  st.totalCardsReviewed = (st.totalCardsReviewed || 0) + 1;
  st.dailyReviewLog = st.dailyReviewLog || {};
  st.dailyReviewLog[today] = (st.dailyReviewLog[today] || 0) + 1;
  if (st.lastReviewDate === yesterday) st.currentStreak = (st.currentStreak || 1) + 1;
  else if (st.lastReviewDate !== today) st.currentStreak = 1;
  // Taken on every card, not only when a streak grows: the first day of a streak counts too.
  st.longestStreak = Math.max(st.longestStreak || 0, st.currentStreak || 0);
  st.lastReviewDate = today;
  return st;
}

// SR record written after a rating. FSRS state alone cannot answer "how many Again since
// date X" (the explainer skill's rewrite loop needs that), so keep a short per-review log.
const SR_LOG_MAX = 20;
function buildSrRecord(prev, result, rating, date = getLocalDateStr()) {
  const log = Array.isArray(prev && prev.log) ? prev.log : [];
  return {
    due: result.due, interval: result.interval, stability: result.stability,
    difficulty: result.difficulty, state: result.state, repetitions: result.repetitions,
    lastReview: date,
    log: [...log, { d: date, r: rating }].slice(-SR_LOG_MAX)
  };
}

function mergeSrIntoCards(cards, srData) {
  cards.forEach((card) => {
    // Only the card's own entry counts: a front like "constructor" must not find what every object inherits.
    const sr = Object.prototype.hasOwnProperty.call(srData, card.front) ? srData[card.front] : null;
    if (sr) card.srMeta = sr;
  });
}

/** The note whose schedule file holds this card's schedule: the card's own note, or for a card listed
 *  under `cards:` in a review-deck block (it has no note of its own) the note the block is in. */
function scheduleNoteOf(card) {
  return card.notePath || card.scheduleNote || null;
}

/** Gives the cards of a review-deck code block their schedules, as the Hub does for deck cards. Cards with no
 *  note of their own are marked with the note the block is in (`hostPath`), which is also where their
 *  ratings are written. A schedule that cannot be read leaves its cards new. */
async function attachBlockSchedules(adapter, cards, hostPath) {
  const byNote = new Map();
  for (const card of cards) {
    if (!card.notePath && hostPath) card.scheduleNote = hostPath;
    const note = scheduleNoteOf(card);
    if (!note) continue;
    if (!byNote.has(note)) byNote.set(note, []);
    byNote.get(note).push(card);
  }
  for (const [note, group] of byNote) mergeSrIntoCards(group, await loadSrData(adapter, note));
}

function parseReviewDeckBlock(markdown) {
  let config = { tag: null, source: null, cards: null, style: "ocean", title: "", columns: 4 };
  let lines = markdown.split("\n");
  let inCards = false;
  let currentCard = null;

  for (let line of lines) {
    let trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    if (trimmed.startsWith("tag:")) {
      config.tag = trimmed.slice(4).trim();
      inCards = false;
      continue;
    }
    if (trimmed.startsWith("source:")) {
      config.source = trimmed.slice(7).trim();
      inCards = false;
      continue;
    }
    if (trimmed.startsWith("style:")) {
      config.style = trimmed.slice(6).trim();
      inCards = false;
      continue;
    }
    if (trimmed.startsWith("title:")) {
      config.title = trimmed.slice(6).trim();
      inCards = false;
      continue;
    }
    if (trimmed.startsWith("columns:")) {
      config.columns = parseInt(trimmed.slice(8)) || 4;
      inCards = false;
      continue;
    }
    if (trimmed === "cards:") {
      config.cards = [];
      inCards = true;
      currentCard = null;
      continue;
    }

    if (!inCards) continue;

    if (trimmed.startsWith("- front:")) {
      currentCard = {
        front: trimmed.slice(8).trim(),
        back: "",
        emoji: "",
        hint_l1: "",
        hint_l2: "",
        hint_l3: "",
        srMeta: null,
        srComment: "",
        notePath: null
      };
      config.cards.push(currentCard);
      continue;
    }

    if (!currentCard) continue;
    if (trimmed.startsWith("back:")) currentCard.back = trimmed.slice(5).trim();
    if (trimmed.startsWith("emoji:")) currentCard.emoji = trimmed.slice(6).trim();
    if (trimmed.startsWith("hint_l1:")) currentCard.hint_l1 = trimmed.slice(8).trim();
    if (trimmed.startsWith("hint_l2:")) currentCard.hint_l2 = trimmed.slice(8).trim();
    if (trimmed.startsWith("hint_l3:")) currentCard.hint_l3 = trimmed.slice(8).trim();
  }

  return config;
}

function mergeReviewHints(cards, hintPayload) {
  if (!(hintPayload != null && hintPayload.cards)) return;
  let hintsDict = hintPayload.cards;
  if (Array.isArray(hintPayload.cards)) {
    hintsDict = {};
    hintPayload.cards.forEach((c) => { if (c.front) hintsDict[c.front] = c; });
  }
  cards.forEach((card) => {
    let hint = hintsDict[card.front];
    if (!hint) return;
    card.hint_l1 = hint.l1 || "";
    card.hint_l2 = hint.l2 || "";
    card.hint_l3 = hint.l3 || "";
  });
}

function matchFlashcardTagPrefix(tags, flashcardTags) {
  let prefixes = (flashcardTags || "")
    .split(/[\s,\n]+/)
    .map((tag) => tag.replace(/^#/, "").trim().toLowerCase())
    .filter(Boolean);
  if (prefixes.length === 0) return null;

  for (let tag of tags) {
    let normalizedTag = tag.replace(/^#/, "");
    let normalizedLower = normalizedTag.toLowerCase();
    for (let prefix of prefixes) {
      if (normalizedLower === prefix || normalizedLower.startsWith(prefix + "/")) {
        return normalizedTag;
      }
    }
  }

  return null;
}

// A deck's name is its tag path ("flashcards/open-source/repo-choice"): the last part is what it is called,
// the rest is where it sits. A one-part name has no path, so the folder of its note stands in.
function splitDeckName(name, notePath) {
  const parts = String(name || "").split("/");
  const leaf = parts.pop();
  let path = parts.join("/");
  if (!path) path = notePath && notePath.includes("/") ? notePath.slice(0, notePath.lastIndexOf("/")) : "";
  return { name: leaf, path };
}

module.exports = {
  splitDeckName,
  advancedSrPattern,
  legacySrPattern,
  anySrPattern,
  parseSrComment,
  getLocalDateStr,
  getReviewStatus,
  parseFlashcards,
  parseCommentCardBlock,
  cardFencePattern,
  CARD_FENCE,
  isFencedQaOpener,
  parseReviewDeckBlock,
  mergeReviewHints,
  matchFlashcardTagPrefix,
  srFileName,
  HINTS_DIR,
  AI_CARDS_DIR,
  hintsPath,
  loadHints,
  listHintFiles,
  nameKey,
  buildSrRecord,
  recordReviewDay,
  loadSrData,
  saveSrData,
  updateSrData,
  srWritesSettled,
  forgetHints,
  mergeSrIntoCards,
  scheduleNoteOf,
  attachBlockSchedules,
  mapLimit
};
