"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Hides its children on full-screen app routes. */
export default function RouteGate({ hideOn, children }: { hideOn: string[]; children: ReactNode }) {
  const pathname = usePathname();
  if (hideOn.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return <>{children}</>;
}
