import type { Metadata } from "next";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return content.pages.privacy.metadata;
}

export default async function PrivacyPage() {
  const content = await getSiteContent();
  if (!content.visibility.pages.privacy) notFound();
  const copy = content.pages.privacy;
  return (
    <main className="page-main legal-page" id="main-content">
      {content.visibility.sections.privacy.heading ? (
        <>
          <p className="eyebrow">{copy.eyebrow}</p>
          <h1>{copy.titleFirst}<br /><em>{copy.titleSecond}</em></h1>
          <p className="legal-updated">{copy.updatedLabel} {copy.updatedDate}</p>
        </>
      ) : null}
      {content.visibility.sections.privacy.policy || content.visibility.sections.privacy.contact ? (
        <div className="legal-copy">
          {content.visibility.sections.privacy.policy
            ? copy.sections.map((section) => (
                <section key={section.title}>
                  <h2>{section.title}</h2>
                  <p>{section.body}</p>
                </section>
              ))
            : null}
          {content.visibility.sections.privacy.contact ? (
            <>
              <h2>{copy.contactTitle}</h2>
              <p>{copy.contactBody} <a href={`mailto:${content.identity.email}`}>{content.identity.email}</a>.</p>
            </>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
