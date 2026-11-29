# Mission data format

A mission or boss node is one JSON file. A shared player draws it, so the author writes the
situation, the material and the judgments, and nothing else: no HTML, CSS or script, and nothing
in the data is layout. The player, the scoring and the checks all live in the skill's `assets/`
and `scripts/`; this file is the format they read.

## Contents

1. Files and commands
2. How a mission plays
3. Top-level fields
4. Material: the six kinds
5. Steps, outcomes and branching
6. Actions and how each is scored
7. Weight and the score
8. Rules and the closing map
9. Surface plays
10. Other languages: `words`
11. Text and length limits
12. What the bots enforce

## 1. Files and commands

Mission data is `<quest-dir>/missions/<node-id>.json`, one file per task or boss node. The built
page is `<quest-dir>/nodes/<node-id>.html`, which is where `meta.json` points a node's `html`.
A file whose name starts with `_` is a draft and is never built. Pages are generated; never edit
one by hand, change the data and build again.

```
node scripts/build.mjs <quest-dir> [<node-id> ...]     arrange, check, then build the pages
node scripts/bots.mjs <mission.json> [...]             check and play each mission with scripted players
node scripts/bots.mjs --arrange <mission.json> [...]   reorder options so a position gives nothing away
node scripts/bots.mjs --path best <mission.json>       the best play's trail, as JSON
node scripts/bots.mjs --steps best <mission.json>      one bot's decision for every step, by id
node scripts/blind.mjs show <mission.json>             what a learner sees before deciding
node scripts/blind.mjs grade <mission.json> <decisions.json>   score a set of decisions
```

`scripts/` here is this skill's own folder; from the vault root, put the skill folder's path in
front, as the commands in SKILL.md do.

`build.mjs` runs `--arrange` on each selected mission, plays them with the bots (printing their
report), and builds nothing if any mission fails. It leaves a page alone when its bytes would not
change and ends with `changed:` and the paths it wrote, or `changed: none`; with node ids it builds
only those. Run `bots.mjs` alone while writing: it is fast, and its errors name the field.

`--arrange` rewrites a mission file (2-space JSON) when the position of options gives answers away:
it shuffles the options of every `choose` step, the options of every `configure` field that is not
a toggle, and the `labels` of every `classify` step, with a fixed seed, until no position-picking
player scores above 50. The same file always arranges the same way and a mission that already
passes is left untouched. So never rely on where an option sits in the file. If no ordering works,
it says so and the mission itself has to change.

`blind.mjs` lets a reviewer who knows the source but not the answers play: `show` prints what
a learner sees (no levels, outcomes or targets), `grade` scores decisions written as
`{ "<step id>": decision }` with the shapes in section 6 (`choose` is the option's 0-based index
in the file as `show` printed it). Save the decisions as a JSON file outside the quest folder and
pass its path; the JSON itself also works as the argument where the shell keeps its quotes. A step
left out counts as doing nothing, and the play follows branches as a learner would.

## 2. How a mission plays

The learner reads the case (role, situation, goal), then meets one judgment at a time. In each:
the material in `show`, the `prompt`, the control for the action, then Confirm. Confirming shows
the consequence (the level in a word, then what happened), any `after` material, and the reason;
for the multi-item actions the item-by-item notes are folded under it. A decision that is not
`good` offers a retry that is not scored; the first confirmed decision is the one that counts and
the one that picks a branch. After the last judgment the learner sees the recap map (when any step
has a `rule`) and the verdict, with the score made of one part per judgment played.

## 3. Top-level fields

