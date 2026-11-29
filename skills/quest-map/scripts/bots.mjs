#!/usr/bin/env node
/* Validate mission data (references/mission-schema.md) and play it with scripted players.
     node scripts/bots.mjs <mission.json> [...]             one report per file; exit 1 on any error
     node scripts/bots.mjs --arrange <mission.json> [...]   reorder the options of a mission whose answers a position gives away (rewrites the file)
     node scripts/bots.mjs --path best <mission.json>       print the best play's decisions as JSON
     node scripts/bots.mjs --steps best <mission.json>      print that bot's decision for every step, by id */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Scoring is assets/quest-score.js, the file the player inlines into every page. Evaluating that text here
// means the bots can only ever score what a learner's page scores.
const QS = new Function(fs.readFileSync(fileURLToPath(new URL("../assets/quest-score.js", import.meta.url)), "utf8") + "\nreturn QS;")();
const { grade, nextOf, partPoints, percent, weightOf } = QS;
export { grade, nextOf, partPoints, percent, weightOf };

const LEVELS = ["good", "ok", "wrong"];
const BOT_MAX = 50, RANDOM_MAX = 40, RUNS = 3000;

const itemsOf = (m) => !m ? 0 : m.kind === "doc" ? (m.lines || []).length : m.kind === "table" ? (m.rows || []).length
  : m.kind === "sheet" ? (m.fields || []).length : m.kind === "chart" ? (m.bars || []).length : 0;
const ACCENTS = ["c-green", "c-amber", "c-rose", "c-cyan", "c-violet", "c-blue", "c-teal", "c-lime", "c-orange", "c-fuchsia", "c-slate"];
const TONES = ["good", "warn", "bad"];
// ids a diagram can light: chain nodes, "<id>>" for a node's side exit, map branches
const litIds = (x) => new Set(x.layout === "chain" ? (x.nodes || []).flatMap((n) => (n.exit ? [n.id, n.id + ">"] : [n.id]))
  : x.layout === "map" ? (x.branches || []).map((b) => b.id) : []);
const gradedFields = (a) => (a.fields || []).filter((f) => f.options);
const eachField = (a, pick) => Object.fromEntries(gradedFields(a).map((f) => [f.id, pick(f.options).value]));
const eachItem = (a, pick) => Object.fromEntries(a.items.map((it) => [it.id, pick(a.labels).id]));
const byPos = (k) => (arr) => arr[Math.min(k, arr.length - 1)];
const onGrid = (x, a) => Math.abs((x - a.min) / a.step - Math.round((x - a.min) / a.step)) < 1e-6;

