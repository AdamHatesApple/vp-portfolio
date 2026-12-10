import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ScrollWords from "../../../components/motion/ScrollWords";
import SplitReveal from "../../../components/motion/SplitReveal";
import BreadcrumbJsonLd from "../../../components/seo/BreadcrumbJsonLd";
import { sanityFetch } from "../../../sanity/lib/client";
import { PROJECT_BY_SLUG_QUERY, PROJECTS_QUERY } from "../../../sanity/lib/queries";
import { sizedImage } from "../../../sanity/lib/site";
import type { ProjectDetail, ProjectListItem } from "../../../sanity/lib/types";
import { getSiteText } from "../../../sanity/lib/siteText";
import { fillText, two } from "../../../sanity/siteTextFields";

export const dynamic = "force-dynamic";

const has = (v?: string | null) => typeof v === "string" && v.trim().length > 0;

async function getProject(slug: string) {
  try {
    return await sanityFetch<ProjectDetail | null>({ query: PROJECT_BY_SLUG_QUERY, params: { slug } });
  } catch (error) {
    console.error("[project] fetch failed", error);
    return null;
  }
}

export async function generateMetadata(props: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const project = await getProject(slug);
  if (!project) return { title: "Project not found" };
  const description = project.description || project.overview || undefined;
  return {
    title: project.title,
    description,
    alternates: { canonical: `/projects/${slug}` },
    openGraph: {
      title: project.title,
      description,
      url: `/projects/${slug}`,
      images: project.imageUrl ? [{ url: sizedImage(project.imageUrl, 1200)! }] : undefined,
    },
  };
}

export default async function ProjectPage(props: PageProps<"/projects/[slug]">) {
  const { slug } = await props.params;
  const [project, all] = await Promise.all([
    getProject(slug),
    sanityFetch<ProjectListItem[]>({ query: PROJECTS_QUERY }).catch(() => [] as ProjectListItem[]),
  ]);
  if (!project) notFound();
  const text = await getSiteText();

  const index = all.findIndex((p) => p.slug === project.slug);
  const next = all.length > 1 ? all[(index + 1) % all.length] : null;

  const meta = [
    [text.projectYear, project.year],
    [text.projectRole, project.role],
    [text.projectFormat, project.format],
    [text.projectPipeline, project.pipeline],
  ].filter(([, v]) => has(v)) as Array<[string, string]>;

  const chapters = [
    [text.projectOverview, project.overview],
    [text.projectContribution, project.contribution],
    [text.projectApproach, project.approach],
  ].filter(([, v]) => has(v)) as Array<[string, string]>;

  return (
    <main>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://bttbmovement.com/" },
          { name: "Works", url: "https://bttbmovement.com/works" },
          { name: project.title, url: `https://bttbmovement.com/projects/${project.slug}` },
        ]}
      />

      <section data-tone="ink" className="px-6 pb-16 pt-40 sm:px-10 sm:pt-52">
        <div className="mx-auto max-w-7xl">
          <Link href="/works" className="label hover:text-rubric">{text.projectBack}</Link>
          <SplitReveal as="h1" onView={false} text={project.title} className="mt-6 font-serif text-[14vw] leading-[0.92] tracking-[-0.02em] sm:text-[8vw] lg:text-[7.5rem]" />
          {project.description && <p className="reveal mt-10 max-w-2xl text-lg leading-8 text-muted">{project.description}</p>}
          {meta.length > 0 && (
            <dl className="mt-14 grid grid-cols-2 gap-6 border-t border-line pt-8 sm:grid-cols-4">
              {meta.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[10px] uppercase tracking-[0.3em] text-gold">{k}</dt>
                  <dd className="mt-2 text-sm">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      {project.imageUrl && (
        <section data-tone="ink" className="overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sizedImage(project.imageUrl, 2400)} alt="" className="parallax max-h-[95vh] w-full object-cover" />
        </section>
      )}

      {chapters.length > 0 && (
        <section data-tone="paper" className="px-6 py-28 sm:px-10 sm:py-40">
          <div className="mx-auto max-w-5xl space-y-24">
            {chapters.map(([title, body], i) => (
              <article key={title} className="reveal grid gap-6 md:grid-cols-[12rem_1fr]">
                <p className="label">{fillText(text.numProcess, { n: two(i + 1) })} {title}</p>
                <p className={`text-lg leading-9 ${i === 0 ? "drop-cap" : ""}`}>{body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {has(project.quote) && (
        <section data-tone="ink" className="px-6 py-32 sm:px-10 sm:py-44">
          <div className="mx-auto max-w-6xl">
            <ScrollWords text={`“${project.quote}”`} className="font-serif text-4xl leading-[1.15] sm:text-6xl" />
          </div>
        </section>
      )}

      {(!!project.processNotes?.length || !!project.credits?.length) && (
        <section data-tone="paper" className="px-6 py-28 sm:px-10">
          <div className="mx-auto grid max-w-7xl gap-16 lg:grid-cols-[1.5fr_1fr]">
            {!!project.processNotes?.length && (
              <div>
                <p className="label">{text.projectProcess}</p>
                <div className="mt-10 space-y-10">
                  {project.processNotes.map((n, i) => (
                    <div key={i} className="reveal">
                      {n.title && <h3 className="font-serif text-2xl">{n.title}</h3>}
                      {n.body && <p className="mt-3 leading-8 text-muted">{n.body}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {!!project.credits?.length && (
              <div>
                <p className="label">{text.projectCredits}</p>
                <dl className="mt-10 space-y-4">
                  {project.credits.map((c, i) => (
                    <div key={i} className="flex justify-between gap-6 border-b border-line pb-4 text-sm">
                      <dt className="text-muted">{c.label}</dt>
                      <dd className="text-right">{c.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>
      )}

      {next && next.slug !== project.slug && (
        <section data-tone="ink" className="px-6 py-28 sm:px-10 sm:py-40">
          <Link href={`/projects/${next.slug}`} data-cursor="Next" className="group mx-auto block max-w-7xl">
            <p className="label">{text.projectNext}</p>
            <p className="mt-6 font-serif text-[12vw] leading-none transition-colors duration-500 group-hover:text-rubric sm:text-[8vw]">
              {next.title} <span className="inline-block transition-transform duration-500 group-hover:translate-x-4">→</span>
            </p>
          </Link>
        </section>
      )}
    </main>
  );
}
