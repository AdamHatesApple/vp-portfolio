"use client";

import Link from "next/link";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { useState } from "react";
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

/**
 * Index-style list. On a mouse, hovering a row shows its image next to the cursor.
 * On touch screens the image is shown inline above each title.
 */
export default function WorksIndexList({ items }: { items: WorkRow[] }) {
  const [active, setActive] = useState<string | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 160, damping: 20 });
  const sy = useSpring(y, { stiffness: 160, damping: 20 });
  const current = items.find((i) => i._id === active);

  return (
    <div
      className="relative"
      onPointerMove={(e) => {
        x.set(e.clientX);
        y.set(e.clientY);
      }}
      onPointerLeave={() => setActive(null)}
    >
      <ul className="border-t border-line">
        {items.map((item, i) => (
          <li key={item._id} className="reveal border-b border-line">
            <Link
              href={`/projects/${item.slug}`}
              data-cursor="View"
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(item._id)}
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
              <span className="font-serif text-3xl leading-tight transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-3 group-hover:text-rubric sm:text-5xl lg:text-6xl">
                {item.title}
              </span>
              <span className="col-start-2 text-[11px] uppercase tracking-[0.24em] text-muted sm:col-start-3 sm:text-right">
                {[item.format || item.role, item.year].filter(Boolean).join(" · ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <AnimatePresence>
        {current?.imageUrl && (
          <motion.div
            key="preview"
            aria-hidden
            className="pointer-events-none fixed left-0 top-0 z-[80] hidden w-[22rem] -translate-x-1/2 -translate-y-1/2 overflow-hidden sm:block"
            style={{ x: sx, y: sy }}
            initial={{ opacity: 0, scale: 0.85, rotate: -4 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.img
                key={current._id}
                src={sizedImage(current.imageUrl, 900)}
                alt=""
                className="aspect-[4/5] w-full object-cover"
                initial={{ clipPath: "inset(100% 0 0 0)" }}
                animate={{ clipPath: "inset(0% 0 0 0)" }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              />
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
