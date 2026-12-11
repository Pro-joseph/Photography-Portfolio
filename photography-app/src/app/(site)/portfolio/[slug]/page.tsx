import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ProjectCard } from "@/components/project-card";
import { getPortfolioProjects, getProjectBySlug } from "@/lib/projects";
import { notFound } from "next/navigation";

type ProjectPageProps = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) return { title: "Project not found" };
  return {
    title: project.title,
    description: project.description,
    openGraph: { images: [project.coverImage] },
  };
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const projects = await getPortfolioProjects();
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();

  const related = projects.filter((item) => item.slug !== project.slug).slice(0, 2);

  return (
    <main className="project-page" id="main-content">
      <div className="project-back">
        <Link className="text-link" href="/portfolio">
          <ArrowLeft aria-hidden="true" size={15} /> Back to the portfolio
        </Link>
      </div>
      <header className="project-header">
        <p className="eyebrow">{project.category} · {project.location}</p>
        <h1>{project.title}<span>.</span></h1>
        <p className="project-description">{project.description}</p>
        <p className="project-date">{project.date}</p>
      </header>
      <div className="project-story">
        {project.images.map((image, index) => (
          <figure className={`story-image story-image-${index % 3}`} key={image.src}>
            <Image
              alt={image.alt}
              fill
              priority={index === 0}
              sizes="(max-width: 760px) 100vw, 80vw"
              src={image.src}
            />
            {image.caption ? <figcaption>{image.caption}</figcaption> : null}
          </figure>
        ))}
      </div>
      <section className="related-work">
        <div className="related-heading">
          <div>
            <p className="eyebrow">Stay a little longer</p>
            <h2>More stories</h2>
          </div>
          <Link className="text-link" href="/portfolio">
            All work <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        </div>
        <div className="featured-grid">
          {related.map((item) => <ProjectCard key={item.id} project={item} />)}
        </div>
      </section>
    </main>
  );
}
