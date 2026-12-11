import type { Metadata } from "next";
import { GalleryGrid } from "@/components/gallery-grid";
import { getPortfolioProjects } from "@/lib/projects";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Portraits, fashion stories, weddings and places remembered in light.",
};

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const projects = await getPortfolioProjects();
  const imageCount = projects.reduce((total, project) => total + project.images.length, 0);

  return (
    <main className="page-main" id="main-content">
      <section className="page-intro portfolio-intro">
        <p className="eyebrow">A collection of moments</p>
        <h1>Stories in<br /><em>soft focus.</em></h1>
        <div className="page-intro-foot">
          <p>Photographs with room to breathe, made with the people who let me see a little closer.</p>
          <span>{String(imageCount).padStart(2, "0")} FRAMES · AND COUNTING</span>
        </div>
      </section>
      <section className="portfolio-gallery">
        <GalleryGrid projects={projects} />
      </section>
    </main>
  );
}
