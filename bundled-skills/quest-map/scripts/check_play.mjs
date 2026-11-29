#!/usr/bin/env node
// Plays built player missions to the end the way a learner's taps would, in a frame like the plugin's.
//   node check_play.mjs [--shots <dir>] <nodes/x.html> [<nodes/y.html> ...]
// Each page is played at 750 and 300 px, in light and dark, with the best decisions; at 300 light the
// first judgment is first played badly and then retried, since a retry is practice and the first
// decision is the one that counts. After every move the page is probed for script errors, sideways
// overflow, text under 12px and tap targets under 36px. At the end the score on the page, and the
// score the finish button reports to the plugin, must both be what the scorer computes for that play.
// Exit code: 0 all passed, 1 a page failed, 2 bad usage, 3 the check could not run here.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { BOTS, play } from "./bots.mjs";

// check-frame.mjs is installed beside this file; in the plugin's repository it lives in skills/shared/.
const beside = new URL("./check-frame.mjs", import.meta.url);
const { launch, openFrame, RUNS } = await import(fs.existsSync(beside) ? beside.href : new URL("../../shared/check-frame.mjs", import.meta.url).href);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tagOf = (width, dark) => `${width}${dark ? "d" : "l"}`;
const SHOTS = { "750l": "open", "300l": "verdict", "300d": "verdict" };

function missionOf(html) {
  const found = html.match(/<script type="application\/json" id="mission">([\s\S]*?)<\/script>/);
  return found ? JSON.parse(found[1]) : null;
}

async function run(browser, html, mission, width, dark, shotBase) {
  const tag = tagOf(width, dark), badFirst = tag === "300l", found = new Set();
  const first = mission.start || mission.steps[0].id;
  const decide = (m, s) => (badFirst && s.id === first ? BOTS.first(m, s) : BOTS.best(m, s));
  const expected = play(mission, decide).score;
  const f = await openFrame(browser, { html, width, dark });
  const note = async (where) => (await f.probe(where)).forEach((p) => found.add(p));
  const shot = (name) => (shotBase && SHOTS[tag] === name ? f.shot(`${shotBase}-${tag}-${name}.png`) : null);
  try {
    await note("on opening");
    await shot("open");
    for (let i = 0; i < 100; i++) {
      const id = await f.frame.evaluate(() => (window.QP ? window.QP.state().step : null));
      if (!id) break;
      const step = mission.steps.find((s) => s.id === id);
      if (badFirst && id === first) {
        await f.frame.evaluate((d) => { window.QP.decide(d); window.QP.commit(); }, BOTS.first(mission, step));
        await sleep(150);
        await note("after a bad first decision");
        await f.frame.evaluate(() => window.QP.retry());
      }
      await f.frame.evaluate((d) => { window.QP.decide(d); window.QP.commit(); }, BOTS.best(mission, step));
      await sleep(120);
      await note("after a decision");
      await f.frame.evaluate(() => window.QP.next());
      await sleep(120);
    }
    await sleep(500);
    await note("at the verdict");
    await shot("verdict");
    const shown = await f.frame.evaluate(() => { const b = document.querySelector(".verdict .total b"); return b ? b.textContent : null; });
    if (shown == null) found.add("no verdict after every judgment was played");
    else if (shown !== String(expected)) found.add(`the page shows ${shown}, the scorer says ${expected}`);
    // Pressing finish is what records the node in the plugin: one message, carrying the same score.
    if (shown != null) {
      await f.frame.locator(".verdict button").click();
      await sleep(200);
      const sent = f.messages.filter((m) => m && m.type === "engram-quest-solved").map((m) => m.score);
      if (sent.length !== 1 || sent[0] !== expected) found.add(`the finish button reported ${JSON.stringify(sent)}, expected one message with ${expected}`);
    }
    const before = f.resizes();
    await sleep(1000);
    if (f.resizes() - before > 2) found.add("height keeps changing after the verdict");
  } finally {
    await f.close();
  }
  return found;
}

async function checkPage(browser, file, shots) {
  const name = `${path.basename(path.dirname(path.dirname(path.resolve(file))))}-${path.basename(file, ".html")}`;
  let runs;
  try {
    const html = fs.readFileSync(file, "utf8"), mission = missionOf(html);
    if (!mission) throw new Error("no mission data in the page: a hand-written mission is checked with check-frame.mjs");
    runs = await Promise.all(RUNS.map(([w, d]) => run(browser, html, mission, w, d, shots && path.join(shots, name))));
  } catch (e) {
    console.log(`${name}: could not be checked: ${String(e.message || e).split("\n")[0]}\nFAIL ${name}`);
    return false;
  }
  const byProblem = new Map(); // the same problem in several runs is printed once
  runs.forEach((set, i) => set.forEach((p) => byProblem.set(p, [...(byProblem.get(p) || []), tagOf(...RUNS[i])])));
  for (const [p, tags] of byProblem) console.log(`${name} ${tags.join(",")}: ${p}`);
  console.log(`${byProblem.size ? "FAIL" : "OK  "} ${name}`);
  return byProblem.size === 0;
}

let args;
try { args = parseArgs({ allowPositionals: true, options: { shots: { type: "string" } } }); } catch (e) { console.error(e.message); }
if (!args?.positionals.length) {
  console.error("usage: node check_play.mjs [--shots <dir>] <nodes/x.html> [<nodes/y.html> ...]");
  process.exitCode = 2;
} else {
  const browser = await launch().catch((e) => { if (e.code !== "UNAVAILABLE") throw e; console.error(e.message); });
  if (!browser) process.exitCode = 3;
  else {
    let ok = true;
    try { for (const file of args.positionals) ok = (await checkPage(browser, file, args.values.shots)) && ok; } finally { await browser.close(); }
    process.exitCode = ok ? 0 : 1;
  }
}