| field | |
|---|---|
| `lang` | required; `zh...` uses the Chinese wording, anything else the English wording (see `words`) |
| `title` | required; the page title and the case heading |
| `role` | required; who the learner is here, and when |
| `situation` | required; what is going on and what is asked. `\n` starts a new paragraph |
| `goal` | required; the ability this node exercises, as something a person does. It sits above the first judgment, so it names the ability and never the conclusion a step asks for |
| `accent` | optional colour for the page; one of `c-green c-amber c-rose c-cyan c-violet c-blue c-teal c-lime c-orange c-fuchsia c-slate`; the same in every node of a quest |
| `sim` | optional line saying the data is invented |
| `material` | object: material id → material (section 4) |
| `steps` | the judgments (section 5); played from the first unless `start` names another |
| `start` | optional step id to begin at |
| `close` | required: `lead` (the one sentence to take away), `titles` with `high` (score 80 or more), `mid` (50 to 79), `low` (under 50): one sentence each saying how it went; optional `map`, the centre of the recap map (default: the title) |
| `surface` | tempting shortcuts, played by the bots (section 9) |
| `words` | optional wording for another language (section 10) |

`**bold**` and `` `code` `` are drawn in running text (prompt, consequence, reason, `why`,
`scaffold`, `hint`, `goal`, `situation`, option, item and cell text). Titles, labels, `skill`, `role`,
`sim` and `close` are plain, so write them plain. Never write HTML.

## 4. Material: the six kinds

Every material has a `title` and an optional `caption`. The items of a `doc`, `table`, `sheet` and
`chart` are numbered from 1, and a `mark` action refers to them by that number written as a string.

| kind | fields | markable items |
|---|---|---|
| `doc` | `lines`: strings, shown numbered (contract, email, script, log) | lines |
| `table` | `columns`, `rows`: every row has one cell per column; a row becomes a card on a phone, unless there are 6 columns or fewer and every cell after the first is 6 characters or fewer | rows |
| `sheet` | `fields`: `{ label, value }`, a form or settings page as filled in | fields |
| `chart` | `bars`: `{ label, value ≥ 0, note? }`, `unit?`, `max?` (default: the largest value plus a margin), `line?`: `{ value, label }` for a threshold | bars |
| `note` | `text`, a message or instruction (`\n` starts a new paragraph) | none |
| `diagram` | see below | none |

A **diagram** carries a mechanism the reader would otherwise have to rebuild from prose: the order
of checks and where each exits, a funnel with how much survives each stage, or how a few ideas
hang together. Its words are labels; the explanation stays in an outcome's `reason`. Two layouts:

- `"layout": "chain"` with `nodes`: `{ id, text, sub?, share?, exit? }`, top to bottom. `share`
  (0 to 1) draws a bar of how much survives; `exit` is a side exit `{ text, label?, tone? }` with
  `tone` one of `good`, `warn`, `bad`.
- `"layout": "map"` with `center` and `branches`: `{ id, text, leaves? }`, where `leaves` are short
  strings hung under the branch.

`lit` lists the ids drawn as the path taken: a node or branch id, or `"<node id>>"` for that node's
exit. Ids are unique within a diagram. A diagram shown before the decision must not answer it;
most belong in an outcome's `after`.

```json
{
  "email": { "kind": "doc", "title": "Supplier email", "lines": ["Flour: 10 kg bags, delivery Tuesday.", "Butter price rises 8% from next month.", "Minimum order is 5 bags per delivery."] },
  "orders": { "kind": "table", "title": "Saturday pre-orders", "columns": ["Item", "Qty", "Pickup"], "rows": [["Baguette", "20", "9:00"], ["Croissant", "35", "8:00"], ["Sourdough", "12", "10:00"]] },
  "oven": { "kind": "sheet", "title": "Oven settings (draft)", "fields": [{ "label": "Mode", "value": "Fan" }, { "label": "Steam", "value": "Off" }] },
  "sales": { "kind": "chart", "title": "Units sold last Saturday", "unit": "units", "bars": [{ "label": "Baguette", "value": 18 }, { "label": "Croissant", "value": 40 }], "line": { "value": 30, "label": "Usual sell-out" } },
  "note": { "kind": "note", "title": "Message from Sam", "text": "The back door is stuck again.\nI'll be in at 6." },
  "flow": { "kind": "diagram", "title": "Dough, step by step", "layout": "chain", "nodes": [{ "id": "mix", "text": "Mix" }, { "id": "proof", "text": "Proof", "sub": "90 min", "exit": { "text": "Too warm: over-proofed", "tone": "bad" } }, { "id": "bake", "text": "Bake" }], "lit": ["mix", "proof"] }
}
```

