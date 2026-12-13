import { ArrowUpRight } from "lucide-react";
import { SiteLink } from "@/components/site-link";
import type { SiteContent } from "@/lib/site-content";

export function SiteFooter({
  siteName,
  content,
}: {
  siteName: string;
  content: SiteContent;
}) {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div>
          <p className="eyebrow">{content.footer.eyebrow}</p>
          <SiteLink className="footer-invite" href={content.footer.inviteHref}>
            {content.footer.inviteLead} <span>{content.footer.inviteEmphasis}</span>
            <ArrowUpRight aria-hidden="true" size={27} strokeWidth={1.2} />
          </SiteLink>
        </div>
        <a className="footer-email" href={`mailto:${content.identity.email}`}>
          {content.identity.email}
        </a>
      </div>
      <div className="footer-bottom">
        <SiteLink
          className="footer-mark"
          href={content.identity.homeHref}
          aria-label={content.identity.homeAriaLabel.replace("{name}", siteName)}
        >
          {siteName}<span>®</span>
        </SiteLink>
        <p>{content.identity.footerStatement} {new Date().getFullYear()}</p>
        <div className="footer-links">
          {content.footer.links.map((link, index) => (
            <SiteLink href={link.href} key={`${link.href}-${index}`}>{link.label}</SiteLink>
          ))}
          <SiteLink href={content.identity.socialUrl}>{content.identity.socialLabel} ↗</SiteLink>
        </div>
      </div>
    </footer>
  );
}
