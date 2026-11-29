// Page-level pieces of an explainer page. A page is reading material: the reader may move a
// slider or a toggle to watch something change, but the page never asks a question, judges an
// answer or scores. Every visible word comes from props, because a page is written in the
// language of its source.
import * as RSlider from "@radix-ui/react-slider";
import * as Toggle from "@radix-ui/react-toggle-group";
import clsx from "clsx";
import { useLayoutEffect, type ReactNode } from "react";

export const cx = clsx;

/**
 * Colours the thing the page SHOWS: a value over its limit, a step that fails, a safe path.
 * It describes the content, never the reader's choice or answer.
 */
export type Tone = "good" | "bad" | "warn" | "plain";

export function Page(props: {
  /** BCP 47 tag of the page's language, e.g. "en" or "zh-Hant". */
  lang: string;
  /** The page's accent colour; blue when omitted. */
  accent?: "blue" | "amber" | "teal";
  kicker: string;
  title: string;
  hook: string;
  /** The flashcard this page explains, shown open and in full. `label` names it, e.g. "Card". */
  card?: { label: string; q: string; a: string };
  children: ReactNode;
}) {
  // Before the first paint, so the page never shows the wrong accent or language.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = props.lang;
    root.dataset.accent = props.accent ?? "blue";
    document.title = props.title;
  }, [props.lang, props.accent, props.title]);

  return (
    <main className="mx-auto max-w-[760px] px-5 pb-10 pt-7 sm:px-8">
      <header className="mb-7">
        <p className="mb-2 text-[13px] font-semibold tracking-wide text-accent">{props.kicker}</p>
        <h1 className="text-[26px] font-bold leading-snug sm:text-[30px]">{props.title}</h1>
        <p className="mt-2 text-[16px] text-muted">{props.hook}</p>
      </header>
      {props.card && (
        <section className="mb-9 border-l-[3px] border-accent bg-panel">
          <div className="flex items-start gap-3 px-4 py-3">
            <span className="mt-[3px] shrink-0 rounded-sm bg-sunk px-1.5 text-[12px] text-muted">{props.card.label}</span>
            <p className="flex-1 text-[15px] font-medium">{props.card.q}</p>
          </div>
          <div className="border-t border-line px-4 pb-4 pt-3 text-[14px]">
            <CardText text={props.card.a} />
          </div>
        </section>
      )}
      {props.children}
    </main>
  );
}