A material that is named only by outcomes (`after`) stays hidden until that outcome is shown. The
material a `mark` step marks is always shown, with or without being listed in `show`.

## 5. Steps, outcomes and branching

```json
{
  "id": "s1",
  "skill": "Read the supplier's terms",
  "show": ["email"],
  "prompt": "Mark the lines that change what you order.",
  "scaffold": "Worked part, shown before the action.",
  "hint": "Where to look.",
  "rule": "Order to the minimum, not the guess.",
  "weight": 1,
  "action": { "type": "mark", "...": "see section 6" },
  "next": "s2"
}
```

| field | |
|---|---|
| `id` | required, unique |
| `skill` | required; what this judgment exercises; it labels the part in the score, so keep it short |
| `show` | material ids shown above the prompt |
| `prompt` | required; the one thing to do now |
| `scaffold` | optional worked part shown before the action, titled "Example" (`\n` starts a new paragraph). It may only show how to operate the control or restate something the source already taught, never introduce an idea |
| `hint` | optional; hidden behind a Hint button. Like `scaffold`, it only shows how to operate the control or restates something already taught, and never introduces an idea |
| `rule` | optional recap line (section 8); it must be something the learner has already met in this step's feedback |
| `weight` | optional number, default 1 (section 7) |
| `action` | required (section 6) |
| `next` | optional (below) |

`scaffold`, a `mark` step's `given`, and `hint` may only show how to operate the control or restate
something the source already taught; they never introduce an idea. A quest does not teach: a
learner who needs a new idea to start belongs in the lesson, not in a longer scaffold.

An **outcome** is `{ consequence, reason, after?, lit? }`:

- `consequence`: what the decision did, said through the situation (the number that moved, the
  complaint that came in). Shown first.
- `reason`: why, including why the tempting alternative is weaker.
- `after`: a material id shown with the consequence (the report a week later).
- `lit`: when `after` is a diagram, the ids this decision lights. Light only what the consequence
  says happened.

Keep both texts to one short sentence each: what a diagram or the judged material can show, it
shows. An outcome has to hold for every play that reaches it. The `wrong` result of a `mark` step
is read by someone who marked nothing and by someone who marked the wrong items, and a `high`
title is read by someone who still got one judgment wrong, so say what follows from the level,
never a specific play and never a flawless run.

**`next`** is a step id, `"end"` to finish, or an object choosing the path by the level of the
learner's first decision: `{ "good": "s3a", "ok": "s3b", "wrong": "s3b" }`, with all three levels
present. Without `next`, a step continues to the one after it in the file, so the last step of
each branch needs an explicit `next` that joins the paths or ends. A boss uses this to change what
the learner faces later, by a cause the learner can see in the earlier outcome. Every path has to
carry the same total weight (so branches have equal weight), no path may loop, and every step must
be reachable. A `choose` or `value` step can only produce the levels its options or bands have.

## 6. Actions and how each is scored

A decision earns a fraction of the step: `choose` and `value` read it from the option or band
picked (good 1, ok 0.5, wrong 0); the other five compute it from the learner's work. The level
shown is `good` at 1, `wrong` at 0 and `ok` in between, and the outcome of that level is shown.
Their outcomes live inside the action, in `result: { good, ok, wrong }`, each an outcome. A learner's decision has
the shape given for each action (this is also what `blind.mjs grade` takes).

Use `choose` only when the real decision is a choice among options. The rest put the learner to
work on the material; a mission needs at least one such step.

**choose**: pick one of 2 to 5 options. Exactly one is `good`; wrong options are mistakes people
really make. Each option is an outcome with its own `text` and `level`. Decision: the option's index.

