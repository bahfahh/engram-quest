import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { MOBILE_GRID_FIX } from "../src/lessons/viewer-modal.js";

const root = path.resolve(__dirname, "..");

// Runs the viewer's appended script against a fake page holding one three-column grid, 300px wide,
// on a phone-width viewport. Returns the grid's inline grid-template-columns afterwards.
function runGridFix(bodyClasses) {
  const grid = { clientWidth: 300, style: { gridTemplateColumns: "" } };
  const document = {
    readyState: "complete",
    body: { classList: { contains: (name) => bodyClasses.includes(name) } },
    querySelectorAll: () => [grid],
    addEventListener() {},
  };
  const window = { innerWidth: 390, addEventListener() {} };
  const getComputedStyle = () => ({ display: "grid", gridTemplateColumns: "100px 100px 100px" });
  const script = MOBILE_GRID_FIX.replace(/<\/?script>/g, "");
  new Function("window", "document", "getComputedStyle", script)(window, document, getComputedStyle);
  return grid.style.gridTemplateColumns;
}

describe("lesson viewer phone rescue", () => {
  it("collapses a narrow grid in a lesson without the house style", () => {
    expect(runGridFix([])).toBe("1fr");
  });

  it("leaves a house-style lesson's grids alone", () => {
    expect(runGridFix(["lz"])).toBe("");
  });
});

describe("lesson house style assets", () => {
  it("every file the installer lists for a skill exists in skills/", () => {
    const installer = fs.readFileSync(path.join(root, "src/skills/installer.js"), "utf8");
    const sources = [...installer.matchAll(/source:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(sources.length).toBeGreaterThan(20);
    const missing = sources.filter((s) => !fs.existsSync(path.join(root, "skills", s)));
    expect(missing).toEqual([]);
  });

  it("every file a skill's build scripts load at run time is installed with them", () => {
    const installer = fs.readFileSync(path.join(root, "src/skills/installer.js"), "utf8");
    const sources = new Set([...installer.matchAll(/source:\s*"([^"]+)"/g)].map((m) => m[1]));
    const skills = path.join(root, "skills");
    const under = (dir) => fs.readdirSync(path.join(skills, dir), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => path.relative(skills, path.join(e.parentPath || e.path, e.name)).split(path.sep).join("/"));
    // The page kit is imported file by file when a page is built, and the quest player's scripts
    // import each other and inline every asset: one file left out breaks the build on the user's side.
    const needed = [
      ...under("explainer/assets/react-kit"),
      ...under("explainer/scripts"),
      ...under("quest-map/assets"),
      ...under("quest-map/scripts").filter((f) => f.endsWith(".mjs")),
    ];
    expect(needed.length).toBeGreaterThan(15);
    expect(needed.filter((f) => !sources.has(f))).toEqual([]);
  });

  it("the stylesheet has a scheme for every colour the plugin can give a course", () => {
    const data = fs.readFileSync(path.join(root, "src/lessons/data.js"), "utf8");
    const names = data.slice(data.indexOf("const SCHEME_NAMES"), data.indexOf("];", data.indexOf("const SCHEME_NAMES"))).match(/"([a-z]+)"/g).map((s) => s.slice(1, -1));
    const css = fs.readFileSync(path.join(root, "skills/lesson-academy/assets/lesson-base.css"), "utf8");
    expect(names.length).toBe(12);
    // indigo is the default palette on .lz; every other scheme needs a light and a dark rule
    const missing = names.filter((n) => n !== "indigo" && !(css.includes(`.c-${n}{`) && css.includes(`.c-${n}.dark{`)));
    expect(missing).toEqual([]);
  });

  // The window scrollbar takes its colour from <html>'s color-scheme, not from the page's own colours
  // (ticket-022). The shared script marks <html> while the theme is dark and the stylesheet answers that
  // mark; a light lesson gets no rule, so it is unchanged. The stylesheet avoids :has because the Obsidian
  // automated review flags it (the quest stylesheet keeps the same promise).
  describe("window scrollbar follows the theme", () => {
    const read = (file) => fs.readFileSync(path.join(root, "skills/lesson-academy/assets", file), "utf8");

    // Runs the shared script on a page with nothing in it and lets the plugin (the parent window) send a theme.
    function runShared() {
      const classes = () => { const on = new Set(); return { on, toggle: (name, force) => (force ? on.add(name) : on.delete(name)) }; };
      const body = { classList: classes() }, root = { classList: classes() }, parent = {};
      const handlers = {};
      const document = { body, documentElement: root, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
      const window = { parent, addEventListener: (type, fn) => { handlers[type] = fn; } };
      new Function("window", "document", `${read("lesson-base.js")}\nreturn LZ;`)(window, document);
      const send = (dark) => handlers.message({ source: parent, data: { type: "engram-quest-theme", dark } });
      return { send, body: body.classList.on, root: root.classList.on };
    }

    it("the script marks <html> together with <body>, and clears both for a light theme", () => {
      const page = runShared();
      page.send(true);
      expect([[...page.body], [...page.root]]).toEqual([["dark"], ["lz-dark"]]);
      page.send(false);
      expect([[...page.body], [...page.root]]).toEqual([[], []]);
    });

    it("the stylesheet's only colour-scheme rule answers that mark, so light is unchanged", () => {
      const css = read("lesson-base.css").replace(/\/\*[\s\S]*?\*\//g, "");
      const rules = (css.match(/[^{}]*\{[^{}]*color-scheme\s*:[^{}]*\}/g) || []).map((rule) => rule.replace(/\s+/g, "").replace(/;?\}$/, "}"));
      expect(rules).toEqual(["html.lz-dark{color-scheme:dark}"]);
      expect(css).not.toMatch(/:has\(/);
    });
  });

  const asset = (file) => fs.readFileSync(path.join(root, "skills/lesson-academy/assets", file), "utf8");

  // A figure with independent yes/no conditions needs a control of the page's own; without one, lessons
  // brought in a second component look. The switch keeps its state on itself and tells the figure.
  it("a switch flips by itself and reports its name and state to the figure", () => {
    const attrs = { "aria-pressed": null }, heard = [];
    const button = {
      dataset: { name: "export" },
      getAttribute: (k) => attrs[k],
      setAttribute: (k, v) => { attrs[k] = String(v); },
      addEventListener: (type, fn) => { button.click = fn; },
      dispatchEvent: (e) => heard.push([e.type, e.bubbles, e.detail]),
    };
    const classes = () => ({ toggle() {} });
    const document = { body: { classList: classes() }, documentElement: { classList: classes() }, querySelector: () => null, querySelectorAll: (sel) => (sel === "button.tog" ? [button] : []), addEventListener() {} };
    new Function("window", "document", asset("lesson-base.js"))({ parent: {}, addEventListener() {} }, document);
    expect([button.type, attrs["aria-pressed"]]).toEqual(["button", "false"]);   // off until the lesson says otherwise
    button.click();
    button.click();
    expect(heard).toEqual([["lz:toggle", true, { name: "export", on: true }], ["lz:toggle", true, { name: "export", on: false }]]);
    expect(attrs["aria-pressed"]).toBe("false");
    expect(asset("lesson-base.css")).toMatch(/\.tog\[aria-pressed=true\]\{/);
  });
});