// ---------- validation ----------
function validate(m) {
  const E = [], W = [];
  const req = (v, where) => { if (typeof v !== "string" || !v.trim()) E.push(`${where}: missing text`); };
  ["lang", "title", "role", "situation", "goal"].forEach((k) => req(m[k], k));
  if (m.accent && !ACCENTS.includes(m.accent)) E.push(`accent ${m.accent} is not one of ${ACCENTS.join(" ")}`);
  if (m.words != null && (typeof m.words !== "object" || Array.isArray(m.words) || Object.values(m.words).some((v) => typeof v !== "string"))) E.push("words: an object whose values are all text");
  if (!m.close) E.push("close: missing");
  else { req(m.close.lead, "close.lead"); ["high", "mid", "low"].forEach((k) => req(m.close.titles && m.close.titles[k], `close.titles.${k}`)); }
  const mats = m.material || {};
  for (const [id, x] of Object.entries(mats)) {
    const at = `material ${id}`;
    req(x.title, `${at}.title`);
    if (!["doc", "table", "sheet", "chart", "note", "diagram"].includes(x.kind)) { E.push(`${at}: unknown kind ${x.kind}`); continue; }
    if (x.kind === "doc") (x.lines || []).forEach((l, i) => { if (typeof l !== "string") E.push(`${at} line ${i + 1}: not text`); else if (l.length > 80) W.push(`${at} line ${i + 1}: ${l.length} chars, long at phone width`); });
    if (x.kind === "table") {
      if (!Array.isArray(x.columns) || !Array.isArray(x.rows)) E.push(`${at}: table needs columns and rows`);
      else {
        if (x.rows.some((r) => r.length !== x.columns.length)) E.push(`${at}: a row does not have one cell per column`);
        if (x.columns.length > 4) W.push(`${at}: ${x.columns.length} columns is hard to read on a phone`);
      }
    }
    if (x.kind === "sheet" && !(x.fields || []).every((f) => typeof f.label === "string" && f.value != null)) E.push(`${at}: every field needs label and value`);
    if (x.kind === "chart" && !(x.bars || []).length) E.push(`${at}: chart needs bars`);
    if (x.kind === "chart" && (x.bars || []).some((b) => typeof b.value !== "number" || b.value < 0)) E.push(`${at}: bar values must be numbers ≥ 0`);
    if (x.kind === "note") req(x.text, `${at}.text`);
    if (x.kind === "diagram") {
      const seen = new Set();
      const label = (t, w) => { req(t, w); if (typeof t === "string" && t.length > 24) W.push(`${w}: ${t.length} chars; a diagram holds labels, the reason holds the explanation`); };
      const id = (o, w) => { if (!o.id || seen.has(o.id)) E.push(`${w}: needs a unique id`); seen.add(o.id); };
      if (x.layout === "chain") {
        if (!(x.nodes || []).length) E.push(`${at}: chain needs nodes`);
        (x.nodes || []).forEach((n, i) => {
          const w = `${at}.nodes[${i}]`;
          id(n, w); label(n.text, `${w}.text`);
          if (n.sub != null && typeof n.sub !== "string") E.push(`${w}.sub: not text`);
          if (n.share != null && !(typeof n.share === "number" && n.share >= 0 && n.share <= 1)) E.push(`${w}.share: a number from 0 to 1`);
          if (n.exit) { label(n.exit.text, `${w}.exit.text`); if (n.exit.tone && !TONES.includes(n.exit.tone)) E.push(`${w}.exit.tone: good, warn or bad`); }
        });
      } else if (x.layout === "map") {
        label(x.center, `${at}.center`);
        if (!(x.branches || []).length) E.push(`${at}: map needs branches`);
        (x.branches || []).forEach((b, i) => {
          const w = `${at}.branches[${i}]`;
          id(b, w); label(b.text, `${w}.text`);
          (b.leaves || []).forEach((t, j) => { if (typeof t !== "string" || !t.trim()) E.push(`${w}.leaves[${j}]: missing text`); else if (t.length > 40) W.push(`${w}.leaves[${j}]: ${t.length} chars`); });
        });
      } else E.push(`${at}: layout must be chain or map`);
      const ok = litIds(x);
      (x.lit || []).forEach((k) => { if (!ok.has(k)) E.push(`${at}.lit: unknown id ${k}`); });
    }
  }
  if (!Array.isArray(m.steps) || !m.steps.length) { E.push("steps: none"); return { E, W }; }
  if (m.steps.length < 3) W.push("fewer than 3 judgments: practice and the bots both get thin");
  const ids = new Set();
  for (const s of m.steps) {
    const at = `step ${s.id}`;
    if (!s.id) E.push("a step has no id");
    if (ids.has(s.id)) E.push(`${at}: duplicate id`);
    ids.add(s.id);
    req(s.skill, `${at}.skill`); req(s.prompt, `${at}.prompt`);
    if (s.weight != null && !(typeof s.weight === "number" && Number.isFinite(s.weight) && s.weight > 0)) E.push(`${at}.weight: must be a number above 0`);
    if (s.rule != null) { req(s.rule, `${at}.rule`); if (typeof s.rule === "string" && s.rule.length > 30) W.push(`${at}.rule: ${s.rule.length} chars; the recap map shows it as one line`); }
    (s.show || []).forEach((r) => { if (!mats[r]) E.push(`${at}: show names unknown material ${r}`); });
    const a = s.action || {};
    const outcome = (o, w) => {
      if (!o) { E.push(`${w}: missing`); return; }
      req(o.consequence, `${w}.consequence`); req(o.reason, `${w}.reason`);
      if (o.after && !mats[o.after]) E.push(`${w}.after: unknown material ${o.after}`);
      if (o.lit) {
        const d = mats[o.after];
        if (!d || d.kind !== "diagram") E.push(`${w}.lit: after must name a diagram`);
        else { const ok = litIds(d); o.lit.forEach((k) => { if (!ok.has(k)) E.push(`${w}.lit: unknown id ${k}`); }); }
      }
      if (typeof o.consequence === "string" && o.consequence.length > 70) W.push(`${w}.consequence: ${o.consequence.length} chars, more than one short sentence`);
      if (typeof o.reason === "string" && o.reason.length > 110) W.push(`${w}.reason: ${o.reason.length} chars; let a diagram carry the mechanism`);
    };
    const result = () => LEVELS.forEach((l) => outcome(a.result && a.result[l], `${at}.result.${l}`));
    switch (a.type) {
      case "choose": {
        const o = a.options || [];
        if (o.length < 2 || o.length > 5) E.push(`${at}: choose needs 2–5 options`);
        o.forEach((x, i) => { req(x.text, `${at}.options[${i}].text`); if (!LEVELS.includes(x.level)) E.push(`${at}.options[${i}]: level must be good, ok or wrong`); outcome(x, `${at}.options[${i}]`); });
        const g = o.filter((x) => x.level === "good").length;
        if (g !== 1) E.push(`${at}: needs exactly one good option (found ${g})`);
        if (!o.some((x) => x.level === "wrong")) W.push(`${at}: no wrong option`);
        break;
      }
      case "mark": {
        const mat = mats[a.on];
        if (!mat) { E.push(`${at}: mark.on names unknown material ${a.on}`); break; }
        const n = itemsOf(mat);
        if (!n) E.push(`${at}: material ${a.on} has nothing to mark`);
        for (const [k, v] of Object.entries(a.items || {})) {
          const i = Number(k);
          if (!(Number.isInteger(i) && i >= 1 && i <= n && String(i) === k)) E.push(`${at}: item "${k}" is not a number 1..${n}`);
          req(v.why, `${at}.items.${k}.why`);
        }
        const targets = Object.keys(a.items || {}).filter((k) => a.items[k].flag);
        (a.given || []).forEach((k) => { if (!targets.includes(k)) E.push(`${at}: given "${k}" is not a target`); });
        if (!targets.some((k) => !(a.given || []).includes(k))) E.push(`${at}: no target left to find`);
        if (!s.show || !s.show.includes(a.on)) W.push(`${at}: the marked material ${a.on} is not in show (the player adds it)`);
        result();
        break;
      }
      case "order": {
        const it = a.items || [], iid = new Set(it.map((x) => x.id));
        it.forEach((x, i) => req(x.text, `${at}.items[${i}].text`));
        if (!Array.isArray(a.start) || a.start.length !== it.length || a.start.some((x) => !iid.has(x)) || new Set(a.start).size !== it.length) E.push(`${at}: start must list every item once`);
        if (!(a.must || []).length) E.push(`${at}: order needs must pairs`);
        (a.must || []).forEach((x, i) => { if (!iid.has(x.before) || !iid.has(x.after)) E.push(`${at}.must[${i}]: unknown item`); req(x.why, `${at}.must[${i}].why`); });
        result();
        break;
      }
      case "value": {
        ["min", "max", "step", "start"].forEach((k) => { if (typeof a[k] !== "number") E.push(`${at}: value.${k} must be a number`); });
        req(a.label, `${at}.label`);
        if (!(a.step > 0) || !(a.min < a.max)) { E.push(`${at}: needs step > 0 and min < max`); break; }
        if (!onGrid(a.max, a)) E.push(`${at}: max ${a.max} is not min + a whole number of steps`);
        if (!onGrid(a.start, a) || a.start < a.min || a.start > a.max) E.push(`${at}: start ${a.start} is not a reachable value`);
        const b = [...(a.bands || [])].sort((x, y) => x.from - y.from);
        if (!b.length) { E.push(`${at}: no bands`); break; }
        b.forEach((x, i) => { if (!onGrid(x.from, a) || !onGrid(x.to, a)) E.push(`${at}.bands[${i}]: edges must sit on the step grid`); });
        if (Math.abs(b[0].from - a.min) > 1e-9) E.push(`${at}: bands start at ${b[0].from}, not at min ${a.min}`);
        if (Math.abs(b[b.length - 1].to - a.max) > 1e-9) E.push(`${at}: bands end at ${b[b.length - 1].to}, not at max ${a.max}`);
        for (let i = 1; i < b.length; i++) if (Math.abs(b[i].from - (b[i - 1].to + a.step)) > 1e-9) E.push(`${at}: gap or overlap between ${b[i - 1].to} and ${b[i].from}`);
        b.forEach((x, i) => { if (!LEVELS.includes(x.level)) E.push(`${at}.bands[${i}]: level must be good, ok or wrong`); outcome(x, `${at}.bands[${i}]`); });
        if (!b.some((x) => x.level === "good")) E.push(`${at}: no good band`);
        break;
      }
      case "allocate": {
        const sl = a.slots || [], sid = new Set(sl.map((x) => x.id)), st = a.step == null ? 1 : a.step;
        const mult = (v) => typeof v === "number" && Math.abs(v / st - Math.round(v / st)) < 1e-6;
        if (!(st > 0)) E.push(`${at}: step must be > 0`);
        else if (!mult(a.total) || ![a.start, a.answer].every((o) => Object.values(o || {}).every(mult))) E.push(`${at}: total, start and answer must be multiples of step ${st}`);
        sl.forEach((x, i) => req(x.label, `${at}.slots[${i}].label`));
        const sum = (o) => Object.entries(o || {}).reduce((t, [k, v]) => t + (sid.has(k) && typeof v === "number" ? v : NaN), 0);
        if (sum(a.start) !== a.total) E.push(`${at}: start does not add up to total ${a.total}`);
        if (sum(a.answer) !== a.total) E.push(`${at}: answer does not add up to total ${a.total}`);
        if (!(a.checks || []).length) E.push(`${at}: allocate needs checks`);
        (a.checks || []).forEach((c, i) => {
          req(c.label, `${at}.checks[${i}].label`); req(c.why, `${at}.checks[${i}].why`);
          if (!(c.slots || []).length || c.slots.some((x) => !sid.has(x))) E.push(`${at}.checks[${i}]: unknown slot`);
          if (c.min == null && c.max == null) E.push(`${at}.checks[${i}]: needs min or max`);
        });
        result();
        break;
      }
      case "configure": {
        const fs = a.fields || [], fid = new Set(), gid = new Set((a.groups || []).map((g) => g.id));
        req(a.title, `${at}.title`);
        (a.groups || []).forEach((g, i) => { if (typeof g.id !== "string" || !g.id) E.push(`${at}.groups[${i}]: needs a string id`); req(g.label, `${at}.groups[${i}].label`); });
        if (gid.size !== (a.groups || []).length) E.push(`${at}: group ids must be unique`);
        (a.groups || []).forEach((g) => { if (!fs.some((f) => f.group === g.id)) E.push(`${at}: group ${g.id} has no fields`); });
        if (!gid.size && fs.some((f) => f.group != null)) E.push(`${at}: fields name groups but the action has no groups`);
        if (!fs.length) E.push(`${at}: configure needs fields`);
        fs.forEach((f, i) => {
          const w = `${at}.fields[${i}]`;
          if (typeof f.id !== "string" || !f.id || fid.has(f.id)) E.push(`${w}: needs a unique string id`);
          fid.add(f.id);
          req(f.label, `${w}.label`);
          if (gid.size && !gid.has(f.group)) E.push(`${w}: group must be one of the groups`);
          if (!f.options) { req(f.fixed, `${w}.fixed`); return; }
          const input = f.input || "radio";
          if (!["radio", "toggle", "select"].includes(input)) E.push(`${w}.input: radio, toggle or select`);
          if (input === "toggle" ? f.options.length !== 2 : f.options.length < 2) E.push(`${w}: ${input === "toggle" ? "a toggle has exactly 2 options (on first)" : "needs 2 or more options"}`);
          const vals = new Set();
          f.options.forEach((o, j) => {
            if (typeof o.value !== "string" || vals.has(o.value)) E.push(`${w}.options[${j}]: needs a unique string value`);
            vals.add(o.value);
            req(o.text, `${w}.options[${j}].text`);
            if (!LEVELS.includes(o.level)) E.push(`${w}.options[${j}]: level must be good, ok or wrong`);
          });
          if (f.options.filter((o) => o.level === "good").length !== 1) E.push(`${w}: needs exactly one good option`);
          if (!vals.has(f.start)) E.push(`${w}: start must be one of the option values`);
          req(f.why, `${w}.why`);
        });
        const g = gradedFields(a);
        if (g.length < 2) E.push(`${at}: configure needs 2 or more fields with options`);
        else if (g.every((f) => (f.options.find((o) => o.value === f.start) || {}).level === "good")) E.push(`${at}: the start already has every field right`);
        result();
        break;
      }
      case "classify": {
        const ls = a.labels || [], lid = new Set(), iid = new Set();
        if (ls.length < 2) E.push(`${at}: classify needs 2 or more labels`);
        ls.forEach((l, i) => { if (typeof l.id !== "string" || !l.id || lid.has(l.id)) E.push(`${at}.labels[${i}]: needs a unique string id`); lid.add(l.id); req(l.text, `${at}.labels[${i}].text`); });
        if (a.skin != null && a.skin !== "chat") E.push(`${at}.skin: only "chat"`);
        if (a.as != null && !["pills", "select"].includes(a.as)) E.push(`${at}.as: pills or select`);
        if ((a.items || []).length < 2) E.push(`${at}: classify needs 2 or more items`);
        (a.items || []).forEach((it, i) => {
          const w = `${at}.items[${i}]`;
          if (typeof it.id !== "string" || !it.id || iid.has(it.id)) E.push(`${w}: needs a unique string id`);
          iid.add(it.id);
          req(it.text, `${w}.text`); req(it.why, `${w}.why`);
          const ans = it.answer == null ? [] : [].concat(it.answer);
          if (!ans.length || ans.some((x) => !lid.has(x))) E.push(`${w}.answer: one label id or a list of them`);
          if (new Set(ans).size !== ans.length || new Set(it.ok || []).size !== (it.ok || []).length) E.push(`${w}: a label is listed twice`);
          (it.ok || []).forEach((x) => { if (!lid.has(x) || ans.includes(x)) E.push(`${w}.ok: ${x} is not another label`); });
        });
        if ((a.items || []).length && new Set(a.items.map((it) => [].concat(it.answer)[0])).size === 1) W.push(`${at}: every item has the same answer`);
        result();
        break;
      }
      default: E.push(`${at}: unknown action type ${a.type}`);
    }
  }
  const chooses = m.steps.filter((s) => (s.action || {}).type === "choose").length;
  if (chooses === m.steps.length) E.push("every step is a choose: a mission has the learner act on the material (mark, order, set a value, allocate, configure, classify) in at least one step; picking among written answers alone is a quiz, so turn at least one judgment into work on the material");
  else if (chooses * 2 > m.steps.length) W.push(`${chooses} of ${m.steps.length} steps are choose: more than half the mission is picking among written answers; let the learner act on the material in more of them`);
  const ruled = m.steps.filter((s) => s.rule).length;
  if (ruled && ruled < m.steps.length) W.push(`${m.steps.length - ruled} steps have no rule: the recap map shows them without one`);
  if (m.close && m.close.map != null) req(m.close.map, "close.map");
  for (const s of m.steps) {
    const n = s.next;
    const refs = n == null ? [] : typeof n === "string" ? [n] : LEVELS.map((l) => n[l]);
    refs.forEach((r) => { if (r !== "end" && !ids.has(r)) E.push(`step ${s.id}: next "${r}" is not a step`); });
  }
  if (m.start && !ids.has(m.start)) E.push(`start "${m.start}" is not a step`);
  const byId = new Map(m.steps.map((s) => [s.id, s]));
  (m.surface || []).forEach((x, i) => {
    req(x.name, `surface[${i}].name`);
    for (const [k, d] of Object.entries(x.picks || {})) {
      const s = byId.get(k), w = `surface[${i}].picks.${k}`;
      if (!s) { E.push(`surface[${i}]: unknown step ${k}`); continue; }
      const a = s.action;
      if (a.type === "choose" && !(Number.isInteger(d) && d >= 0 && d < (a.options || []).length)) E.push(`${w}: ${JSON.stringify(d)} is not an option index of that step`);
      if (a.type === "configure") for (const [f, v] of Object.entries(d || {})) {
        const fd = gradedFields(a).find((g) => g.id === f);
        if (!fd) E.push(`${w}: unknown field ${f}`);
        else if (!fd.options.some((o) => o.value === v)) E.push(`${w}.${f}: ${v} is not one of its options`);
      }
      if (a.type === "classify") for (const it of a.items || []) if (!(a.labels || []).some((l) => l.id === (d || {})[it.id])) E.push(`${w}: item ${it.id} needs a label id (a labelling is confirmed whole)`);
    }
  });
  if (!(m.surface || []).length) W.push("no surface plays: name the tempting shortcuts of this subject");
  return { E, W };
}

