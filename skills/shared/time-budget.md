# Time budget: how much to build this time

Building takes the learner's time and their AI's tokens. Some builds are minutes and some are
hours, and only the learner can say what this one is worth. So the amount of work is settled
before the work starts, and the learner is asked only when the cost is large enough to matter.

This file is the procedure. The skill that sent you here gives its own reference times and what
more time buys for its kind of content.

## Before starting

1. **Estimate.** From the request and the skill's reference times, work out roughly how long
   this build takes at the size the request implies: how many lessons or nodes, how much source
   there is to read, how much has to be looked up. Times recorded by earlier builds in this
   vault (see "Record" below) are better evidence than the reference times; use them when they
   exist.
2. **Decide who chooses**, in this order:
   - **The amount is already settled.** The request says how much to build or how long to
     spend, or the work's own `meta.json` holds an earlier choice, or a preference in the
     custom area covers it (`custom-area.md` in this skill's folder gives the full order of
     precedence). Follow it. Do not ask.
   - **The estimate is short.** Build it. Do not ask.
   - **The estimate is long.** Offer two or three options and let the learner pick.
   What counts as long is the skill's call, stated with its reference times.
3. **Say the estimate** in one line before building, whichever branch applied, so the learner
   knows how long they will wait.

## Offering options

Each option is an amount of time and what that time buys, in the learner's terms. For a course
it might read:

```
About 30 minutes — the first 3 lessons, each with one figure you can operate; the rest stay planned
About 60 minutes — the first 6 lessons, built the same way
About 2 hours — all 9 lessons, the central idea as a figure you can rearrange freely
```

- The times come from your estimate for this request. They are not fixed tiers; a small request
  may have two close options and a large one three far apart.
- Options differ in how much is built. They never differ in whether it is right: checking
  facts, the automatic checks and the review the skill asks for are part of every option.
- More time buys more of what this kind of content is for. The skill says what that is; it is
  never a move toward another kind of content (a lesson does not gain quizzes, a quest does not
  gain teaching).
- Name the option you would pick and why, in one line, and take the learner's answer as final.

## Record

Write the outcome into the work's own `meta.json`, so that adding to it later follows the same
choice without asking again:

```json
"effort": { "choice": "about 40 minutes: 6 lessons, two explorable figures", "estimateMinutes": 40, "actualMinutes": 46, "decidedAt": "YYYY-MM-DD" }
```

- `choice` is the option in words, written so that a later conversation can build the next part
  to the same depth.
- Note the clock time when building starts (after the learner has answered) and when the
  checked work is delivered; `actualMinutes` is the difference. It is what makes the next
  estimate better.
- A later build that adds to the same work keeps `choice` and `decidedAt` and adds its own
  minutes to `estimateMinutes` and `actualMinutes`, so the two numbers cover everything built
  so far and divide by what the work now holds.
- A work built without a question still records `estimateMinutes` and `actualMinutes`. It
  records `choice` too when an amount was stated, by the request or by a preference; a short
  build nobody stated an amount for has none.
- Merge into the existing file as the skill's format reference describes; never drop fields you
  did not write.

When the learner says how they want every future build done ("always the most detailed", "keep
them short"), that is a lasting preference. With their agreement, record it in the custom area
as `custom-area.md` describes. From then on it settles the amount: follow it, say the estimate,
do not ask.

## When the estimate turns out wrong

If the work is on course to take clearly longer than the learner agreed to, stop at the next
point where what exists is usable, say what is done and what the rest would take, and let them
choose between stopping there and continuing. Finishing something smaller that works is better
than silently doubling the cost.
