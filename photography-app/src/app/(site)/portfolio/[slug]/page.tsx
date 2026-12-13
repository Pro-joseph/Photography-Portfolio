import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ProjectCard } from "@/components/project-card";
import { ProjectGallery } from "@/components/project-gallery";
import { SiteLink } from "@/components/site-link";
import { getPortfolioProjects, getProjectBySlug } from "@/lib/projects";
import { notFound } from "next/navigation";
import { getSiteContent } from "@/lib/site-content-data";

type ProjectPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ preview?: string | string[] }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  const content = await getSiteContent();
  if (!project) return { title: content.pages.project.notFoundTitle };
  return {
    title: project.title,
    description: project.description,
    openGraph: { images: [project.coverImage] },
  };
}

export default async function ProjectPage({ params, searchParams }: ProjectPageProps) {
  const { slug } = await params;
  const { preview } = await searchParams;
  const [projects, content] = await Promise.all([getPortfolioProjects(), getSiteContent()]);
  const isPreview = preview === "1";
  const project = isPreview
    ? await getProjectBySlug(slug, { preview: true })
    : projects.find((item) => item.slug === slug);
  if (!project) notFound();
  if (!isPreview && !content.visibility.pages.project) notFound();
  const copy = content.pages.project;

  const related = projects.filter((item) => item.slug !== project.slug).slice(0, 2);

  return (
    <main className="project-page" id="main-content">
      {content.visibility.sections.project.storyHeader ? (
        <>
          <div className="project-back">
            <SiteLink className="text-link" href={copy.backAction.href}>
              <ArrowLeft aria-hidden="true" size={15} /> {copy.backAction.label}
            </SiteLink>
          </div>
          <header className="project-header">
            <p className="eyebrow">{project.category} · {project.location}</p>
            <h1>{project.title}<span>.</span></h1>
            <p className="project-description">{project.description}</p>
            <p className="project-date">{project.date}</p>
          </header>
        </>
      ) : null}
      {isPreview ? <p className="preview-notice">{copy.previewNotice}</p> : null}
      {content.visibility.sections.project.gallery ? (
        <ProjectGallery project={project} viewerContent={content.viewer} />
      ) : null}
      {content.visibility.sections.project.relatedWork ? (
        <section className="related-work">
          <div className="related-heading">
            <div>
              <p className="eyebrow">{copy.relatedEyebrow}</p>
              <h2>{copy.relatedTitle}</h2>
            </div>
            <SiteLink className="text-link" href={copy.allAction.href}>
              {copy.allAction.label} <ArrowUpRight aria-hidden="true" size={15} />
            </SiteLink>
          </div>
          <div className="featured-grid">
            {related.map((item) => <ProjectCard key={item.id} project={item} />)}
          </div>
        </section>
      ) : null}
    </main>
  );
}
