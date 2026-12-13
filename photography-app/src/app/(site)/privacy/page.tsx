import type { Metadata } from "next";
import { getSiteContent } from "@/lib/site-content-data";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return content.pages.privacy.metadata;
}

export default async function PrivacyPage() {
  const content = await getSiteContent();
  const copy = content.pages.privacy;
  return (
    <main className="page-main legal-page" id="main-content">
      <p className="eyebrow">{copy.eyebrow}</p>
      <h1>{copy.titleFirst}<br /><em>{copy.titleSecond}</em></h1>
      <p className="legal-updated">{copy.updatedLabel} {copy.updatedDate}</p>
      <div className="legal-copy">
        {copy.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
        <h2>{copy.contactTitle}</h2>
        <p>{copy.contactBody} <a href={`mailto:${content.identity.email}`}>{content.identity.email}</a>.</p>
      </div>
    </main>
  );
}
