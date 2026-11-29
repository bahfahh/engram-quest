import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { pathToFileURL } from "url";

// A quest's missions are data (one JSON per node) drawn by one shared player. These tests cover the pieces an
// AI author leans on: the scorer the player and the bots share, the bots that reject a mission whose answers a
// shortcut can find, the arrangement of options, the build that writes the pages, and the blind grader. The
// scripts are run as a user would run them; temp folders come from os.tmpdir() and the fixtures are only read.
vi.setConfig({ testTimeout: 60000 });

const skill = path.resolve(__dirname, "../skills/quest-map");
const fixtures = path.join(__dirname, "fixtures/quest-player");
const read = (...parts) => fs.readFileSync(path.join(...parts), "utf8");
const count = (text, part) => text.split(part).length - 1;
const normal = (text) => text.replace(/\r\n/g, "\n").trim();
const run = (script, ...args) => {
  const r = spawnSync(process.execPath, [path.join(skill, "scripts", script), ...args], { encoding: "utf8" });
  return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
};
const bots = (...args) => run("bots.mjs", ...args);
const QS = new Function(read(skill, "assets/quest-score.js") + "\nreturn QS;")();
const python = ["python", "python3"].find((cmd) => {
  const r = spawnSync(cmd, ["--version"], { encoding: "utf8" });
  return r.status === 0 && /Python 3/.test(r.stdout + r.stderr);
});

// the score line of a bots report: { best: 100, first: 7, ..., random: 22 }
const scoreLine = (out) => Object.fromEntries(
  out.split("\n").find((l) => /^ {2}best /.test(l)).trim().split(" · ").map((x) => {
    const m = /^(.*?) (\d+)(?: \(mean of \d+\))?$/.exec(x);
    return [m[1], Number(m[2])];
  }),
);

const fixtureNames = fs.readdirSync(fixtures).filter((f) => f.endsWith(".json")).sort();
const fixture = (name) => JSON.parse(read(fixtures, name));
const sample = () => fixture("sample.json");

// one choose step with four equally long options: A is good, B tempting (ok), C and D wrong
const chooseStep = (id, k) => ({
  id, skill: `choice ${k}`, prompt: `Pick the plan for ${k}.`, show: [],
  action: { type: "choose", options: ["A", "B", "C", "D"].map((x, i) => ({
    text: `Plan ${k}${x}`, level: ["good", "ok", "wrong", "wrong"][i], consequence: `Plan ${k}${x} plays out.`, reason: `Because of ${k}${x}.`,
  })) },
});
// the good option is first in every choose step, so a player that always takes the first option wins
const positional = () => {
  const m = sample(), byId = (id) => m.steps.find((s) => s.id === id);
  return {
    ...m,
    steps: [chooseStep("c1", 1), byId("s1"), chooseStep("c2", 2), byId("s3"), chooseStep("c3", 3)],
    surface: [{ name: "the tempting plan every time", picks: { c1: 1, c2: 1, c3: 1 } }],
  };
};
// every judgment is a choose: a quiz about the material, never work on it
const quiz = () => ({ ...sample(), steps: [chooseStep("c1", 1), chooseStep("c2", 2), chooseStep("c3", 3)], surface: [] });
// the first value the slider offers is the good one, which no reordering of options can change
const unfixable = () => {
  const m = sample(), v = m.steps.find((s) => s.id === "s4");
  v.weight = 8;
  Object.assign(v.action, { start: 1000 });
  v.action.bands.forEach((b, i) => { b.level = ["good", "ok", "wrong", "wrong"][i]; });
  return m;
};

let dir;
beforeAll(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "quest-player-")); });
afterAll(() => { fs.rmSync(dir, { recursive: true, force: true }); });
let n = 0;
const write = (m, name = `m${++n}.json`) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, typeof m === "string" ? m : JSON.stringify(m, null, 2));
  return file;
};
const copyOf = (file) => write(read(file));

