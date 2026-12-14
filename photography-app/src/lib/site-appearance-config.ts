import { CENTER_CROP_POSITION, type CropPosition } from "@/lib/image-crop";

export const siteAppearanceImageSlots = [
  { id: "siteLogo", label: "Site logo", group: "Branding", column: "site_logo_path" },
  { id: "siteIcon", label: "Site icon", group: "Branding", column: "site_icon_path" },
  { id: "homeHero", label: "Homepage hero", group: "Homepage", column: "hero_image_path" },
  { id: "homeHeroMobile", label: "Homepage hero · mobile", group: "Homepage", column: "hero_mobile_image_path" },
  { id: "homeServices", label: "Homepage services image", group: "Homepage", column: "home_services_image_path" },
  { id: "aboutPortrait", label: "About portrait", group: "About", column: "about_portrait_path" },
  { id: "servicePortraits", label: "Portrait sessions", group: "Services", column: "services_portrait_path" },
  { id: "serviceWeddings", label: "Weddings", group: "Services", column: "services_weddings_path" },
  { id: "serviceBrands", label: "Brand stories", group: "Services", column: "services_brands_path" },
  { id: "serviceGatherings", label: "Gatherings", group: "Services", column: "services_gatherings_path" },
  { id: "serviceObjects", label: "Objects & places", group: "Services", column: "services_objects_path" },
  { id: "serviceTravel", label: "Life on the move", group: "Services", column: "services_travel_path" },
  { id: "journalSummer", label: "Summer in Provence", group: "Journal", column: "journal_summer_path" },
  { id: "journalUnexpected", label: "Room for the unexpected", group: "Journal", column: "journal_unexpected_path" },
  { id: "journalOwn", label: "Photographs that feel like your own", group: "Journal", column: "journal_own_path" },
] as const;

export type SiteAppearanceImageId = (typeof siteAppearanceImageSlots)[number]["id"];
export type SiteAppearanceImageColumn = (typeof siteAppearanceImageSlots)[number]["column"];

export type SiteAppearanceColors = {
  page: string;
  surface: string;
  text: string;
  accent: string;
};

export type SiteAppearance = {
  images: Record<SiteAppearanceImageId, string>;
  imageCrops: Record<SiteAppearanceImageId, CropPosition>;
  colors: SiteAppearanceColors;
};

export const DEFAULT_SITE_APPEARANCE: SiteAppearance = {
  images: {
    siteLogo: "",
    siteIcon: "",
    homeHero:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2400&q=88",
    homeHeroMobile:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2400&q=88",
    homeServices:
      "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1400&q=85",
    aboutPortrait:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1400&q=85",
    servicePortraits:
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=82",
    serviceWeddings:
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=82",
    serviceBrands:
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=82",
    serviceGatherings:
      "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=900&q=82",
    serviceObjects:
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=82",
    serviceTravel:
      "https://images.unsplash.com/photo-1473116763249-2faaef81ccda?auto=format&fit=crop&w=900&q=82",
    journalSummer:
      "https://images.unsplash.com/photo-1533104816931-20fa691ff6ca?auto=format&fit=crop&w=1300&q=85",
    journalUnexpected:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1300&q=85",
    journalOwn:
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1300&q=85",
  },
  imageCrops: {
    siteLogo: CENTER_CROP_POSITION,
    siteIcon: CENTER_CROP_POSITION,
    homeHero: CENTER_CROP_POSITION,
    homeHeroMobile: CENTER_CROP_POSITION,
    homeServices: CENTER_CROP_POSITION,
    aboutPortrait: CENTER_CROP_POSITION,
    servicePortraits: CENTER_CROP_POSITION,
    serviceWeddings: CENTER_CROP_POSITION,
    serviceBrands: CENTER_CROP_POSITION,
    serviceGatherings: CENTER_CROP_POSITION,
    serviceObjects: CENTER_CROP_POSITION,
    serviceTravel: CENTER_CROP_POSITION,
    journalSummer: CENTER_CROP_POSITION,
    journalUnexpected: CENTER_CROP_POSITION,
    journalOwn: CENTER_CROP_POSITION,
  },
  colors: {
    page: "#0c0c0b",
    surface: "#131311",
    text: "#eee9df",
    accent: "#c1a477",
  },
};
