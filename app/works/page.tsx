import type { Metadata } from "next";
import HorizontalGallery from "../../components/sections/HorizontalGallery";
import WorksIndexList from "../../components/sections/WorksIndexList";
import BreadcrumbJsonLd from "../../components/seo/BreadcrumbJsonLd";
import TempleJourneySection from "../../components/sections/TempleJourneySection";
import PageIntro from "../../components/site/PageIntro";
import { sanityFetch } from "../../sanity/lib/client";
import { PROJECTS_QUERY } from "../../sanity/lib/queries";
import type { ProjectListItem } from "../../sanity/lib/types";
import { getPlainSiteText, getSiteText, getTempleChapters } from "../../sanity/lib/siteText";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getPlainSiteText();
  return { title: text.metaWorksTitle, description: text.metaWorksDescription, alternates: { canonical: "/works" } };
}

export default async function WorksPage() {
  let projects: ProjectListItem[] = [];
  try {
    projects = (await sanityFetch<ProjectListItem[]>({ query: PROJECTS_QUERY })) || [];
  } catch (error) {
    console.error("[works] fetch failed", error);
  }
  const [text, chapters] = await Promise.all([getSiteText(), getTempleChapters()]);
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
      <TempleJourneySection skipHref="#works" chapters={chapters} skipLabel={text.worksSkip} skipLabelKo={text.worksSkipKo} notInText={text.notInText} counter={text.numTemple} />
      <div id="works" className="scroll-mt-0">
        <PageIntro label={text.worksLabel} title={text.worksTitle} intro={text.worksIntro} />
      </div>
      {featured.length > 1 && (
        <HorizontalGallery
          number={text.numGallery}
          label={text.worksSelected}
          items={featured.map((p) => ({ key: p._id, title: p.title, caption: p.year, imageUrl: p.imageUrl, href: `/projects/${p.slug}` }))}
        />
      )}
      <section data-tone="ink" className="px-6 py-24 sm:px-10 sm:py-32">
        <div className="mx-auto max-w-7xl">
          <p className="label mb-10">{text.worksIndex} · {projects.length}</p>
          {projects.length ? <WorksIndexList items={projects} number={text.numWorks} /> : <p className="text-muted">{text.worksEmpty}</p>}
        </div>
      </section>
    </main>
  );
}
