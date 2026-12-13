"use client";

import type { ComponentProps } from "react";
import { AdminDashboard } from "@/components/admin-dashboard";
import { SiteAppearancePanel } from "@/components/site-appearance-panel";

type Props = Pick<ComponentProps<typeof AdminDashboard>, "initialGalleries"> &
  Pick<
    ComponentProps<typeof SiteAppearancePanel>,
    | "initialAppearance"
    | "initialCustomImageIds"
    | "initialSiteName"
    | "databaseReady"
    | "siteNameDatabaseReady"
    | "imageCropSettingsReady"
  >;

export function AdminWorkspace({
  initialGalleries,
  initialAppearance,
  initialCustomImageIds,
  initialSiteName,
  databaseReady,
  siteNameDatabaseReady,
  imageCropSettingsReady,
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
          siteNameDatabaseReady={siteNameDatabaseReady}
        />
      }
      initialGalleries={initialGalleries}
      siteName={initialSiteName}
    />
  );
}
