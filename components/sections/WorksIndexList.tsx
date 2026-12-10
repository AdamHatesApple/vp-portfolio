"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { sizedImage } from "../../sanity/lib/site";

export type WorkRow = {
  _id: string;
  title: string;
  slug: string;
  year?: string;
  role?: string;
  format?: string;
  imageUrl?: string;
};

type Entering = { title: string; left: number; top: number; width: number; font: string; size: string; line: string; ox: number; oy: number };

const GOLD = "#d9a441";

/**
 * Index-style list. On a mouse, hovering a title rims its letters with gold and
 * enlarges it; a click flies into the title, and the work opens from inside it.
 * On touch screens the image is shown inline above each title.
 */
export default function WorksIndexList({ items }: { items: WorkRow[] }) {
  const router = useRouter();
  const [entering, setEntering] = useState<Entering | null>(null);
  const flyRef = useRef<HTMLSpanElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const hrefRef = useRef("");

  useEffect(() => {
    if (!entering) return;
    const fly = flyRef.current;
    const veil = veilRef.current;
    if (!fly || !veil) return;
    // slow and quiet: the page dims, the letters empty to their gold outline, and the view
    // moves through them; the screen is dark again before the letters grow large
    const D = 1500;
    const zoom = fly.animate(
      [
        { transform: "scale(1)", color: "var(--color-paper)", opacity: 1 },
        { transform: "scale(1.08)", color: "transparent", opacity: 1, offset: 0.35 },
        { transform: "scale(7)", color: "transparent", opacity: 0 },
      ],
      { duration: D, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
    );
    veil.animate([{ opacity: 0 }, { opacity: 0.82, offset: 0.3 }, { opacity: 0.82, offset: 0.6 }, { opacity: 1 }], { duration: D, easing: "linear", fill: "forwards" });
    let alive = true;
    zoom.finished.then(() => alive && router.push(hrefRef.current)).catch(() => {});
    // if the page never changes (a failed navigation), give the list back
    const giveUp = window.setTimeout(() => setEntering(null), 6000);
    return () => {
      alive = false;
      window.clearTimeout(giveUp);
    };
  }, [entering, router]);

  const enter = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget.querySelector<HTMLElement>("[data-title]");
    if (!el) return;
    e.preventDefault();
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    // the title is already enlarged under the pointer: start the flight at that size
    const grown = el.offsetWidth ? r.width / el.offsetWidth : 1;
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    hrefRef.current = href;
    router.prefetch(href);
    setEntering({
      title: el.textContent || "",
      left: r.left,
      top: r.top,
      width: r.width,
      font: cs.fontFamily,
      size: `${parseFloat(cs.fontSize) * grown}px`,
      line: `${parseFloat(cs.lineHeight) * grown}px`,
      // fly into the letter under the pointer; from the keyboard, into the first letters
      ox: inside ? e.clientX - r.left : Math.min(r.width * 0.2, 120),
      oy: inside ? e.clientY - r.top : r.height / 2,
    });
  };

  return (
    <div className="relative">
      <ul className="border-t border-line">
        {items.map((item, i) => (
          <li key={item._id} className="reveal border-b border-line">
            <Link
              href={`/projects/${item.slug}`}
              onClick={(e) => enter(e, `/projects/${item.slug}`)}
              className="group grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-3 py-8 sm:grid-cols-[4rem_1fr_auto] sm:py-10"
            >
              <span className="text-[11px] tracking-[0.2em] text-gold">{String(i + 1).padStart(2, "0")}</span>
              {item.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={sizedImage(item.imageUrl, 900)}
                  alt=""
                  loading="lazy"
                  className="col-span-2 col-start-1 row-start-1 mb-2 aspect-[16/10] w-full object-cover sm:hidden"
                />
              )}
              <span
                data-title
                className="works-title origin-left font-serif text-3xl leading-tight sm:text-5xl lg:text-6xl"
                style={{ visibility: entering?.title === item.title ? "hidden" : undefined }}
              >
                {item.title}
              </span>
              <span className="col-start-2 text-[11px] uppercase tracking-[0.24em] text-muted sm:col-start-3 sm:text-right">
                {[item.format || item.role, item.year].filter(Boolean).join(" · ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {entering && createPortal(
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
          <div ref={veilRef} className="absolute inset-0 bg-ink opacity-0" />
          <span
            ref={flyRef}
            className="absolute block whitespace-nowrap will-change-transform"
            style={{
              left: entering.left,
              top: entering.top,
              width: entering.width,
              fontFamily: entering.font,
              fontSize: entering.size,
              lineHeight: entering.line,
              color: "var(--color-paper)",
              WebkitTextStroke: `0.7px ${GOLD}`,
              paintOrder: "stroke fill",
              transformOrigin: `${entering.ox}px ${entering.oy}px`,
            }}
          >
            {entering.title}
          </span>
        </div>,
        document.body,
      )}

      <style>{`
        .works-title {
          display: inline-block;
          paint-order: stroke fill;
          -webkit-text-stroke: 0.7px transparent;
          transition: transform 1.4s cubic-bezier(0.16, 1, 0.3, 1), -webkit-text-stroke-color 0.9s ease;
        }
        @media (hover: hover) {
          a:hover .works-title, a:focus-visible .works-title {
            transform: scale(1.035);
            -webkit-text-stroke-color: ${GOLD};
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .works-title { transition: none; }
        }
      `}</style>
    </div>
  );
}
