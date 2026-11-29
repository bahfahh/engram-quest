#!/usr/bin/env node
/* A blind play by someone who knows the source but has not seen the answers.
     node scripts/blind.mjs show  <mission.json>                    what the learner sees before deciding (no levels, outcomes, targets)
     node scripts/blind.mjs grade <mission.json> <decisions>         score those decisions: { "<step id>": decision, ... }
   <decisions> is a JSON file, or the JSON itself (a file is the safe way: some shells strip the quotes inside an argument).
   Decisions use the same shapes as references/mission-schema.md: choose → option index (0-based); mark → ["3","5"]; order → ["b","a","c"];
   value → number; allocate → { "<slot>": n }; configure → { "<field id>": "<option value>" } (fields left out keep
   the draft); classify → { "<item id>": "<label id>" }. A step left out counts as doing nothing. */
import fs from "node:fs";
import { grade, nextOf, partPoints, percent, weightOf } from "./bots.mjs";

const USAGE = "usage: node scripts/blind.mjs show <mission.json> | grade <mission.json> <decisions.json or the JSON itself>";
const stop = (message, code = 1) => { console.error(message); process.exit(code); };
const json = (text, what) => { try { return JSON.parse(text); } catch (e) { stop(`${what} is not valid JSON: ${e.message}`); } };

const [cmd, file, raw] = process.argv.slice(2);
if (!["show", "grade"].includes(cmd) || !file || (cmd === "grade" && raw == null)) stop(USAGE, 2);
if (!fs.existsSync(file)) stop(`no mission file at ${file}`);
const m = json(fs.readFileSync(file, "utf8"), file);

if (cmd === "show") {
  const afterOnly = new Set();
  const outcomes = (a) => [...(a.options || []), ...(a.bands || []), ...Object.values(a.result || {})];
  m.steps.forEach((s) => outcomes(s.action).forEach((o) => o.after && afterOnly.add(o.after)));
  m.steps.forEach((s) => { (s.show || []).forEach((id) => afterOnly.delete(id)); if (s.action.on) afterOnly.delete(s.action.on); });
  const view = {
    title: m.title, role: m.role, situation: m.situation, goal: m.goal,
    material: Object.fromEntries(Object.entries(m.material).filter(([id]) => !afterOnly.has(id))),
    steps: m.steps.map((s) => {
      const a = s.action, v = { id: s.id, prompt: s.prompt, show: s.show, scaffold: s.scaffold, hint: s.hint };
      if (a.type === "choose") v.action = { type: "choose", options: a.options.map((o, i) => `${i}: ${o.text}`) };
      if (a.type === "mark") v.action = { type: "mark", on: a.on, given: (a.given || []).map((k) => ({ item: k, why: a.items[k].why })) };
      if (a.type === "order") v.action = { type: "order", items: a.items.map((x) => ({ id: x.id, text: x.text, fixed: x.fixed })), start: a.start };
      if (a.type === "value") v.action = { type: "value", label: a.label, unit: a.unit, min: a.min, max: a.max, step: a.step, start: a.start };
      if (a.type === "allocate") v.action = { type: "allocate", total: a.total, unit: a.unit, step: a.step, slots: a.slots, start: a.start };
      if (a.type === "configure") v.action = { type: "configure", title: a.title, groups: a.groups, fields: a.fields.map((f) => ({ id: f.id, group: f.group, label: f.label, fixed: f.fixed, note: f.note, input: f.input, start: f.start, options: f.options && f.options.map((o) => ({ value: o.value, text: o.text, sub: o.sub })) })) };
      if (a.type === "classify") v.action = { type: "classify", skin: a.skin, labels: a.labels, items: a.items.map((it) => ({ id: it.id, who: it.who, text: it.text, sub: it.sub })) };
      return v;
    }),
  };
  console.log(JSON.stringify(view, null, 1));
} else {
  const d = fs.existsSync(raw) ? json(fs.readFileSync(raw, "utf8"), raw) : json(raw, "the decisions argument");
  if (!d || typeof d !== "object" || Array.isArray(d)) stop('the decisions must be an object: { "<step id>": decision, ... }');
  const steps = new Map(m.steps.map((s) => [s.id, s]));
  for (const k of Object.keys(d)) if (!steps.has(k)) console.log(`warn: "${k}" is not a step id; that decision is ignored`);
  const draft = (a) => Object.fromEntries(a.fields.filter((f) => f.options).map((f) => [f.id, f.start]));
  const nothing = (a) => (a.type === "configure" ? draft(a) : a.type === "classify" ? {} : { choose: 0, mark: [], order: a.start, value: a.start, allocate: a.start }[a.type]);
  let id = m.start || m.steps[0].id, got = 0, max = 0;
  const lines = [], played = new Set();
  while (id && id !== "end") {
    // bots.mjs rejects a mission with either fault; this only keeps a mission it has not passed from hanging the grader
    if (!steps.has(id)) stop(`the play reaches "${id}", which is not a step: run bots.mjs on this mission first`);
    if (played.has(id)) stop(`the play comes back to "${id}": run bots.mjs on this mission first`);
    played.add(id);
    const s = steps.get(id), w = weightOf(s);
    const dec = !(id in d) ? nothing(s.action) : s.action.type === "configure" ? { ...draft(s.action), ...d[id] } : d[id];
    if (id in d && s.action.type === "configure") for (const [f, v] of Object.entries(d[id] || {})) {
      const fd = s.action.fields.find((x) => x.id === f && x.options);
      if (!fd || !fd.options.some((o) => o.value === v)) console.log(`warn: ${id}.${f} = ${v} is not an option of a field; it scores as wrong`);
    }
    if (id in d && s.action.type === "classify") for (const it of s.action.items) {
      if (!s.action.labels.some((l) => l.id === (d[id] || {})[it.id])) console.log(`warn: ${id}.${it.id} has no valid label; it scores 0`);
    }
    const g = grade(s, dec);
    got += partPoints(g.frac, w); max += w * 10;
    lines.push(`${id}: ${g.level} (${Math.round(g.frac * 100)}%)`);
    id = nextOf(m, s, g.level);
  }
  console.log(`score ${percent(got, max)}\n` + lines.join("\n"));
}
