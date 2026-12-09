import type { Metadata } from "next";
import JournalBrowser from "../../components/sections/JournalBrowser";
import JournalCard from "../../components/sections/JournalCard";
import BreadcrumbJsonLd from "../../components/seo/BreadcrumbJsonLd";
import PageIntro from "../../components/site/PageIntro";
import { sanityFetch } from "../../sanity/lib/client";
import { JOURNAL_ENTRIES_QUERY } from "../../sanity/lib/queries";
import type { JournalListItem } from "../../sanity/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Journal",
  description: "My Logos: essays, notes and reflections from BTTB MOVEMENT.",
  alternates: { canonical: "/journal" },
};

export default async function JournalPage() {
  let entries: JournalListItem[] = [];
  try {
    entries = (await sanityFetch<JournalListItem[]>({ query: JOURNAL_ENTRIES_QUERY })) || [];
  } catch (error) {
    console.error("[journal] fetch failed", error);
  }
  const [featured, ...rest] = entries;

  return (
    <main>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://bttbmovement.com/" },
          { name: "Journal", url: "https://bttbmovement.com/journal" },
        ]}
      />
      <PageIntro label="My Logos" title="Journal" intro="Essays, notes and reflections written on the way back to the Bible." tone="paper" />
      <section data-tone="paper" className="px-6 pb-32 sm:px-10">
        <div className="mx-auto max-w-7xl space-y-24">
          {featured ? (
            <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
              <JournalCard entry={featured} large />
              <p className="label lg:mb-4">Latest entry</p>
            </div>
          ) : (
            <p className="text-muted">Entries will appear here once published in the Studio.</p>
          )}
          {rest.length > 0 && <JournalBrowser entries={rest} />}
        </div>
      </section>
    </main>
  );
}