// ---------- players ----------
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const snapTo = (a, v) => Math.min(a.max, Math.max(a.min, a.min + Math.round((v - a.min) / a.step) * a.step));
function fill(a, freeOrder) { // fixed items keep their start position; the others fill the free slots in freeOrder
  const fixed = new Set(a.items.filter((x) => x.fixed).map((x) => x.id)); let k = 0;
  return a.start.map((id) => (fixed.has(id) ? id : freeOrder[k++]));
}
const freeOf = (a) => a.start.filter((id) => !a.items.find((x) => x.id === id).fixed);
function bestOrder(a) {
  const free = freeOf(a), deg = new Map(free.map((id) => [id, 0])), out = new Map(free.map((id) => [id, []]));
  for (const m of a.must) if (deg.has(m.before) && deg.has(m.after)) { out.get(m.before).push(m.after); deg.set(m.after, deg.get(m.after) + 1); }
  const rank = new Map(a.start.map((id, i) => [id, i])), res = [];
  let ready = free.filter((id) => deg.get(id) === 0);
  while (ready.length) {
    ready.sort((x, y) => rank.get(x) - rank.get(y));
    const id = ready.shift(); res.push(id);
    for (const n of out.get(id)) { deg.set(n, deg.get(n) - 1); if (deg.get(n) === 0) ready.push(n); }
  }
  return fill(a, res.length === free.length ? res : free);
}
function markables(m, a) { const g = new Set(a.given || []); return Array.from({ length: itemsOf(m.material[a.on]) }, (_, i) => String(i + 1)).filter((k) => !g.has(k)); }
function nothing(m, s) {
  const a = s.action;
  if (a.type === "configure") return Object.fromEntries(gradedFields(a).map((f) => [f.id, f.start])); // the draft as it came
  if (a.type === "classify") return {};
  return { choose: 0, mark: [], order: a.start, value: a.start, allocate: a.start }[a.type];
}
export const BOTS = {
  best(m, s) {
    const a = s.action;
    switch (a.type) {
      case "choose": return a.options.findIndex((o) => o.level === "good");
      case "mark": return Object.keys(a.items).filter((k) => a.items[k].flag && !(a.given || []).includes(k));
      case "order": return bestOrder(a);
      case "value": { const b = a.bands.find((x) => x.level === "good"); return snapTo(a, (b.from + b.to) / 2); }
      case "allocate": return a.answer;
      case "configure": return eachField(a, (o) => o.find((x) => x.level === "good"));
      case "classify": return Object.fromEntries(a.items.map((it) => [it.id, [].concat(it.answer)[0]]));
    }
  },
  nothing,
  first(m, s) { const a = s.action; return a.type === "mark" ? markables(m, a).slice(0, 1) : a.type === "value" ? a.min : nothing(m, s); },
  last(m, s) {
    const a = s.action;
    switch (a.type) {
      case "choose": return a.options.length - 1;
      case "mark": return markables(m, a).slice(-1);
      case "order": return fill(a, [...freeOf(a)].reverse());
      case "value": return a.max;
      case "allocate": return Object.fromEntries(a.slots.map((x, i) => [x.id, i === a.slots.length - 1 ? a.total : 0]));
    }
  },
  longest(m, s) { const a = s.action; if (a.type !== "choose") return nothing(m, s); let b = 0; a.options.forEach((o, i) => { if (o.text.length > a.options[b].text.length) b = i; }); return b; },
  shortest(m, s) { const a = s.action; if (a.type !== "choose") return nothing(m, s); let b = 0; a.options.forEach((o, i) => { if (o.text.length < a.options[b].text.length) b = i; }); return b; },
  middle(m, s) {
    const a = s.action;
    if (a.type === "choose") return Math.floor(a.options.length / 2);
    if (a.type === "value") return snapTo(a, (a.min + a.max) / 2);
    if (a.type === "mark") { const k = markables(m, a); return k.slice(Math.floor(k.length / 2), Math.floor(k.length / 2) + 1); }
    return nothing(m, s);
  },
  all(m, s) {
    const a = s.action;
    if (a.type === "mark") return markables(m, a);
    if (a.type === "allocate") return Object.fromEntries(a.slots.map((x, i) => [x.id, i === 0 ? a.total : 0]));
    return nothing(m, s);
  },
};
// the position and length players also fill settings sheets and labellings: the same option or label everywhere
const textLen = (x) => String(x.text).length;
const PICKS = { first: (o) => o[0], last: (o) => o[o.length - 1], middle: (o) => o[Math.floor(o.length / 2)],
  longest: (o) => o.reduce((b, x) => (textLen(x) > textLen(b) ? x : b)), shortest: (o) => o.reduce((b, x) => (textLen(x) < textLen(b) ? x : b)) };
