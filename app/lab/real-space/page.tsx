import type { Metadata } from "next";
import RealSpaceHero from "../../../components/bible/RealSpaceHero";
import StudyRoomHero from "../../../components/bible/StudyRoomHero";

export const metadata: Metadata = {
  title: "Real space (test)",
  robots: { index: false, follow: false },
};

// Test bench for the "real place" Bible opening.
//   /lab/real-space                     → the rainy-night study (still image)
//   /lab/real-space?video=<mp4 url>     → the same study as a looping clip
//   /lab/real-space?src=<.spz/.ply url> → a Gaussian splat capture instead
export default async function RealSpaceLab({ searchParams }: { searchParams: Promise<{ src?: string; flip?: string; sway?: string; video?: string }> }) {
  const q = await searchParams;
  if (q.src) return <RealSpaceHero src={q.src} flip={q.flip !== "0"} sway={q.sway ? Number(q.sway) : undefined} />;
  return <StudyRoomHero image="/lab/study-room.jpg" video={q.video} />;
}
