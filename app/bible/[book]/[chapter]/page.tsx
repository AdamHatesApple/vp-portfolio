import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Reader from "../../../../components/bible/Reader";
import { BOOKS, SOURCE_NOTE, bookBySlug, greekNumeral } from "../../../../lib/bible/books";
import { loadChapter } from "../../../../lib/bible/load";

type Params = Promise<{ book: string; chapter: string }>;

export const dynamicParams = false;

export function generateStaticParams() {
  return BOOKS.flatMap((b) => Array.from({ length: b.chapters }, (_, k) => ({ book: b.slug, chapter: String(k + 1) })));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { book: slug, chapter } = await params;
  const book = bookBySlug(slug);
  if (!book) return {};
  return {
    title: `${book.en} ${chapter} · Greek New Testament`,
    description: `${book.greek} ${chapter} in the Byzantine Majority Text (Robinson-Pierpont 2018), with parsing and Strong's definitions for every word.`,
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
  const i = BOOKS.indexOf(book);
  const prevBook = BOOKS[i - 1];
  const nextBook = BOOKS[i + 1];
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
      book={{ slug: book.slug, en: book.en, ko: book.ko, greek: book.greek, chapters: book.chapters, index: i }}
      chapter={chapter}
      numeral={greekNumeral(chapter)}
      prev={prev}
      next={next}
      source={SOURCE_NOTE}
    />
  );
}