describe("the scorer the player and the bots share", () => {
  const grade = (action, d) => QS.grade({ action }, d);

  it("scores a mark by the targets hit minus the other items marked", () => {
    const a = { type: "mark", items: { 1: { flag: true }, 2: { flag: true }, 3: { flag: false } } };
    expect(grade(a, ["1", "2"])).toEqual({ level: "good", frac: 1 });
    expect(grade(a, ["1"])).toEqual({ level: "ok", frac: 0.5 });
    expect(grade(a, ["1", "3"]).level).toBe("wrong");      // one hit, one extra
    expect(grade(a, ["1", "1", "9"]).level).toBe("wrong"); // a repeat counts once; an item nobody listed counts against
    expect(grade({ ...a, given: ["1"] }, ["2"]).level).toBe("good");   // a given target is not asked for again
    expect(grade({ ...a, given: ["1"] }, ["1", "2"]).level).toBe("good");
  });

  it("scores an order by the pairs held beyond what chance holds", () => {
    const pair = (before, after) => ({ before, after });
    const a = { type: "order", must: [pair("a", "b"), pair("b", "c"), pair("a", "c")] };
    expect(grade(a, ["a", "b", "c"]).level).toBe("good");
    expect(grade(a, ["a", "c", "b"]).frac).toBeCloseTo(1 / 3);   // two of three held
    expect(grade(a, ["c", "b", "a"]).level).toBe("wrong");
  });

  it("scores an allocation by the checks that hold, an open bound being no bound", () => {
    const a = { type: "allocate", checks: [{ slots: ["x"], min: 4 }, { slots: ["y", "z"], max: 3 }] };
    expect(grade(a, { x: 4, y: 2, z: 1 }).level).toBe("good");
    expect(grade(a, { x: 5, y: 2, z: 2 })).toEqual({ level: "ok", frac: 0.5 });
    expect(grade(a, { x: 1, y: 2, z: 2 }).level).toBe("wrong");
  });

  it("holds an allocation to its bounds as a person adds, not as floating point does", () => {
    const a = { type: "allocate", checks: [{ slots: ["x", "y"], max: 0.3 }, { slots: ["x", "y"], min: 0.3 }] };
    expect(0.1 + 0.2).not.toBe(0.3);   // the sum a 0.1-step control really hands over
    expect(grade(a, { x: 0.1, y: 0.2 }).level).toBe("good");
    expect(grade(a, { x: 0.1, y: 0.3 }).level).toBe("ok");
  });

  it("scores a settings sheet by what was fixed minus what was broken", () => {
    const field = (id, start) => ({ id, start, options: [{ value: "r", level: "good" }, { value: "w", level: "wrong" }] });
    const a = { type: "configure", fields: [field("f1", "w"), field("f2", "r"), { id: "fixed", label: "x" }] };
    expect(grade(a, { f1: "r", f2: "r" }).level).toBe("good");
    expect(grade(a, { f1: "w", f2: "r" }).level).toBe("wrong");   // the draft as it came
    expect(grade(a, { f1: "r", f2: "w" }).level).toBe("wrong");   // fixed one, broke the other
  });

  it("scores a labelling with what random labels would earn taken off", () => {
    const labels = [{ id: "a" }, { id: "b" }];
    const item = (id, answer, ok) => ({ id, answer, ok });
    const a = { type: "classify", labels, items: [item("1", "a"), item("2", "b"), item("3", "a"), item("4", "b")] };
    expect(grade(a, { 1: "a", 2: "b", 3: "a", 4: "b" }).level).toBe("good");
    expect(grade(a, { 1: "a", 2: "a", 3: "a", 4: "a" }).level).toBe("wrong");   // one label for everything is a coin flip
    expect(grade(a, {}).level).toBe("wrong");
    const withOk = { ...a, labels: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }], items: [item("1", "a", ["b"])] };
    expect(grade(withOk, { 1: "b" }).frac).toBeCloseTo(0.2);                    // a defensible label earns part: (0.5 - 0.375) / (1 - 0.375)
  });

  it("reads the level of a chosen option or the band holding a value", () => {
    const choose = { type: "choose", options: [{ level: "wrong" }, { level: "ok" }, { level: "good" }] };
    expect(grade(choose, 1)).toEqual({ level: "ok", frac: 0.5 });
    const value = { type: "value", bands: [{ from: 0, to: 10, level: "wrong" }, { from: 20, to: 30, level: "good" }] };
    expect(grade(value, 20).level).toBe("good");
    expect(grade(value, 10).level).toBe("wrong");
    expect(grade(value, 15).level).toBe("wrong");   // nowhere
    expect(() => grade({ type: "juggle" }, 1)).toThrow(/unknown action/);
  });

  it("shows points to one decimal, and the score as a whole share of them", () => {
    expect(QS.partPoints(1 / 3, 1)).toBe(3.3);
    expect(QS.partPoints(0.5, 2)).toBe(10);
    expect(QS.percent(25, 30)).toBe(83);
    expect(QS.percent(0, 0)).toBe(0);
    expect(QS.weightOf({})).toBe(1);
    expect(QS.weightOf({ weight: 3 })).toBe(3);
  });

  it("follows the next step: the default, one id, or the level of the first decision", () => {
    const m = { steps: [{ id: "a" }, { id: "b", next: { good: "d", ok: "c", wrong: "c" } }, { id: "c", next: "end" }, { id: "d" }] };
    expect(QS.nextOf(m, m.steps[0], "good")).toBe("b");
    expect(QS.nextOf(m, m.steps[1], "good")).toBe("d");
    expect(QS.nextOf(m, m.steps[1], "wrong")).toBe("c");
    expect(QS.nextOf(m, m.steps[2], "good")).toBe("end");
    expect(QS.nextOf(m, m.steps[3], "good")).toBe("end");   // the last step ends the mission
  });

  it("is the only definition of grading in the player and the bots", () => {
    const grading = /function\s+(grade|nextOf|levelOf|weight|weightOf|corrected|partPoints|percent)\b/;
    const player = read(skill, "assets/quest-player.js"), botsSource = read(skill, "scripts/bots.mjs");
    expect(player).not.toMatch(grading);
    expect(botsSource).not.toMatch(/(function|const)\s+(grade|nextOf|levelOf|corrected|partPoints|percent)\b\s*[(=]/);
    expect(player).not.toContain("1e-9");   // the tolerance of a band edge or a full mark lives in the scorer
    for (const call of ["QS.grade(", "QS.nextOf(", "QS.partPoints(", "QS.percent("]) expect(player).toContain(call);
    expect(botsSource).toContain("quest-score.js");
  });
});

