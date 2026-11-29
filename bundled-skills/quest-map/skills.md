---
name: engram-quest-map
description:
  Generate HTML-first Quest Maps for the EngramQuest plugin from notes, topics, Lesson Academy courses, or other EngramQuest artifacts.
  Trigger when the user asks to create, update, redesign, or explain a quest map; turn study material into practice missions; build easy/medium/hard quests; or create Boss Battle style applied challenges.
---

# Quest Map Skill

> **Custom area.** Before you plan anything, read `custom-area.md` in this skill's folder: where the user's own preferences and assets live (`engram-quest/custom/`), how each choice is decided, and why keys never go into files.

A quest map is where a learner finds out whether they can **use** what they know. Each mission
puts them in a situation they have not seen, with the real material in front of them, and asks
them to do what someone with the skill would do. Lessons explain and review decks drill recall;
a quest map is neither. It is practice, and it is scored.

## What you produce

A quest package the plugin opens from its Quest Map tab:

- one folder, `engram-quest/quests/{questSlug}/`
- a `meta.json` describing the map and its nodes
- one self-contained HTML file per mission and boss node

A mission page is made in one of two ways. Most are written as **mission data**: a JSON file
that says what is on the desk, what the learner does to it and what each decision leads to, and
that a shared player draws, scores and checks. A mission whose ability the player cannot
express is **written by hand** on the same house style. Flow step 5 says how to choose.

`references/html-first-contract.md` has the exact shape and what the plugin does with it.
Progress and scores are kept by the plugin in `engram-quest/state/`, never in the package or the
source note.

Older quests are markdown blocks inside a note. Touch that format only to update such a quest or
when the user asks for an embeddable block. `references/challenge-formats.md`,
`references/parser-constraints.md`, `references/visual-challenges.md` and
`scripts/list_quest_icons.sh` belong to it; nothing in them applies to a quest package.

## Output language

Everything the learner reads — titles, material, feedback — is in the language of the source and
the user's request. Structural keys stay in English.

## Principles

These are what a good quest achieves. How a particular quest achieves them depends on its
subject, and working that out is the job; nothing here is a layout to reproduce.

