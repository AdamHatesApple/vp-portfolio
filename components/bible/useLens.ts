"use client";

import { useEffect, type RefObject } from "react";

/**
 * A magnifying lens over the text: words near the pointer grow smoothly, like
 * a glass passed over a page. Only on devices with a fine pointer, and not when
 * the reader asks for reduced motion. Words are the [data-lens] elements inside the container.
 */
export function useLens(ref: RefObject<HTMLElement | null>, deps: unknown[], radius = 120, power = 0.45) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let items: { el: HTMLElement; x: number; y: number }[] = [];
    let stale = true;
    const measure = () => {
      const sx = window.scrollX;
      const sy = window.scrollY;
      items = Array.from(root.querySelectorAll<HTMLElement>("[data-lens]")).map((el) => {
        const r = el.getBoundingClientRect();
        return { el, x: r.left + r.width / 2 + sx, y: r.top + r.height / 2 + sy };
      });
      stale = false;
    };
    const active = new Set<HTMLElement>();
    let px = -1e4;
    let py = -1e4;
    let raf = 0;
    const frame = () => {
      raf = 0;
      if (stale) measure();
      const x = px + window.scrollX;
      const y = py + window.scrollY;
      const next = new Set<HTMLElement>();
      for (const it of items) {
        const dx = it.x - x;
        const dy = (it.y - y) * 1.4; // the lens is a little wider than tall, like a line of text
        const d = Math.hypot(dx, dy);
        if (d > radius) continue;
        const k = 1 - d / radius;
        const s = 1 + power * k * k * (3 - 2 * k);
        it.el.style.transform = `scale(${s.toFixed(3)})`;
        it.el.style.zIndex = String(Math.round(k * 10) + 1);
        // the words nearest the glass lift off the page, so they cover their neighbours cleanly
        const lifted = k > 0.3 && !it.el.dataset.marked;
        it.el.style.backgroundColor = lifted ? "var(--bg)" : "";
        it.el.style.boxShadow = lifted ? `0 ${Math.round(4 + k * 10)}px ${Math.round(10 + k * 22)}px -6px rgba(14,13,11,${(0.12 + k * 0.18).toFixed(2)})` : "";
        next.add(it.el);
      }
      for (const el of active)
        if (!next.has(el)) {
          el.style.transform = "";
          el.style.zIndex = "";
          el.style.backgroundColor = "";
          el.style.boxShadow = "";
        }
      active.clear();
      next.forEach((el) => active.add(el));
    };
    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onLeave = () => {
      px = py = -1e4;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const invalidate = () => (stale = true);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerenter", invalidate);
    root.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", invalidate);
    const ro = new ResizeObserver(invalidate);
    ro.observe(root);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerenter", invalidate);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", invalidate);
      ro.disconnect();
      active.forEach((el) => {
        el.style.transform = "";
        el.style.zIndex = "";
        el.style.backgroundColor = "";
        el.style.boxShadow = "";
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