describe("shared files hold to the house rules", () => {
  const files = ["assets/quest-score.js", "assets/quest-player.js", "assets/quest-player.css", "scripts/bots.mjs", "scripts/blind.mjs", "scripts/build.mjs", "references/mission-schema.md"];

  it("keeps LF line endings", () => {
    for (const f of files) expect(read(skill, f).includes(String.fromCharCode(13, 10)), f).toBe(false);
  });

  it("puts every transition and animation of the player's styles behind prefers-reduced-motion", () => {
    let css = read(skill, "assets/quest-player.css");
    const open = "@media (prefers-reduced-motion:no-preference){", at = css.indexOf(open);
    expect(at).toBeGreaterThan(-1);
    let depth = 1, i = at + open.length;
    while (depth && i < css.length) depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0, i++;
    expect(css.slice(at, i)).toMatch(/transition/);
    css = css.slice(0, at) + css.slice(i);
    expect(css).not.toMatch(/transition|animation/);
  });

  it("runs the scorer without a DOM or Node: plain ES5 declarations", () => {
    const source = read(skill, "assets/quest-score.js");
    expect(source).toMatch(/^[\s\S]*?\nvar QS = \(function \(\) \{/);
    expect(source).not.toMatch(/=>|\blet\b|\bconst\b|\brequire\(|\bdocument\b|\bwindow\b|\bprocess\b|module\.exports/);
  });

  it("keeps the schema's wording template in step with the player's wording table", () => {
    const player = read(skill, "assets/quest-player.js");
    const table = /var T = (zh \? \{[\s\S]*?\n {2}\});/.exec(player)[1];
    const [zh, en] = [true, false].map((flag) => new Function("zh", "return " + table)(flag));
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());   // both languages have every entry

    const doc = read(skill, "references/mission-schema.md");
    const template = JSON.parse(/## 10\.[\s\S]*?```json\n([\s\S]*?)\n```/.exec(doc)[1]);
    expect(Object.keys(template).sort()).toEqual([...Object.keys(en), "finishMission", "sent", "outOf"].sort());
    for (const [key, text] of Object.entries(template)) {
      if (key in en) expect(typeof en[key] === "function" ? en[key]("{1}", "{2}") : en[key], key).toBe(text);
    }
  });
});

describe("the bots", () => {
  for (const name of fixtureNames) {
    it(`pass ${name}: the best play scores 100 and no shortcut scores above 50`, () => {
      const r = bots(path.join(fixtures, name));
      expect(r.code, r.out).toBe(0);
      const scores = scoreLine(r.out);
      expect(scores.best).toBe(100);
      for (const [who, score] of Object.entries(scores)) {
        if (who === "best") continue;
        expect(score, who).toBeLessThanOrEqual(who === "random" ? 40 : 50);
      }
      expect(r.out).not.toMatch(/error:/);
    });
  }

  it("covers every action and a boss that branches between the fixtures", () => {
    const steps = fixtureNames.flatMap((f) => fixture(f).steps);
    const types = new Set(steps.map((s) => s.action.type));
    for (const t of ["choose", "mark", "order", "value", "allocate", "configure", "classify"]) expect(types.has(t), t).toBe(true);
    expect(steps.some((s) => s.next && typeof s.next === "object")).toBe(true);
  });

  it("reject a mission that is only choosing among written answers, and say what to do", () => {
    const r = bots(write(quiz()));
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/error: every step is a choose/);
    expect(r.out).toMatch(/act on the material/);
    expect(r.out).toMatch(/quiz/);
  });

  it("warn, without failing, when more than half the steps are choose", () => {
    const file = write(positional());
    bots("--arrange", file);
    const r = bots(file);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/warn: 3 of 5 steps are choose/);
    expect(bots(path.join(fixtures, "sample.json")).out).not.toMatch(/steps are choose/);
  });

  it("reject wording that is not text, and a choose surface pick that names no option", () => {
    const words = bots(write({ ...sample(), words: { good: "Bien", commit: 3 } }));
    expect(words.code).toBe(1);
    expect(words.out).toMatch(/error: words:/);
    expect(bots(write({ ...sample(), words: { good: "Bien", marked: "{1} marqués" } })).code).toBe(0);

    const picks = sample();
    picks.surface = [{ name: "off the end", picks: { s2: 7 } }];
    const r = bots(write(picks));
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/not an option index/);
  });

  it("reject a branching boss whose paths do not carry the same weight", () => {
    const m = fixture("boss-bus.json");
    m.steps.find((s) => s.id === "a3").weight = 3;
    const r = bots(write(m));
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/different maximum points/);
  });

  it("reject a weight the scorer would quietly read as 1, or that takes points away", () => {
    for (const weight of ["2", 0, -1]) {
      const m = sample();
      m.steps[0].weight = weight;
      const r = bots(write(m));
      expect(r.code, r.out).toBe(1);
      expect(r.out).toContain(`step ${m.steps[0].id}.weight: must be a number above 0`);
    }
  });

  it("run when the skill folder is reached through a link", () => {
    // the link points at a copy, so nothing in this test can reach the skill's own files
    const copy = fs.mkdtempSync(path.join(dir, "copy-")), link = path.join(dir, "linked-skill");
    for (const f of ["scripts/bots.mjs", "assets/quest-score.js"]) {
      fs.mkdirSync(path.dirname(path.join(copy, f)), { recursive: true });
      fs.copyFileSync(path.join(skill, f), path.join(copy, f));
    }
    fs.symlinkSync(copy, link, "junction");
    try {
      const r = spawnSync(process.execPath, [path.join(link, "scripts/bots.mjs"), path.join(fixtures, "sample.json")], { encoding: "utf8" });
      expect(r.stdout, r.stderr).toMatch(/^OK +sample\.json/);
    } finally {
      fs.unlinkSync(link);
    }
  });
});

