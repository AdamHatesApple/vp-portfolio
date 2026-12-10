import type { Metadata } from "next";
import VisionCosmos from "../../components/vision/VisionCosmos";
import { sanityFetch } from "../../sanity/lib/client";
import { ALBUM_ITEMS_QUERY } from "../../sanity/lib/queries";
import type { AlbumItem } from "../../sanity/lib/types";
import { getPlainSiteText, getSiteText } from "../../sanity/lib/siteText";


export async function generateMetadata(): Promise<Metadata> {
  const text = await getPlainSiteText();
  const title = text.metaAlbumTitle;
  const description = text.metaAlbumDescription;
  return {
    title,
    description,
    alternates: { canonical: "/my-album" },
    openGraph: { title: `${title} | BTTB MOVEMENT`, description, url: "/my-album", type: "website" },
    twitter: { card: "summary", title: `${title} | BTTB MOVEMENT`, description },
  };
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MyAlbumPage() {
  const text = await getSiteText();
  const rawEntries = await sanityFetch<AlbumItem[]>({ query: ALBUM_ITEMS_QUERY, revalidate: 0 });

  const entries = (rawEntries || []).map((item) => ({
    id: item._id,
    title: item.title,
    imageUrl: item.imageUrl,
    videoUrl: item.videoUrl,
    capturedAt: item.capturedAt,
    note: item.note,
  }));

  // all of it from "Site wording" in the Studio
  const copy = {
    pageLabel: text.albumLabel,
    title: text.albumTitle,
    description: text.albumDescription,
    emptyStateLabel: text.albumEmptyLabel,
    emptyStateTitle: text.albumEmptyTitle,
    emptyStateDescription: text.albumEmptyDescription,
    orbitalLabel: text.albumOrbitalLabel,
    orbitalDescription: text.albumOrbitalDescription,
    alignFramesLabel: text.albumAlign,
    returnToOrbitLabel: text.albumReturn,
    selectedFrameLabel: text.albumSelected,
    selectedFrameFallback: text.albumSelectedFallback,
    navigationLabel: text.albumNavigation,
    previousLabel: text.albumPrevious,
    nextLabel: text.albumNext,
    frameName: text.albumFrameName,
    counter: text.numAlbum,
    pageCounter: text.numAlbumPage,
    cardBack: text.albumCardBack,
  };

  return (
    <main className="min-h-screen bg-black text-white">
      <section className="px-5 pb-12 pt-28 sm:px-8 md:pt-32">
        <div className="mx-auto max-w-[1500px]">
          <VisionCosmos entries={entries} copy={copy} />
        </div>
      </section>
    </main>
  );
}