```json
{ "type": "choose", "options": [
  { "text": "Order 5 bags and split them with the café next door", "level": "good", "consequence": "Tuesday's delivery covers two weeks and the minimum is met.", "reason": "The minimum is per delivery, so share the order rather than shrink it." },
  { "text": "Order 3 bags", "level": "wrong", "consequence": "The supplier refuses the order.", "reason": "Three bags is under the minimum of five." },
  { "text": "Order 10 bags", "level": "ok", "consequence": "You are covered but half the flour sits unused.", "reason": "It meets the minimum, but flour kept too long goes stale." }
] }
```

**value**: set one number with a slider, steppers or typing. `min < max`, `step > 0`, and `max`,
`start` and every band edge sit on the grid min, min + step, ... . `bands` cover min to max with no
gap or overlap (each `from` is the previous `to` plus `step`; edges are inclusive), and one band is
`good`. Each band is an outcome with `from`, `to`, `level`. Decision: the number.

```json
{ "type": "value", "label": "Proofing time", "unit": "min", "min": 0, "max": 120, "step": 15, "start": 60,
  "bands": [
    { "from": 0, "to": 45, "level": "wrong", "consequence": "The loaves bake dense.", "reason": "Under-proofed dough has not risen." },
    { "from": 60, "to": 75, "level": "ok", "consequence": "Edible, a little tight.", "reason": "Close, but the dough wants longer." },
    { "from": 90, "to": 105, "level": "good", "consequence": "A light, open crumb.", "reason": "Ninety minutes is where this dough doubles." },
    { "from": 120, "to": 120, "level": "wrong", "consequence": "The loaves collapse in the oven.", "reason": "Over-proofed dough cannot hold its shape." }
  ] }
```

**mark**: tap the items of a material that have a problem (any number). `on` names a `doc`,
`table`, `sheet` or `chart`; `items` lists the items worth a note, each `{ flag, why }`: `flag: true`
is a target, `flag: false` is a tempting item that is fine. `given` (optional) lists targets already
marked as a worked example, not scored and not changeable; at least one target must remain. A
worked example may only show how to mark or restate something the source already taught; it never
introduces an idea. Decision: the list of marked item numbers, as strings.

```json
{ "type": "mark", "on": "email",
  "items": { "2": { "flag": true, "why": "A price rise changes how much to stock up." }, "3": { "flag": true, "why": "The minimum caps how little you can order." }, "1": { "flag": false, "why": "A delivery day does not change the quantity." } },
  "result": {
    "good": { "consequence": "You order to the minimum and lock the price.", "reason": "Only terms that change the order matter." },
    "ok": { "consequence": "You catch one term and trip on the other.", "reason": "Check each term against what you would order." },
    "wrong": { "consequence": "The order goes out against the terms.", "reason": "Read the terms for what they change, not for what they mention." }
  } }
```

Score: with `targets` the flagged items not in `given`, `hit` the distinct targets marked and
`extra` the distinct other items marked (an item with `flag: false` and an item not listed count
the same), fraction = max(0, hit − extra) / targets.

**order**: put items in order with up and down controls. `items`: `{ id, text, fixed? }`; a `fixed`
item stays where `start` puts it and cannot be moved. `start` is the order shown first and lists
every item once. `must` lists the real dependencies only: `{ before, after, why }`. Decision: the
list of item ids in the learner's order.

```json
{ "type": "order",
  "items": [{ "id": "a", "text": "Weigh the flour" }, { "id": "b", "text": "Mix the dough" }, { "id": "c", "text": "Proof" }, { "id": "d", "text": "Bake" }],
  "start": ["c", "a", "d", "b"],
  "must": [{ "before": "a", "after": "b", "why": "There is nothing to mix before it is weighed." }, { "before": "b", "after": "c", "why": "Dough proofs after it is mixed." }, { "before": "c", "after": "d", "why": "Unproofed dough bakes flat." }],
  "result": {
    "good": { "consequence": "The first tray is in at 6:30.", "reason": "Each step waits only for what it needs." },
    "ok": { "consequence": "It works, with one step redone.", "reason": "Find the pair that is the wrong way round." },
    "wrong": { "consequence": "The morning runs late.", "reason": "Before ordering, ask what each step needs done first." }
  } }
```