describe("arranging the options of a mission", () => {
  const goodPositions = (m) => m.steps.filter((s) => s.action.type === "choose").map((s) => s.action.options.findIndex((o) => o.level === "good"));
  const texts = (m, id) => m.steps.find((s) => s.id === id).action.options.map((o) => o.text);

  it("fixes a mission whose good options all sit in the same place, and says which steps it moved", () => {
    const file = write(positional());
    expect(bots(file).code).toBe(1);   // as written, taking the first option every time wins
    const r = bots("--arrange", file);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^arranged m\d+\.json: options reordered in c1, c2, c3 \(seed \d+\)\n$/);
    const after = JSON.parse(read(file));
    expect(new Set(goodPositions(after)).size).toBeGreaterThan(1);
    for (const id of ["c1", "c2", "c3"]) expect([...texts(after, id)].sort()).toEqual([...texts(positional(), id)].sort());   // the same options, moved
    expect(bots(file).code, bots(file).out).toBe(0);
  });

  it("keeps every surface play on the option it picked", () => {
    const before = positional(), file = write(before);
    bots("--arrange", file);
    const after = JSON.parse(read(file));
    expect(after.surface[0].picks).not.toEqual(before.surface[0].picks);   // the indices followed their options
    for (const id of ["c1", "c2", "c3"]) {
      const pick = (m) => texts(m, id)[m.surface[0].picks[id]];
      expect(pick(after), id).toBe(pick(before));
    }
  });

  it("gives the same arrangement every time, and leaves an arranged mission alone", () => {
    const [a, b] = [write(positional()), write(positional())];
    bots("--arrange", a);
    bots("--arrange", b);
    expect(read(a)).toBe(read(b));
    const settled = read(a), again = bots("--arrange", a);
    expect(again.out).toBe("");
    expect(read(a)).toBe(settled);
  });

  it("leaves a mission that already passes untouched, saying nothing", () => {
    for (const name of fixtureNames) {
      const file = copyOf(path.join(fixtures, name)), bytes = read(file);
      const r = bots("--arrange", file);
      expect(r.out, name).toBe("");
      expect(read(file), name).toBe(bytes);
    }
  });

  it("says so, and changes nothing, when no ordering of the options can help", () => {
    const file = write(unfixable()), bytes = read(file);
    expect(bots(file).out).toMatch(/bot first scores/);
    const r = bots("--arrange", file);
    expect(r.out).toMatch(/position not fixed: m\d+\.json.*change the mission itself/);
    expect(read(file)).toBe(bytes);
  });

  it("does not touch a file the bots would reject for other reasons", () => {
    const file = write(quiz()), bytes = read(file);
    expect(bots("--arrange", file).out).toBe("");
    expect(read(file)).toBe(bytes);
  });
});

