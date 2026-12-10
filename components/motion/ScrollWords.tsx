"use client";

import { motion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";
import { vercelStegaDecode, vercelStegaSplit } from "@vercel/stega";

/** In the Studio's Preview a text ends in invisible characters naming its field: keep them off the letters, on the element. */
function editable(text: string) {
  const { cleaned, encoded } = vercelStegaSplit(text);
  const info = encoded ? vercelStegaDecode(text) : null;
  return { cleaned, attrs: info ? { "data-sanity-edit-info": JSON.stringify(info) } : {} };
}


function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return (
    <motion.span style={{ opacity }} className="inline">
      {children}{" "}
    </motion.span>
  );
}

/** Text that lights up word by word as the reader scrolls through it. */
export default function ScrollWords({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const { cleaned, attrs } = editable(text);
  const words = cleaned.split(/\s+/).filter(Boolean);

  return (
    <p ref={ref} className={className} aria-label={cleaned} {...attrs}>
      <span aria-hidden>
        {words.map((word, i) => {
          const start = i / words.length;
          return (
            <Word key={i} progress={scrollYProgress} range={[start, start + 1 / words.length]}>
              {word}
            </Word>
          );
        })}
      </span>
    </p>
  );
}
