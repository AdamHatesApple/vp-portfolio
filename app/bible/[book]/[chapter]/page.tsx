import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Reader from "../../../../components/bible/Reader";
import { ALL_BOOKS, OT_SOURCE_NOTE, SOURCE_NOTE, bookBySlug, booksOf, greekNumeral, hebrewNumeral } from "../../../../lib/bible/books";
import { loadChapter } from "../../../../lib/bible/load";

type Params = Promise<{ book: string; chapter: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_BOOKS.flatMap((b) => Array.from({ length: b.chapters }, (_, k) => ({ book: b.slug, chapter: String(k + 1) })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { book: slug, chapter } = await params;
  const book = bookBySlug(slug);
  if (!book) return {};
  return {
    title: book.testament === "ot" ? `${book.en} ${chapter} · Hebrew Bible` : `${book.en} ${chapter} · Greek New Testament`,
    description:
      book.testament === "ot"
        ? `${book.orig} ${chapter} in the Hebrew of the Westminster Leningrad Codex, with parsing and Strong's definitions for every word.`
        : `${book.orig} ${chapter} in the Byzantine Majority Text (Robinson-Pierpont 2018), with parsing and Strong's definitions for every word.`,
    alternates: { canonical: `/bible/${book.slug}/${chapter}` },
  };
}

export default async function ChapterPage({ params }: { params: Params }) {
  const { book: slug, chapter: ch } = await params;
  const book = bookBySlug(slug);
  const chapter = Number(ch);
  if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) notFound();
  const data = await loadChapter(book, chapter);
  if (!data) notFound();
  const g = ALL_BOOKS.indexOf(book);
  const i = booksOf(book.testament).indexOf(book); // position within its testament
  const prevBook = ALL_BOOKS[g - 1];
  const nextBook = ALL_BOOKS[g + 1];
  const prev =
    chapter > 1
      ? { href: `/bible/${book.slug}/${chapter - 1}`, label: `${book.en} ${chapter - 1}` }
      : prevBook
        ? { href: `/bible/${prevBook.slug}/${prevBook.chapters}`, label: `${prevBook.en} ${prevBook.chapters}` }
        : null;
  const next =
    chapter < book.chapters
      ? { href: `/bible/${book.slug}/${chapter + 1}`, label: `${book.en} ${chapter + 1}` }
      : nextBook
        ? { href: `/bible/${nextBook.slug}/1`, label: `${nextBook.en} 1` }
        : null;
  return (
    <Reader
      {...data}
      book={{ slug: book.slug, en: book.en, ko: book.ko, orig: book.orig, chapters: book.chapters, index: i, testament: book.testament }}
      chapter={chapter}
      numeral={book.testament === "ot" ? hebrewNumeral(chapter) : greekNumeral(chapter)}
      prev={prev}
      next={next}
      source={book.testament === "ot" ? OT_SOURCE_NOTE : SOURCE_NOTE}
    />
  );
}
