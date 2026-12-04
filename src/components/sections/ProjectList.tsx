"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { MQ } from "@/lib/gsap";

export interface ProjectRow {
  slug: string;
  /** "main": live work, first and largest; "exploring" and "closed": grouped below, smaller. */
  tier: "main" | "exploring" | "closed";
  name: string;
  nameLang?: string;
  /** Status mark + label, year, tags — rendered on the server. */
  meta: ReactNode;
  /** True when `image` is a real cover (not the typographic poster). */
  hasCover?: boolean;
  /** One line saying what the project is (omitted when there is none). */
  summary?: string;
  /** The action the row performs, written out ("Ler o estudo de caso"). Only rows with a destination. */
  action?: string;
  /** 4:3 image or placeholder — rendered on the server, reused inline and in the float. */
  image: ReactNode;
  href?: string;
  external?: boolean;
  externalLabel?: string;
  /** The product's own site, when the row itself leads to the project page: the ↗ shortcut. */
  site?: { href: string; label: string };
  /** Custom cursor label (fine pointers only). */
  cursorLabel?: string;
  /** Cursor label for the ↗ shortcut. */
  cursorSite?: string;
}

const LERP = 0.14;
const MAX_TILT = 4; // deg
const GAP = 28; // px between pointer and image

/**
 * Editorial project index.
 * - Each project is a large name with one line of metadata; no cards, codes or rules:
 *   rows are separated by space.
 * - Fine pointer: hovering a name fades the other rows to 25% and a 4:3 image
 *   follows the cursor (lerp 0.14, tilt ≤ 4° with speed), flipping left near the
 *   edge; images crossfade in 200ms. The rAF loop runs only while it moves.
 * - Keyboard focus works like hover, with the image anchored right of the line.
 * - Touch (hover: none): every image sits above its title, nothing depends on hover.
 * - Reduced motion: the image jumps to its target, no lerp or tilt.
 */
