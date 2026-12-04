"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * A group that folds on phones (Iury, 2026-12-04: "coisas minimizadas, para dar
 * um descanso para a visão"). Below md the title is a button with a +/− and the
 * body starts closed; from md up the title is plain and the body always shows.
 *
 * Closed before paint: `data-fold="closed"` + the `.js` class hide the body in CSS
 * (globals.css), so nothing collapses after load; without JavaScript it all shows.
 */
export function Fold({
  title,
  titleClass,
  className = "",
  children,
}: {
  title: string;
  titleClass: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={className} data-fold={open ? "open" : "closed"}>
      <h3 className={titleClass}>
        <span className="max-md:hidden">{title}</span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-12 w-full items-center justify-between gap-4 text-left focus-visible:outline-ink md:hidden"
        >
          {title}
          <span
            aria-hidden="true"
            className="relative flex size-9 shrink-0 items-center justify-center rounded-full border border-ink/12 text-ink/70"
          >
            <span className="absolute h-px w-3 bg-current" />
            <span className={`absolute h-3 w-px bg-current transition-transform duration-(--duration-base) ease-(--ease-out-soft) ${open ? "scale-y-0" : ""}`} />
          </span>
        </button>
      </h3>
      <div id={id} data-fold-body className="flex flex-col gap-[inherit]">
        {children}
      </div>
    </div>
  );
}