1. **Start from what the learner should be able to do.** Before designing anything, write down
   the abilities this quest exercises, each as something a person does ("reads a performance
   report and says which step a page is stuck at"). A Lesson Academy course may already state
   them, as each lesson's `goal`; where a source does not, derive them from what it teaches and
   from what the user wants to get good at, and ask when that is unclear. Every later choice is
   judged against this list.
2. **A mission is a situation that calls for the ability.** Find where the ability is really
   used — a desk, a kitchen, a ward, a workshop, a negotiation — and put the learner there, in
   a case the source did not use as its example. A learner who meets the source's own example
   again is remembering, not applying.
3. **The real material is on the desk, and the learner acts on it.** Ask what a practitioner
   would have in front of them and what they would do with it: mark the line that does not hold
   up, set a dial, put steps in order, write the missing piece, decide where to look next.
   Picking one of several written answers is right when the real decision is a choice among
   options, and only then.
4. **The material answers before the explanation does.** When the learner commits, show what
   their decision did: the number that moved, the cup that came out bitter, the defence that
   now has a hole. Then give the reason, including why the tempting alternative is weaker.
5. **The score says how good the judgment was.** It is made of the things the ability consists
   of, each shown with its reason, and a defensible-but-weaker decision earns part of it. A
   learner who guessed should not score like one who knew.
6. **The quest is a path.** Earlier missions exercise abilities one at a time; the boss needs
   several at once, in a situation where an early decision changes what comes later.
7. **A quest does not teach.** A briefing gives the context needed to start, nothing more. If
   the learner would need a new idea explained, that idea belongs in a lesson.
8. **One frame, any mission.** The house style (`assets/quest-base.css`, `assets/quest-base.js`)
   and the shared player fix the look, the order of a judgment (the material, the action, its
   consequence, the reason) and the contract with the plugin, so every quest reads as the same
   publisher's work. What is on the desk and what the learner does to it come from this
   subject. Two quests on different subjects may share their frame; they do not share their
   material or their actions. If a mission's content could be replaced by another subject's
   without changing what the learner does, it was not designed for its subject.

`references/mission-design.md` works these out: finding the situation, choosing material,
designing the action and its consequence, scoring, difficulty, and the boss. Read it before
planning a quest.

## Flow

1. **Find the source.** When the user names a course, lesson, deck or other EngramQuest
   artifact, read it from the plugin's folders first (`references/engram-data-layout.md`); a
   vault search will not find it. For vault notes use the Obsidian CLI
   (`references/obsidian-cli.md`). A quest practises what the source has actually taught; when
   part of it is only planned or too thin to practise from, leave that part out and tell the
   user what the quest does not cover.
2. **Name the abilities** (principle 1).
3. **Settle how much to build**, by the procedure in `references/time-budget.md`; the quest's
   own numbers are under "How much to build" below.
4. **Write the facts and the plan**, two short working files in the quest's `missions/` folder
   that every mission is then written from, so the nodes agree with each other and with the
   source:
   - `facts.md`: what the missions' judgments rest on. Each fact with where it comes from and
     whether it was verified.
   - `plan.md`: a few lines per node. The ability, the situation, what is on the desk, what the
     learner does, what the material shows in return, and what the score is made of.

   A plan that reads as a question followed by options is not ready; one that says what the
   learner has their hands on is. Use as many missions as there are abilities worth practising,
   usually a handful, and prefer a few rich missions to many thin ones.
5. **Choose how each mission is made**, and write it into the plan. Mission data for the shared
   player is the default (`references/mission-schema.md`): the learner chooses, marks, orders,
   sets a value, allocates, configures or classifies, on documents, tables, sheets, charts,
   notes and diagrams. Write a mission by hand (`references/html-quality.md`) when the ability
   needs what the player does not have: writing the missing piece in the learner's own words,
   building something from parts, running a setting and watching the thing respond, choosing
   where to look, material that is an image, a boss whose state stays on the page. The ability
   decides the route; an ability is never bent to fit the player.
6. **Write the missions** from the two files. Where the tool you run in can hand work to
   parallel agents, give each mission node to one, with the two files and the schema as its
   only reading, and write the boss after the missions it draws on.
7. **Write `meta.json`** as `references/html-first-contract.md` describes.
8. **Build.** Player missions: `node scripts/build.mjs engram-quest/quests/{questSlug}`. It
   spreads the positions of the right options, plays every mission with scripted players, and
   builds only the missions they accept; `references/mission-schema.md` explains what they
   reject and why. Hand-written missions: `scripts/build_quest.py`, as
   `references/html-quality.md` section 7 describes.
9. **Check** as "Before calling it done" describes.
10. **Tell the user** what the quest practises, what it leaves out, how long it took against
    the estimate, and where to open it (EngramQuest → Quest Map).

## How much to build

What `references/time-budget.md` needs to know about quests:

- **Reference times.** A quest of four or five player missions, from reading the source to
  checked and reviewed: 30 to 60 minutes. One hand-written mission: about an hour. A long
  source and facts that must be looked up add to this.
- **Long** is about 20 minutes or more, so a new quest is offered as options unless the amount
  is already settled. Changing one mission of an existing quest is short.
- **More time buys** more abilities practised (more nodes), a boss whose path branches on the
  learner's decisions, and hand-written missions for the abilities the player cannot express.
  It never buys teaching: a mission still explains no new idea (principle 7).

## Updating a quest

Read the existing `meta.json` and missions first. A node's `id` is what the learner's progress
is stored under: keep the `id` and filename of any node whose ability is unchanged, and replace
only the missions whose content really changed. A player mission is changed in its data file
under `missions/` and rebuilt, never in the built page; `facts.md` and `plan.md` are updated
with it. Never write progress into the package.

## Before calling it done

Play each mission as the learner would. For a player mission, start from exactly what the
learner is shown: `node scripts/blind.mjs show <mission.json>` prints the mission without its
answers, and `grade` scores a set of decisions made from that view.

- **It cannot be finished well without the ability**, and can be with it. Nothing in the
  goal, the material or the wording gives the answer away, and the feedback of one step does
  not hand over the answer to a later one.
- **The learner's hands are on the material.** If the material could be deleted and the
  questions would still make sense, it is a quiz with decoration.
- **Every decision gets its consequence and its reason**, and the learner decides when to move
  on.
- **The score is believable.** Each part is visible, and the total matches how well a
  practitioner would say it went.
- **It works on a phone**, in light and dark, with a finger (`references/html-quality.md`).
  `node scripts/check_play.mjs engram-quest/quests/{questSlug}/nodes/{nodeId}.html` plays a
  player mission to the end in a frame like the plugin's, at phone and desktop width, and
  reports script errors, overflow, small text and targets, and a score that differs from the
  scorer's; `node scripts/check-frame.mjs` does the display part for a hand-written mission.
  The first run names the one package the check needs and the command that installs it
  outside the vault; tell the user what is about to be installed, then run it.
- **What the mission's judgment rests on is true.** The source is the authority for its own
  conventions; facts, figures and "best practice" claims from outside it are verified, and
  invented data is labelled as invented. Every verdict, figure and closing line agrees with
  `facts.md` and claims no more than its source does.
- **Nothing in it teaches.** A worked example, an item already marked or a hint shows how to
  operate the control or repeats what the source taught; the closing recap repeats what the
  feedback already said.

Then have the quest read once by a reviewer that did not write it (a fresh agent, where the
tool has them), against this list. After fixing what it sends back, re-check those points
only. Skip the review when the user says to.

## What not to do

- Do not modify the user's notes, unless they ask for a quest block embedded in one.
- Do not turn the source into a deck of questions; recall is the review deck's job.
- Do not explain new ideas inside a mission; hand that to a lesson.
