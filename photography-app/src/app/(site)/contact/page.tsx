import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Start a conversation about portraits, weddings and brand photography.",
};

export default function ContactPage() {
  return (
    <main className="page-main contact-page" id="main-content">
      <section className="page-intro">
        <p className="eyebrow">The first hello</p>
        <h1>Tell me what<br />you&apos;re <em>imagining.</em></h1>
        <div className="page-intro-foot">
          <p>Big plans, half-formed ideas, a date you&apos;ve been dreaming about — I&apos;d love to hear.</p>
          <span>USUALLY REPLIES WITHIN TWO WORKING DAYS</span>
        </div>
      </section>
      <section className="contact-content">
        <div className="contact-details">
          <p className="eyebrow">A note, a call, a coffee</p>
          <h2>Start anywhere.</h2>
          <p>
            Share a few details below and I&apos;ll be in touch to hear more. No pressure, just a
            conversation.
          </p>
          <a href={`mailto:${site.email}`}>{site.email}</a>
          <a href={site.socialUrl} target="_blank" rel="noreferrer">Instagram ↗</a>
        </div>
        <ContactForm />
      </section>
    </main>
  );
}
