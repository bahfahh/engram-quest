import { describe, expect, it } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

// A "*/" inside a comment (a glob like src/*/x.js) ends the comment early; the browser then drops
// the next rule without a word. The lesson window lost its size that way.
const SHEETS = ["../src/styles/index.js", "../src/styles/hub-pages.js", "../src/styles/hub.js", "../src/styles/help-start.js", "../src/videos/styles.js"];

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

describe("plugin stylesheets", () => {
  for (const path of SHEETS) {
    const mod = require(path);
    const css = typeof mod === "string" ? mod : Object.values(mod).filter((v) => typeof v === "string").join("\n");
    it(`${path} has no comment that ends early`, () => {
      expect(stripComments(css)).not.toContain("*/");
    });
  }

  it("keeps the rules that size the reading windows", () => {
    const css = stripComments(require("../src/styles/index.js"));
    for (const cls of ["lh-doc-frame-lesson", "lh-doc-frame-explainer", "qm-viewer-frame", "qm-modal-frame-xl", "lh-doc-iframe", "lh-frame-toggle"]) {
      expect(css, cls).toMatch(new RegExp(`(^|[\\s}])\\.${cls}\\s*\\{`));
    }
    expect(css).toMatch(/\.modal\.lh-frame-max\s*\{/);
  });
});
