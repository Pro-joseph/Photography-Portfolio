import type { MetadataRoute } from "next";
import { getPortfolioProjects } from "@/lib/projects";
import { getSiteContent } from "@/lib/site-content-data";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://example.com";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [content, projects] = await Promise.all([getSiteContent(), getPortfolioProjects()]);
  const routes = [
    ["", "home"],
    ["/portfolio", "portfolio"],
    ["/about", "about"],
    ["/services", "services"],
    ["/journal", "journal"],
    ["/contact", "contact"],
    ["/privacy", "privacy"],
  ] as const;
  const staticRoutes = routes.filter(([, page]) => content.visibility.pages[page]);
  return [
    ...staticRoutes.map(([route]) => ({
      url: `${siteUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: route === "" ? "weekly" as const : "monthly" as const,
      priority: route === "" ? 1 : 0.7,
    })),
    ...(content.visibility.pages.project ? projects : []).map((project) => ({
      url: `${siteUrl}/portfolio/${project.slug}`,
      lastModified: new Date(),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
