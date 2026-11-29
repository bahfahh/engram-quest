#!/usr/bin/env node
// Checks a built HTML page the way the EngramQuest plugin shows it: in a sandboxed
// <iframe srcdoc>, at two widths, in light and dark.
//   node check-frame.mjs [--sandbox "<attribute value>"] [--shots <dir>] <page.html> [<page.html> ...]
// Exit code: 0 all pages passed, 1 a page failed, 2 bad usage, 3 the check could not run here
// (playwright-core or a browser is missing). Other scripts can import launch / openFrame / RUNS.
// --shots saves the page with every layer open at 750 px light and 300 px light and dark; a long
// page comes as numbered pieces.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const unavailable = (message) => Object.assign(new Error(message), { code: "UNAVAILABLE" });

// [frame width in CSS px, dark]
export const RUNS = [[750, false], [750, true], [300, false], [300, true]];
const runTag = (width, dark) => `${width}${dark ? "d" : "l"}`;

// playwright-core lives in a tools folder outside any vault, so no skill folder carries node_modules.
function loadPlaywright() {
  const tools = path.resolve(process.env.ENGRAM_QUEST_TOOLS || path.join(os.homedir(), ".engram-quest", "tools"));
  try { return createRequire(path.join(tools, "resolve-from-here.js"))("playwright-core"); } catch (e) {
    if (e.code !== "MODULE_NOT_FOUND") throw e;
    throw unavailable(`playwright-core is not installed (looked in ${tools}).\nInstall it once with:\n  npm install --prefix "${tools}" playwright-core`);
  }
}

// Prefers the browser the user already has; nothing is downloaded by this script.
export async function launch() {
  const { chromium } = loadPlaywright();
  for (const channel of ["chrome", "msedge", undefined]) {
    try { return await chromium.launch({ channel, headless: true }); } catch { /* try the next one */ }
  }
  throw unavailable("No browser could be launched: install Google Chrome or Microsoft Edge.");
}

// The host page stands in for the plugin's modal. Message names and the theme-on-load handshake
// are the plugin's contract with a page; an absent resize message leaves a fixed 800px frame.
const HOST_URL = "https://engram-quest-host.test/";
const HOST = `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:#fff}iframe{display:block;border:0;background:#fff;height:800px}</style>
<script>
window.__mount = (html, sandbox, width, dark) => new Promise((done) => {
  const f = document.createElement("iframe");
  f.setAttribute("sandbox", sandbox); // set before navigating, or the flags do not apply
  f.style.width = width + "px";
  f.addEventListener("load", () => { f.contentWindow.postMessage({ type: "engram-quest-theme", dark }, "*"); done(); });
  setTimeout(done, 10000); // a page that never finishes loading is still probed
  window.addEventListener("message", (e) => {
    if (e.source !== f.contentWindow) return;
    let copy; try { copy = JSON.parse(JSON.stringify(e.data)); } catch { copy = String(e.data); }
    window.__eqPost(copy).catch(() => {});
    // The plugin clamps this to the window; here the frame grows to the whole page so nothing is hidden.
    if (copy && copy.type === "engram-quest-resize") f.style.height = Math.max(180, Math.round(Number(copy.height) || 0)) + "px";
  });
  f.srcdoc = html;
  document.body.appendChild(f);
});
</script>`;

