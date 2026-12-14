"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { SiteBrandImage } from "@/components/site-brand-image";
import { SiteLink } from "@/components/site-link";
import { SITE_BRAND_MARK } from "@/lib/site-brand";
import type { SiteContent } from "@/lib/site-content";

export function SiteHeader({
  siteName,
  logoSrc,
  content,
}: {
  siteName: string;
  logoSrc?: string;
  content: Omit<SiteContent["navigation"], "contact"> & {
    wordmarkNote: string;
    homeHref: string | null;
    homeAriaLabel: string;
    contact?: SiteContent["navigation"]["contact"];
  };
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wordmark = (
    <>
      {logoSrc
        ? <SiteBrandImage className="wordmark-logo-image" src={logoSrc} />
        : <span className="wordmark-name">{SITE_BRAND_MARK}</span>}
      <span className="wordmark-note">{content.wordmarkNote}</span>
    </>
  );

  return (
    <header className={`site-header${menuOpen ? " menu-is-open" : ""}`}>
      {content.homeHref ? (
        <SiteLink
          className="wordmark"
          href={content.homeHref}
          aria-label={content.homeAriaLabel.replace("{name}", siteName)}
          onClick={() => setMenuOpen(false)}
        >
          {wordmark}
        </SiteLink>
      ) : (
        <span className="wordmark" aria-label={content.homeAriaLabel.replace("{name}", siteName)}>
          {wordmark}
        </span>
      )}

      <button
        aria-expanded={menuOpen}
        aria-label={menuOpen ? content.closeMenuLabel : content.openMenuLabel}
        className="menu-toggle"
        onClick={() => setMenuOpen((open) => !open)}
        type="button"
      >
        {menuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      <nav className={`main-nav${menuOpen ? " is-open" : ""}`} aria-label={content.ariaLabel}>
        {content.links.map((link, index) => (
          <SiteLink href={link.href} key={`${link.href}-${index}`} onClick={() => setMenuOpen(false)}>
            {link.label}
          </SiteLink>
        ))}
        {content.contact ? (
          <SiteLink
            className="nav-contact"
            href={content.contact.href}
            onClick={() => setMenuOpen(false)}
          >
            {content.contact.label} <span aria-hidden="true">↗</span>
          </SiteLink>
        ) : null}
      </nav>
    </header>
  );
}
