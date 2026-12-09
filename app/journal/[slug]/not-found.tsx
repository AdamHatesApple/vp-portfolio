import Button from "../../../components/site/Button";

export default function NotFound() {
  return (
    <main data-tone="paper" className="px-6 pb-32 pt-48 sm:px-10">
      <div className="mx-auto max-w-3xl">
        <p className="label">Not found</p>
        <h1 className="mt-6 font-serif text-6xl leading-none sm:text-8xl">This entry does not exist.</h1>
        <div className="mt-12"><Button href="/journal">Back to the journal</Button></div>
      </div>
    </main>
  );
}