for (const [name, pick] of Object.entries(PICKS)) {
  const base = BOTS[name];
  BOTS[name] = (m, s) => (s.action.type === "configure" ? eachField(s.action, pick) : s.action.type === "classify" ? eachItem(s.action, pick) : base(m, s));
}
function randomBot(r) {
  return (m, s) => {
    const a = s.action;
    switch (a.type) {
      case "choose": return Math.floor(r() * a.options.length);
      case "mark": return markables(m, a).filter(() => r() < 0.5);
      case "order": { const f = [...freeOf(a)]; for (let i = f.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; } return fill(a, f); }
      case "value": return snapTo(a, a.min + Math.floor(r() * (Math.round((a.max - a.min) / a.step) + 1)) * a.step);
      case "configure": return eachField(a, (o) => o[Math.floor(r() * o.length)]);
      case "classify": return eachItem(a, (l) => l[Math.floor(r() * l.length)]);
      case "allocate": { const o = Object.fromEntries(a.slots.map((x) => [x.id, 0])), st = a.step || 1; for (let u = 0; u < a.total / st; u++) o[a.slots[Math.floor(r() * a.slots.length)].id] += st; return o; }
    }
  };
}
// a surface play on a settings sheet names only the fields it changes; the rest stay as drafted
function surfaceBot(entry) { return (m, s) => (entry.picks && s.id in entry.picks ? (s.action.type === "configure" ? { ...nothing(m, s), ...entry.picks[s.id] } : entry.picks[s.id]) : nothing(m, s)); }

