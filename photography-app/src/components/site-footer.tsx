import { ArrowUpRight } from "lucide-react";
import { SiteBrandImage } from "@/components/site-brand-image";
import { SiteLink } from "@/components/site-link";
import { SITE_BRAND_MARK } from "@/lib/site-brand";
import { filterVisibleSiteLinks, isSiteHrefVisible, type SiteContent } from "@/lib/site-content";

export function SiteFooter({
  siteName,
  logoSrc,
  content,
}: {
  siteName: string;
  logoSrc?: string;
  content: SiteContent;
}) {
  const visiblePages = content.visibility.pages;
  const footerLinks = filterVisibleSiteLinks(content.footer.links, visiblePages);
  const showInvite = isSiteHrefVisible(content.footer.inviteHref, visiblePages);
  const showSocial = isSiteHrefVisible(content.identity.socialUrl, visiblePages);

  return (
    <footer className="site-footer">
      <div className="footer-top">
        {showInvite ? (
          <div>
            <p className="eyebrow">{content.footer.eyebrow}</p>
            <SiteLink className="footer-invite" href={content.footer.inviteHref}>
              {content.footer.inviteLead} <span>{content.footer.inviteEmphasis}</span>
              <ArrowUpRight aria-hidden="true" size={27} strokeWidth={1.2} />
            </SiteLink>
          </div>
        ) : null}
        <a className="footer-email" href={`mailto:${content.identity.email}`}>
          {content.identity.email}
        </a>
      </div>
      <div className="footer-bottom">
        {visiblePages.home ? (
          <SiteLink
            className="footer-mark"
            href={content.identity.homeHref}
            aria-label={content.identity.homeAriaLabel.replace("{name}", siteName)}
          >
            {logoSrc
              ? <SiteBrandImage className="footer-logo-image" src={logoSrc} />
              : <>{SITE_BRAND_MARK}<span>®</span></>}
          </SiteLink>
        ) : (
          <span className="footer-mark" aria-label={content.identity.homeAriaLabel.replace("{name}", siteName)}>
            {logoSrc
              ? <SiteBrandImage className="footer-logo-image" src={logoSrc} />
              : <>{SITE_BRAND_MARK}<span>®</span></>}
          </span>
        )}
        <p>{content.identity.footerStatement} {new Date().getFullYear()}</p>
        <div className="footer-links">
          {footerLinks.map((link, index) => (
            <SiteLink href={link.href} key={`${link.href}-${index}`}>{link.label}</SiteLink>
          ))}
          {showSocial ? (
            <SiteLink href={content.identity.socialUrl}>{content.identity.socialLabel} ↗</SiteLink>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
