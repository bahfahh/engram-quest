"use strict";
// expand-frame.js
// The maximize / restore button on the windows that show pages an AI made (a lesson, a Deep Dive,
// the quest map and a quest page). On a computer those pages often carry wide diagrams and
// interactions, so the window can grow to fill Obsidian like a browser tab (class lh-frame-max,
// src/styles/index.js). A phone already gives these windows the whole screen, so there is no button
// there. The choice holds for every such window until Obsidian restarts.

const I = require("obsidian");
const { t: c } = require("../i18n");

let expanded = false;

/**
 * Adds the button to the modal's top-right corner, beside Obsidian's close button.
 * onChange runs after the window changes size, for windows that lay themselves out by width.
 * Returns setEnabled(on): off hides the button and gives the window its normal size back.
 */
function addExpandToggle(modal, settings, onChange) {
  if (!I.Platform || I.Platform.isMobile) return () => {};
  const { modalEl } = modal;
  const btn = modalEl.createEl("button", { cls: "lh-frame-toggle clickable-icon" });
  let enabled = true;
  const paint = () => {
    modalEl.toggleClass("lh-frame-max", enabled && expanded);
    btn.toggle(enabled);
    btn.empty();
    I.setIcon(btn, expanded ? "minimize-2" : "maximize-2");
    const label = c(settings, expanded ? "FRAME_RESTORE" : "FRAME_EXPAND");
    btn.setAttribute("aria-label", label);
  };
  paint();
  btn.addEventListener("click", () => {
    expanded = !expanded;
    paint();
    if (onChange) onChange(expanded);
  });
  return (on) => {
    enabled = Boolean(on);
    paint();
  };
}

module.exports = { addExpandToggle };
