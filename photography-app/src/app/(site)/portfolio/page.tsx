import type { Metadata } from "next";
import { GalleryGrid } from "@/components/gallery-grid";
import { getPortfolioProjects } from "@/lib/projects";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return content.pages.portfolio.metadata;
}

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const [projects, content] = await Promise.all([getPortfolioProjects(), getSiteContent()]);
  if (!content.visibility.pages.portfolio) notFound();
  const imageCount = projects.reduce((total, project) => total + project.images.length, 0);
  const copy = content.pages.portfolio;

  return (
    <main className="page-main" id="main-content">
      {content.visibility.sections.portfolio.intro ? (
      <section className="page-intro portfolio-intro">
        <p className="eyebrow">{copy.intro.eyebrow}</p>
        <h1>{copy.intro.titleFirst}<br /><em>{copy.intro.titleSecond}</em></h1>
        <div className="page-intro-foot">
          <p>{copy.intro.body}</p>
          <span>{String(imageCount).padStart(2, "0")} {copy.intro.countLabel}</span>
        </div>
      </section>
      ) : null}
      {content.visibility.sections.portfolio.gallery ? (
      <section className="portfolio-gallery">
        <GalleryGrid content={copy} projects={projects} viewerContent={content.viewer} />
      </section>
      ) : null}
    </main>
  );
}
