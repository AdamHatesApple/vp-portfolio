import Link from "next/link";
import type { Settings } from "../../sanity/lib/site";
import SmartLink from "./SmartLink";
import type { SiteText } from "../../sanity/siteTextFields";
import { fillText } from "../../sanity/siteTextFields";

function instagramUrl(handle: string) {
  return `https://www.instagram.com/${handle.replace(/^@/, "")}/`;
}

export default function Footer({ settings, text }: { settings: Settings; text: SiteText }) {
  const phrase = `${settings.tagline} · `;
  return (
    <footer data-tone="ink" className="relative overflow-hidden border-t border-line pt-20">
      <div aria-hidden className="flex whitespace-nowrap font-serif text-[18vw] leading-none text-[var(--fg)] opacity-[0.08] sm:text-[12vw]">
        <div className="marquee flex shrink-0">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} className="pr-[4vw]">{phrase}</span>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 sm:px-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link href="/" className="font-serif text-4xl">
            {settings.siteTitle}
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-7 text-muted">{settings.footerNote || settings.seoDescription}</p>
        </div>
        <div>
          <p className="label">{text.footerExplore}</p>
          <ul className="mt-6 space-y-3 text-sm">
            {settings.navigation.map((item) => (
              <li key={item.href + item.label}>
                <SmartLink href={item.href} className="transition-colors hover:text-rubric">{item.label}</SmartLink>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label">{text.footerContact}</p>
          <ul className="mt-6 space-y-3 text-sm">
            <li><a className="transition-colors hover:text-rubric" href={`mailto:${settings.email}`}>{settings.email}</a></li>
            {[settings.instagramPrimary, settings.instagramSecondary].filter(Boolean).map((h) => (
              <li key={h}><a className="transition-colors hover:text-rubric" href={instagramUrl(h)} target="_blank" rel="noreferrer">{h}</a></li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-8 text-[10px] uppercase tracking-[0.28em] text-muted sm:px-10">
        <span>
          {fillText(text.footerCopyright, { year: new Date().getFullYear(), site: settings.siteTitle })}
          {/* the way in for the site's editor (Sanity Studio) */}
          <Link href="/studio" prefetch={false} className="ml-5 transition-colors hover:text-rubric">{text.footerAdmin}</Link>
        </span>
        <span className="font-serif text-sm normal-case tracking-normal text-gold">{text.motto}</span>
      </div>
    </footer>
  );
}
