"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Watches every element with data-tone="ink|paper" and switches the page colour
 * when that element crosses the middle of the screen.
 */
export default function ToneController() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-tone]"));
    root.dataset.tone = targets[0]?.dataset.tone ?? "ink";
    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            root.dataset.tone = (entry.target as HTMLElement).dataset.tone ?? "ink";
          }
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
