import type { CardGridSectionData } from "../../sanity/lib/site";
import { sizedImage } from "../../sanity/lib/site";
import SplitReveal from "../motion/SplitReveal";
import SmartLink from "../site/SmartLink";
import TiltCard from "./TiltCard";

export default function CardGridSection({ data }: { data: CardGridSectionData }) {
  const cards = (data.cards || []).filter((c) => c?.title);
  if (!cards.length) return null;
  return (
    <section id={data.anchor || undefined} data-tone="paper" className="px-6 py-28 sm:px-10 sm:py-40">
      <div className="mx-auto max-w-7xl">
        <div className="mb-16 max-w-3xl">
          {data.label && <p className="label">{data.label}</p>}
          {data.heading && <SplitReveal text={data.heading} className="mt-6 font-serif text-5xl leading-none sm:text-7xl" />}
          {data.intro && <p className="reveal mt-6 leading-8 text-muted">{data.intro}</p>}
        </div>
        <div className={`grid gap-6 sm:grid-cols-2 ${cards.length % 3 === 0 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {cards.map((card, i) => {
            const body = (
              <TiltCard className="group relative flex h-full min-h-[22rem] flex-col justify-between overflow-hidden border border-line bg-[var(--bg)] p-7 transition-colors duration-500 hover:border-rubric">
                {card.image?.url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sizedImage(card.image.url, 900)}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-25"
                  />
                )}
                <div className="relative flex items-start justify-between">
                  <span className="font-serif text-2xl text-rubric">{card.kicker || toRoman(i + 1)}</span>
                  <span className="translate-x-2 text-xl opacity-0 transition-all duration-500 group-hover:translate-x-0 group-hover:opacity-100">↗</span>
                </div>
                <div className="relative">
                  <h3 className="font-serif text-3xl leading-tight sm:text-4xl">{card.title}</h3>
                  {card.description && <p className="mt-4 text-sm leading-7 text-muted">{card.description}</p>}
                  {card.link?.label && (
                    <span className="mt-6 inline-block border-b border-current pb-1 text-[11px] uppercase tracking-[0.26em]">
                      {card.link.label}
                    </span>
                  )}
                </div>
              </TiltCard>
            );
            return (
              <div key={card._key} className="reveal">
                {card.link?.href ? (
                  <SmartLink href={card.link.href} className="block h-full" data-cursor="Enter">
                    {body}
                  </SmartLink>
                ) : (
                  body
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function toRoman(n: number) {
  const map: Array<[number, string]> = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}
