"use client";

import { motion } from "motion/react";
import type { ElementType } from "react";
import { vercelStegaDecode, vercelStegaSplit } from "@vercel/stega";

/** In the Studio's Preview a text ends in invisible characters naming its field: keep them off the letters, on the element. */
function editable(text: string) {
  const { cleaned, encoded } = vercelStegaSplit(text);
  const info = encoded ? vercelStegaDecode(text) : null;
  return { cleaned, attrs: info ? { "data-sanity-edit-info": JSON.stringify(info) } : {} };
}


type Props = {
  text: string;
  as?: ElementType;
  className?: string;
  delay?: number;
  /** Animate when scrolled into view instead of on page load. */
  onView?: boolean;
};

/** Headline that rises in word by word from behind a mask. */
export default function SplitReveal({ text, as: Tag = "h2", className, delay = 0, onView = true }: Props) {
  const { cleaned, attrs } = editable(text);
  const words = cleaned.split(/\s+/).filter(Boolean);
  const trigger = onView
    ? { whileInView: "show" as const, viewport: { once: true, margin: "-10% 0px" } }
    : { animate: "show" as const };

  return (
    <Tag className={className} aria-label={cleaned} {...attrs}>
      <motion.span
        aria-hidden
        className="inline"
        initial="hide"
        {...trigger}
        transition={{ staggerChildren: 0.06, delayChildren: delay }}
      >
        {words.map((word, i) => (
          <span key={`${word}-${i}`} className="inline-block overflow-hidden pb-[0.12em] align-top">
            <motion.span
              className="inline-block"
              variants={{
                hide: { y: "110%", rotate: 4 },
                show: { y: "0%", rotate: 0, transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] } },
              }}
            >
              {word}
            </motion.span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}
