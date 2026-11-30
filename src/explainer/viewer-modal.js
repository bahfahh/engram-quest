"use strict";
// Explainer viewer modal (Pro). Embeds a generated explainer page in a sandboxed iframe with the
// same srcdoc + postMessage embed as the lesson viewer: theme in, resize out. There is no scoring
// and no schedule — an explainer is reading material attached to a flashcard, so the modal is a
// plain reader with a source-note shortcut and delete.

const I = require("obsidian");
const { useBack } = require("../ui/back-nav");
const { addExpandToggle } = require("../ui/expand-frame");
const { PAGE_SCHEME_FOLLOW } = require("../ui/page-frame");
const { t: c, interpolate: K } = require("../i18n");
const { deleteExplainer, markViewed, toggleStateFlag, queueRegenerate, EXPLAINER_DIR } = require("./data");
const { composeSpecPage, specPath } = require("./compose");

// Hub UI helpers, loaded lazily: hub/ui pulls in modules that open this viewer.
function hubUi() { return require("../hub/ui"); }

class ExplainerViewerModal extends I.Modal {
  constructor(app, plugin, page, onChanged, hub) {
    super(app);
    this.plugin = plugin;
    this.hub = hub;
    this.page = page;          // meta json object ({ id, title, sourceCard, deck, ... })
    this.onChanged = onChanged; // called on close when state changed (viewed/star/complete/delete)
    this._handler = null;
    this._isOpen = false;
    this._iframe = null;
    this._dirty = false;        // reading state changed → refresh the list on close
    this._linkableNotes = new Set(); // only notes the page names (spec, or meta.notes) may be opened from it
    this._specCard = null;
  }

