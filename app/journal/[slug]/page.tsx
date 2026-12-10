import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SplitReveal from "../../../components/motion/SplitReveal";
import { formatDate } from "../../../components/sections/JournalCard";
import ArticleJsonLd from "../../../components/seo/ArticleJsonLd";
import Prose from "../../../components/site/Prose";
import { sanityFetch } from "../../../sanity/lib/client";
import { JOURNAL_ENTRIES_QUERY, JOURNAL_ENTRY_BY_SLUG_QUERY } from "../../../sanity/lib/queries";
import { sizedImage } from "../../../sanity/lib/site";
import { estimateReadTime } from "../../../sanity/lib/text";
import type { JournalDetail, JournalListItem } from "../../../sanity/lib/types";
import { getSiteText } from "../../../sanity/lib/siteText";

export const dynamic = "force-dynamic";

async function getEntry(slug: string) {
  try {
    return await sanityFetch<JournalDetail | null>({ query: JOURNAL_ENTRY_BY_SLUG_QUERY, params: { slug } });
  } catch (error) {
    console.error("[journal] fetch failed", error);
    return null;
  }
}

export async function generateMetadata(props: PageProps<"/journal/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const entry = await getEntry(slug);
  if (!entry) return { title: "Entry not found" };
  const description = entry.excerpt || entry.intro || undefined;
  return {
    title: entry.title,
    description,
    alternates: { canonical: `/journal/${slug}` },
    openGraph: {
      type: "article",
      title: entry.title,
      description,
      url: `/journal/${slug}`,
      publishedTime: entry.publishedAt,
      images: entry.coverImageUrl ? [{ url: sizedImage(entry.coverImageUrl, 1200)! }] : undefined,
    },
  };
}

export default async function JournalEntryPage(props: PageProps<"/journal/[slug]">) {
  const { slug } = await props.params;
  const [entry, all] = await Promise.all([
    getEntry(slug),
    sanityFetch<JournalListItem[]>({ query: JOURNAL_ENTRIES_QUERY }).catch(() => [] as JournalListItem[]),
  ]);
  if (!entry) notFound();
  const text = await getSiteText();

  const index = all.findIndex((e) => e.slug === entry.slug);
  const newer = index > 0 ? all[index - 1] : null;
  const older = index >= 0 && index < all.length - 1 ? all[index + 1] : null;
  const readTime = estimateReadTime(entry.body as never).replace(/ min$/, ` ${text.entryReadTime}`);

  return (
    <main>
      <ArticleJsonLd
        headline={entry.title}
        description={entry.excerpt || entry.intro || "Journal entry by BTTB MOVEMENT"}
        url={`https://bttbmovement.com/journal/${entry.slug}`}
        image={entry.coverImageUrl}
        datePublished={entry.publishedAt}
      />

      <article>
        <header data-tone="paper" className="px-6 pb-14 pt-40 sm:px-10 sm:pt-52">
          <div className="mx-auto max-w-4xl text-center">
            <div className="flex flex-wrap items-center justify-center gap-4 text-[10px] uppercase tracking-[0.3em] text-muted">
              <Link href="/journal" className="hover:text-rubric">{text.entryBack}</Link>
              {entry.kind && <span className="text-rubric">{entry.kind}</span>}
              <span>{formatDate(entry.publishedAt)}</span>
              {readTime ? <span>{readTime}</span> : null}
            </div>
            <SplitReveal as="h1" onView={false} text={entry.title} className="mt-8 font-serif text-5xl leading-[1.02] tracking-[-0.01em] sm:text-7xl" />
            {(entry.intro || entry.excerpt) && (
              <p className="reveal mx-auto mt-8 max-w-2xl font-serif text-xl italic leading-8 text-muted">{entry.intro || entry.excerpt}</p>
            )}
          </div>
        </header>

        {entry.coverImageUrl && (
          <div data-tone="paper" className="overflow-hidden px-0 sm:px-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sizedImage(entry.coverImageUrl, 2200)} alt="" className="parallax mx-auto max-h-[85vh] w-full max-w-7xl object-cover" />
          </div>
        )}

        <div data-tone="paper" className="px-6 py-20 sm:px-10 sm:py-28">
          <div className="mx-auto max-w-2xl">
            <Prose value={entry.body} dropCap />
          </div>
        </div>

        {!!entry.gallery?.length && (
          <div data-tone="paper" className="px-6 pb-24 sm:px-10">
            <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2">
              {entry.gallery.map((g, i) =>
                g.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={sizedImage(g.imageUrl, 1200)} alt="" loading="lazy" className={`reveal w-full object-cover ${i % 3 === 0 ? "sm:col-span-2" : ""}`} />
                ) : null,
              )}
            </div>
          </div>
        )}
      </article>

      {(newer || older) && (
        <nav data-tone="ink" aria-label="More entries" className="grid border-t border-line md:grid-cols-2">
          {([[text.entryNewer, newer], [text.entryOlder, older]] as const).map(([label, item], side) =>
            item && typeof item !== "string" ? (
              <Link key={side} href={`/journal/${item.slug}`} className="group border-line px-6 py-16 transition-colors hover:bg-ink-soft sm:px-10 md:odd:border-r">
                <p className="label">{label as string}</p>
                <p className="mt-4 font-serif text-3xl leading-tight transition-colors group-hover:text-rubric sm:text-4xl">{item.title}</p>
              </Link>
            ) : (
              <div key={side} />
            ),
          )}
        </nav>
      )}
    </main>
  );
}
