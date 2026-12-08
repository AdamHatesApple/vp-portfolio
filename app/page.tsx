import type { Metadata } from "next";
import SectionRenderer from "../components/sections/SectionRenderer";
import OrganizationJsonLd from "../components/seo/OrganizationJsonLd";
import WebSiteJsonLd from "../components/seo/WebSiteJsonLd";
import { getHomePage, getSettings } from "../sanity/lib/site";

// Content is edited in Sanity and should appear right after publishing.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [home, settings] = await Promise.all([getHomePage(), getSettings()]);
  return { description: home.seoDescription || settings.seoDescription, alternates: { canonical: "/" } };
}

export default async function Page() {
  const [home, settings] = await Promise.all([getHomePage(), getSettings()]);
  return (
    <main>
      <OrganizationJsonLd />
      <WebSiteJsonLd />
      <SectionRenderer sections={home.sections || []} settings={settings} />
    </main>
  );
}