/** Renders the Markdown subset flashcard answers use: bold, inline code, highlight, bullets, tables. */
function CardText({ text }: { text: string }) {
  const lines = text.split("\n").filter((l) => !l.trim().startsWith("![["));
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = splitCells(lines[i].trim().replace(/^\||\|$/g, ""));
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      i--;
      out.push(
        <div key={i} className="my-2 overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className={ri === 0 ? "font-semibold" : ""}>
                  {r.map((c, ci) => (
                    <td key={ci} className="border-b border-line px-2 py-1 align-top">
                      <Inline s={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^\s*-\s/.test(l)) {
      out.push(
        <p key={i} className="my-1 pl-4 -indent-3">
          •<Inline s={l.replace(/^\s*-\s/, "")} />
        </p>,
      );
    } else if (l.trim()) {
      out.push(
        <p key={i} className="my-1.5">
          <Inline s={l} />
        </p>,
      );
    }
  }
  return <>{out}</>;
}

/** Splits a table row on "|" that is not escaped as "\|". */
function splitCells(row: string): string[] {
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < row.length; i++) {
    if (row[i] === "\\" && row[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (row[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else cur += row[i];
  }
  cells.push(cur.trim());
  return cells;
}

function Inline({ s }: { s: string }) {
  // split() with one capture group puts matched tokens at odd indices; even indices are plain text,
  // even when they happen to start with "**" or "==".
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`|==[^=]+==)/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 0 ? (
          <span key={i}>{p}</span>
        ) : p.startsWith("**") ? (
          <b key={i}>{p.slice(2, -2)}</b>
        ) : p.startsWith("`") ? (
          <code key={i} className="rounded-sm bg-sunk px-1 font-mono [font-size:max(0.92em,12px)]">
            {p.slice(1, -1)}
          </code>
        ) : p.startsWith("==") ? (
          <mark key={i} className="bg-warn/20 text-ink">
            {p.slice(2, -2)}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** A numbered part of the main line. It spaces the pieces inside it, so they need no margins of their own. */
export function Section(props: { n: number; title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <section className="mb-11">
      <div className="mb-3 flex items-baseline gap-3">
        <span className="num text-[13px] font-semibold text-accent">{String(props.n).padStart(2, "0")}</span>
        <h2 className="text-[20px] font-bold leading-snug">{props.title}</h2>
      </div>
      {props.lead && <div className="mb-4 space-y-2 text-[15px]">{props.lead}</div>}
      {props.children != null && <div className="space-y-4">{props.children}</div>}
    </section>
  );
}

/**
 * A surface holding something the reader can move to watch the result change. `live` is the small
 * tag saying the result is computed on the spot (not a recording); leave it out for no tag. Like
 * Section, it spaces the pieces inside it.
 */
export function Bench(props: { children: ReactNode; className?: string; live?: string }) {
  return (
    <div className={cx("rounded-[10px] border border-line bg-panel p-4 sm:p-5", props.className)}>
      {props.live && (
        <p className="mb-2 flex items-center justify-end gap-1.5 text-xs text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-good" />
          {props.live}
        </p>
      )}
      <div className="space-y-4">{props.children}</div>
    </div>
  );
}

export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  hint?: ReactNode;
}) {
  const fmt = props.format ?? String;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-[14px] font-medium">{props.label}</span>
        <span className="num text-[15px] font-semibold text-accent">{fmt(props.value)}</span>
      </div>
      <RSlider.Root
        className="relative flex h-9 w-full touch-none select-none items-center"
        value={[props.value]}
        min={props.min}
        max={props.max}
        step={props.step}
        onValueChange={(v) => props.onChange(v[0])}
      >
        <RSlider.Track className="relative h-[5px] grow rounded-full bg-sunk">
          <RSlider.Range className="absolute h-full rounded-full bg-accent" />
        </RSlider.Track>
        <RSlider.Thumb
          aria-label={props.label}
          className="block h-5 w-5 cursor-grab rounded-full border-2 border-accent bg-panel shadow-sm active:cursor-grabbing"
        />
      </RSlider.Root>
      {props.hint && <p className="mt-1 text-[12px] text-muted">{props.hint}</p>}
    </div>
  );
}

/** Switches the view of one thing (which case, which scale); one option is always on. */
export function Segmented<T extends string>(props: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; sub?: ReactNode }[];
  label?: string;
}) {
  return (
    <div>
      {props.label && <p className="mb-1.5 text-[14px] font-medium">{props.label}</p>}
      <Toggle.Root
        type="single"
        value={props.value}
        onValueChange={(v) => v && props.onChange(v as T)}
        className="flex flex-wrap gap-1.5"
        aria-label={props.label}
      >
        {props.options.map((o) => (
          <Toggle.Item
            key={o.value}
            value={o.value}
            className="rounded-md border border-line bg-bg px-3 py-1.5 text-left text-[14px] transition-colors hover:border-accent data-[state=on]:border-accent data-[state=on]:bg-accent data-[state=on]:text-accent-ink"
          >
            <span className="block font-medium">{o.label}</span>
            {o.sub && <span className="block text-[12px] opacity-75">{o.sub}</span>}
          </Toggle.Item>
        ))}
      </Toggle.Root>
    </div>
  );
}

export function Btn(props: {
  onClick: () => void;
  children: ReactNode;
  variant?: "solid" | "line";
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const v = props.variant ?? "line";
  return (
    <button
      onClick={props.onClick}
      disabled={props.disabled}
      title={props.title}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-[14px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        v === "solid" && "bg-accent text-accent-ink hover:opacity-90",
        v === "line" && "border border-line bg-bg hover:border-accent",
        props.className,
      )}
    >
      {props.children}
    </button>
  );
}

export function Badge(props: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold",
        props.tone === "good" && "bg-good/15 text-good",
        props.tone === "bad" && "bg-bad/15 text-bad",
        props.tone === "warn" && "bg-warn/15 text-warn",
        props.tone === "plain" && "bg-sunk text-muted",
      )}
    >
      {props.children}
    </span>
  );
}

/**
 * An inline link to one of the owner's notes. The page runs in a sandbox with no access to the
 * vault, so a click asks the viewer to open the note. The viewer opens only the notes listed in
 * the page's meta and ignores any other. `note` is the note's vault path or name. It is an anchor,
 * not a button, so a long note name wraps with the sentence instead of moving as one block.
 */
export function NoteLink(props: { note: string; children: ReactNode }) {
  return (
    <a
      href="#"
      onClick={(event) => {
        event.preventDefault();
        window.parent.postMessage({ type: "engram-quest-open-note", note: props.note }, "*");
      }}
      className="cursor-pointer border-b border-accent text-accent"
    >
      {props.children}
    </a>
  );
}

/** The closing "so what": the judgement the reader takes away. `label` names it. */
export function Takeaway(props: { label: string; children: ReactNode }) {
  return (
    <section className="mb-9 rounded-[10px] bg-accent px-5 py-4 text-accent-ink">
      <p className="mb-1 text-[12px] font-semibold opacity-80">{props.label}</p>
      <div className="text-[17px] font-semibold leading-relaxed">{props.children}</div>
    </section>
  );
}

export function Sources(props: { title: string; items: { label: string; detail?: string }[] }) {
  return (
    <footer className="border-t border-line pt-4 text-[12.5px] text-muted">
      <p className="mb-1.5 font-semibold">{props.title}</p>
      <ul className="space-y-1">
        {props.items.map((s, i) => (
          <li key={i}>
            {s.label}
            {s.detail && <span className="block opacity-80">{s.detail}</span>}
          </li>
        ))}
      </ul>
    </footer>
  );
}
