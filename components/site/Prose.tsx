import { PortableText, type PortableTextComponents } from "@portabletext/react";
import { sizedImage } from "../../sanity/lib/site";

const components: PortableTextComponents = {
  block: {
    normal: ({ children }) => <p className="text-[1.05rem] leading-8 sm:text-lg sm:leading-9">{children}</p>,
    h2: ({ children }) => <h2 className="pt-6 font-serif text-3xl leading-tight sm:text-4xl">{children}</h2>,
    h3: ({ children }) => <h3 className="pt-4 font-serif text-2xl leading-tight">{children}</h3>,
    blockquote: ({ children }) => (
      <blockquote className="border-l-2 border-rubric py-1 pl-6 font-serif text-2xl italic leading-snug">{children}</blockquote>
    ),
  },
  list: {
    bullet: ({ children }) => <ul className="list-disc space-y-2 pl-6 marker:text-rubric">{children}</ul>,
  },
  marks: {
    em: ({ children }) => <em className="font-serif italic">{children}</em>,
  },
  types: {
    image: ({ value }) => {
      const url = sizedImage(value?.asset?.url, 1600);
      return url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={value?.alt || ""} loading="lazy" className="reveal my-8 h-auto w-full" />
      ) : null;
    },
  },
};

/** Long-form text from Sanity, styled for the manuscript theme. */
export default function Prose({ value, dropCap = false }: { value: unknown; dropCap?: boolean }) {
  if (!Array.isArray(value) || value.length === 0) return null;
  return (
    <div className={`space-y-6 ${dropCap ? "drop-cap" : ""}`}>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <PortableText value={value as any} components={components} />
    </div>
  );
}