export function ProjectList({
  rows,
  label,
  groupLabels,
  moreLabels,
  carouselLabels,
}: {
  rows: ProjectRow[];
  label: string;
  groupLabels: { exploring: string; closed: string };
  /** The fold over the smaller groups (Iury, 2026-11-17): "Ver mais projetos" / "Ver menos". */
  moreLabels: { more: string; less: string };
  /** Phones (below md): the live work as a swipeable row (Iury, 2026-12-04). */
  carouselLabels: { prev: string; next: string; position: string };
}) {
  const [active, setActive] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);
  const track = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  const float = useRef<HTMLDivElement>(null);
  const pos = useRef({ fx: 0, fy: 0, tx: 0, ty: 0, frame: 0, fine: false, reduced: false });

  useEffect(() => {
    const p = pos.current;
    const fine = window.matchMedia(MQ.finePointer);
    const reduced = window.matchMedia(MQ.reduced);
    const sync = () => {
      p.fine = fine.matches;
      p.reduced = reduced.matches;
    };
    sync();
    fine.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(p.frame);
      fine.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
    };
  }, []);

  // Phones: which card is in front of the row, read from the track's scroll (one rAF).
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const first = el.children[0] as HTMLElement | undefined;
      const second = el.children[1] as HTMLElement | undefined;
      if (!first) return;
      const step = second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
      const max = el.scrollWidth - el.clientWidth;
      // At the end of the track the last card is in front even if it cannot reach the start.
      const i = el.scrollLeft >= max - 2 ? el.children.length - 1 : Math.round(el.scrollLeft / step);
      setSlide(Math.max(0, Math.min(el.children.length - 1, i)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", onScroll);
    };
  }, []);
  const show = (i: number) => {
    const el = track.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    const first = el.children[0] as HTMLElement;
    const reduced = window.matchMedia(MQ.reduced).matches;
    el.scrollTo({ left: card.offsetLeft - first.offsetLeft, behavior: reduced ? "auto" : "smooth" });
  };

  const loop = () => {
    const p = pos.current;
    const el = float.current;
    if (!el) return;
    const dx = p.tx - p.fx;
    const dy = p.ty - p.fy;
    if (p.reduced) {
      p.fx = p.tx;
      p.fy = p.ty;
    } else {
      p.fx += dx * LERP;
      p.fy += dy * LERP;
    }
    const tilt = p.reduced ? 0 : Math.max(-MAX_TILT, Math.min(MAX_TILT, dx * 0.03));
    el.style.transform = `translate3d(${p.fx}px, ${p.fy}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    // Stop once settled; the next pointer move restarts the loop.
    const settled = Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5;
    p.frame = settled ? 0 : requestAnimationFrame(loop);
  };
  const start = () => {
    if (!pos.current.frame) pos.current.frame = requestAnimationFrame(loop);
  };

  /** Target beside the pointer; flips to its left near the right edge; clamped to the viewport. */
  const target = (x: number, y: number) => {
    const el = float.current;
    if (!el) return;
    const p = pos.current;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let nx = x + GAP;
    if (nx + w > window.innerWidth - 16) nx = x - w - GAP;
    p.tx = nx;
    p.ty = Math.min(window.innerHeight - h - 16, Math.max(16, y - h * 0.6));
  };

  const enter = (i: number, x: number, y: number) => {
    const p = pos.current;
    // Below md the live work is a row of cards that already show their image.
    if (!p.fine || window.innerWidth < 768) return;
    const wasIdle = active === null;
    target(x, y);
    if (wasIdle) {
      p.fx = p.tx;
      p.fy = p.ty + 24; // rises into place on first show
    }
    setActive(i);
    start();
  };
  const leave = () => setActive(null);

  const renderRow = (row: ProjectRow, i: number) => {
    const small = row.tier !== "main";
    const content = (
      <>
        <span className="flex min-w-0 flex-col gap-[clamp(0.5rem,0.8vw,0.875rem)]">
          {/* Touch: a real cover sits above the title (hidden where hover exists).
              Posters are left out here: four "image coming soon" frames were
              screens of scrolling with nothing new to see. */}
          {/* Phones: every live project card carries its picture (cover or poster) on top. */}
          {(row.hasCover || !small) && (
            <span
              className={`relative hidden aspect-[4/3] w-full max-w-[520px] ${row.hasCover ? "[@media(hover:none)]:block" : ""} ${
                small ? "" : "max-md:block max-md:max-w-none max-md:overflow-hidden max-md:rounded-[1.25rem] max-md:shadow-[inset_0_0_0_1px_rgb(16_16_16/0.08)]"
              }`}
            >
              {row.image}
            </span>
          )}
          <span
            lang={row.nameLang}
            onPointerEnter={(e) => e.pointerType === "mouse" && enter(i, e.clientX, e.clientY)}
            onPointerLeave={(e) => e.pointerType === "mouse" && leave()}
            className={`max-w-full self-start font-display ${small ? "text-[clamp(1.75rem,1.3rem+1.9vw,3.25rem)] leading-[1]" : "text-[clamp(2rem,1.1rem+5.2vw,7rem)] leading-[0.94] max-md:mt-1 max-md:text-[2.25rem]"} font-bold tracking-[-0.035em] text-balance hyphens-none`}
          >
            {row.name}
            {row.external && <span className="sr-only"> ({row.externalLabel})</span>}
          </span>
          <span id={`project-desc-${row.slug}`} className="flex flex-col gap-[clamp(0.5rem,0.8vw,0.875rem)]">
            <span className="text-caption leading-[1.4] text-gray-600">{row.meta}</span>
            {row.summary && (
              <span className={`max-w-[56ch] text-ui leading-snug text-pretty text-[#3f3d39] ${small ? "" : "max-md:line-clamp-4"}`}>{row.summary}</span>
            )}
          </span>
          {/* The row's action, written out: only rows that lead somewhere have one. */}
          {row.action && (
            <span className="mt-1 flex items-center gap-2 self-start font-display text-[1.0625rem] font-bold tracking-[-0.01em] underline decoration-1 underline-offset-[0.3em]">
              {row.action} <span aria-hidden="true">{row.external ? "↗" : "→"}</span>
            </span>
          )}
        </span>
      </>
    );
    const rowClass = `block py-[clamp(1rem,2vw,1.75rem)] ${row.site ? (small ? "pr-14 md:pr-16" : "md:pr-16") : ""} ${small ? "" : "max-md:h-full max-md:pt-0"} transition-opacity duration-(--duration-base) ease-(--ease-out-soft) ${
      active !== null && active !== i ? "opacity-25" : "opacity-100"
    }`;
    return (
      <li key={row.slug} className={`relative ${small ? "" : "max-md:w-[84%] max-md:max-w-[22rem] max-md:shrink-0 max-md:snap-start"}`}>
        {/* Straight to the product's site, beside the row (a link can't sit inside the row's link). */}
        {row.site && (
          <a
            href={row.site.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={row.site.label}
            title={row.site.label}
            data-cursor-label={row.cursorSite}
            className={`absolute top-[clamp(1rem,2vw,1.75rem)] right-0 z-10 flex size-11 ${small ? "" : "max-md:top-3 max-md:right-3 max-md:border-ink/10 max-md:shadow-[0_4px_14px_rgba(16,16,16,0.12)]"} items-center justify-center rounded-full border border-ink/15 bg-paper text-ink transition-colors duration-(--duration-fast) hover:border-ink hover:bg-ink hover:text-paper focus-visible:outline-ink md:size-12`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.125rem]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 17L17 7M9 7h8v8" />
            </svg>
          </a>
        )}
        {row.href ? (
          <a
            href={row.href}
            data-cursor-label={row.cursorLabel}
            // A short name ("Koinonia. Ler o estudo de caso"); status, tags and
            // summary stay readable as the link's description.
            aria-label={`${row.name}${row.external ? ` (${row.externalLabel})` : ""}. ${row.action ?? ""}`.replace(/\.\s*$/, "")}
            aria-describedby={`project-desc-${row.slug}`}
            target={row.external ? "_blank" : undefined}
            rel={row.external ? "noopener noreferrer" : undefined}
            className={rowClass}
            onFocus={(e) => {
              const p = pos.current;
              if (!p.fine) return;
              // Keyboard: anchor the image to the right of the line.
              const b = e.currentTarget.getBoundingClientRect();
              const w = float.current?.offsetWidth ?? 0;
              p.tx = Math.max(16, b.right - w);
              p.ty = Math.min(window.innerHeight - (float.current?.offsetHeight ?? 0) - 16, Math.max(16, b.top));
              p.fx = p.tx;
              p.fy = p.ty;
              setActive(i);
              start();
            }}
            onBlur={leave}
          >
            {content}
          </a>
        ) : (
          <div className={rowClass}>{content}</div>
        )}
      </li>
    );
  };
  // Hierarchy by space and scale, no rules or cards (Iury, 2026-11-16): live work
  // first and largest; what is being explored, smaller, in columns; then the
  // experiment that ended. One index across groups, so hover and the float agree.
  const indexed = rows.map((row, i) => ({ row, i }));
  const groups = [
    { key: "main" as const, items: indexed.filter((r) => r.row.tier === "main") },
    { key: "exploring" as const, items: indexed.filter((r) => r.row.tier === "exploring") },
    { key: "closed" as const, items: indexed.filter((r) => r.row.tier === "closed") },
  ].filter((g) => g.items.length > 0);
  const listProps = {
    "data-active": active !== null ? "" : undefined,
    onPointerMove: (e: ReactPointerEvent) => {
      if (e.pointerType !== "mouse" || active === null) return;
      target(e.clientX, e.clientY);
      start();
    },
    onPointerLeave: leave,
  };

  return (
    <div className="relative">
      {groups
        .filter((g) => g.key === "main")
        .map((g) => (
          <div key={g.key}>
            {/* Phones: a row of cards that swipes sideways, the next one peeking in
                (scroll snap; the controls below do the same with a tap). md up: the list. */}
            <ul
              ref={track}
              aria-label={label}
              className="group/list flex flex-col max-md:-mx-(--page-margin) max-md:flex-row max-md:gap-4 max-md:overflow-x-auto max-md:overscroll-x-contain max-md:scroll-px-(--page-margin) max-md:px-(--page-margin) max-md:snap-x max-md:snap-mandatory max-md:no-scrollbar"
              {...listProps}
            >
              {g.items.map(({ row, i }) => renderRow(row, i))}
            </ul>
            {/* Controls on the left: the bottom-right corner is Tisco's dock. */}
            <div className="mt-5 flex items-center gap-4 md:hidden">
              <div className="flex items-center gap-2">
                {[
                  { d: -1, label: carouselLabels.prev, path: "M15 5l-7 7 7 7" },
                  { d: 1, label: carouselLabels.next, path: "M9 5l7 7-7 7" },
                ].map((b) => {
                  const off = b.d < 0 ? slide === 0 : slide === g.items.length - 1;
                  return (
                    <button
                      key={b.d}
                      type="button"
                      onClick={() => show(slide + b.d)}
                      disabled={off}
                      aria-label={b.label}
                      className="flex size-11 items-center justify-center rounded-full border border-ink/12 text-ink/70 transition-[color,border-color,opacity] duration-(--duration-fast) focus-visible:outline-ink active:bg-ink/[0.05] disabled:opacity-30"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.125rem]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                        <path d={b.path} />
                      </svg>
                    </button>
                  );
                })}
              </div>
              <p className="text-note text-gray-600" aria-live="polite">
                {carouselLabels.position.replace("{n}", String(slide + 1)).replace("{total}", String(g.items.length))}
              </p>
            </div>
          </div>
        ))}

      {/* Folded: the projects being explored and the experiment that ended stay one
          tap away instead of competing with the live work (Iury, 2026-11-17). The
          content is in the page (hidden), so it still reads without JavaScript off. */}
      {groups.some((g) => g.key !== "main") && (
        <button
          type="button"
          aria-expanded={more}
          aria-controls="projects-more"
          onClick={() => setMore((m) => !m)}
          className="mt-[clamp(2.5rem,5vw,4rem)] flex min-h-11 w-fit items-center gap-2 font-display text-[1.0625rem] font-bold tracking-[-0.01em] underline decoration-1 underline-offset-[0.3em] transition-colors duration-(--duration-fast) hover:text-gray-600"
        >
          {more ? moreLabels.less : `${moreLabels.more} (${groups.filter((g) => g.key !== "main").reduce((n, g) => n + g.items.length, 0)})`}
          <span aria-hidden="true" className={`inline-block transition-transform duration-(--duration-base) ${more ? "rotate-180" : ""}`}>
            ↓
          </span>
        </button>
      )}
      <div id="projects-more" hidden={!more} className="motion-safe:animate-[fade-rise_420ms_cubic-bezier(0.2,0.7,0.1,1)]">
      {groups.filter((g) => g.key !== "main").map((g) =>
        (
          <div key={g.key} className="flex flex-col gap-2 pt-[clamp(3rem,6vw,5.5rem)]">
            <h3 id={`projects-${g.key}`} className="font-display text-title font-bold tracking-[-0.01em]">
              {groupLabels[g.key]}
            </h3>
            <ul aria-labelledby={`projects-${g.key}`} className="grid grid-cols-1 gap-x-10 md:grid-cols-2 lg:grid-cols-3" {...listProps}>
              {g.items.map(({ row, i }) => renderRow(row, i))}
            </ul>
          </div>
        ),
      )}
      </div>

      {/* The floating preview: decorative, fine pointers only. */}
      <div
        ref={float}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-30 hidden aspect-[4/3] w-[clamp(240px,26vw,380px)] will-change-transform [@media(hover:hover)_and_(pointer:fine)]:block"
      >
        <div
          className={`absolute inset-0 overflow-hidden outline outline-1 outline-ink/16 transition-[opacity,scale] ease-(--ease-out-soft) ${
            active !== null ? "scale-100 opacity-100 duration-[240ms,420ms]" : "scale-[0.96] opacity-0 duration-[240ms,420ms]"
          }`}
        >
          {rows.map((row, i) => (
            <div
              key={row.slug}
              className={`absolute inset-0 transition-opacity duration-200 ${active === i ? "opacity-100" : "opacity-0"}`}
            >
              {row.image}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