  onOpen() {
    useBack(this, () => this.close()); // also an iPhone edge swipe (src/ui/back-nav.js)
    const t = this.plugin.settings;
    const { contentEl, modalEl } = this;
    this._isOpen = true;
    hubUi().themedModal(this);
    modalEl.classList.add("lh-doc-frame-explainer");
    contentEl.classList.add("lh-doc-body", "lh-doc-body-gap6");
    addExpandToggle(this, t);

    // Title row — right padding reserves space for Obsidian's close (X) and the maximize button.
    const titleRow = contentEl.createEl("div", {
      attr: { style: "display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding-right:72px;" },
    });
    const titleText = this.page.title || this.page.id;
    titleRow.createEl("div", {
      text: titleText,
      attr: { style: "flex:1;min-width:0;font-size:16px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", title: titleText },
    });

    const ui = hubUi();
    const headerBtn = (cls = "") => titleRow.createEl("button", { cls: "lh-btn alt lh-vtog" + cls });

    // Source-note link — opens the flashcard's note this page explains.
    const srcPath = this.page.sourceCard && this.page.sourceCard.note;
    if (srcPath) {
      const name = String(srcPath).split("/").pop().replace(/\.md$/i, "");
      const srcBtn = headerBtn(" lh-vsrc");
      srcBtn.title = srcPath;
      ui.icon(srcBtn, "doc");
      srcBtn.createSpan({ text: name });
      srcBtn.addEventListener("click", () => {
        const file = this.app.vault.getAbstractFileByPath(srcPath);
        if (file) {
          this.app.workspace.openLinkText(file.path, "", false);
        } else {
          const fb = this.app.metadataCache.getFirstLinkpathDest(name, "");
          if (fb) this.app.workspace.openLinkText(fb.path, "", false);
          else new I.Notice(K(c(t, "EXPLAINER_SOURCE_NOT_FOUND"), { name }));
        }
      });
    }

    // Star + complete toggles (Lesson Academy pattern): icon-only, the pressed state is a tinted
    // face plus aria-pressed. Fire-and-forget persistence; the list refreshes on close via _dirty.
    const mkToggle = (flag, onGlyph, offGlyph, onTip, offTip, cls) => {
      const btn = headerBtn(" is-icon" + cls);
      btn.setAttribute("aria-label", onTip);
      const paint = () => {
        const active = !!this.page["_" + flag];
        btn.empty();
        ui.icon(btn, active ? onGlyph : offGlyph);
        btn.setAttribute("aria-label", active ? offTip : onTip);
        btn.setAttribute("aria-pressed", String(active));
        btn.classList.toggle("is-on", active);
      };
      paint();
      btn.addEventListener("click", async () => {
        try {
          const next = await toggleStateFlag(this.app.vault.adapter, this.page.id, flag);
          this.page["_" + flag] = next;
          this._dirty = true;
          paint();
        } catch (err) { console.warn("EngramQuest: explainer state toggle failed", err); }
      });
    };
    mkToggle("starred", "star", "star", c(t, "EXPLAINER_STAR_TIP"), c(t, "EXPLAINER_UNSTAR_TIP"), " is-star");
    mkToggle("completed", "circle-check", "circle", c(t, "EXPLAINER_COMPLETE_TIP"), c(t, "EXPLAINER_UNCOMPLETE_TIP"), "");

    const delBtn = headerBtn(" is-icon is-danger");
    delBtn.setAttribute("aria-label", c(t, "DELETE"));
    ui.icon(delBtn, "trash");
    delBtn.addEventListener("click", () => this._confirmDelete());

    // Auto-mark viewed on open (Lesson Academy behavior). Only dirties the list the first time.
    if (!this.page._viewed) {
      this.page._viewed = true;
      this._dirty = true;
      markViewed(this.app.vault.adapter, this.page.id).catch((err) =>
        console.warn("EngramQuest: explainer markViewed failed", err));
    }

    const box = contentEl.createEl("div", {
      attr: { style: "flex:1;min-height:0;border-radius:14px;overflow:hidden;background:var(--card);box-shadow:inset 0 0 0 1px var(--line)" },
    });
    const showError = (message) => {
      box.empty();
      box.createEl("div", {
        text: message,
        attr: { style: "padding:14px 16px;color:var(--text-error);background:var(--background-modifier-error);border:1px solid var(--background-modifier-error);border-radius:10px;font-size:13px;line-height:1.5" },
      });
    };

    const showInvalidSpec = (issues, card) => {
      box.empty();
      const wrap = box.createEl("div", { attr: { style: "padding:14px 16px;display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.5;color:var(--text-normal)" } });
      wrap.createEl("div", { text: c(t, "EXPLAINER_SPEC_INVALID") });
      const details = wrap.createEl("details", { attr: { style: "color:var(--text-muted)" } });
      details.createEl("summary", { text: c(t, "EXPLAINER_SPEC_DETAILS") });
      const list = details.createEl("ul");
      issues.forEach((issue) => list.createEl("li", { text: issue }));
      const again = wrap.createEl("button", { text: c(t, "EXPLAINER_SPEC_REGENERATE"), attr: { style: "align-self:flex-start" } });
      again.addEventListener("click", async () => {
        again.disabled = true;
        try {
          await queueRegenerate(this.app.vault.adapter, this.page, card);
          new I.Notice(c(t, "EXPLAINER_MARKED"));
        } catch (err) {
          again.disabled = false;
          console.error("EngramQuest: explainer regenerate failed", err);
          new I.Notice(c(t, "EXPLAINER_SPEC_REGENERATE_FAILED"));
        }
      });
    };

    // Message listener registered before the async load; onClose removes it. The iframe fills the
    // window and the page scrolls inside it, so the page's resize messages are not needed.
    this._handler = (event) => {
      if (!this._isOpen) return;
      const frame = this._iframe;
      if (frame && event.source && event.source !== frame.contentWindow) return;
      const data = event.data || {};
      if (data && data.type === "engram-quest-render-error" && frame && event.source === frame.contentWindow) {
        showInvalidSpec([String(data.message)], this._specCard);
        this._iframe = null;
      }
      if (data && data.type === "engram-quest-open-note" && frame && event.source === frame.contentWindow && this._linkableNotes.has(data.note)) {
        // A note opened behind the modals would look like nothing happened. An unresolved link
        // makes Obsidian create the note, which is what the page offers for a missing one.
        this.close();
        if (this.hub && typeof this.hub._minimize === "function") this.hub._minimize();
        this.app.workspace.openLinkText(data.note, "", false);
      }
    };
    window.addEventListener("message", this._handler);

    const htmlPath = `${EXPLAINER_DIR}/${this.page.id}.html`;
    const adapter = this.app.vault.adapter;
    (async () => {
      try {
        const dark = activeDocument.body.classList.contains("theme-dark");
        const hasSpec = await adapter.exists(specPath(this.page.id));
        let html;
        if (hasSpec) {
          const composed = await composeSpecPage(this.app, this.page.id, { dark });
          if (!this._isOpen) return;
          if (composed.issues) { showInvalidSpec(composed.issues, composed.card); return; }
          html = composed.html;
          this._linkableNotes = new Set(composed.notes);
          this._specCard = composed.card;
        } else {
          if (adapter.exists && !(await adapter.exists(htmlPath))) {
            showError(K(c(t, "EXPLAINER_FILE_NOT_FOUND"), { path: htmlPath }));
            return;
          }
          html = await adapter.read(htmlPath);
          // A page written as its own html file names the notes it links to in its meta; only
          // those may be opened from it, the same rule a composed page follows.
          if (Array.isArray(this.page.notes)) this._linkableNotes = new Set(this.page.notes.filter((n) => typeof n === "string"));
        }
        if (!this._isOpen) return;
        // A composed page and a layered page paint their own themed background and declare their
        // colour scheme; older pages assume white and leave the scrollbar to the browser.
        const themesItself = hasSpec || this.page.format === "layered";
        const iframe = box.createEl("iframe", {
          cls: themesItself ? "lh-doc-iframe" : "lh-doc-iframe eq-white-frame",
          attr: {
            sandbox: "allow-scripts",
            srcdoc: themesItself ? html : html + PAGE_SCHEME_FOLLOW,
          },
        });
        this._iframe = iframe;
        iframe.addEventListener("load", () => {
          iframe.contentWindow?.postMessage({
            type: "engram-quest-theme",
            dark: activeDocument.body.classList.contains("theme-dark"),
          }, "*");
        });
      } catch (error) {
        showError(String(error && error.message || error));
      }
    })();
  }

  _confirmDelete() {
    const t = this.plugin.settings;
    hubUi().confirmDialog(this.app, t, {
      title: K(c(t, "DELETE_CONFIRM_TITLE"), { name: this.page.title || this.page.id }),
      body: c(t, "EXPLAINER_DELETE_BODY"),
      onConfirm: async () => {
        try {
          await deleteExplainer(this.app.vault.adapter, this.page.id);
        } catch (err) {
          console.error("EngramQuest: explainer delete failed", err);
          new I.Notice(c(t, "EXPLAINER_DELETE_FAILED"));
          return;
        }
        new I.Notice(c(t, "EXPLAINER_DELETED"));
        this._dirty = false; // onChanged fires here; avoid a second refresh from onClose
        this.close();
        if (this.onChanged) this.onChanged();
      },
    });
  }

  onClose() {
    this._isOpen = false;
    if (this._handler) {
      window.removeEventListener("message", this._handler);
      this._handler = null;
    }
    this._iframe = null;
    this.contentEl.empty();
    if (this._dirty && this.onChanged) {
      this._dirty = false;
      this.onChanged();
    }
  }
}

module.exports = { ExplainerViewerModal };
