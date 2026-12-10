import Link from "next/link";
import { sizedImage } from "../../sanity/lib/site";
import WorksLinkPending from "./WorksLinkPending";
import { fillText, two } from "../../sanity/siteTextFields";

export type WorkRow = {
  _id: string;
  title: string;
  slug: string;
  year?: string;
  role?: string;
  format?: string;
  imageUrl?: string;
};

/**
 * Index-style list, kept plain: a title changes colour under the pointer, gives a little
 * when pressed, and a gold hairline runs under the row while its page is on the way.
 * On touch screens the image is shown inline above each title.
 */
export default function WorksIndexList({ items, number }: { items: WorkRow[]; number: string }) {
  return (
    <ul className="border-t border-line">
      {items.map((item, i) => (
        <li key={item._id} className="reveal border-b border-line">
          <Link
            href={`/projects/${item.slug}`}
            className="group relative grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-3 py-8 sm:grid-cols-[4rem_1fr_auto] sm:py-10"
          >
            <span className="text-[11px] tracking-[0.2em] text-gold">{fillText(number, { n: two(i + 1), total: two(items.length) })}</span>
            {item.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sizedImage(item.imageUrl, 900)}
                alt=""
                loading="lazy"
                className="col-span-2 col-start-1 row-start-1 mb-2 aspect-[16/10] w-full object-cover sm:hidden"
              />
            )}
            <span className="font-serif text-3xl leading-tight origin-left transition-[color,transform] duration-300 group-hover:text-gold group-active:scale-[0.985] group-active:text-gold/70 group-active:duration-75 sm:text-5xl lg:text-6xl">
              {item.title}
            </span>
            <span className="col-start-2 text-[11px] uppercase tracking-[0.24em] text-muted sm:col-start-3 sm:text-right">
              {[item.format || item.role, item.year].filter(Boolean).join(" · ")}
            </span>
            <WorksLinkPending />
          </Link>
        </li>
      ))}
    </ul>
  );
}
