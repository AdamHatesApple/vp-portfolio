import { sanityFetch } from "../../sanity/lib/client";
import { JOURNAL_ENTRIES_QUERY, PROJECTS_QUERY } from "../../sanity/lib/queries";
import type { Section, Settings } from "../../sanity/lib/site";
import type { JournalListItem, ProjectListItem } from "../../sanity/lib/types";
import ArkJourneySection from "./ArkJourneySection";
import CardGridSection from "./CardGridSection";
import ContactSection from "./ContactSection";
import FeaturedJournalSection from "./FeaturedJournalSection";
import FeaturedWorksSection from "./FeaturedWorksSection";
import HeroSection from "./HeroSection";
import ImageSection from "./ImageSection";
import TextSection from "./TextSection";
import VerseSection from "./VerseSection";
import { getSiteText } from "../../sanity/lib/siteText";

async function safeFetch<T>(query: string): Promise<T[]> {
  try {
    return (await sanityFetch<T[]>({ query })) || [];
  } catch (error) {
    console.error("[sections] fetch failed", error);
    return [];
  }
}

/** Renders the sections an editor arranged in Sanity, in order. */
export default async function SectionRenderer({ sections, settings }: { sections: Section[]; settings: Settings }) {
  const needsWorks = sections.some((s) => s._type === "featuredWorksSection");
  const needsJournal = sections.some((s) => s._type === "featuredJournalSection");
  const [works, journal] = await Promise.all([
    needsWorks ? safeFetch<ProjectListItem>(PROJECTS_QUERY) : Promise.resolve([]),
    needsJournal ? safeFetch<JournalListItem>(JOURNAL_ENTRIES_QUERY) : Promise.resolve([]),
  ]);
  const text = await getSiteText();
  const worksByDate = [...works].sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));

  return (
    <>
      {sections.map((section) => {
        switch (section._type) {
          case "heroSection":
            return <HeroSection key={section._key} data={section} text={text} />;
          case "arkJourneySection":
            return <ArkJourneySection key={section._key} data={section} notInText={text.notInText} counter={text.numArk} sound={{ on: text.soundOn, off: text.soundOff }} />;
          case "textSection":
            return <TextSection key={section._key} data={section} />;
          case "verseSection":
            return <VerseSection key={section._key} data={section} />;
          case "featuredWorksSection":
            return <FeaturedWorksSection key={section._key} data={section} works={worksByDate} text={text} />;
          case "featuredJournalSection":
            return <FeaturedJournalSection key={section._key} data={section} entries={journal} text={text} />;
          case "cardGridSection":
            return <CardGridSection key={section._key} data={section} />;
          case "imageSection":
            return <ImageSection key={section._key} data={section} />;
          case "contactSection":
            return <ContactSection key={section._key} data={section} settings={settings} />;
          default:
            return null;
        }
      })}
    </>
  );
}
