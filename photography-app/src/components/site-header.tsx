"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";
import { SiteLink } from "@/components/site-link";
import type { SiteContent } from "@/lib/site-content";

export function SiteHeader({
  siteName,
  content,
}: {
  siteName: string;
  content: SiteContent["navigation"] & {
    wordmarkNote: string;
    homeHref: string;
    homeAriaLabel: string;
  };
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className={`site-header${menuOpen ? " menu-is-open" : ""}`}>
      <SiteLink
        className="wordmark"
        href={content.homeHref}
        aria-label={content.homeAriaLabel.replace("{name}", siteName)}
        onClick={() => setMenuOpen(false)}
      >
        <span className="wordmark-name">{siteName}</span>
        <span className="wordmark-note">{content.wordmarkNote}</span>
      </SiteLink>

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
        <SiteLink
          className="nav-contact"
          href={content.contact.href}
          onClick={() => setMenuOpen(false)}
        >
          {content.contact.label} <span aria-hidden="true">↗</span>
        </SiteLink>
      </nav>
    </header>
  );
}
