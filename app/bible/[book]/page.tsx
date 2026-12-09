import { notFound, redirect } from "next/navigation";
import { ALL_BOOKS, bookBySlug } from "../../../lib/bible/books";

export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_BOOKS.map((b) => ({ book: b.slug }));
}

/** /bible/matthew opens chapter 1. */
export default async function BookPage({ params }: { params: Promise<{ book: string }> }) {
  const { book: slug } = await params;
  if (!bookBySlug(slug)) notFound();
  redirect(`/bible/${slug}/1`);
}
