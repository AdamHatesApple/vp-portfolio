import Button from "../../../components/site/Button";
import { getSiteText } from "../../../sanity/lib/siteText";

export default async function NotFound() {
  const text = await getSiteText();
  return (
    <main data-tone="ink" className="px-6 pb-32 pt-48 sm:px-10">
      <div className="mx-auto max-w-3xl">
        <p className="label">{text.missingLabel}</p>
        <h1 className="mt-6 font-serif text-6xl leading-none sm:text-8xl">{text.projectMissingTitle}</h1>
        <div className="mt-12"><Button href="/works">{text.projectMissingButton}</Button></div>
      </div>
    </main>
  );
}
