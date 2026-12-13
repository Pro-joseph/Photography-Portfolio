import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSiteAppearance, getSiteName } from "@/lib/site-appearance";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const siteName = await getSiteName();
  const title = `${siteName} — Photography with feeling`;
  return {
    title: {
      default: title,
      template: `%s — ${siteName}`,
    },
    openGraph: {
      title,
      description:
        "Thoughtful portraits, fashion stories, and celebrations, photographed with feeling.",
      type: "website",
    },
  };
}

export default async function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [{ colors }, siteName] = await Promise.all([getSiteAppearance(), getSiteName()]);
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

  return (
    <div className="site-shell" style={themeStyle}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader siteName={siteName} />
      {children}
      <SiteFooter siteName={siteName} />
    </div>
  );
}
