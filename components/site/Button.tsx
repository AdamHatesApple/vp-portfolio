import Magnetic from "../motion/Magnetic";
import SmartLink from "./SmartLink";

export default function Button({ href, children, variant = "solid" }: { href: string; children: React.ReactNode; variant?: "solid" | "ghost" }) {
  const base =
    "group relative inline-flex items-center gap-3 overflow-hidden rounded-full px-7 py-4 text-[11px] uppercase tracking-[0.28em] transition-colors duration-500";
  const styles =
    variant === "solid"
      ? "bg-[var(--fg)] text-[var(--bg)]"
      : "border border-[var(--line)] text-[var(--fg)] hover:border-[var(--fg)]";
  return (
    <Magnetic>
      <SmartLink href={href} className={`${base} ${styles}`}>
        <span className="absolute inset-0 translate-y-full rounded-full bg-rubric transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0" />
        <span className="relative z-10 group-hover:text-paper">{children}</span>
        <span className="relative z-10 transition-transform duration-500 group-hover:translate-x-1 group-hover:text-paper">→</span>
      </SmartLink>
    </Magnetic>
  );
}
