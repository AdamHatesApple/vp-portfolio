"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

const QUERY = "(pointer: fine) and (prefers-reduced-motion: no-preference)";
function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/**
 * A small ink dot with a trailing ring. The ring grows over links and buttons
 * and shows a label for elements with data-cursor="Text".
 * Only on devices with a precise pointer and without reduced motion.
 */
export default function Cursor() {
  const pathname = usePathname();
  const [hover, setHover] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const rx = useSpring(x, { stiffness: 260, damping: 28, mass: 0.5 });
  const ry = useSpring(y, { stiffness: 260, damping: 28, mass: 0.5 });

  const disabledHere = pathname.startsWith("/studio") || pathname.startsWith("/greek");
  const capable = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
  const enabled = capable && !disabledHere;

  useEffect(() => {
    document.documentElement.classList.toggle("has-cursor", enabled);
    if (!enabled) return;

    const move = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("a, button, [data-cursor]");
      setHover(Boolean(el));
      setLabel(el?.dataset.cursor ?? null);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.classList.remove("has-cursor");
    };
  }, [x, y, enabled]);

  if (!enabled) return null;

  return (
    <>
      <motion.div
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[100] h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rubric"
        style={{ x, y }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[100] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-current mix-blend-difference text-paper"
        style={{ x: rx, y: ry }}
        animate={{
          width: label ? 96 : hover ? 56 : 30,
          height: label ? 96 : hover ? 56 : 30,
          backgroundColor: label ? "rgba(241,235,223,1)" : "rgba(241,235,223,0)",
        }}
        transition={{ type: "spring", stiffness: 300, damping: 26 }}
      >
        {label && (
          <span className="text-[10px] uppercase tracking-[0.24em] text-ink mix-blend-normal">{label}</span>
        )}
      </motion.div>
    </>
  );
}
