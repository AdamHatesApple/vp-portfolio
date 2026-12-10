"use client";

import { useLinkStatus } from "next/link";

/** A gold hairline that runs along the foot of a clicked row while its page is on the way. */
export default function WorksLinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute -bottom-px left-0 h-px w-full origin-left bg-gold ${
        pending ? "scale-x-100 opacity-100 transition-transform duration-[1400ms] ease-out" : "scale-x-0 opacity-0"
      }`}
    />
  );
}
