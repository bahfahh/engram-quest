# Layered pages

A layered page is a Deep Dive written as one React component from a small kit of finished
pieces and built into a single HTML file. Read this when the skill's "Choose how the page is
made" sends a page here. It needs Node 18 or newer; without it, write a spec page.

## Contents

1. What the reader should get
2. Writing the page
3. The kit
4. Build
5. Check, then look
6. Meta, and what stays behind

## 1. What the reader should get

These are what a good layered page achieves. They are criteria, not an order of sections: the
subject decides what the page consists of, and two pages on unlike subjects come out built
differently.

- **The answer comes first.** Right after the heading, and the card when the page comes from
  one, the reader gets the answer in plain words. Everything below builds on that, so a reader
  who stops there has still been helped.
- **Depth can be passed.** Reasons, the mechanism, further cases sit in layers the reader opens
  or skips. Each layer says, closed, what opening it gives. The page reads as complete with
  every layer closed.
- **One new thing at a time.** Each part adds one term, one figure or one control. Whatever a
  control operates on, the reader has already met as a still picture or in words.
- **One look.** The page is composed from the kit's pieces and its colour tokens. A page that
  invents its own widgets reads as harder than it is.
- **A control shows and never asks.** It is there only where changing something and watching
  the result is quicker to understand than reading about it. A page has at most one on its
  main line, the one that carries the mechanism; a control that only lets the reader try
  their own numbers goes in a layer. When there are only three or four cases, set them side
  by side instead of making a control. No part of the page poses a question, marks a choice
  right or wrong, hides an answer to be recalled, or counts anything.
- **Colour describes the thing shown.** A value past its limit, a step that fails, a path that
  holds. It is never a verdict on what the reader did.

## 2. Writing the page

`node <this skill's folder>/scripts/build_page.mjs --where` prints two folders outside the
vault: where the kit's packages are installed, and where page sources are kept. Make a folder
for the page there, named by its `id`, and write one file in it, `App.tsx`:

```tsx
import { Page } from "@kit/ui";
import { Answer } from "@kit/blocks";

export default function App() {
  return (
    <Page lang="en" kicker="…" title="…" hook="…" card={{ label: "Card", q: "…", a: "…" }}>
      <Answer label="…"><p>…</p></Answer>
      {/* the rest is this subject's own */}
    </Page>
  );
}
```

- The file exports the page as its default. Helper `.ts`/`.tsx` files may sit beside it.
- It imports React, `@kit/ui`, `@kit/blocks` and its own files, and nothing else. The build
  fails on any other package.
- Every word the reader sees is passed in, in the language of the source; the kit holds no
  wording of its own. That includes the small labels (`label`, `kind`, `prevLabel`).
- State lives in React (`useState`). The frame the page is shown in has no storage and no
  network: `localStorage`, `sessionStorage` and cookies throw there, and nothing fetched from a
  URL arrives. The build refuses a page whose markup or styles load from a URL; the check in
  section 5 reports the rest as errors.
- A result is on the page the moment a control changes. Do not make it wait for an animation:
  a frame in the background is paused.
- Lay out with CSS (the kit's pieces, or Tailwind classes with the kit's colours: `bg`,
  `panel`, `sunk`, `ink`, `muted`, `line`, `accent`, `good`, `bad`, `warn`). Do not measure
  width in script and size things from it, and do not size anything in `vh`.
- Phones have no hover. Whatever opens, opens on a tap.
- The kit's pieces change shape with the width: a table becomes cards, a row becomes a column.
  So the text names the thing it means and never points at a position ("the right-hand
  column", "the row above").
- Text inside an SVG shrinks with the drawing, and the check fails it when it lands under 12px
  on a phone. Words the reader must read go in HTML beside the drawing, or the drawing is laid
  out so its text stays large at phone width.
- The page's picture, when the skill's picture decision gives it one, is drawn in the page
  with `Figure`. `picture.md` still decides whether it earns its place, what it shows and how
  to inspect it; its last section, on the image file and the spec's `image` field, is for
  spec pages. It sits on the page's own background, so it must read in light and dark: use
  the kit's colours, and a colour of its own only where the thing drawn has one (sunlight,
  water). Inspect it in the screenshots of section 5.

## 3. The kit

Compose from these. Where a piece takes a `tone` (`"good" | "bad" | "warn" | "plain"`), it
colours the thing shown. `Section`, `Bench`, `Deeper` and `Answer` space what is put inside
them, so pieces and paragraphs need no margins of their own.

From `@kit/ui`:

