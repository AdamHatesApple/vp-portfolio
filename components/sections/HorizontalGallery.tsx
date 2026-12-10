"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { sizedImage } from "../../sanity/lib/site";
import { fillText, two } from "../../sanity/siteTextFields";

type Item = { key: string; title?: string; caption?: string; imageUrl?: string; href?: string };

/**
 * Pinned strip that moves sideways as the reader scrolls down.
 * Falls back to a swipeable row on small screens.
 */
export default function HorizontalGallery({ items, label, number = "{n}" }: { items: Item[]; label?: string; number?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], ["0%", `-${Math.max(0, items.length - 1) * (100 / items.length)}%`]);
  const visible = items.filter((i) => i.imageUrl);
  if (!visible.length) return null;

  const card = (item: Item, i: number) => {
    const inner = (
      <figure className="group w-[78vw] shrink-0 sm:w-[46vw] lg:w-[36vw]">
        <div className="overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sizedImage(item.imageUrl, 1400)}
            alt=""
            loading="lazy"
            className="aspect-[4/3] w-full object-cover transition-transform duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
        </div>
        <figcaption className="mt-4 flex items-baseline gap-4">
          <span className="text-[11px] text-gold">{fillText(number, { n: two(i + 1), total: two(items.length) })}</span>
          <span className="font-serif text-2xl">{item.title}</span>
          {item.caption && <span className="text-[11px] uppercase tracking-[0.22em] text-muted">{item.caption}</span>}
        </figcaption>
      </figure>
    );
    return item.href ? (
      <Link key={item.key} href={item.href} data-cursor="View">{inner}</Link>
    ) : (
      <div key={item.key}>{inner}</div>
    );
  };

  return (
    <>
      {/* Desktop: pinned horizontal scroll */}
      <section ref={ref} data-tone="ink" className="relative hidden md:block" style={{ height: `${visible.length * 70 + 60}vh` }}>
        <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
          {label && <p className="label mb-10 px-10">{label}</p>}
          <motion.div className="flex gap-10 px-10" style={{ x }}>
            {visible.map(card)}
          </motion.div>
        </div>
      </section>
      {/* Mobile: native swipe */}
      <section data-tone="ink" className="py-10 md:hidden">
        {label && <p className="label mb-6 px-6">{label}</p>}
        <div className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-4">
          {visible.map((item, i) => (
            <div key={item.key} className="snap-start">{card(item, i)}</div>
          ))}
        </div>
      </section>
    </>
  );
}