// Runs inside the frame. Hidden elements and the inside of a closed <details> are not what a
// reader sees, and 1px "sr-only" elements are not tap targets, so none of them count.
function probeInFrame() {
  const doc = document.documentElement, W = doc.clientWidth;
  const vis = (el) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none"
      && !el.closest("[hidden]") && !el.closest("details:not([open]) > :not(summary)");
  };
  const name = (el) => {
    const t = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30);
    return t ? `${el.tagName.toLowerCase()} "${t}"` : el.tagName.toLowerCase();
  };
  const h = (el) => Math.round(el.getBoundingClientRect().height);
  const all = [...document.querySelectorAll("body *")].filter(vis);
  return {
    overflowX: doc.scrollWidth - W,
    wide: all.filter((el) => el.getBoundingClientRect().right > W + 1 && !el.closest("[data-radix-popper-content-wrapper]")).slice(0, 5).map(name),
    small: [...new Set(all.filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      && parseFloat(getComputedStyle(el).fontSize) < 12).map(name))].slice(0, 6),
    // Text in an SVG is scaled with the drawing, so its size on screen is its font size times that scale.
    drawn: [...new Set([...document.querySelectorAll("svg text")].filter((el) => vis(el) && el.textContent.trim()).map((el) => {
      const m = el.getScreenCTM(), px = parseFloat(getComputedStyle(el).fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
      return px < 11.5 ? `${name(el)} ${Math.round(px)}px` : null;
    }).filter(Boolean))].slice(0, 6),
    // Inline controls inside a paragraph are not stand-alone tap targets; a Radix slider's real
    // hit area is its wrapper, not the 16px thumb.
    taps: [...document.querySelectorAll("button, summary, input, select, [role=tab], [role=slider], [data-pick]")]
      .filter((el) => vis(el) && !el.closest("p") && h(el.closest("[data-orientation]:not([role=slider])") || el) < 36)
      .slice(0, 6).map((el) => `${name(el)} ${h(el)}px`),
    // Sideways only: a popover below the fold can be scrolled to, one past the side edge cannot.
    popovers: [...document.querySelectorAll("[data-radix-popper-content-wrapper] > *, [role=dialog], [role=tooltip]")].filter(vis)
      .map((el) => ({ n: name(el), l: Math.round(el.getBoundingClientRect().left), r: Math.round(el.getBoundingClientRect().right) }))
      .filter((p) => p.l < -1 || p.r > W + 1).map((p) => `${p.n} ${p.l}..${p.r} in ${W}px`),
  };
}