describe("importing bots.mjs", () => {
  it("is silent, and offers the scorer's functions, the players, play, arrange and report to other scripts", () => {
    const url = pathToFileURL(path.join(skill, "scripts/bots.mjs")).href;
    const code = `import * as b from ${JSON.stringify(url)}; console.log(Object.keys(b).sort().join(","));`;
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout.trim()).toBe("BOTS,arrange,grade,nextOf,partPoints,percent,play,report,weightOf");   // and nothing else printed: the CLI runs only when the file is run
  });

  it("lets a script play a mission with any player and get the score the bots report", () => {
    const code = `import { BOTS, play } from ${JSON.stringify(pathToFileURL(path.join(skill, "scripts/bots.mjs")).href)};
      import fs from "node:fs";
      const m = JSON.parse(fs.readFileSync(${JSON.stringify(path.join(fixtures, "boss-bus.json"))}, "utf8"));
      const best = play(m, BOTS.best), first = play(m, BOTS.first);
      console.log(JSON.stringify({ best: best.score, first: first.score, trail: best.trail.length, firstStep: best.trail[0].id }));`;
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
    expect(r.status, r.stderr).toBe(0);
    const got = JSON.parse(r.stdout);
    expect(got.best).toBe(100);
    expect(got.first).toBe(scoreLine(bots(path.join(fixtures, "boss-bus.json")).out).first);
    expect(got.firstStep).toBe(fixture("boss-bus.json").steps[0].id);
    expect(got.trail).toBeLessThan(fixture("boss-bus.json").steps.length);   // a branching boss plays one path of it
  });
});

