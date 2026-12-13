import type { CropPosition } from "@/lib/image-crop";

export const site = {
  name: "Aurelle Studio",
  descriptor: "Photographer & image-maker",
  email: "hello@example.com",
  socialUrl: "https://www.instagram.com/",
  location: "Available worldwide",
};

export const categories = [
  "All work",
  "Portrait",
  "Fashion",
  "Wedding",
  "Event",
  "Commercial",
  "Product",
  "Lifestyle",
  "Travel & landscape",
] as const;

export type PortfolioCategory = (typeof categories)[number];

export const galleryLayouts = [
  { value: "editorial-masonry", label: "Editorial masonry" },
  { value: "asymmetric-grid", label: "Asymmetric grid" },
  { value: "full-width-feature", label: "Full-width feature" },
  { value: "two-column", label: "Two-column photography" },
  { value: "portrait-focused", label: "Portrait-focused" },
] as const;

export type PortfolioImage = {
  src: string;
  alt: string;
  caption?: string;
  cropPosition?: CropPosition;
};

export type GalleryLayout = (typeof galleryLayouts)[number]["value"];

export type PortfolioProject = {
  id: string;
  slug: string;
  title: string;
  category: Exclude<PortfolioCategory, "All work">;
  layoutVariant: GalleryLayout;
  featured: boolean;
  featuredPosition: number;
  location: string;
  date: string;
  description: string;
  coverImage: string;
  coverCropPosition?: CropPosition;
  images: PortfolioImage[];
};

export const sampleProjects: PortfolioProject[] = [
  {
    id: "sunday-light",
    slug: "sunday-light",
    title: "Sunday light",
    category: "Portrait",
    layoutVariant: "portrait-focused",
    featured: true,
    featuredPosition: 0,
    location: "Provence, France",
    date: "June 2025",
    description:
      "A quiet study of sun-warmed skin, open windows and the unhurried rhythm of a summer morning.",
    coverImage:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1600&q=85",
    images: [
      {
        src: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1800&q=85",
        alt: "Portrait in soft late-afternoon light",
      },
      {
        src: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1600&q=85",
        alt: "A woman looking toward the light",
      },
      {
        src: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1600&q=85",
        alt: "Close portrait against a warm neutral background",
      },
    ],
  },
  {
    id: "form-and-feeling",
    slug: "form-and-feeling",
    title: "Form & feeling",
    category: "Fashion",
    layoutVariant: "asymmetric-grid",
    featured: true,
    featuredPosition: 1,
    location: "Paris, France",
    date: "March 2025",
    description:
      "An intimate fashion story about thoughtful silhouettes, texture and the beauty of a fleeting gesture.",
    coverImage:
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1600&q=85",
    images: [
      {
        src: "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1800&q=85",
        alt: "Fashion portrait in a sculptural dark outfit",
      },
      {
        src: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1600&q=85",
        alt: "Model in a tailored look on a city street",
      },
      {
        src: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=85",
        alt: "Two friends walking together in the city",
      },
    ],
  },
  {
    id: "the-way-home",
    slug: "the-way-home",
    title: "The way home",
    category: "Travel & landscape",
    layoutVariant: "full-width-feature",
    featured: true,
    featuredPosition: 2,
    location: "Amalfi Coast, Italy",
    date: "September 2024",
    description:
      "A collection of small, sunlit moments gathered along the coast, where the afternoon seems to last forever.",
    coverImage:
      "https://images.unsplash.com/photo-1533104816931-20fa691ff6ca?auto=format&fit=crop&w=1600&q=85",
    images: [
      {
        src: "https://images.unsplash.com/photo-1533104816931-20fa691ff6ca?auto=format&fit=crop&w=1800&q=85",
        alt: "Coastal village rising above the Mediterranean sea",
      },
      {
        src: "https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1600&q=85",
        alt: "Colorful coastal houses on an Italian hillside",
      },
      {
        src: "https://images.unsplash.com/photo-1473116763249-2faaef81ccda?auto=format&fit=crop&w=1600&q=85",
        alt: "A narrow sunlit street on the coast",
      },
    ],
  },
  {
    id: "a-day-to-remember",
    slug: "a-day-to-remember",
    title: "A day to remember",
    category: "Wedding",
    layoutVariant: "editorial-masonry",
    featured: false,
    featuredPosition: 0,
    location: "Tuscany, Italy",
    date: "August 2024",
    description:
      "An honest record of a small gathering, the people who made it, and everything that happened in between.",
    coverImage:
      "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1600&q=85",
    images: [
      {
        src: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1800&q=85",
        alt: "Newlyweds sharing a quiet moment outdoors",
      },
      {
        src: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1600&q=85",
        alt: "Wedding celebration beneath the trees",
      },
      {
        src: "https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1600&q=85",
        alt: "Wedding guests celebrating together",
      },
    ],
  },
];