// One page in one state: width px wide (CSS px), light or dark, inside <iframe sandbox="...">.
export async function openFrame(browser, { html, width, dark = false, sandbox = "allow-scripts" }) {
  const VIEW_H = 900, SHOT_H = 1500;
  // hasTouch like a phone; the viewport is as wide as the frame so the frame is the whole window.
  const ctx = await browser.newContext({ viewport: { width, height: VIEW_H }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [], messages = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
  page.on("pageerror", (e) => errors.push(String(e.message || e).slice(0, 160)));
  await page.exposeFunction("__eqPost", (d) => { messages.push(d); });
  // Served from a fake origin, not setContent: a sandboxed srcdoc frame inside an about:blank host
  // crashes current Chrome.
  await page.route(HOST_URL, (r) => r.fulfill({ contentType: "text/html", body: HOST }));
  await page.goto(HOST_URL);
  await page.evaluate(([h, s, w, d]) => window.__mount(h, s, w, d), [html, sandbox, width, dark]);
  const iframe = page.locator("iframe");
  const frame = await (await iframe.elementHandle()).contentFrame();
  await sleep(700); // let scripts, fonts and first resize messages settle
  const resizes = () => messages.filter((m) => m && m.type === "engram-quest-resize").length;

  return {
    page, frame, errors, messages, resizes,
    async probe(where) {
      const p = await frame.evaluate(probeInFrame), j = JSON.stringify;
      const out = [...new Set(errors)].slice(0, 3).map((e) => `script error: ${e}`);
      if (p.overflowX > 1) out.push(`sideways overflow ${p.overflowX}px: ${j(p.wide)}`);
      if (p.small.length) out.push(`text under 12px: ${j(p.small)}`);
      if (p.drawn.length) out.push(`text in a drawing under 12px on screen: ${j(p.drawn)}`);
      if (p.taps.length) out.push(`tap target under 36px: ${j(p.taps)}`);
      if (p.popovers.length) out.push(`popover leaves the frame: ${j(p.popovers)}`);
      return out.map((s) => (where ? `${where}: ${s}` : s));
    },
    // An iframe paints only what is inside the viewport, so frame and viewport are made as tall as
    // the page for the shot (Chromium caps a capture at about 16000px), then put back. A page taller
    // than SHOT_H is saved in pieces (x-1.png, x-2.png, ...), because a long strip shrunk to fit a
    // viewer cannot be read. Returns the files written.
    async shot(file) {
      const h = await frame.evaluate(() => Math.ceil(Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)));
      const was = await iframe.evaluate((e) => e.style.height);
      const viewH = Math.min(h + 40, 16000), files = [];
      await iframe.evaluate((e, px) => { e.style.height = px + "px"; }, h);
      await page.setViewportSize({ width, height: viewH });
      await sleep(350);
      await frame.evaluate(() => window.scrollTo(0, 0));
      fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
      const box = await iframe.boundingBox(), end = Math.min(h, viewH - box.y);
      if (end <= SHOT_H) { await iframe.screenshot({ path: file }); files.push(file); }
      else for (let y = 0, n = 1; y < end; y += SHOT_H, n++) {
        const piece = file.replace(/(\.png)?$/i, `-${n}.png`);
        await page.screenshot({ path: piece, clip: { x: box.x, y: box.y + y, width: box.width, height: Math.min(SHOT_H, end - y) } });
        files.push(piece);
      }
      await iframe.evaluate((e, v) => { e.style.height = v; }, was);
      await page.setViewportSize({ width, height: VIEW_H });
      return files;
    },
    close: () => ctx.close(),
  };
}

const SHOT_TAGS = ["750l", "300l", "300d"];

// One run of the check; returns the set of distinct problem strings.
async function checkRun(browser, html, width, dark, sandbox, shotBase) {
  const tag = runTag(width, dark), found = new Set();
  const f = await openFrame(browser, { html, width, dark, sandbox });
  const collect = async () => (await f.probe()).forEach((p) => found.add(p));
  const openAll = () => f.frame.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
  try {
    await collect();
    await openAll();
    if (shotBase && SHOT_TAGS.includes(tag)) await f.shot(`${shotBase}-${tag}.png`);
    const buttons = f.frame.locator("button");
    for (let i = 0, n = await buttons.count(); i < n; i++) {
      try {
        const b = buttons.nth(i);
        if (!(await b.isVisible()) || (await b.isDisabled())) continue;
        await b.click({ timeout: 1500 });
      } catch { continue; } // a button that goes away or re-renders mid-loop is fine
      await sleep(60);
      await collect(); // a popover this tap opened is probed while it is open
      await f.page.keyboard.press("Escape"); // and closed again before the next tap
    }
    // A slider is taken to both ends and one step in: the states no tap reaches.
    const sliders = f.frame.locator("[role=slider], input[type=range]");
    for (let i = 0, n = await sliders.count(); i < n; i++) {
      try {
        const s = sliders.nth(i);
        if (!(await s.isVisible()) || (await s.isDisabled())) continue;
        for (const key of ["End", "Home", "ArrowRight"]) {
          await s.press(key, { timeout: 1500 });
          await sleep(60);
          await collect();
        }
      } catch { continue; }
    }
    await openAll();
    await sleep(500);
    await collect();
    // A settled page stops asking for a new height. Pages that never ask scroll inside a fixed
    // frame, so their own height is sampled too.
    const before = f.resizes(), heights = [];
    for (let i = 0; i < 5; i++) {
      heights.push(await f.frame.evaluate(() => document.documentElement.scrollHeight));
      await sleep(200);
    }
    const flips = heights.filter((v, i) => i && v !== heights[i - 1]).length;
    if (f.resizes() - before > 2 || flips > 2) found.add("height keeps changing after the page settled");
  } finally {
    await f.close();
  }
  return found;
}

async function checkPage(browser, file, sandbox, shots) {
  const name = path.basename(file, path.extname(file));
  let runs;
  try {
    const html = fs.readFileSync(file, "utf8"), base = shots && path.join(shots, name);
    runs = await Promise.all(RUNS.map(([w, d]) => checkRun(browser, html, w, d, sandbox, base)));
  } catch (e) {
    console.log(`${name}: could not be checked: ${String(e.message || e).split("\n")[0]}\nFAIL ${name}`);
    return false;
  }
  const byProblem = new Map(); // the same problem in several runs is printed once
  runs.forEach((set, i) => set.forEach((p) => byProblem.set(p, [...(byProblem.get(p) || []), runTag(...RUNS[i])])));
  for (const [p, tags] of byProblem) console.log(`${name} ${tags.join(",")}: ${p}`);
  console.log(`${byProblem.size ? "FAIL" : "OK  "} ${name}`);
  return byProblem.size === 0;
}

async function main() {
  const usage = 'usage: node check-frame.mjs [--sandbox "<attribute value>"] [--shots <dir>] <page.html> [<page.html> ...]';
  let args;
  try { args = parseArgs({ allowPositionals: true, options: { sandbox: { type: "string" }, shots: { type: "string" } } }); } catch (e) { console.error(e.message); }
  if (!args?.positionals.length) { console.error(usage); return 2; }
  const browser = await launch().catch((e) => { if (e.code !== "UNAVAILABLE") throw e; console.error(e.message); });
  if (!browser) return 3;
  try {
    let ok = true;
    for (const file of args.positionals) ok = (await checkPage(browser, file, args.values.sandbox ?? "allow-scripts", args.values.shots)) && ok;
    return ok ? 0 : 1;
  } finally {
    await browser.close();
  }
}

// Importing this file must not run the CLI.
const real = (p) => fs.realpathSync.native(p);
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) process.exitCode = await main();
