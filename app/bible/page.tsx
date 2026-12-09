import type { Metadata } from "next";
import BibleLibrary from "../../components/bible/BibleLibrary";

export const metadata: Metadata = {
  title: "The Bible",
  description: "The Greek New Testament in the Byzantine Majority Text (Robinson-Pierpont 2018), with parsing and Strong's definitions for every word.",
  alternates: { canonical: "/bible" },
};

export default function BiblePage() {
  return <BibleLibrary />;
}
