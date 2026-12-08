import SplitReveal from "../motion/SplitReveal";

/** Opening block for inner pages (Works, Journal, custom pages). */
export default function PageIntro({ label, title, intro, tone = "ink" }: { label?: string | null; title: string; intro?: string | null; tone?: "ink" | "paper" }) {
  return (
    <section data-tone={tone} className="px-6 pb-16 pt-40 sm:px-10 sm:pb-24 sm:pt-52">
      <div className="mx-auto max-w-7xl">
        {label && <p className="label">{label}</p>}
        <SplitReveal as="h1" onView={false} delay={0.1} text={title} className="mt-6 max-w-6xl font-serif text-[15vw] leading-[0.92] tracking-[-0.02em] sm:text-[9vw] lg:text-[8rem]" />
        {intro && <p className="reveal mt-10 max-w-2xl text-lg leading-8 text-muted">{intro}</p>}
      </div>
    </section>
  );
}
