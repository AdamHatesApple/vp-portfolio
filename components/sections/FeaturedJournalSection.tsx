import type { FeaturedJournalSectionData } from "../../sanity/lib/site";
import SplitReveal from "../motion/SplitReveal";
import Button from "../site/Button";
import JournalCard, { type JournalCardData } from "./JournalCard";
import type { SiteText } from "../../sanity/siteTextFields";

export default function FeaturedJournalSection({ data, entries, text }: { data: FeaturedJournalSectionData; entries: JournalCardData[]; text: SiteText }) {
  const items = entries.slice(0, data.limit || 3);
  return (
    <section data-tone="paper" className="px-6 py-28 sm:px-10 sm:py-40">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 flex flex-wrap items-end justify-between gap-8">
          <div>
            {data.label && <p className="label">{data.label}</p>}
            {data.heading && <SplitReveal text={data.heading} className="mt-6 font-serif text-5xl leading-none sm:text-7xl" />}
            {data.intro && <p className="reveal mt-6 max-w-xl leading-8 text-muted">{data.intro}</p>}
          </div>
          <Button href="/journal" variant="ghost">{data.buttonLabel || text.featuredJournalButton}</Button>
        </div>
        {items.length ? (
          <div className="grid gap-x-8 gap-y-16 md:grid-cols-3">
            {items.map((entry) => (
              <JournalCard key={entry._id} entry={entry} />
            ))}
          </div>
        ) : (
          <p className="text-muted">{text.featuredJournalEmpty}</p>
        )}
      </div>
    </section>
  );
}
