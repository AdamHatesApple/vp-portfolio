import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SectionRenderer from "../../components/sections/SectionRenderer";
import PageIntro from "../../components/site/PageIntro";
import { getLegacyAbout, getPage, getSettings } from "../../sanity/lib/site";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const page = await getPage(slug);
  if (page) return page;
  // Until an "about" page is created in Sanity, show the old About text.
  if (slug === "about") return getLegacyAbout();
  return null;
}

export async function generateMetadata(props: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const page = await load(slug);
  if (!page) return { title: "Not found" };
  return {
    title: page.title || undefined,
    description: page.seoDescription || page.intro || undefined,
    alternates: { canonical: `/${slug}` },
  };
}

export default async function SanityPage(props: PageProps<"/[slug]">) {
  const { slug } = await props.params;
  const [page, settings] = await Promise.all([load(slug), getSettings()]);
  if (!page) notFound();

  const sections = page.sections || [];
  const startsWithHero = sections[0]?._type === "heroSection";

  return (
    <main>
      {!startsWithHero && <PageIntro label={settings.siteTitle} title={page.title || ""} intro={page.intro} />}
      <SectionRenderer sections={sections} settings={settings} />
    </main>
  );
}
