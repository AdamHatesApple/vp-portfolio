import Button from "../components/site/Button";

export default function NotFound() {
  return (
    <main data-tone="ink" className="flex min-h-[80vh] items-end px-6 pb-24 pt-48 sm:px-10">
      <div className="mx-auto w-full max-w-7xl">
        <p className="label">404</p>
        <h1 className="mt-6 font-serif text-[16vw] leading-[0.9] sm:text-[10vw]">Lost page.</h1>
        <p className="mt-6 max-w-md text-muted">“The grass withereth, the flower fadeth: but the word of our God shall stand for ever.” Isaiah 40:8</p>
        <div className="mt-12"><Button href="/">Return home</Button></div>
      </div>
    </main>
  );
}
