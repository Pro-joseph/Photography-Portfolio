import Image from "next/image";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { SiteLink } from "@/components/site-link";
import { cropPositionStyle } from "@/lib/image-crop";
import { getSiteAppearance } from "@/lib/site-appearance";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return content.pages.services.metadata;
}

export default async function ServicesPage() {
  const [appearance, content] = await Promise.all([getSiteAppearance(), getSiteContent()]);
  if (!content.visibility.pages.services) notFound();
  const copy = content.pages.services;

  return (
    <main className="page-main services-page" id="main-content">
      {content.visibility.sections.services.intro ? (
      <section className="page-intro">
        <p className="eyebrow">{copy.intro.eyebrow}</p>
        <h1>{copy.intro.titleFirst}<br /><em>{copy.intro.titleSecond}</em></h1>
        <div className="page-intro-foot">
          <p>{copy.intro.body}</p>
          <span>{copy.intro.aside}</span>
        </div>
      </section>
      ) : null}
      {content.visibility.sections.services.serviceList ? (
      <section className="service-list">
        {copy.items.map((service) => (
          <article className="service-row" key={service.imageId}>
            <span className="service-number">{service.number}</span>
            <div className="service-row-image">
              <Image
                alt=""
                fill
                sizes="(max-width: 700px) 35vw, 24vw"
                src={appearance.images[service.imageId]}
                style={{ objectPosition: cropPositionStyle(appearance.imageCrops[service.imageId]) }}
              />
            </div>
            <div className="service-row-title">
              <h2>{service.title}</h2>
              <p>{service.detail}</p>
            </div>
            <SiteLink className="service-arrow" href={service.href} aria-label={service.actionLabel}>
              <ArrowUpRight size={20} />
            </SiteLink>
          </article>
        ))}
      </section>
      ) : null}
      {content.visibility.sections.services.note ? (
      <div className="services-note">
        <p className="eyebrow">{copy.note.eyebrow}</p>
        <p>{copy.note.body}</p>
        <SiteLink className="outline-link" href={copy.note.action.href}>
          {copy.note.action.label} <ArrowUpRight size={15} />
        </SiteLink>
      </div>
      ) : null}
    </main>
  );
}
