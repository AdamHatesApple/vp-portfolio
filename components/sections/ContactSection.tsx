import type { ContactSectionData, Settings } from "../../sanity/lib/site";
import Magnetic from "../motion/Magnetic";
import SplitReveal from "../motion/SplitReveal";

export default function ContactSection({ data, settings }: { data: ContactSectionData; settings: Settings }) {
  return (
    <section id={data.anchor || "contact"} data-tone="ink" className="px-6 py-28 sm:px-10 sm:py-44">
      <div className="mx-auto max-w-7xl">
        {data.label && <p className="label">{data.label}</p>}
        {data.heading && <SplitReveal text={data.heading} className="mt-6 max-w-5xl font-serif text-5xl leading-[1.02] sm:text-8xl" />}
        {data.body && <p className="reveal mt-8 max-w-xl text-lg leading-8 text-muted">{data.body}</p>}

        <div className="mt-16">
          <Magnetic strength={0.15}>
            <a
              href={`mailto:${settings.email}`}
              data-cursor="Write"
              className="group inline-flex items-center gap-6 font-serif text-[8vw] leading-none sm:text-[5.5vw]"
            >
              <span className="relative">
                {settings.email}
                <span className="absolute -bottom-2 left-0 h-[2px] w-full origin-right scale-x-0 bg-rubric transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:origin-left group-hover:scale-x-100" />
              </span>
            </a>
          </Magnetic>
        </div>

        <div className="mt-14 flex flex-wrap gap-8 text-[11px] uppercase tracking-[0.28em] text-muted">
          {[settings.instagramPrimary, settings.instagramSecondary].filter(Boolean).map((h) => (
            <a key={h} href={`https://www.instagram.com/${h.replace(/^@/, "")}/`} target="_blank" rel="noreferrer" className="transition-colors hover:text-rubric">
              Instagram {h}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