describe("blind.mjs", () => {
  const best = (file) => bots("--steps", "best", file).out;

  for (const name of fixtureNames) {
    it(`scores 100 for the best decisions on ${name}, following the branches`, () => {
      const r = run("blind.mjs", "grade", path.join(fixtures, name), best(path.join(fixtures, name)));
      expect(r.out.split("\n")[0], r.out).toBe("score 100");
    });
  }

  it("scores doing nothing low, and tells what a learner sees without the answers", () => {
    const file = path.join(fixtures, "sample.json");
    const nothing = run("blind.mjs", "grade", file, "{}");
    expect(Number(/^score (\d+)/.exec(nothing.out)[1])).toBeLessThan(50);
    const shown = run("blind.mjs", "show", file).out;
    expect(shown).toContain(sample().material.rules.title);   // the material the learner reads
    expect(shown).not.toMatch(/"level"|"consequence"|"flag"/);   // never the levels, outcomes or targets
  });

  it("takes the decisions as a file, for a shell that strips the quotes inside an argument", () => {
    const file = path.join(fixtures, "sample.json"), decisions = path.join(dir, "decisions.json");
    fs.writeFileSync(decisions, best(file));
    expect(run("blind.mjs", "grade", file, decisions).out.split("\n")[0]).toBe("score 100");
  });

  it("says what is wrong, with no stack trace, when it cannot grade", () => {
    const file = path.join(fixtures, "sample.json");
    const cases = [
      [["grade", file, "{s1:0}"], 1, /the decisions argument is not valid JSON/],
      [["grade", file, "[0, 1]"], 1, /the decisions must be an object/],
      [["grade", path.join(dir, "missing.json"), "{}"], 1, /no mission file at/],
      [["grade", file], 2, /^usage:/],
      [["play", file], 2, /^usage:/],
    ];
    for (const [args, code, message] of cases) {
      const r = run("blind.mjs", ...args);
      expect(r.code, args.join(" ")).toBe(code);
      expect(r.out).toMatch(message);
      expect(r.out).not.toMatch(/\n\s+at /);
    }
  });

  it("stops on a mission whose steps loop or lead nowhere, instead of grading forever", () => {
    const last = (next) => { const m = sample(); m.steps[m.steps.length - 1].next = next; return write(m); };
    const loop = run("blind.mjs", "grade", last(sample().steps[0].id), "{}");
    expect(loop.code).toBe(1);
    expect(loop.out).toMatch(/comes back to/);
    const nowhere = run("blind.mjs", "grade", last("nowhere"), "{}");
    expect(nowhere.code).toBe(1);
    expect(nowhere.out).toMatch(/"nowhere", which is not a step/);
  });
});

