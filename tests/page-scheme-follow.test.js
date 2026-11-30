// The script the viewers append to an older lesson or Deep Dive page (ticket-087). Those pages turn
// dark without declaring a colour scheme, so the browser drew a white scrollbar down a dark page.
// The script reads the background the page paints and sets the matching colour scheme on <html>.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { PAGE_SCHEME_FOLLOW } from "../src/ui/page-frame.js";

// Runs the script against a fake page. `colors` gives the background of <html> and <body> as
// [r, g, b, a] or null for none; it can be changed afterwards and `restyle()` tells the page so.
function runOn(colors) {
  const root = { style: { colorScheme: "" } };
  const body = {};
  let filled = null;
  const probe = {
    clearRect() {},
    set fillStyle(color) { filled = color; },
    fillRect() {},
    getImageData: () => ({ data: filled || [0, 0, 0, 0] }),
  };
  const observers = [];
  const listeners = {};
  const document = {
    readyState: "complete",
    documentElement: root,
    body,
    createElement: () => ({ getContext: () => probe }),
    addEventListener() {},
  };
  const window = { addEventListener: (type, fn) => { listeners[type] = fn; }, setTimeout: (fn) => fn() };
  const getComputedStyle = (el) => ({ backgroundColor: el === root ? colors.html : colors.body });
  class MutationObserver { constructor(fn) { observers.push(fn); } observe() {} }

  const script = PAGE_SCHEME_FOLLOW.replace(/<\/?script>/g, "");
  new Function("window", "document", "getComputedStyle", "MutationObserver", script)(window, document, getComputedStyle, MutationObserver);
  return { root, restyle: () => observers.forEach((fn) => fn()), message: () => listeners.message({}) };
}

describe("page colour scheme follows the page's own background", () => {
  it("marks a page with a dark background as dark", () => {
    expect(runOn({ html: null, body: [13, 17, 23, 255] }).root.style.colorScheme).toBe("dark");
    expect(runOn({ html: [20, 20, 24, 255], body: null }).root.style.colorScheme).toBe("dark");
  });

  it("marks a page with a light background as light", () => {
    expect(runOn({ html: null, body: [250, 250, 248, 255] }).root.style.colorScheme).toBe("light");
  });

  it("reads <html> first, because that is what fills the window", () => {
    expect(runOn({ html: [255, 255, 255, 255], body: [10, 10, 10, 255] }).root.style.colorScheme).toBe("light");
  });

  it("leaves a page alone when its background is not a plain colour", () => {
    expect(runOn({ html: null, body: null }).root.style.colorScheme).toBe("");
    expect(runOn({ html: [0, 0, 0, 0], body: [0, 0, 0, 40] }).root.style.colorScheme).toBe("");
  });

  it("follows the page when it restyles itself or is told the theme", () => {
    const colors = { html: null, body: [250, 250, 248, 255] };
    const page = runOn(colors);
    colors.body = [22, 24, 28, 255];
    page.restyle();
    expect(page.root.style.colorScheme).toBe("dark");
    colors.body = [250, 250, 248, 255];
    page.message();
    expect(page.root.style.colorScheme).toBe("light");
  });
});

describe("which pages get it", () => {
  const source = (file) => fs.readFileSync(file, "utf8");

  it("every lesson", () => {
    expect(source("src/lessons/viewer-modal.js")).toMatch(/srcdoc: html \+ MOBILE_GRID_FIX \+ PAGE_SCHEME_FOLLOW/);
  });

  it("an older Deep Dive html page, but not a composed or layered page, which declares its own scheme", () => {
    expect(source("src/explainer/viewer-modal.js")).toMatch(/srcdoc: themesItself \? html : html \+ PAGE_SCHEME_FOLLOW/);
  });
});
