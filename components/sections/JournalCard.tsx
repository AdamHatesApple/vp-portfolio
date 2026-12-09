import Link from "next/link";
import { sizedImage } from "../../sanity/lib/site";

export type JournalCardData = {
  _id: string;
  title: string;
  slug: string;
  kind?: string;
  excerpt?: string;
  coverImageUrl?: string;
  publishedAt?: string;
};

export function formatDate(value?: string) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(new Date(value));
  } catch {
    return value;
  }
}

export default function JournalCard({ entry, large = false }: { entry: JournalCardData; large?: boolean }) {
  return (
    <Link href={`/journal/${entry.slug}`} data-cursor="Read" className="reveal group block">
      <div className={`relative overflow-hidden bg-paper-deep ${large ? "aspect-[16/10]" : "aspect-[4/5]"}`}>
        {entry.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={sizedImage(entry.coverImageUrl, large ? 1600 : 900)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-[7rem] text-rubric/25 transition-transform duration-700 group-hover:scale-110">
            {entry.title.charAt(0)}
          </div>
        )}
      </div>
      <div className="mt-5 flex items-center gap-3 text-[10px] uppercase tracking-[0.28em] text-muted">
        {entry.kind && <span className="text-rubric">{entry.kind}</span>}
        <span>{formatDate(entry.publishedAt)}</span>
      </div>
      <h3 className={`mt-3 font-serif leading-tight transition-colors group-hover:text-rubric ${large ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl"}`}>
        {entry.title}
      </h3>
      {entry.excerpt && <p className="mt-3 line-clamp-3 leading-7 text-muted">{entry.excerpt}</p>}
    </Link>
  );
}