describe("build.mjs", () => {
  const quest = (files) => {
    const q = fs.mkdtempSync(path.join(dir, "quest-"));
    fs.mkdirSync(path.join(q, "missions"));
    for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(q, "missions", name), typeof content === "string" ? content : JSON.stringify(content, null, 2));
    return q;
  };
  const build = (q, ...ids) => run("build.mjs", q, ...ids);
  const nodes = (q) => (fs.existsSync(path.join(q, "nodes")) ? fs.readdirSync(path.join(q, "nodes")).sort() : []);
  const page = (q, id) => read(q, "nodes", `${id}.html`);

  it("writes a self-contained page for each mission, skipping drafts, and a second run changes nothing", () => {
    const q = quest({ "sample.json": read(fixtures, "sample.json"), "boss-bus.json": read(fixtures, "boss-bus.json"), "_draft.json": read(fixtures, "sample.json") });
    const first = build(q);
    expect(first.code, first.out).toBe(0);
    expect(nodes(q)).toEqual(["boss-bus.html", "sample.html"]);
    for (const id of ["sample", "boss-bus"]) expect(first.out).toContain(path.join(q, "nodes", `${id}.html`));

    const html = page(q, "sample");
    expect(html).not.toMatch(/<script[^>]*\ssrc\s*=|<link\b|@import/);
    for (const asset of ["quest-base.css", "quest-base.js", "quest-score.js", "quest-player.js", "quest-player.css"]) {
      expect(count(html, normal(read(skill, "assets", asset))), asset).toBe(1);   // each file inlined once
    }
    expect(count(html, "function grade(")).toBe(1);   // grading is defined once: in the scorer
    expect(count(html, "function nextOf(")).toBe(1);
    expect(html.indexOf("var QZ =")).toBeLessThan(html.indexOf("var QS ="));
    expect(html.indexOf("var QS =")).toBeLessThan(html.indexOf("window.QP"));
    const data = JSON.parse(/<script type="application\/json" id="mission">(.*?)<\/script>/s.exec(html)[1]);
    expect(data).toEqual(JSON.parse(read(q, "missions/sample.json")));
    expect(html).toContain('<html lang="zh-Hant">');

    const second = build(q);
    expect(second.code).toBe(0);
    expect(second.out).toMatch(/^changed: none$/m);
  });

  it("builds only the nodes named, and rewrites a page only when its bytes would change", () => {
    const q = quest({ "sample.json": read(fixtures, "sample.json"), "boss-bus.json": read(fixtures, "boss-bus.json") });
    const r = build(q, "sample");
    expect(r.code, r.out).toBe(0);
    expect(nodes(q)).toEqual(["sample.html"]);
    expect(build(q, "sample").out).toMatch(/changed: none/);

    const edited = JSON.parse(read(q, "missions/sample.json"));
    edited.title = "A changed title";
    fs.writeFileSync(path.join(q, "missions/sample.json"), JSON.stringify(edited, null, 2));
    const again = build(q, "sample");
    expect(again.out).toMatch(/changed:\n.*sample\.html/);
    expect(page(q, "sample")).toContain("<title>A changed title</title>");
  });

  it("builds nothing when a mission is rejected, and says so", () => {
    const q = quest({ "sample.json": read(fixtures, "sample.json"), "quiz.json": quiz() });
    const r = build(q);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/every step is a choose/);
    expect(r.out).toMatch(/nothing built/);
    expect(nodes(q)).toEqual([]);
  });

  it("names a mission that is not there, and a quest with no missions, instead of building nothing quietly", () => {
    const q = quest({ "sample.json": read(fixtures, "sample.json"), "_draft.json": read(fixtures, "sample.json") });
    expect(build(q, "missing").code).toBe(1);
    expect(build(q, "_draft").out).toMatch(/draft/);
    expect(nodes(q)).toEqual([]);
    expect(build(quest({})).code).toBe(1);
    expect(run("build.mjs").code).toBe(2);   // no quest folder given: usage
  });

  it("arranges the options before it checks, so a position that gives answers away does not stop the build", () => {
    const q = quest({ "positional.json": positional() });
    const r = build(q);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toMatch(/arranged positional\.json/);
    expect(nodes(q)).toEqual(["positional.html"]);
    const data = JSON.parse(/<script type="application\/json" id="mission">(.*?)<\/script>/s.exec(page(q, "positional"))[1]);
    expect(data).toEqual(JSON.parse(read(q, "missions/positional.json")));   // the page carries the arranged mission
  });

  it("does not let the data end the script block or break it", () => {
    const m = sample();
    m.title = "</script><b>x</b> & \"q\"";
    m.situation = `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c </script>`;
    const q = quest({ "tricky.json": m });
    expect(build(q).code).toBe(0);
    const html = page(q, "tricky");
    expect(count(html, "</script>")).toBe(2);   // the data block and the code block, nothing else
    expect([0x2028, 0x2029].some((c) => html.includes(String.fromCharCode(c)))).toBe(false);   // no raw line separators
    expect(html).toContain("<title>&lt;/script>&lt;b>x&lt;/b> &amp; &quot;q&quot;</title>");
    const data = JSON.parse(/<script type="application\/json" id="mission">(.*?)<\/script>/s.exec(html)[1]);
    expect(data.title).toBe(m.title);
    expect(data.situation).toBe(m.situation);
  });

  it.skipIf(!python)("writes pages that pass the skill's frame check", () => {
    const q = quest({ "sample.json": read(fixtures, "sample.json") });
    expect(build(q).code).toBe(0);
    const copy = path.join(dir, "frame-check.html");   // the check rewrites the page it is given
    fs.copyFileSync(path.join(q, "nodes/sample.html"), copy);
    const r = spawnSync(python, ["-I", path.join(skill, "scripts/build_quest.py"), copy], { encoding: "utf8" });
    expect(r.stdout + r.stderr).toMatch(/ok/);
    expect(r.status).toBe(0);
    expect(fs.readFileSync(copy, "utf8")).toBe(fs.readFileSync(path.join(q, "nodes/sample.html"), "utf8"));
  });
});
