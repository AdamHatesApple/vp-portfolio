"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import JournalCard, { type JournalCardData } from "./JournalCard";

/** Journal grid with animated filtering by kind (essay, note, photo, video). */
export default function JournalBrowser({ entries, allLabel }: { entries: JournalCardData[]; allLabel: string }) {
  const kinds = useMemo(() => Array.from(new Set(entries.map((e) => e.kind).filter(Boolean))) as string[], [entries]);
  const [kind, setKind] = useState<string | null>(null);
  const shown = kind ? entries.filter((e) => e.kind === kind) : entries;

  return (
    <div>
      {kinds.length > 1 && (
        <div className="mb-14 flex flex-wrap gap-2" role="toolbar" aria-label="Filter entries">
          {[null, ...kinds].map((k) => (
            <button
              key={k ?? "all"}
              type="button"
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              className={`rounded-full border px-5 py-2.5 text-[11px] uppercase tracking-[0.24em] transition-colors duration-300 ${
                kind === k ? "border-rubric bg-rubric text-paper" : "border-line hover:border-[var(--fg)]"
              }`}
            >
              {k ?? allLabel}
            </button>
          ))}
        </div>
      )}
      <motion.div layout className="grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {shown.map((entry) => (
            <motion.div
              key={entry._id}
              layout
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <JournalCard entry={entry} />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