export function play(m, bot) {
  const steps = new Map(m.steps.map((s) => [s.id, s]));
  let id = m.start || m.steps[0].id, got = 0, max = 0, guard = 0;
  const trail = [];
  while (id && id !== "end" && guard++ < 100) {
    const s = steps.get(id), d = bot(m, s), g = grade(s, d), w = weightOf(s);
    got += partPoints(g.frac, w); max += w * 10; trail.push({ id, d, level: g.level });
    id = nextOf(m, s, g.level);
  }
  return { score: percent(got, max), trail };
}

// ---------- option positions ----------
// The players that pick by where an option sits, not by what it says. What they score depends only on how the
// options happen to be arranged, so a mission they beat is fixed by moving options, not by rewriting it.
// always #k: the k-th option in every choose step; every item label #k: the k-th label on every classify item.
function samePositionBots(m) {
  const bots = {};
  const widest = Math.max(0, ...m.steps.map((s) => (s.action.type === "choose" ? s.action.options.length : 0)));
  for (let k = 1; k < widest - 1; k++) bots[`always #${k + 1}`] = (mm, s) => (s.action.type === "choose" ? Math.min(k, s.action.options.length - 1) : nothing(mm, s));
  const labels = Math.max(0, ...m.steps.map((s) => (s.action.type === "classify" ? s.action.labels.length : 0)));
  for (let k = 1; k < labels - 1; k++) bots[`every item label #${k + 1}`] = (mm, s) => (s.action.type === "classify" ? eachItem(s.action, byPos(k)) : nothing(mm, s));
  return bots;
}
// the position (from 1) the good option holds in every choose step, when there are three or more; otherwise 0
function sameGoodPosition(m) {
  const ch = m.steps.filter((s) => s.action.type === "choose");
  if (ch.length < 3) return 0;
  const pos = ch.map((s) => s.action.options.findIndex((o) => o.level === "good"));
  return new Set(pos).size === 1 ? pos[0] + 1 : 0;
}
function positionProblems(m) {
  const bots = { first: BOTS.first, last: BOTS.last, middle: BOTS.middle, ...samePositionBots(m) };
  const beaten = Object.entries(bots).filter(([, bot]) => play(m, bot).score > BOT_MAX).map(([name]) => name);
  return sameGoodPosition(m) ? [...beaten, "the good option at one position"] : beaten;
}

