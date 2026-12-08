import type { ImageSectionData } from "../../sanity/lib/site";
import { sizedImage } from "../../sanity/lib/site";

export default function ImageSection({ data }: { data: ImageSectionData }) {
  const url = sizedImage(data.image?.url, data.width === "narrow" ? 1400 : 2400);
  if (!url) return null;
  return (
    <section className={data.width === "narrow" ? "px-6 py-16 sm:px-10" : "py-16"}>
      <figure className={data.width === "narrow" ? "mx-auto max-w-4xl" : ""}>
        <div className="overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={data.alt || ""} loading="lazy" className="parallax h-auto max-h-[90vh] w-full object-cover" />
        </div>
        {data.caption && (
          <figcaption className="mt-4 px-6 text-[11px] uppercase tracking-[0.26em] text-muted sm:px-10">{data.caption}</figcaption>
        )}
      </figure>
    </section>
  );
}
