import Image from "next/image";
import Link from "next/link";
import { cropPositionStyle } from "@/lib/image-crop";
import type { PortfolioProject } from "@/lib/site";

export function ProjectCard({
  project,
  className = "",
}: {
  project: PortfolioProject;
  className?: string;
}) {
  return (
    <Link className={`project-card ${className}`.trim()} href={`/portfolio/${project.slug}`}>
      <div className="project-image-wrap">
        <Image
          alt={project.images[0]?.alt ?? project.title}
          className="project-image"
          fill
          sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 40vw"
          src={project.coverImage}
          style={{ objectPosition: cropPositionStyle(project.coverCropPosition) }}
        />
        <span className="project-open" aria-hidden="true">↗</span>
      </div>
      <div className="project-caption">
        <div>
          <h3>{project.title}</h3>
          <p>{project.location}</p>
        </div>
        <span>{project.category}</span>
      </div>
    </Link>
  );
}
