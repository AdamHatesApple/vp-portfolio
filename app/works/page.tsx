import type { Metadata } from "next";
import HorizontalGallery from "../../components/sections/HorizontalGallery";
import WorksIndexList from "../../components/sections/WorksIndexList";
import BreadcrumbJsonLd from "../../components/seo/BreadcrumbJsonLd";
import TempleJourneySection from "../../components/sections/TempleJourneySection";
import PageIntro from "../../components/site/PageIntro";
import { sanityFetch } from "../../sanity/lib/client";
import { PROJECTS_QUERY } from "../../sanity/lib/queries";
import type { ProjectListItem } from "../../sanity/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Works",
  description: "Reformed Christian film, typology and visual theology by BTTB MOVEMENT.",
  alternates: { canonical: "/works" },
};

export default async function WorksPage() {
  let projects: ProjectListItem[] = [];
  try {
    projects = (await sanityFetch<ProjectListItem[]>({ query: PROJECTS_QUERY })) || [];
  } catch (error) {
    console.error("[works] fetch failed", error);
  }
  const featured = projects.filter((p) => p.imageUrl).slice(0, 6);

  return (
    <main>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://bttbmovement.com/" },
          { name: "Works", url: "https://bttbmovement.com/works" },
        ]}
      />
      {/* the temple, from the tent in the wilderness onward; the button on it skips straight to the works */}
      <TempleJourneySection skipHref="#works" />
      <div id="works" className="scroll-mt-0">
        <PageIntro label="Typology" title="Works" intro="Reformed Christian film and visual studies: every frame pointing back to the Word." />
      </div>
      {featured.length > 1 && (
        <HorizontalGallery
          label="Selected"
          items={featured.map((p) => ({ key: p._id, title: p.title, caption: p.year, imageUrl: p.imageUrl, href: `/projects/${p.slug}` }))}
        />
      )}
      <section data-tone="ink" className="px-6 py-24 sm:px-10 sm:py-32">
        <div className="mx-auto max-w-7xl">
          <p className="label mb-10">Index · {projects.length}</p>
          {projects.length ? <WorksIndexList items={projects} /> : <p className="text-muted">Works will appear here once published in the Studio.</p>}
        </div>
      </section>
    </main>
  );
}
