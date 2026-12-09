import type { Metadata } from "next";
import RealSpaceHero from "../../../components/bible/RealSpaceHero";

export const metadata: Metadata = {
  title: "Real space (test)",
  robots: { index: false, follow: false },
};

// Test bench for the "real place" Bible opening: /lab/real-space?src=<url of a .spz/.ply>&flip=0
export default async function RealSpaceLab({ searchParams }: { searchParams: Promise<{ src?: string; flip?: string; sway?: string }> }) {
  const q = await searchParams;
  const src = q.src || "/lab-test/sample.ply";
  return <RealSpaceHero src={src} flip={q.flip !== "0"} sway={q.sway ? Number(q.sway) : undefined} />;
}
