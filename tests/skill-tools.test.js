import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";
import { spawnSync } from "child_process";

// The skills' Node tools run on the learner's own machine, from an installed copy of the skill, with their
// packages kept in a tools folder outside any vault. These tests run the scripts the way an AI would against
// an empty tools folder (what they must do when the packages are not there), and read the installer's table
// for where each script lands. Nothing here installs a package or opens a browser.
vi.setConfig({ testTimeout: 60000 });

const root = path.resolve(__dirname, "..");
const skills = path.join(root, "skills");
let tools;
beforeAll(() => { tools = fs.mkdtempSync(path.join(os.tmpdir(), "eq-tools-")); });
afterAll(() => { fs.rmSync(tools, { recursive: true, force: true }); });

const run = (script, ...args) => {
  const r = spawnSync(process.execPath, [path.join(skills, script), ...args], { encoding: "utf8", env: { ...process.env, ENGRAM_QUEST_TOOLS: tools } });
  return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
};

describe("build_page.mjs", () => {
  const build = (...args) => run("explainer/scripts/build_page.mjs", ...args);
  const kit = () => path.join(tools, "explainer-kit");
  const withApp = (folder) => { fs.mkdirSync(folder, { recursive: true }); fs.writeFileSync(path.join(folder, "App.tsx"), "export default function App() { return null; }\n"); return folder; };
  const page = (name) => withApp(path.join(kit(), "pages", name));
  const out = (name) => path.join(tools, "out", name);

  it("--where names the packages folder and the page sources folder, both inside the tools folder", () => {
    const r = build("--where");
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain(`packages: ${kit()}`);
    expect(r.out).toContain(path.join(kit(), "pages"));
  });

  it("stops with code 3 and the one install command when the packages are missing, installing and writing nothing", () => {
    const r = build(page("p"), out("p.html"));
    expect(r.code, r.out).toBe(3);
    expect(r.out).toContain(`npm install --prefix "${kit()}" --no-audit --no-fund`);
    expect(fs.existsSync(path.join(kit(), "package.json"))).toBe(true);   // what that command installs from
    expect(fs.existsSync(path.join(kit(), "node_modules"))).toBe(false);
    expect(fs.existsSync(out("p.html"))).toBe(false);
  });

  it("refuses a page folder outside the page sources folder, where the packages cannot be found from", () => {
    const r = build(withApp(path.join(tools, "elsewhere")), out("o.html"));
    expect(r.code, r.out).toBe(1);
    expect(r.out).toContain(`must be a folder inside ${path.join(kit(), "pages")}`);
    expect(fs.existsSync(out("o.html"))).toBe(false);
  });

  it("refuses an output that is not an .html file, and a wrong number of arguments", () => {
    const swapped = build(out("q.html"), path.join(page("q"), "App.tsx"));
    expect(swapped.code).toBe(1);
    expect(swapped.out).toContain("the output must be an .html file");
    expect(fs.readFileSync(path.join(page("q"), "App.tsx"), "utf8")).toContain("export default");   // the source is untouched
    const none = build();
    expect(none.code).toBe(1);
    expect(none.out).toContain("usage: node build_page.mjs");
  });
});

describe("check-frame.mjs and check_play.mjs", () => {
  const checks = ["shared/check-frame.mjs", "quest-map/scripts/check_play.mjs"];
  // Node looks for a package from the tools folder upward, so a copy higher up on this machine would be found.
  const reachable = (() => { try { createRequire(path.join(os.tmpdir(), "eq-tools-x", "from-here.js")).resolve("playwright-core"); return true; } catch { return false; } })();

  it.skipIf(reachable)("stop with code 3 and the install command when playwright-core is not installed", () => {
    for (const script of checks) {
      const r = run(script, path.join(tools, "page.html"));
      expect(r.code, r.out).toBe(3);
      expect(r.out).toContain(`npm install --prefix "${tools}" playwright-core`);
    }
  });

  it("say how they are used, with code 2, when given no page", () => {
    for (const script of checks) {
      const r = run(script);
      expect(r.code, r.out).toBe(2);
      expect(r.out).toMatch(/^usage: node /m);
    }
  });
});

describe("where the installer puts the tools", () => {
  const text = fs.readFileSync(path.join(root, "src/skills/installer.js"), "utf8");
  const table = text.slice(text.indexOf("const MODULE_ASSETS = {"), text.indexOf("const RETIRED_ASSETS"));
  // { "<module>": [{ source, target }, ...] }
  const assets = Object.fromEntries([...table.matchAll(/^ {4}"([a-z-]+)": \[([\s\S]*?)^ {4}\]/gm)].map(([, id, body]) => [
    id, [...body.matchAll(/source:\s*"([^"]+)",\s*target:\s*"([^"]+)"/g)].map(([, source, target]) => ({ source, target })),
  ]));

  it("a script or asset keeps its place inside the skill folder, so the scripts still find each other", () => {
    const moved = [];
    for (const id of ["quest-map", "explainer"]) {
      const own = assets[id].filter((a) => a.source.startsWith(`${id}/scripts/`) || a.source.startsWith(`${id}/assets/`));
      expect(own.length).toBeGreaterThan(5);
      moved.push(...own.filter((a) => a.target !== a.source.slice(id.length + 1)));
    }
    expect(moved).toEqual([]);
  });

  it("every Node script a skill tells the AI to run is installed where the skill says it is", () => {
    const missing = [];
    for (const id of ["quest-map", "lesson-academy", "explainer"]) {
      const folder = path.join(skills, id);
      const docs = ["skills.md", ...fs.readdirSync(path.join(folder, "references")).filter((f) => f.endsWith(".md")).map((f) => `references/${f}`)];
      const named = new Set(docs.flatMap((doc) => [...fs.readFileSync(path.join(folder, doc), "utf8").matchAll(/\bnode (?:<[^>\n]+>\/)?scripts\/([\w-]+\.mjs)/g)].map((m) => m[1])));
      expect(named.size, id).toBeGreaterThan(0);
      const targets = new Set(assets[id].map((a) => a.target));
      missing.push(...[...named].filter((name) => !targets.has(`scripts/${name}`)).map((name) => `${id}: scripts/${name}`));
    }
    expect(missing).toEqual([]);
  });
});
