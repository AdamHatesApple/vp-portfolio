import type { TextSectionData } from "../../sanity/lib/site";
import SplitReveal from "../motion/SplitReveal";
import Prose from "../site/Prose";

export default function TextSection({ data }: { data: TextSectionData }) {
  return (
    <section id={data.anchor || undefined} data-tone="paper" className="px-6 py-28 sm:px-10 sm:py-40">
      <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          {data.label && <p className="label">{data.label}</p>}
          {data.heading && (
            <SplitReveal text={data.heading} className="mt-6 font-serif text-4xl leading-[1.05] tracking-[-0.01em] sm:text-6xl" />
          )}
        </div>
        <div className="reveal space-y-8 lg:pt-14">
          {data.body ? (
            <Prose value={data.body} dropCap />
          ) : (
            <div className="drop-cap space-y-6">
              {(data.plainBody || []).map((p, i) => (
                <p key={i} className="text-[1.05rem] leading-8 sm:text-lg sm:leading-9">{p}</p>
              ))}
            </div>
          )}
          {!!data.tags?.length && (
            <ul className="flex flex-wrap gap-2 pt-4">
              {data.tags.map((tag) => (
                <li key={tag} className="rounded-full border border-line px-4 py-2 text-[11px] uppercase tracking-[0.22em] transition-colors hover:border-rubric hover:text-rubric">
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
