// Shared blocks for explainer pages. Each one is built to the plugin frame's facts:
//  - the frame fills the reading window and the page scrolls inside it;
//  - phones have no hover, so everything opens with a tap;
//  - a hidden frame is throttled, so state never waits on an animation;
//  - width is unknown at first paint, so layout comes from CSS, never from measured width;
//  - every package is weight the reader waits for, so these use React, CSS, Radix Popover and icons.
// Every visible word comes from props: a page is written in the language of its source.
// A page composes these; it should not need to invent its own widgets.
import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cx, type Tone } from "./ui";

/** The card's answer, said plainly, right after the card. Everything below builds on it. */
export function Answer(props: { label: string; children: ReactNode }) {
  return (
    <section className="mb-10 rounded-[10px] border border-accent/40 bg-accent/[0.07] px-5 py-4">
      <p className="mb-1 text-[12px] font-semibold text-accent">{props.label}</p>
      <div className="space-y-2 text-[16px] leading-relaxed">{props.children}</div>
    </section>
  );
}

/**
 * A deeper or wider layer the reader may open or skip. The teaser says what opening it gives,
 * so skipping is an informed choice; `kind` names the layer (deeper or wider). Native <details>:
 * opens with a tap, no script needed.
 */
export function Deeper(props: {
  kind: string;
  title: string;
  teaser: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group mb-6 rounded-[10px] border border-line bg-panel" open={props.defaultOpen}>
      <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="mt-[3px] shrink-0 rounded-sm bg-sunk px-1.5 text-[12px] font-semibold text-muted">
          {props.kind}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold leading-snug">{props.title}</span>
          <span className="mt-0.5 block text-[13px] text-muted">{props.teaser}</span>
        </span>
        <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-line px-4 pb-5 pt-4 text-[15px]">{props.children}</div>
    </details>
  );
}

/** A term the reader may not know: tap to see a one-or-two-sentence meaning, in place. */
export function Term(props: { children: ReactNode; note: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger className="cursor-help border-b border-dotted border-muted text-inherit">
        {props.children}
      </PopoverTrigger>
      <PopoverContent side="top" className="w-64 max-w-[85vw] p-3 text-[13px] leading-relaxed">
        {props.note}
      </PopoverContent>
    </Popover>
  );
}

/**
 * A big computed number with what it means. Pair it with a Slider or Segmented above it.
 * `tone` colours the value as a fact about the thing shown (over its limit, within it).
 */
export function Readout(props: {
  label: string;
  value: ReactNode;
  unit?: string;
  tone?: Tone;
  note?: ReactNode;
}) {
  const tone = props.tone ?? "plain";
  return (
    <div className="rounded-md bg-sunk px-4 py-3">
      <p className="text-[13px] text-muted">{props.label}</p>
      <p
        className={cx(
          "num text-[28px] font-bold leading-tight",
          tone === "good" && "text-good",
          tone === "bad" && "text-bad",
          tone === "warn" && "text-warn",
        )}
      >
        {props.value}
        {props.unit && <span className="ml-1 text-[15px] font-semibold">{props.unit}</span>}
      </p>
      {props.note && <p className="mt-1 text-[13px] text-muted">{props.note}</p>}
    </div>
  );
}

/**
 * A fixed path or chain: boxes joined by arrows. A row on a wide frame, a column on a phone.
 * Use it instead of a graph library when the reader only has to see the path, not rearrange it.
 * A node's `tone` marks that step of the path (a step that fails, one that holds).
 */