Score: `held` = the share of `must` pairs in which `before` comes first; fraction =
max(0, 2 × held − 1), because a random order keeps each pair half the time and only what is held
beyond chance counts.

**allocate**: split a fixed total across slots with steppers. `total`, `unit?`, `step?` (default 1,
what one tap moves; `total`, `start` and `answer` are multiples of it), `slots`: `{ id, label }`,
`start` and `answer` (each adds up to `total`; `answer` passes every check), `checks`: `{ label,
slots, min?, max?, why }`. Decision: `{ "<slot id>": amount }`.

```json
{ "type": "allocate", "total": 8, "unit": "h", "step": 1,
  "slots": [{ "id": "bake", "label": "Baking" }, { "id": "sell", "label": "Selling" }, { "id": "clean", "label": "Cleaning" }],
  "start": { "bake": 3, "sell": 3, "clean": 2 },
  "answer": { "bake": 3, "sell": 4, "clean": 1 },
  "checks": [{ "label": "Selling covers the open hours", "slots": ["sell"], "min": 4, "why": "The stall is open four hours." }, { "label": "Cleaning stays short", "slots": ["clean"], "max": 1, "why": "Close-down takes an hour at most." }],
  "result": {
    "good": { "consequence": "The stall is staffed all morning.", "reason": "Fixed hours first, then what can flex." },
    "ok": { "consequence": "One part of the day is thin.", "reason": "See which check failed." },
    "wrong": { "consequence": "The stall is empty at the rush.", "reason": "Open hours are fixed; plan them first." }
  } }
```

Score: a check passes when the listed slots together are at least `min` and at most `max` (an
omitted bound is open); fraction = checks passed / checks.