// The mission with the options a learner picks among shuffled by one seed: the options of every choose step,
// the options of every settings field that is not a toggle (a toggle's two options keep their order), and the
// labels of every classify step. A surface play names a choose decision by option index, so that index follows
// its option; configure options and labels are named by value and id, which do not move.
function reordered(m, seed) {
  const c = JSON.parse(JSON.stringify(m)), r = rng(seed), moved = [], came = {};
  const shuffle = (list) => { // returns, for each new position, the position it came from
    const from = list.map((_, i) => i);
    for (let i = from.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [from[i], from[j]] = [from[j], from[i]]; }
    list.splice(0, list.length, ...from.map((i) => list[i]));
    return from;
  };
  for (const s of c.steps) {
    const a = s.action;
    if (a.type === "choose") { came[s.id] = shuffle(a.options); moved.push(s.id); }
    else if (a.type === "classify") { shuffle(a.labels); moved.push(s.id); }
    else if (a.type === "configure") {
      const fields = gradedFields(a).filter((f) => (f.input || "radio") !== "toggle");
      fields.forEach((f) => shuffle(f.options));
      if (fields.length) moved.push(s.id);
    }
  }
  for (const x of c.surface || []) for (const [id, from] of Object.entries(came)) if (x.picks && Object.hasOwn(x.picks, id)) x.picks[id] = from.indexOf(x.picks[id]);
  return { mission: c, moved };
}

