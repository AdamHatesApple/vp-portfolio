import Button from "../components/site/Button";
import { getSiteText } from "../sanity/lib/siteText";

export default async function NotFound() {
  const text = await getSiteText();
  return (
    <main data-tone="ink" className="flex min-h-[80vh] items-end px-6 pb-24 pt-48 sm:px-10">
      <div className="mx-auto w-full max-w-7xl">
        <p className="label">{text.notFoundCode}</p>
        <h1 className="mt-6 font-serif text-[16vw] leading-[0.9] sm:text-[10vw]">{text.notFoundTitle}</h1>
        <p className="mt-6 max-w-md text-muted">{text.notFoundText}</p>
        <div className="mt-12"><Button href="/">{text.notFoundButton}</Button></div>
      </div>
    </main>
  );
}
