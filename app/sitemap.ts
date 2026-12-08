import type { MetadataRoute } from "next";
import { sanityFetch } from "../sanity/lib/client";
import { JOURNAL_ENTRIES_QUERY, PROJECTS_QUERY } from "../sanity/lib/queries";
import { PAGE_SLUGS_QUERY } from "../sanity/lib/site";
import type { JournalListItem, ProjectListItem } from "../sanity/lib/types";

const siteUrl = "https://bttbmovement.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, journalEntries, pages] = await Promise.all([
    sanityFetch<ProjectListItem[]>({
      query: PROJECTS_QUERY,
      revalidate: 0,
    }).catch(() => [] as ProjectListItem[]),
    sanityFetch<JournalListItem[]>({
      query: JOURNAL_ENTRIES_QUERY,
      revalidate: 0,
    }).catch(() => [] as JournalListItem[]),
    sanityFetch<Array<{ slug: string; _updatedAt?: string }>>({
      query: PAGE_SLUGS_QUERY,
      revalidate: 0,
    }).catch(() => [] as Array<{ slug: string; _updatedAt?: string }>),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/works`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/journal`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${siteUrl}/bible`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.85,
    },
  ];

  const projectRoutes: MetadataRoute.Sitemap = (projects || []).map((project) => ({
    url: `${siteUrl}/projects/${project.slug}`,
    lastModified: project.publishedAt ? new Date(project.publishedAt) : new Date(),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const journalRoutes: MetadataRoute.Sitemap = (journalEntries || []).map((entry) => ({
    url: `${siteUrl}/journal/${entry.slug}`,
    lastModified: entry.publishedAt ? new Date(entry.publishedAt) : new Date(),
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  const pageRoutes: MetadataRoute.Sitemap = (pages || [])
    .filter((page) => page.slug !== "about")
    .map((page) => ({
      url: `${siteUrl}/${page.slug}`,
      lastModified: page._updatedAt ? new Date(page._updatedAt) : new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    }));

  return [...staticRoutes, ...pageRoutes, ...projectRoutes, ...journalRoutes];
}