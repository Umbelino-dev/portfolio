"use client";

import { forwardRef, useCallback, useImperativeHandle, useRef } from "react";
import { useTranslations } from "next-intl";
import { site } from "@/content/profile";
import { HeroSocial } from "@/components/hero/HeroPortrait";
import { CAT_OPEN } from "@/components/cat/states";

export interface MobileMenuHandle {
  open: () => void;
}

type Item = { id: string; key: "index" | "about" | "projects" | "contact" };

/**
 * Phone and tablet menu (below md; Iury, 2026-12-04): a full-screen dark sheet
 * instead of the small popover in the corner. Native `<dialog>` (focus held inside,
 * Esc closes, the page behind is inert). The sheet unrolls from the top
 * (clip-path), the section names rise one after another; closing rolls it back
 * up and only then calls `close()`. Under reduced motion both are cuts (global reset).
 *
 * A section link closes the sheet first and then glides to the section, so the
 * jump is seen. "Pergunte ao Tisco" closes it and opens the assistant.
 */
export const MobileMenu = forwardRef<MobileMenuHandle, { items: readonly Item[]; active: string; onClosed?: () => void }>(
  function MobileMenu({ items, active, onClosed }, ref) {
    const t = useTranslations("nav");
    const th = useTranslations("hero");
    const tc = useTranslations("contact");
    const dialog = useRef<HTMLDialogElement>(null);

    const shut = useCallback(
      (after?: () => void) => {
        const d = dialog.current;
        if (!d?.open || d.classList.contains("is-closing")) return;
        const done = () => {
          d.classList.remove("is-closing");
          d.close();
          onClosed?.();
          after?.();
        };
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
        d.classList.add("is-closing");
        // The sheet's own clip-path transition ends the close; a timer is the failsafe.
        let finished = false;
        const end = () => {
          if (finished) return;
          finished = true;
          done();
        };
        d.addEventListener("transitionend", (e) => e.target === d && end(), { once: true });
        window.setTimeout(end, 480);
      },
      [onClosed],
    );

    useImperativeHandle(ref, () => ({
      open: () => {
        const d = dialog.current;
        if (!d || d.open) return;
        d.showModal();
      },
    }));

    const go = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      shut(() => {
        document.getElementById(id)?.scrollIntoView({ block: "start" });
        history.replaceState(null, "", `#${id}`);
      });
    };

    return (
      <dialog
        ref={dialog}
        data-menu
        aria-label={t("label")}
        onCancel={(e) => {
          e.preventDefault();
          shut();
        }}
        className="menu-sheet pointer-events-auto m-0 h-dvh max-h-none w-full max-w-none bg-ink p-0 text-paper md:hidden"
      >
        <div className="relative flex min-h-full flex-col px-(--page-margin) pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <span className="flex min-h-11 items-center font-display text-[1.0625rem] font-bold tracking-[-0.01em]">{site.name}</span>
            <button
              type="button"
              onClick={() => shut()}
              aria-label={t("close")}
              className="flex size-11 items-center justify-center rounded-full border border-paper/24 bg-paper/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] focus-visible:outline-signal"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.125rem]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <nav aria-label={t("label")} className="flex flex-1 flex-col justify-center py-10">
            <ul className="flex flex-col gap-1">
              {items.map((item, i) => {
                const current = active === item.id;
                return (
                  <li key={item.id} className="menu-rise" style={{ "--i": i } as React.CSSProperties}>
                    <a
                      href={`#${item.id}`}
                      onClick={go(item.id)}
                      aria-current={current ? "location" : undefined}
                      className={`group flex min-h-12 items-center gap-4 py-1.5 font-display text-[clamp(2.5rem,11vw,3.75rem)] leading-[1] font-bold tracking-[-0.035em] transition-opacity duration-(--duration-fast) focus-visible:outline-signal ${
                        current ? "opacity-100" : "opacity-55 active:opacity-100"
                      }`}
                    >
                      {t(item.key)}
                      {current && <span aria-hidden="true" className="size-2.5 shrink-0 translate-y-[0.1em] rounded-full bg-signal shadow-[0_0_16px_rgba(200,241,105,0.6)]" />}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="menu-rise flex flex-col gap-6" style={{ "--i": items.length } as React.CSSProperties}>
            <button
              type="button"
              onClick={() => shut(() => window.dispatchEvent(new Event(CAT_OPEN)))}
              className="flex min-h-12 w-fit items-center gap-2.5 rounded-pill bg-paper px-6 font-display text-[1rem] font-bold tracking-[-0.01em] text-ink focus-visible:outline-signal"
            >
              {tc("askCat")} <span aria-hidden="true">→</span>
            </button>
            <div className="flex items-end justify-between gap-4">
              <HeroSocial label={th("social")} newTab={th("newTab")} className="-ml-3" />
              <p className="text-note pb-3 text-right text-gray-500">{th("tagline.lead")} {th("tagline.rest")} {th("tagline.accent")}</p>
            </div>
          </div>
        </div>
      </dialog>
    );
  },
);