// When a position-picking player (or the good option always sitting at one position) gives the mission away,
// rewrite the file with the first seeded arrangement of its options that does not. The same file always gives
// the same result; a mission that already passes is left alone, and so is one no arrangement can fix.
const SEEDS = 200;
export function arrange(file) {
  let m;
  try { m = JSON.parse(fs.readFileSync(file, "utf8")); if (validate(m).E.length) return; } catch { return; } // report() says what is wrong with the file
  if (!positionProblems(m).length) return;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { mission, moved } = reordered(m, seed);
    if (positionProblems(mission).length) continue;
    fs.writeFileSync(file, JSON.stringify(mission, null, 2) + "\n");
    console.log(`arranged ${path.basename(file)}: options reordered in ${moved.join(", ")} (seed ${seed})`);
    return;
  }
  console.log(`position not fixed: ${path.basename(file)}: no ordering of its options keeps every position-picking player at ${BOT_MAX} or below; change the mission itself`);
}

function paths(m) {
  const steps = new Map(m.steps.map((s) => [s.id, s])), seen = new Set(), maxes = new Set();
  let loop = false;
  const possible = (s) => s.action.type === "choose" ? [...new Set(s.action.options.map((o) => o.level))]
    : s.action.type === "value" ? [...new Set(s.action.bands.map((b) => b.level))] : LEVELS;
  (function walk(id, sum, onPath) {
    if (!id || id === "end") { maxes.add(Math.round(sum * 1000) / 1000); return; }
    if (onPath.has(id)) { loop = true; return; }
    const s = steps.get(id); seen.add(id);
    const np = new Set(onPath).add(id);
    for (const n of new Set(possible(s).map((l) => nextOf(m, s, l)))) walk(n, sum + weightOf(s), np);
  })(m.start || m.steps[0].id, 0, new Set());
  return { unreachable: m.steps.filter((s) => !seen.has(s.id)).map((s) => s.id), maxes: [...maxes], loop };
}

