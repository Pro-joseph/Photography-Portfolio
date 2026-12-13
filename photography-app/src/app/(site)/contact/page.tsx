import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { SiteLink } from "@/components/site-link";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return content.pages.contact.metadata;
}

export default async function ContactPage() {
  const content = await getSiteContent();
  if (!content.visibility.pages.contact) notFound();
  const copy = content.pages.contact;
  return (
    <main className="page-main contact-page" id="main-content">
      {content.visibility.sections.contact.intro ? (
      <section className="page-intro">
        <p className="eyebrow">{copy.intro.eyebrow}</p>
        <h1>
          {copy.intro.titleFirst}<br />
          {copy.intro.titleSecond} <em>{copy.intro.titleEmphasis}</em>
        </h1>
        <div className="page-intro-foot">
          <p>{copy.intro.body}</p>
          <span>{copy.intro.aside}</span>
        </div>
      </section>
      ) : null}
      {content.visibility.sections.contact.details || content.visibility.sections.contact.form ? (
      <section className="contact-content">
        {content.visibility.sections.contact.details ? (
        <div className="contact-details">
          <p className="eyebrow">{copy.details.eyebrow}</p>
          <h2>{copy.details.title}</h2>
          <p>{copy.details.body}</p>
          <SiteLink href={`mailto:${content.identity.email}`}>{content.identity.email}</SiteLink>
          <SiteLink href={content.identity.socialUrl}>{content.identity.socialLabel} ↗</SiteLink>
        </div>
        ) : null}
        {content.visibility.sections.contact.form ? <ContactForm content={copy.form} /> : null}
      </section>
      ) : null}
    </main>
  );
}