export function Flow(props: {
  nodes: { label: ReactNode; sub?: ReactNode; tone?: Tone }[];
  vertical?: boolean;
}) {
  const row = !props.vertical;
  return (
    <div className={cx("flex flex-col items-stretch gap-1", row && "sm:flex-row sm:items-center")}>
      {props.nodes.map((n, i) => (
        <div key={i} className={cx("flex flex-col items-stretch gap-1", row && "sm:flex-1 sm:flex-row sm:items-center")}>
          {i > 0 && (
            <span aria-hidden className="text-center text-[15px] leading-none text-muted">
              <span className={cx(row && "sm:hidden")}>↓</span>
              {row && <span className="hidden px-0.5 sm:inline">→</span>}
            </span>
          )}
          <div
            className={cx(
              "min-w-0 flex-1 rounded-md border px-3 py-2 text-center",
              (n.tone ?? "plain") === "plain" && "border-line bg-bg",
              n.tone === "good" && "border-good/50 bg-good/10",
              n.tone === "bad" && "border-bad/50 bg-bad/10",
              n.tone === "warn" && "border-warn/50 bg-warn/10",
            )}
          >
            <div className="text-[14px] font-semibold leading-snug">{n.label}</div>
            {n.sub && <div className="mt-0.5 text-[12px] leading-snug text-muted">{n.sub}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Two to four options side by side on the same rows. A table on a wide frame; one card per
 * option on a phone, so no column is squeezed below reading width. An option's `tone` colours its
 * heading as a fact about that option (the one that fails, the one that holds).
 */
export function Compare(props: {
  options: { name: ReactNode; tone?: Tone }[];
  rows: { label: ReactNode; cells: ReactNode[] }[];
}) {
  const head = (tone?: string) =>
    cx(
      "font-semibold",
      tone === "good" && "text-good",
      tone === "bad" && "text-bad",
      tone === "warn" && "text-warn",
    );
  return (
    <div>
      <div className="hidden sm:block">
        <table className="w-full border-collapse text-[14px]">
          <thead>
            <tr>
              <th className="w-[22%]" />
              {props.options.map((o, i) => (
                <th key={i} className={cx("border-b-2 border-line px-2 py-1.5 text-left", head(o.tone))}>
                  {o.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.rows.map((r, ri) => (
              <tr key={ri}>
                <td className="border-b border-line px-2 py-2 align-top text-[13px] text-muted">{r.label}</td>
                {r.cells.map((c, ci) => (
                  <td key={ci} className="border-b border-line px-2 py-2 align-top">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 sm:hidden">
        {props.options.map((o, oi) => (
          <div key={oi} className="rounded-md border border-line bg-bg px-3 py-2.5">
            <p className={cx("mb-1.5 text-[15px]", head(o.tone))}>{o.name}</p>
            <dl className="space-y-1.5 text-[14px]">
              {props.rows.map((r, ri) => (
                <div key={ri}>
                  <dt className="text-[12px] text-muted">{r.label}</dt>
                  <dd>{r.cells[oi]}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Something that unfolds in order, one step on screen at a time. Every step is reachable by tap
 * (numbered chips) as well as by the arrows, and the step's text replaces the previous at once.
 * `prevLabel` and `nextLabel` name the two arrow buttons.
 */
export function Steps(props: {
  steps: { title: string; body: ReactNode }[];
  prevLabel: string;
  nextLabel: string;
  label?: string;
}) {
  const [i, setI] = useState(0);
  const s = props.steps[i];
  const last = props.steps.length - 1;
  return (
    <div className="rounded-[10px] border border-line bg-panel p-4">
      {props.label && <p className="mb-2 text-[13px] text-muted">{props.label}</p>}
      <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">
        {props.steps.map((st, k) => (
          <button
            key={k}
            role="tab"
            aria-selected={k === i}
            aria-label={`${k + 1}. ${st.title}`}
            onClick={() => setI(k)}
            className={cx(
              "num h-9 min-w-9 rounded-full border px-2 text-[13px] font-semibold",
              k === i ? "border-accent bg-accent text-accent-ink" : k < i ? "border-accent/50 text-accent" : "border-line text-muted",
            )}
          >
            {k + 1}
          </button>
        ))}
      </div>
      <div key={i} className="duration-200 animate-in fade-in">
        <p className="mb-1.5 text-[16px] font-semibold">{s.title}</p>
        <div className="space-y-2 text-[15px]">{s.body}</div>
      </div>
      <div className="mt-4 flex justify-between gap-2">
        <button
          onClick={() => setI(Math.max(0, i - 1))}
          disabled={i === 0}
          className="inline-flex h-9 items-center gap-1 rounded-md border border-line px-3 text-[14px] disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
          {props.prevLabel}
        </button>
        <button
          onClick={() => setI(Math.min(last, i + 1))}
          disabled={i === last}
          className="inline-flex h-9 items-center gap-1 rounded-md bg-accent px-3 text-[14px] font-medium text-accent-ink disabled:opacity-30"
        >
          {props.nextLabel}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * A hand-drawn figure (inline SVG or HTML) with its caption. SVG text scales with the drawing, so
 * give the viewBox the width it is meant to be read at and pass it as maxWidth; words the reader
 * must read at phone width belong in HTML beside the drawing.
 */
export function Figure(props: { children: ReactNode; caption?: ReactNode; maxWidth?: number }) {
  return (
    <figure className="my-4">
      <div className="overflow-hidden rounded-md border border-line bg-bg p-3">
        <div className="mx-auto" style={{ maxWidth: props.maxWidth }}>
          {props.children}
        </div>
      </div>
      {props.caption && <figcaption className="mt-1.5 text-[13px] text-muted">{props.caption}</figcaption>}
    </figure>
  );
}
