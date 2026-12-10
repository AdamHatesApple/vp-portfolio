import type { FeaturedWorksSectionData } from "../../sanity/lib/site";
import SplitReveal from "../motion/SplitReveal";
import Button from "../site/Button";
import WorksIndexList, { type WorkRow } from "./WorksIndexList";
import type { SiteText } from "../../sanity/siteTextFields";

export default function FeaturedWorksSection({ data, works, text }: { data: FeaturedWorksSectionData; works: WorkRow[]; text: SiteText }) {
  const items = works.slice(0, data.limit || 3);
  return (
    <section data-tone="ink" className="px-6 py-28 sm:px-10 sm:py-40">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 flex flex-wrap items-end justify-between gap-8">
          <div>
            {data.label && <p className="label">{data.label}</p>}
            {data.heading && <SplitReveal text={data.heading} className="mt-6 font-serif text-5xl leading-none sm:text-7xl" />}
            {data.intro && <p className="reveal mt-6 max-w-xl leading-8 text-muted">{data.intro}</p>}
          </div>
          <Button href="/works" variant="ghost">{data.buttonLabel || text.featuredWorksButton}</Button>
        </div>
        {items.length ? (
          <WorksIndexList items={items} number={text.numWorks} />
        ) : (
          <p className="text-muted">{text.featuredWorksEmpty}</p>
        )}
      </div>
    </section>
  );
}
