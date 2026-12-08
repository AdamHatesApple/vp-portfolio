import type { VerseSectionData } from "../../sanity/lib/site";
import ScrollWords from "../motion/ScrollWords";

export default function VerseSection({ data }: { data: VerseSectionData }) {
  if (!data.text) return null;
  return (
    <section data-tone="ink" className="relative overflow-hidden px-6 py-32 sm:px-10 sm:py-48">
      <span aria-hidden className="pointer-events-none absolute -left-4 top-6 font-serif text-[40vw] leading-none text-rubric/10 sm:text-[26vw]">
        “
      </span>
      <div className="relative mx-auto max-w-6xl">
        <ScrollWords text={data.text} className="font-serif text-[2.1rem] leading-[1.18] tracking-[-0.01em] sm:text-6xl lg:text-7xl" />
        {data.reference && (
          <p className="reveal mt-12 text-[11px] uppercase tracking-[0.36em] text-gold">— {data.reference}</p>
        )}
        {data.note && <p className="reveal mt-6 max-w-xl text-sm leading-7 text-muted">{data.note}</p>}
      </div>
    </section>
  );
}
