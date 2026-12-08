"use client";

import "lenis/dist/lenis.css";
import { ReactLenis } from "lenis/react";
import { usePathname } from "next/navigation";

// Full-screen apps (Studio, 3D game) manage their own scrolling.
const EXCLUDED = ["/studio", "/greek-letter-game", "/greek-blocks", "/bible", "/my-vision", "/my-album"];

export default function SmoothScroll() {
  const pathname = usePathname();
  if (EXCLUDED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return <ReactLenis root options={{ lerp: 0.09, anchors: { offset: -40 } }} />;
}
