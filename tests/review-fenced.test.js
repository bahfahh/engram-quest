import { describe, it, expect } from "vitest";
import { parseFlashcards } from "../src/review/helpers.js";

describe("parseFlashcards — fenced mode (--- blocks)", () => {
  it("parses a simple fenced Q/A card", () => {
    const md = `---
Q: What does the Merrow curve track?
A: How fast a fact fades between two reviews.
---`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(1);
    expect(cards[0].front).toBe("What does the Merrow curve track?");
    expect(cards[0].back).toBe("How fast a fact fades between two reviews.");
  });

  it("preserves blank lines inside fenced answer", () => {
    const md = `---
Q: Explain Stripe
A: Stripe handles:

- payment_intent
- retry / failure

👉 You only receive the result
---`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(1);
    expect(cards[0].front).toBe("Explain Stripe");
    expect(cards[0].back).toContain("payment_intent");
    expect(cards[0].back).toContain("👉 You only receive the result");
  });

  it("parses multiple Q/A cards inside one fenced block", () => {
    const md = `---
Q: Question one?
A: Answer one.

Q: Question two?
A: Answer two.
---`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(2);
    expect(cards[0].front).toBe("Question one?");
    expect(cards[1].front).toBe("Question two?");
  });

  it("does not break existing unfenced Q/A cards", () => {
    const md = `Q: Simple question?
A: Simple answer.`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(1);
    expect(cards[0].front).toBe("Simple question?");
  });

  it("mixes fenced and unfenced cards in same note", () => {
    const md = `Q: Unfenced card?
A: Unfenced answer.

---
Q: Fenced card with

blank lines in answer
A: Fenced answer.
---`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(2);
    expect(cards[0].front).toBe("Unfenced card?");
    expect(cards[1].front).toBe("Fenced card with\n\nblank lines in answer");
  });
});

describe("parseFlashcards - comment card blocks", () => {
  it("keeps markdown separators inside %%card%% answers", () => {
    const md = `%%card%%
Q: What is an apple?
A:
A fruit.

---

This separator is part of the answer.
%%card%%`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(1);
    expect(cards[0].front).toBe("What is an apple?");
    expect(cards[0].back).toContain("---");
    expect(cards[0].back).toContain("This separator is part of the answer.");
  });

  it("keeps blank lines, tables, and code blocks inside %%card%% answers", () => {
    const md = `%%card%%
Q: Explain the result
A:
Paragraph one.


| A | B |
|---|---|
| 1 | 2 |

\`\`\`js
const x = "---";
\`\`\`
%%card%%`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(1);
    expect(cards[0].back).toContain("Paragraph one.");
    expect(cards[0].back).toContain("|---|---|");
    expect(cards[0].back).toContain('const x = "---";');
  });

  it("parses multiple %%card%% blocks in order", () => {
    const md = `%%card%%
Q: First?
A: One
%%card%%

%%card%%
Q: Second?
A: Two
%%card%%`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => card.front)).toEqual(["First?", "Second?"]);
  });

  it("reads an unclosed %%card%% fence as an ordinary line, so the lines after it are plain cards", () => {
    // Obsidian shows `%%card%%` on its own as a comment that closes itself, so what follows is ordinary text.
    const md = `%%card%%
Q: Broken?
A:
This is read like any other Q:/A: card.`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => [card.front, card.back])).toEqual([["Broken?", "This is read like any other Q:/A: card."]]);
  });

  it("keeps every card after an unclosed %%card%% fence", () => {
    const md = `# Notes

%%card%%
Q: Why was this fence never closed?
A: It was late.


What port does HTTPS use? :: 443

Q: Plain question?
A: Plain answer.

The {{c1::cloze}} still works`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => card.front)).toEqual([
      "Why was this fence never closed?",
      "What port does HTTPS use?",
      "Plain question?",
      "The [...] still works",
    ]);
  });

  it("keeps the cards before an unclosed fence and the closed blocks that came earlier", () => {
    const md = `%%card%%
Q: Closed block?
A: Yes
%%card%%

Earlier :: card

%%card%%
Q: Never closed?
A: Right.


Later :: card`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => card.front)).toEqual(["Closed block?", "Earlier", "Never closed?", "Later"]);
  });

  it("accepts whitespace and case variants of the %%card%% fence", () => {
    // Ctrl+/ in Obsidian inserts `%% %%` and users often type `card` with surrounding spaces.
    const md = `%% card %%
Q: With inner spaces?
A: Yes
%% card %%

%%CARD%%
Q: Uppercase?
A: Yes
%%CARD%%

%%  Card  %%
Q: Mixed case + multi-space?
A: Yes
%%  Card  %%`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => card.front)).toEqual([
      "With inner spaces?",
      "Uppercase?",
      "Mixed case + multi-space?",
    ]);
  });

  it("matches an opening `%% card %%` with a closing `%%card%%` (mixed forms)", () => {
    const md = `%% card %%
Q: Mixed close?
A: Yes
%%card%%`;
    const cards = parseFlashcards(md);
    expect(cards).toHaveLength(1);
    expect(cards[0].front).toBe("Mixed close?");
  });
});

describe("parseFlashcards - where a plain Q:/A: card stops", () => {
  it("a %%card%% block right after a Q:/A: card is not part of its answer", () => {
    const md = `Q: First?
A: One
%%card%%
Q: Second?
A: Two
%%card%%`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => [card.front, card.back])).toEqual([["First?", "One"], ["Second?", "Two"]]);
  });

  it("a Q: with no A: is not joined to the question of the next card", () => {
    const md = `Q: Lonely question
Q: Real question?
A: Real answer`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => [card.front, card.back])).toEqual([["Real question?", "Real answer"]]);
  });

  it("a Q: with no A: inside a --- block is not joined to the next question either", () => {
    const md = `---
Q: Lonely question
Q: Real question?
A: Real answer
---`;
    const cards = parseFlashcards(md);
    expect(cards.map((card) => [card.front, card.back])).toEqual([["Real question?", "Real answer"]]);
  });

  it("a multi-line question still reads as one question", () => {
    const md = `Q: A question that
goes on for a second line?
A: Answer`;
    expect(parseFlashcards(md)[0].front).toBe("A question that\ngoes on for a second line?");
  });
});
