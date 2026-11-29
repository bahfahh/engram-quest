// A page frame's white backdrop (ticket-086). A quest, lesson or older Deep Dive page that paints no
// background of its own gets white from its frame. When that white reached the frame's edges it
// showed as a bright hairline beside the page in dark mode, wherever an edge fell between device
// pixels. The white now comes from one stylesheet class and stops short of the edges.
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const css = require("../src/styles/index.js");

const rule = (css.match(/\.eq-white-frame\s*\{([^}]*)\}/) || [])[1] || "";
// Each createEl("iframe", { ... }) call in a file, as source text.
const frames = (file) => fs.readFileSync(file, "utf8").match(/createEl\("iframe",[\s\S]*?\}\);/g) || [];

describe("page frame white backdrop", () => {
  it("is white that stops 2px short of every edge of the frame", () => {
    expect(rule).toMatch(/background:\s*linear-gradient\(#fff,\s*#fff\) center \/ calc\(100% - 4px\) calc\(100% - 4px\) no-repeat/);
  });

  it("is the only background a page frame gets", () => {
    for (const file of ["src/quest/modal.js", "src/lessons/viewer-modal.js", "src/explainer/viewer-modal.js"]) {
      const calls = frames(file);
      expect(calls.length, file).toBeGreaterThan(0);
      for (const call of calls) expect(call, file).not.toMatch(/background\s*:/);
    }
  });

  it("is on both quest frames and the lesson frame", () => {
    const quest = frames("src/quest/modal.js");
    expect(quest).toHaveLength(2);
    for (const call of [...quest, ...frames("src/lessons/viewer-modal.js")]) expect(call).toContain("eq-white-frame");
  });
});
