import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSiteAppearance, getSiteName } from "@/lib/site-appearance";
import { getSiteContent } from "@/lib/site-content-data";
import { filterVisibleSiteLinks, isSiteHrefVisible } from "@/lib/site-content";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [siteName, content] = await Promise.all([getSiteName(), getSiteContent()]);
  const title = `${siteName} — ${content.pages.home.metadata.title}`;
  return {
    title: {
      default: title,
      template: `%s — ${siteName}`,
    },
    description: content.pages.home.metadata.description,
    openGraph: {
      title,
      description: content.pages.home.metadata.description,
      type: "website",
    },
  };
}

export default async function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [appearance, siteName, content] = await Promise.all([
    getSiteAppearance(),
    getSiteName(),
    getSiteContent(),
  ]);
  const { colors } = appearance;
  const themeStyle = {
    "--site-page-color": colors.page,
    "--site-surface-color": colors.surface,
    "--site-text-color": colors.text,
    "--site-accent-color": colors.accent,
    "--paper": colors.page,
    "--cream": colors.surface,
    "--ink": colors.text,
    "--champagne": colors.accent,
    "--home-night": colors.page,
    "--home-surface": colors.surface,
    "--home-ivory": colors.text,
    "--home-gold": colors.accent,
  } as CSSProperties;
  const visiblePages = content.visibility.pages;
  const navigationContact = isSiteHrefVisible(content.navigation.contact.href, visiblePages)
    ? content.navigation.contact
    : undefined;

  return (
    <div className="site-shell" style={themeStyle}>
      <a className="skip-link" href={content.navigation.skipLinkHref}>
        {content.navigation.skipLinkLabel}
      </a>
      {content.visibility.header ? (
        <SiteHeader
          content={{
            ...content.navigation,
            contact: navigationContact,
            homeAriaLabel: content.identity.homeAriaLabel,
            homeHref: visiblePages.home ? content.identity.homeHref : null,
            links: filterVisibleSiteLinks(content.navigation.links, visiblePages),
            wordmarkNote: content.identity.wordmarkNote,
          }}
          siteName={siteName}
          logoSrc={appearance.images.siteLogo || undefined}
        />
      ) : null}
      {children}
      {content.visibility.footer ? (
        <SiteFooter
          content={content}
          logoSrc={appearance.images.siteLogo || undefined}
          siteName={siteName}
        />
      ) : null}
    </div>
  );
}
