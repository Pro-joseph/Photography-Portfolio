import type { Metadata } from "next";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Aurelle Studio handles enquiry and gallery information.",
};

export default function PrivacyPage() {
  return (
    <main className="page-main legal-page" id="main-content">
      <p className="eyebrow">The practical details</p>
      <h1>Your privacy<br /><em>matters.</em></h1>
      <p className="legal-updated">Last updated: December 2026</p>
      <div className="legal-copy">
        <h2>Information you share</h2>
        <p>
          When you send an enquiry, the information you provide is used only to respond to you and
          discuss your photography project. Do not send sensitive personal information through this site.
        </p>
        <h2>Photographs and private galleries</h2>
        <p>
          Client photographs are shared only with the people authorized for that gallery. Gallery
          access links should be treated as private. Please contact the studio if you need access
          removed or have a concern about an image.
        </p>
        <h2>Contact</h2>
        <p>For privacy questions, write to {site.email}.</p>
      </div>
    </main>
  );
}