| Piece | For | Props |
|---|---|---|
| `Page` | The whole page: heading, the card shown open, then the content | `lang` (a language tag such as `zh-Hant` or `en`), `kicker`, `title`, `hook`; `accent?` (`"blue" \| "amber" \| "teal"`); `card?` `{ label, q, a }`, only when the page comes from a flashcard (the answer may use the card's Markdown: bold, code, highlight, bullets, tables) |
| `Section` | A numbered part of the main line | `n`, `title`; `lead?`; children |
| `Bench` | The surface a control and its result sit on | children; `live?` (a short tag saying the result is computed on the spot) |
| `Slider` | One number the reader moves | `label`, `value`, `min`, `max`, `step`, `onChange`; `format?`, `hint?` |
| `Segmented` | Switch between views or cases of one thing; one is always on | `value`, `onChange`, `options` `[{ value, label, sub? }]`; `label?` |
| `Btn` | A plain action such as replay or reset | `onClick`, children; `variant?` (`"solid" \| "line"`), `disabled?` |
| `Badge` | A short tag on something shown | `tone`, children |
| `NoteLink` | A link to one of the owner's notes | `note` (vault path or note name), children |
| `Takeaway` | The closing "so what" | `label`, children |
| `Sources` | Where the page's facts come from | `title`, `items` `[{ label, detail? }]` |

From `@kit/blocks`:

| Piece | For | Props |
|---|---|---|
| `Answer` | The card's answer, said plainly, right after the card | `label`, children |
| `Deeper` | A layer the reader may open or pass | `kind` (the layer's name, such as deeper or wider), `title`, `teaser` (what opening it gives); `defaultOpen?`; children |
| `Term` | A word the reader may not know: a tap shows a sentence or two | children (the word), `note` |
| `Readout` | A computed number and what it means, under a `Slider` or `Segmented` | `label`, `value`; `unit?`, `tone?`, `note?` |
| `Flow` | A fixed path or chain; a row when wide, a column on a phone | `nodes` `[{ label, sub?, tone? }]`; `vertical?` |
| `Compare` | Two to four options on the same rows; a table when wide, cards on a phone | `options` `[{ name, tone? }]`, `rows` `[{ label, cells }]` |
| `Steps` | Something that unfolds in order, one step on screen at a time | `steps` `[{ title, body }]`, `prevLabel`, `nextLabel`; `label?` |
| `Figure` | Your own drawing (inline SVG or HTML) with a caption | children; `caption?`, `maxWidth?` |

Every prop takes a string. `lead`, `note`, `hint`, `value`, `body`, `caption`, `cells`, `sub`,
and the labels and names inside `options`, `nodes` and `rows` also take elements; the rest,
and everything in `Sources`, are plain strings.

`Term` and `NoteLink` are words inside a sentence, so they go inside a `<p>`. Running text
passed straight to a piece such as `Answer`, `Deeper` or a `lead` is wrapped in `<p>` too; the
frame check reads a small button outside a paragraph as a tap target that is too small.

A page links to a note with `NoteLink`, and the plugin opens it only when the page's meta lists
that note (section 6).

## 4. Build

From the vault root:

```bash
node <this skill's folder>/scripts/build_page.mjs "<page sources>/<id>" engram-quest/explainer/<id>.html
```

- The first build needs the kit's packages. When they are missing the script says so, prints
  the one command that installs them into the folder outside the vault, and stops. Tell the
  owner in one line what is about to be installed and where, run that command (it needs the
  network and takes a few minutes), then build again.
- The script writes the HTML file only when the page built and passed its checks. On any
  failure it leaves no new file and says what to fix. The built file is never edited by hand:
  change `App.tsx` and build again.
- `engram-quest/explainer/<id>.html` is written by this script and by nothing else.

## 5. Check, then look

```bash
node <this skill's folder>/scripts/check-frame.mjs --shots <a folder outside the vault> engram-quest/explainer/<id>.html
```

It opens the page in a frame like the plugin's, at phone and desktop width, in light and dark,
opens every layer, taps every button, moves every slider to its ends, and reports script errors, sideways overflow, text
under 12px (text in a drawing counts at the size it has on screen), tap targets under 36px, a
pop-up that leaves the frame, and a height that keeps changing. Fix what it reports and build again until it passes. The first time, it names the
one package it needs and the command that installs it, to be handled like the kit's packages
above.

Then look at the screenshots it saved: desktop width in light, phone width in light and dark,
every layer open, a long page in numbered pieces. The script finds breakage; only looking shows whether
the page is easy to follow: whether the answer is the first thing seen, whether a closed layer
says what it holds, whether a figure says what its caption claims.

A layered page that could neither be checked nor seen is not delivered. Write a spec page
instead, which cannot come out broken.

## 6. Meta, and what stays behind

- The page's meta carries `"format": "layered"` and `"notes"`: the list of every note a
  `NoteLink` on the page names, spelled the same way.
- A layered page has no live facts from the vault and no quoted-passage check. What it says
  about the owner's notes is what you read when you wrote it; say nothing about them that
  would go stale, such as counts or review history.
- Have the page read once by a reviewer that did not write it (a fresh agent, where the tool
  has them), against section 1 and for correctness. After fixing what it sends back, re-check
  those points only. Skip the review when the owner says to.
- The page's source stays in the folder outside the vault, which may be cleared at any time. It
  is convenient for a small fix soon after; a later rewrite starts again from the card.
