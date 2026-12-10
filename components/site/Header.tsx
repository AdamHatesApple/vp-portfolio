"use client";

import Link from "next/link";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import SmartLink from "./SmartLink";
import type { SiteText } from "../../sanity/siteTextFields";
import { fillText, two } from "../../sanity/siteTextFields";

type Props = {
  siteTitle: string;
  navigation: Array<{ label: string; href: string }>;
  text: SiteText;
  email: string;
};

const ease = [0.16, 1, 0.3, 1] as const;

export default function Header({ siteTitle, navigation, email, text }: Props) {
  const pathname = usePathname();
  // The menu is tied to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean | ((v: boolean) => boolean)) =>
    setOpenOn(() => ((typeof value === "function" ? value(open) : value) ? pathname : null));
  const [hidden, setHidden] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(y > 160 && y > prev);
  });

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (pathname.startsWith("/studio")) return null;

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-[90] mix-blend-difference text-paper"
        animate={{ y: hidden && !open ? "-110%" : "0%" }}
        transition={{ duration: 0.6, ease }}
      >
        <div className="flex items-center justify-between px-5 py-5 sm:px-10 sm:py-7">
          <Link href="/" className="font-serif text-xl tracking-[0.02em] sm:text-2xl" aria-label={`${siteTitle} home`}>
            {text.logoText}<span className="text-gold">{text.logoDot}</span>
          </Link>

          <nav className="hidden items-center gap-8 lg:flex" aria-label="Main">
            {navigation.map((item) => {
              const active = item.href !== "/" && pathname.startsWith(item.href);
              return (
                <SmartLink
                  key={item.href + item.label}
                  href={item.href}
                  className="group relative text-[11px] uppercase tracking-[0.28em]"
                >
                  {item.label}
                  <span
                    className={`absolute -bottom-1.5 left-0 h-px w-full origin-left bg-current transition-transform duration-500 ${
                      active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                    }`}
                  />
                </SmartLink>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="site-menu"
            className="flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] lg:hidden"
          >
            {open ? text.menuClose : text.menuOpen}
            <span className="relative block h-3 w-6">
              <span className={`absolute left-0 top-0 h-px w-full bg-current transition-transform duration-500 ${open ? "translate-y-1.5 rotate-45" : ""}`} />
              <span className={`absolute bottom-0 left-0 h-px w-full bg-current transition-transform duration-500 ${open ? "-translate-y-1.5 -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="site-menu"
            className="fixed inset-0 z-[85] flex flex-col justify-between bg-ink px-6 pb-10 pt-28 text-paper"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.8, ease }}
          >
            <nav aria-label="Mobile">
              <ul className="space-y-2">
                {[{ label: text.menuHome, href: "/" }, ...navigation].map((item, i) => (
                  <li key={item.href + item.label} className="overflow-hidden">
                    <motion.div
                      initial={{ y: "110%" }}
                      animate={{ y: "0%" }}
                      transition={{ duration: 0.9, ease, delay: 0.15 + i * 0.06 }}
                    >
                      <SmartLink href={item.href} className="flex items-baseline gap-4 font-serif text-5xl leading-[1.05] sm:text-7xl">
                        <span className="font-sans text-xs text-gold">{fillText(text.numMenu, { n: two(i + 1) })}</span>
                        {item.label}
                      </SmartLink>
                    </motion.div>
                  </li>
                ))}
              </ul>
            </nav>
            <motion.div
              className="flex items-end justify-between gap-6 text-[11px] uppercase tracking-[0.28em] text-stone"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
            >
              <a href={`mailto:${email}`}>{email}</a>
              <span className="font-serif text-base normal-case tracking-normal text-gold">{text.motto}</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