export function report(file) {
  let m;
  try { m = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return { ok: false, text: `FAIL ${file}\n  error: cannot read JSON (${e.message})` }; }
  const { E, W } = validate(m);
  const lines = [];
  if (!E.length) {
    const p = paths(m);
    if (p.loop) E.push("a path loops back to a step it already passed");
    if (p.unreachable.length) E.push(`unreachable steps: ${p.unreachable.join(", ")}`);
    if (p.maxes.length > 1) E.push(`paths have different maximum points (${p.maxes.join(" / ")}); give the branches equal weight`);
  }
  if (!E.length) {
    const scores = {};
    for (const [name, bot] of Object.entries({ ...BOTS, ...samePositionBots(m) })) scores[name] = play(m, bot).score;
    (m.surface || []).forEach((x) => { scores[`surface "${x.name}"`] = play(m, surfaceBot(x)).score; });
    const r = rng(1129); let tot = 0;
    for (let i = 0; i < RUNS; i++) tot += play(m, randomBot(r)).score;
    const random = Math.round(tot / RUNS);
    lines.push("  " + Object.entries(scores).map(([k, v]) => `${k} ${v}`).join(" · ") + ` · random ${random} (mean of ${RUNS})`);
    if (scores.best !== 100) E.push(`the best play scores ${scores.best}, not 100`);
    for (const [k, v] of Object.entries(scores)) if (k !== "best" && v > BOT_MAX) E.push(`bot ${k} scores ${v} (limit ${BOT_MAX})`);
    if (random > RANDOM_MAX) E.push(`random guessing averages ${random} (limit ${RANDOM_MAX})`);
    const ch = m.steps.filter((s) => s.action.type === "choose");
    const same = sameGoodPosition(m);
    if (same) W.push(`the good option is always at position ${same}`);
    if (ch.length >= 3) {
      const longest = ch.filter((s) => { const o = s.action.options, g = o.find((x) => x.level === "good"); return o.every((x) => x === g || x.text.length < g.text.length); }).length;
      if (longest / ch.length >= 0.6) W.push(`the good option is the longest in ${longest} of ${ch.length} choose steps`);
    }
  }
  E.forEach((e) => lines.push("  error: " + e));
  W.forEach((w) => lines.push("  warn: " + w));
  return { ok: !E.length, text: `${E.length ? "FAIL" : "OK  "} ${path.basename(file)}\n${lines.join("\n")}` };
}

const args = process.argv.slice(2);
// run as a script, not imported; real paths, so a skill folder reached through a link still counts
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } };
const main = !!process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url));
if (!main) { /* imported by blind.mjs and build.mjs */ }
else if (args[0] === "--steps") {
  const m = JSON.parse(fs.readFileSync(args[2], "utf8"));
  process.stdout.write(JSON.stringify(Object.fromEntries(m.steps.map((s) => [s.id, BOTS[args[1]](m, s)]))));
} else if (args[0] === "--path") {
  const m = JSON.parse(fs.readFileSync(args[2], "utf8"));
  process.stdout.write(JSON.stringify(play(m, BOTS[args[1]]).trail));
} else if (args[0] === "--arrange" && args.length > 1) {
  args.slice(1).forEach((f) => arrange(f));
} else if (!args.length || args[0] === "--arrange") {
  console.log("usage: node scripts/bots.mjs <mission.json> [...]  |  --arrange <mission.json> [...]  |  --path best <mission.json>  |  --steps best <mission.json>");
  process.exit(2);
} else {
  let bad = false;
  for (const f of args) { const r = report(f); bad = bad || !r.ok; console.log(r.text); }
  process.exit(bad ? 1 : 0);
}