**configure**: edit a settings sheet that starts as someone's draft, so the learner works on the
tool's own screen. `title`; optional `groups`: `{ id, label }` (shown as tabs; then every field
names its `group`); `fields`, each either fixed (`{ id, label, fixed }`, shown, not editable) or
editable: `{ id, label, input?, start, options, note?, why }` with `input` `radio` (default),
`toggle` (exactly two options, on first) or `select`. Each option is `{ value, text, sub?,
level }` with a string `value`; exactly one is `good`. `start` is an option value (the draft's), `note` is a sticky
note beside the field, `why` is the reason the good value is right. At least two fields are
editable, and not every one is right at the start. Decision: `{ "<field id>": "<option value>" }`;
fields left out keep the draft.

```json
{ "type": "configure", "title": "Oven · draft",
  "fields": [
    { "id": "preheat", "label": "Preheat", "fixed": "220 °C" },
    { "id": "mode", "label": "Mode", "start": "fan", "why": "A static oven bakes bread without drying the crust.",
      "options": [{ "value": "fan", "text": "Fan", "level": "wrong" }, { "value": "static", "text": "Static", "level": "good" }, { "value": "grill", "text": "Grill", "level": "wrong" }] },
    { "id": "steam", "label": "Steam", "input": "toggle", "start": "off", "why": "Steam keeps the crust open while the loaf rises.",
      "options": [{ "value": "on", "text": "On", "level": "good" }, { "value": "off", "text": "Off", "level": "wrong" }] }
  ],
  "result": {
    "good": { "consequence": "The loaves come out golden with a thin crust.", "reason": "Each setting was fixed for what it does to the crust." },
    "ok": { "consequence": "Most of the tray is fine, one setting spoils it.", "reason": "Check which setting still follows the draft." },
    "wrong": { "consequence": "The crust is pale and tough.", "reason": "The draft was wrong in places; read each setting." }
  } }
```

Score: the fields whose `start` is not the good option are the targets (`n`); `fixed` is the sum
of points (good 1, ok 0.5, wrong 0) the chosen options earn on the targets, `broke` is the sum of
points lost on fields that started right; fraction = max(0, fixed − broke) / n. Fixing what is
broken counts, breaking what worked costs.

**classify**: give every item one label: the stage each ad leaks at, the tag for each patient, the
verdict on each claim. `labels`: `{ id, text }` (2 or more); `items`: `{ id, text, sub?, who?,
answer, ok?, why }` (2 or more), where `answer` is a label id or a list of them and `ok` lists
other labels that are defensible; `skin: "chat"` draws the items as message bubbles (`who` is the
sender); `as` is `pills` (default) or `select`. Every item must be labelled before Confirm.
Decision: `{ "<item id>": "<label id>" }`.

```json
{ "type": "classify", "skin": "chat",
  "labels": [{ "id": "order", "text": "Order" }, { "id": "complaint", "text": "Complaint" }, { "id": "question", "text": "Question" }],
  "items": [
    { "id": "m1", "who": "A", "text": "Can I get 20 baguettes by 9?", "answer": "order", "why": "It asks for goods and a time." },
    { "id": "m2", "who": "B", "text": "Do you have anything without nuts?", "answer": "question", "ok": ["order"], "why": "It asks for information first." },
    { "id": "m3", "who": "C", "text": "Last week's bread was stale.", "answer": "complaint", "why": "It reports a problem that already happened." }
  ],
  "result": {
    "good": { "consequence": "Each message reaches the right person.", "reason": "Sort by what the sender wants done." },
    "ok": { "consequence": "Most reach the right person, one waits.", "reason": "Look at what the message asks for." },
    "wrong": { "consequence": "The messages pile up with the wrong people.", "reason": "Sort by what the sender wants, not by the words." }
  } }
```

Score: an item earns 1 for an `answer` label, 0.5 for an `ok` label and 0 otherwise; `exp` is what
labelling at random would earn (each item adds (answers + 0.5 × oks) / number of labels); fraction =
max(0, (points − exp) / (items − exp)). A guess does not score like knowing.

## 7. Weight and the score

Each judgment is worth 10 points times its `weight` (default 1). The points a played judgment
shows are its fraction × 10 × weight, to one decimal place; the score is the share of the
points available on the path played, to a whole number from 0 to 100. The verdict lists one part per
judgment played with those points. `QS` in `assets/quest-score.js` is the only scorer: the player,
`bots.mjs` and `blind.mjs` all run that file, so a play scores the same everywhere. Use `weight` to
make a judgment count more because it is what the mission is about, and keep branches equal.

## 8. Rules and the closing map

`rule` is one line stating the rule of thumb a judgment trains (about 30 characters at most). When
any step has one, the end of the mission shows a recap map: the mission's `close.map` (or title)
at the centre and a branch for each judgment played, titled by its `skill`, carrying its `rule`
and tagged by how that play went. Give every step a rule or none, so the map has no gaps.

A step's `rule` must be something the learner has already met in that step's feedback: its
`reason`, or a note it showed. The map recaps and never adds; a rule that first appears here is a
new idea delivered after the practice.

## 9. Surface plays

`surface` names the tempting shortcuts of this subject, so the bots play them and the mission is
shown to resist them. Each entry is `{ "name": "always the safest-sounding", "picks": { "<step id>":
decision } }`, with the same decision shapes as section 6, except that `choose` takes the index of the option
and `configure` names only the fields it changes (the rest stay as drafted). A `classify` pick names
a label for every item. A step an entry does not list is played as "nothing": the first option,
no marks, the start order, value or split, the draft, or no labels. `--arrange` moves the
indices of `choose` picks along with their options, so a surface play always picks the same
option. A pick is a position all the same: after adding or removing an option by hand, check
that each `choose` pick still points at the option it meant.

## 10. Other languages: `words`

The player's own wording (buttons, tags, headings) exists in Chinese, used when `lang` starts with
`zh`, and in English. A mission in another language sets `lang` to it and brings `words`: an object
of strings, each replacing the entry of the same name. Translate every entry, because one left out
stays English. An entry that takes arguments uses `{1}` and `{2}` in its string for them. The
template below holds every entry with its English text:

```json
{
  "goal": "Practise", "judgment": "Judgment", "commit": "Confirm", "next": "Next", "finish": "See the result",
  "retry": "Try again (not scored)", "practice": "practice, not scored", "hint": "Hint", "example": "Example",
  "good": "Good", "ok": "Defensible, not the best", "wrong": "Wrong", "why": "Why", "better": "The better move",
  "choose": "Pick one", "chosen": "Picked; press Confirm", "pickOne": "Pick one",
  "marked": "{1} marked; press Confirm", "markNone": "Tap each item that has a problem; if none do, just confirm",
  "order": "Use ↑ ↓ to order them, then confirm", "value": "Set the value, then confirm",
  "left": "{1} {2} left to assign", "allSet": "All assigned; press Confirm",
  "up": "Move up", "down": "Move down", "fixed": "fixed", "less": "Less", "more": "More",
  "hitTag": "Caught", "missTag": "Actually fine", "wasTag": "Missed", "fine": "Nothing wrong with this one.",
  "line": "Line {1}", "row": "Row {1}", "before": "“{1}” comes before “{2}”",
  "sep": ": ", "paren": " ({1})", "should": "Should be: ",
  "changed": "{1} changed; press Confirm", "toLabel": "{1} left to judge", "allLabeled": "All judged; press Confirm",
  "keptPath": "This judgment set the path ahead: it follows your first decision.",
  "recap": "What this mission comes down to", "itemized": "Item by item ({1})",
  "finishMission": "Finish", "sent": "Sent", "outOf": "out of 100"
}
```

`sep` joins a label to its value, and `paren` wraps a parenthetical, so a language with its own
punctuation sets both. The text of `good`, `ok` and `wrong` before the first comma is the short form
used in the recap map and the folded summaries. `changed` is also shown when nothing changed, with
`{1}` as 0. The last three entries go to the verdict: the finish button, the same button once
pressed, and the caption beside the score. `words` takes text only (the bots reject anything else);
a name that is not an entry is ignored.

## 11. Text and length limits

The validator warns, and does not fail, when text is longer than a phone reads comfortably:

| text | warns above |
|---|---|
| a `doc` line | 80 characters |
| a `table` | more than 4 columns |
| a diagram label (a node, exit, centre or branch text) | 24 characters (the explanation belongs in the `reason`) |
| a map `leaf` | 40 characters |
| a step's `rule` | 30 characters |
| an outcome's `consequence` | 70 characters |
| an outcome's `reason` | 110 characters |

Short invented data is fine, labelled by `sim`. Write for a 300 px wide screen.

## 12. What the bots enforce

`bots.mjs` fails a mission (exit 1, an `error:` line) when:

- it is not valid by this file: required text, known ids and material references, a mark item
  inside the material, orders and splits that add up, value bands that cover the range, exactly
  one `good` option, a `configure` draft that is not already right everywhere;
- `words` is not an object of strings, or a `choose` surface pick is not an option index;
- every step is a `choose`: a mission has the learner act on the material (mark, order, set a
  value, allocate, configure, classify) in at least one step, and picking among written answers
  alone is a quiz;
- a step is unreachable, a path loops, or paths have different maximum points;
- the best play does not score 100;
- any scripted player scores above 50: nothing (every default left), first, last, middle,
  longest, shortest, all (everything marked, or all to the first slot), always the same position
  (the k-th option at every `choose`), the same label on every item, and every `surface` entry. On
  a `configure` or `classify` step the position and length players pick that option or label
  everywhere;
- random play averages above 40 over 3000 runs.

It warns (not an error) when: fewer than 3 judgments; a `choose` has no wrong option; more than half
the steps are `choose`; the good option is at the same position in 3 or more `choose` steps, or is
the longest in 60% or more of them; every `classify` item has the same answer; a `mark` target
material is missing from `show`; some steps have a `rule` and others do not; there are no `surface`
plays; and for the text limits above.

The bots cannot see whether the material gives the answer away, whether earlier feedback leaks a
later answer, whether the situation is realistic or a fact is true. That is a reviewer's job, and
`blind.mjs` is the way to do it: play from `show` without the answers and `grade` the decisions.
