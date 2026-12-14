"use client";

import type { ComponentProps } from "react";
import { AdminDashboard } from "@/components/admin-dashboard";
import { SiteAppearancePanel } from "@/components/site-appearance-panel";
import { SiteContentPanel } from "@/components/site-content-panel";

type Props = Pick<ComponentProps<typeof AdminDashboard>, "initialGalleries"> &
  Pick<
    ComponentProps<typeof SiteAppearancePanel>,
    | "initialAppearance"
    | "initialCustomImageIds"
    | "initialSiteName"
    | "databaseReady"
    | "siteNameDatabaseReady"
    | "imageCropSettingsReady"
    | "mobileHeroImageReady"
  > &
  Pick<
    ComponentProps<typeof SiteContentPanel>,
    "initialContent" | "initialImageUrls" | "contentDatabaseReady"
  >;

export function AdminWorkspace({
  initialGalleries,
  initialAppearance,
  initialCustomImageIds,
  initialSiteName,
  databaseReady,
  siteNameDatabaseReady,
  imageCropSettingsReady,
  mobileHeroImageReady,
  initialContent,
  initialImageUrls,
  contentDatabaseReady,
}: Props) {
  return (
    <AdminDashboard
      appearanceContent={
        <SiteAppearancePanel
          databaseReady={databaseReady}
          initialAppearance={initialAppearance}
          initialCustomImageIds={initialCustomImageIds}
          initialSiteName={initialSiteName}
          imageCropSettingsReady={imageCropSettingsReady}
          mobileHeroImageReady={mobileHeroImageReady}
          siteNameDatabaseReady={siteNameDatabaseReady}
        />
      }
      siteContent={
        <SiteContentPanel
          contentDatabaseReady={contentDatabaseReady}
          initialImageUrls={initialImageUrls}
          initialContent={initialContent}
        />
      }
      initialGalleries={initialGalleries}
      siteName={initialSiteName}
    />
  );
}
