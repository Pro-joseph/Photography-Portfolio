import { z } from "zod";
import { categories } from "@/lib/site";

const text = z.string().trim().min(1).max(240);
const paragraph = z.string().trim().min(1).max(3000);
const href = z.string().trim().min(1).max(2048).refine((value) => {
  if (value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")) return true;
  if (/^#[A-Za-z][\w-]*$/.test(value)) return true;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) {
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}, "Use a site path, #anchor, http(s) URL, mailto: or tel: link.");

const link = z.object({ label: text, href }).strict();
const metadata = z.object({ title: text, description: paragraph }).strict();
const journalImagePath = z.string().trim().max(512).refine(
  (value) => value === "" || /^site-assets\/(?:journal-(?:stories|principles)|journalSummer|journalUnexpected|journalOwn)\/[0-9a-f-]+\.webp$/i.test(value),
  "Choose an image uploaded through the studio.",
).default("");
const journalPrincipleId = z.string().trim().min(1).max(100).regex(
  /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
  "Use letters, numbers, hyphens or underscores for a principle ID.",
);
const journalPrincipleImageId = z.enum(["journalSummer", "journalUnexpected", "journalOwn"]);

const defaultVisibility = {
  header: true,
  footer: true,
  pages: {
    home: true,
    about: true,
    services: true,
    journal: true,
    portfolio: true,
    project: true,
    contact: true,
    privacy: true,
  },
  sections: {
    home: {
      hero: true,
      intro: true,
      selectedWork: true,
      quote: true,
      services: true,
      contact: true,
    },
    about: { intro: true, story: true, values: true },
    services: { intro: true, serviceList: true, note: true },
    journal: { intro: true, stories: true },
    portfolio: { intro: true, gallery: true },
    project: { storyHeader: true, gallery: true, relatedWork: true },
    contact: { intro: true, details: true, form: true },
    privacy: { heading: true, policy: true, contact: true },
  },
};

const visibilitySchema = z.object({
  header: z.boolean(),
  footer: z.boolean(),
  pages: z.object({
    home: z.boolean(),
    about: z.boolean(),
    services: z.boolean(),
    journal: z.boolean(),
    portfolio: z.boolean(),
    project: z.boolean(),
    contact: z.boolean(),
    privacy: z.boolean(),
  }).strict(),
  sections: z.object({
    home: z.object({
      hero: z.boolean(),
      intro: z.boolean(),
      selectedWork: z.boolean(),
      quote: z.boolean(),
      services: z.boolean(),
      contact: z.boolean(),
    }).strict(),
    about: z.object({ intro: z.boolean(), story: z.boolean(), values: z.boolean() }).strict(),
    services: z.object({ intro: z.boolean(), serviceList: z.boolean(), note: z.boolean() }).strict(),
    journal: z.object({ intro: z.boolean(), stories: z.boolean() }).strict(),
    portfolio: z.object({ intro: z.boolean(), gallery: z.boolean() }).strict(),
    project: z.object({ storyHeader: z.boolean(), gallery: z.boolean(), relatedWork: z.boolean() }).strict(),
    contact: z.object({ intro: z.boolean(), details: z.boolean(), form: z.boolean() }).strict(),
    privacy: z.object({ heading: z.boolean(), policy: z.boolean(), contact: z.boolean() }).strict(),
  }).strict(),
}).strict().default(defaultVisibility);

export const siteContentSchema = z.object({
  identity: z.object({
    homeHref: href,
    homeAriaLabel: text,
    descriptor: text,
    location: text,
    email: z.string().trim().email().max(254),
    socialLabel: text,
    socialUrl: href,
    wordmarkNote: text,
    footerStatement: text,
  }).strict(),
  navigation: z.object({
    ariaLabel: text,
    skipLinkLabel: text,
    skipLinkHref: href,
    openMenuLabel: text,
    closeMenuLabel: text,
    links: z.array(link).min(1).max(10),
    contact: link,
  }).strict(),
  footer: z.object({
    eyebrow: text,
    inviteLead: text,
    inviteEmphasis: text,
    inviteHref: href,
    links: z.array(link).min(1).max(12),
  }).strict(),
  pages: z.object({
    home: z.object({
      metadata,
      hero: z.object({
        titleFirst: text,
        titleSecond: text,
        intro: paragraph,
        imageAlt: text,
        action: link,
        caption: text,
        scrollHref: href,
        scrollLabel: text,
        scrollAriaLabel: text,
      }).strict(),
      intro: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        titleEmphasis: text,
        body: paragraph,
        action: link,
      }).strict(),
      selected: z.object({
        eyebrow: text,
        title: text,
        detail: paragraph,
        emptyEyebrow: text,
        emptyTitle: text,
        emptyBody: paragraph,
        emptyAction: link,
        allAction: link,
      }).strict(),
      quote: z.object({ text: paragraph, eyebrow: text }).strict(),
      services: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        titleEmphasis: text,
        body: paragraph,
        action: link,
      }).strict(),
      contact: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        titleEmphasis: text,
        actionLabel: text,
        actionHref: href,
        actionAriaLabel: text,
        note: text,
      }).strict(),
    }).strict(),
    about: z.object({
      metadata,
      intro: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        body: paragraph,
      }).strict(),
      portraitAlt: text,
      portraitCaption: text,
      story: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        paragraphs: z.array(paragraph).length(2),
        action: link,
      }).strict(),
      valuesEyebrow: text,
      values: z.array(text).length(4),
    }).strict(),
    services: z.object({
      metadata,
      intro: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        body: paragraph,
        aside: text,
      }).strict(),
      items: z.array(z.object({
        number: text,
        title: text,
        detail: paragraph,
        imageId: z.enum([
          "servicePortraits",
          "serviceWeddings",
          "serviceBrands",
          "serviceGatherings",
          "serviceObjects",
          "serviceTravel",
        ]),
        actionLabel: text,
        href,
      }).strict()).length(6),
      note: z.object({ eyebrow: text, body: paragraph, action: link }).strict(),
    }).strict(),
    journal: z.object({
      metadata,
      intro: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        body: paragraph,
        aside: text,
      }).strict(),
      principles: z.array(z.object({
        id: journalPrincipleId,
        title: text,
        imagePath: journalImagePath,
        fallbackImageId: journalPrincipleImageId,
      }).strict()).min(1),
      stories: z.array(z.object({
        date: text,
        category: text,
        title: text,
        slug: z.string().trim().max(120).default(""),
        body: paragraph.default("The story is being gathered here. Please check back soon."),
        imagePath: journalImagePath,
        principleId: journalPrincipleId,
        action: link,
      }).strict()).min(1).max(30),
    }).strict(),
    portfolio: z.object({
      metadata,
      intro: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        body: paragraph,
        countLabel: text,
      }).strict(),
      filterAriaLabel: text,
      viewImageLabel: text,
      categoryLabels: z.object(Object.fromEntries(
        categories.map((category) => [category, text]),
      )).strict(),
      photoCountLabel: text,
      viewStoryLabel: text,
      empty: z.object({
        eyebrow: text,
        allTitle: text,
        categoryTitle: text,
        allBody: paragraph,
        categoryBody: paragraph,
        startAction: link,
        allAction: text,
      }).strict(),
    }).strict(),
    project: z.object({
      backAction: link,
      previewNotice: text,
      relatedEyebrow: text,
      relatedTitle: text,
      allAction: link,
      notFoundTitle: text,
    }).strict(),
    contact: z.object({
      metadata,
      intro: z.object({
        eyebrow: text,
        titleFirst: text,
        titleSecond: text,
        titleEmphasis: text,
        body: paragraph,
        aside: text,
      }).strict(),
      details: z.object({
        eyebrow: text,
        title: text,
        body: paragraph,
      }).strict(),
      form: z.object({
        nameLabel: text,
        emailLabel: text,
        serviceLabel: text,
        servicePlaceholder: text,
        serviceOptions: z.array(z.object({ value: text, label: text }).strict()).min(1).max(12),
        dateLabel: text,
        messageLabel: text,
        messagePlaceholder: text,
        honeypotLabel: text,
        submitLabel: text,
        pendingLabel: text,
        successMessage: paragraph,
        validationError: paragraph,
        setupError: paragraph,
        deliveryError: paragraph,
      }).strict(),
    }).strict(),
    privacy: z.object({
      metadata,
      eyebrow: text,
      titleFirst: text,
      titleSecond: text,
      updatedLabel: text,
      updatedDate: text,
      sections: z.array(z.object({ title: text, body: paragraph }).strict()).length(2),
      contactTitle: text,
      contactBody: text,
    }).strict(),
  }).strict(),
  visibility: visibilitySchema,
  viewer: z.object({
    title: text,
    countAnnouncement: text,
    openImageLabel: text,
    closeLabel: text,
    photographLabel: text,
    previousLabel: text,
    nextLabel: text,
    zoomInLabel: text,
    zoomOutLabel: text,
    fullscreenLabel: text,
    exitFullscreenLabel: text,
    fullscreenUnavailable: text,
    fullscreenError: text,
  }).strict(),
}).strict().superRefine((content, context) => {
  const principleIds = new Set<string>();
  content.pages.journal.principles.forEach((principle, index) => {
    if (principleIds.has(principle.id)) {
      context.addIssue({
        code: "custom",
        path: ["pages", "journal", "principles", index, "id"],
        message: "Each principle must have a unique ID.",
      });
    }
    principleIds.add(principle.id);
  });
  content.pages.journal.stories.forEach((story, index) => {
    if (!principleIds.has(story.principleId)) {
      context.addIssue({
        code: "custom",
        path: ["pages", "journal", "stories", index, "principleId"],
        message: "Choose a principle that exists.",
      });
    }
  });
});

export type SiteContent = z.infer<typeof siteContentSchema>;
export type SitePageKey = keyof SiteContent["visibility"]["pages"];
export type JournalStory = SiteContent["pages"]["journal"]["stories"][number];
export type JournalPrinciple = SiteContent["pages"]["journal"]["principles"][number];

export function getJournalStorySlug(stories: readonly JournalStory[], storyIndex: number) {
  const used = new Set<string>();
  for (let index = 0; index <= storyIndex; index += 1) {
    const story = stories[index];
    if (!story) return `story-${storyIndex + 1}`;
    const base = (story.slug || story.title)
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `story-${index + 1}`;
    let slug = base;
    let suffix = index + 1;
    while (used.has(slug)) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }
    if (index === storyIndex) return slug;
    used.add(slug);
  }
  return `story-${storyIndex + 1}`;
}

const routePageKeys: Record<string, SitePageKey> = {
  "/": "home",
  "/about": "about",
  "/services": "services",
  "/journal": "journal",
  "/portfolio": "portfolio",
  "/contact": "contact",
  "/privacy": "privacy",
};

export function isSiteHrefVisible(href: string, pages: SiteContent["visibility"]["pages"]) {
  if (!href.startsWith("/") || href.startsWith("//")) return true;
  const pathname = href.split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  const pageKey = routePageKeys[pathname]
    ?? (pathname.startsWith("/portfolio/") ? "project" : undefined);
  return pageKey ? pages[pageKey] : true;
}

export function filterVisibleSiteLinks<T extends { href: string }>(
  links: readonly T[],
  pages: SiteContent["visibility"]["pages"],
) {
  return links.filter((item) => isSiteHrefVisible(item.href, pages));
}

export const DEFAULT_SITE_CONTENT: SiteContent = siteContentSchema.parse({
  identity: {
    homeHref: "/",
    homeAriaLabel: "{name} home",
    descriptor: "Photographer & image-maker",
    location: "Available worldwide",
    email: "hello@example.com",
    socialLabel: "Instagram",
    socialUrl: "https://www.instagram.com/",
    wordmarkNote: "STUDIO · PHOTOGRAPHY",
    footerStatement: "Photographs made with feeling.",
  },
  navigation: {
    ariaLabel: "Main navigation",
    skipLinkLabel: "Skip to content",
    skipLinkHref: "#main-content",
    openMenuLabel: "Open navigation",
    closeMenuLabel: "Close navigation",
    links: [
      { label: "Portfolio", href: "/portfolio" },
      { label: "About", href: "/about" },
      { label: "Services", href: "/services" },
      { label: "Journal", href: "/journal" },
    ],
    contact: { label: "Let's talk", href: "/contact" },
  },
  footer: {
    eyebrow: "Have something in mind?",
    inviteLead: "Let's make it",
    inviteEmphasis: "meaningful.",
    inviteHref: "/contact",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Studio login", href: "/admin/login" },
    ],
  },
  pages: {
    home: {
      metadata: {
        title: "Photography with feeling",
        description: "Thoughtful portraits, fashion stories, and celebrations, photographed with feeling.",
      },
      hero: {
        titleFirst: "Where the light",
        titleSecond: "finds us.",
        intro: "Artful photographs for the people, places and in-between moments worth keeping.",
        imageAlt: "Mountain peaks fading into the morning mist",
        action: { label: "Explore the stories", href: "#selected-work" },
        scrollHref: "#selected-work",
        caption: "Photographs made with feeling",
        scrollLabel: "Scroll to discover",
        scrollAriaLabel: "Scroll to selected work",
      },
      intro: {
        eyebrow: "A note on seeing",
        titleFirst: "A little less posed.",
        titleSecond: "A little more",
        titleEmphasis: "you.",
        body: "I make photographs that feel like memory: honest, unhurried and full of the things you only notice when you stay a little longer.",
        action: { label: "A little about me", href: "/about" },
      },
      selected: {
        eyebrow: "A few recent stories",
        title: "Selected work",
        detail: "A collection of people, places and moments, each with a little of its own magic.",
        emptyEyebrow: "A note from the studio",
        emptyTitle: "The next story could be yours.",
        emptyBody: "New photographs are being gathered here. Let's start planning the one you want to tell.",
        emptyAction: { label: "Start a conversation", href: "/contact" },
        allAction: { label: "View the full portfolio", href: "/portfolio" },
      },
      quote: {
        text: "The best photographs don't ask you to look. They make you feel like you're there.",
        eyebrow: "The way I like to work",
      },
      services: {
        eyebrow: "Made for your kind of story",
        titleFirst: "Good things",
        titleSecond: "happen",
        titleEmphasis: "naturally.",
        body: "Portraits that feel like you. A wedding day remembered as it really felt. A thoughtful image library for the next chapter of your brand.",
        action: { label: "Discover the sessions", href: "/services" },
      },
      contact: {
        eyebrow: "The beginning of something",
        titleFirst: "Have a story",
        titleSecond: "in",
        titleEmphasis: "mind?",
        actionLabel: "Get in touch",
        actionHref: "/contact",
        actionAriaLabel: "Get in touch",
        note: "Tell me what you're dreaming up. I'd love to hear.",
      },
    },
    about: {
      metadata: {
        title: "About",
        description: "Meet the photographer behind the studio and learn how it works.",
      },
      intro: {
        eyebrow: "The person behind the lens",
        titleFirst: "Curious by",
        titleSecond: "nature.",
        body: "A photographer, people-watcher and collector of moments that ask to be kept.",
      },
      portraitAlt: "A relaxed portrait in a sunlit room",
      portraitCaption: "Usually behind the camera",
      story: {
        eyebrow: "Hello, I'm your photographer",
        titleFirst: "I believe the good stuff happens",
        titleSecond: "in between.",
        paragraphs: [
          "The deep breath before the ceremony. The way the afternoon light lands on your kitchen table. The laugh that arrives once you forget there's a camera in the room.",
          "That's where I like to be: close enough to notice, far enough away for things to unfold. My work is guided by feeling, a little curiosity and the belief that real life is already beautiful.",
        ],
        action: { label: "Tell me your story", href: "/contact" },
      },
      valuesEyebrow: "A few things I bring along",
      values: ["Patience", "Curiosity", "Good film", "An open mind"],
    },
    services: {
      metadata: {
        title: "Sessions & services",
        description: "Photography for portraits, weddings and thoughtful brands.",
      },
      intro: {
        eyebrow: "Ways we can work together",
        titleFirst: "Good stories",
        titleSecond: "start here.",
        body: "Every session starts with a conversation, a little intention and plenty of room to be yourself.",
        aside: "PORTRAITS · WEDDINGS · BRAND STORIES",
      },
      items: [
        { number: "01", title: "Portraits", detail: "For the people becoming more themselves.", imageId: "servicePortraits", actionLabel: "Ask about portraits", href: "/contact" },
        { number: "02", title: "Weddings", detail: "A true-to-you record of the whole lovely day.", imageId: "serviceWeddings", actionLabel: "Ask about weddings", href: "/contact" },
        { number: "03", title: "Stories for brands", detail: "Images with a point of view and a pulse.", imageId: "serviceBrands", actionLabel: "Ask about brand stories", href: "/contact" },
        { number: "04", title: "Gatherings", detail: "The little moments that make a day yours.", imageId: "serviceGatherings", actionLabel: "Ask about gatherings", href: "/contact" },
        { number: "05", title: "Objects & places", detail: "Considered images for things made with care.", imageId: "serviceObjects", actionLabel: "Ask about objects and places", href: "/contact" },
        { number: "06", title: "Life on the move", detail: "Travel and lifestyle stories, near or far.", imageId: "serviceTravel", actionLabel: "Ask about travel stories", href: "/contact" },
      ],
      note: {
        eyebrow: "No two stories are alike",
        body: "Tell me a little about yours and I'll put together a thoughtful, no-pressure proposal.",
        action: { label: "Start a conversation", href: "/contact" },
      },
    },
    journal: {
      metadata: {
        title: "Journal",
        description: "Notes from the road, recent sessions and little things worth remembering.",
      },
      intro: {
        eyebrow: "Field notes & passing thoughts",
        titleFirst: "A life in",
        titleSecond: "little frames.",
        body: "Stories from the places I go, the people I meet and the moments in between.",
        aside: "THE JOURNAL · FIELD NOTES",
      },
      principles: [
        {
          id: "journalSummer",
          title: "Summer in Provence",
          imagePath: "",
          fallbackImageId: "journalSummer",
        },
        {
          id: "journalUnexpected",
          title: "Room for the unexpected",
          imagePath: "",
          fallbackImageId: "journalUnexpected",
        },
        {
          id: "journalOwn",
          title: "Photographs that feel like your own",
          imagePath: "",
          fallbackImageId: "journalOwn",
        },
      ],
      stories: [
        {
          date: "02.06.25",
          category: "On the road",
          title: "A slower kind of summer in Provence",
          slug: "slower-summer-provence",
          body: "We left before the day became warm, taking the long road through villages still waking up. The markets were setting out peaches and apricots; shutters opened one by one in the pale morning light.\n\nThere was no itinerary to keep and nowhere we needed to be. We stopped when a lane looked inviting, ate lunch in the shade, and let the afternoon stretch as far as it wanted to. These are the days I keep coming back to: unhurried, sun-warmed, and full of small things.",
          imagePath: "",
          principleId: "journalSummer",
          action: { label: "Read the story", href: "/portfolio" },
        },
        {
          date: "18.04.25",
          category: "Behind the frame",
          title: "What happens when we leave room for the unexpected",
          slug: "room-for-the-unexpected",
          body: "The photographs I remember most rarely happen on cue. They arrive in the pause after a plan changes: a laugh from the next room, a sudden patch of window light, the walk we take because the first location feels too busy.\n\nLeaving space is part of the work. It lets people settle into themselves and gives a day room to become its own story. The camera can wait. The good things usually find us.",
          imagePath: "",
          principleId: "journalUnexpected",
          action: { label: "Read the story", href: "/portfolio" },
        },
        {
          date: "09.02.25",
          category: "A few thoughts",
          title: "Making photographs that feel like your own",
          slug: "photographs-that-feel-like-your-own",
          body: "The photographs that feel most like us are rarely the ones where everything is perfectly arranged. They are the familiar gestures, the crooked smile, the way someone reaches for your hand without thinking.\n\nI want a photograph to feel less like a pose and more like a place you can return to. A record of how it felt to be there, with all the ordinary details that turn out not to be ordinary at all.",
          imagePath: "",
          principleId: "journalOwn",
          action: { label: "Read the story", href: "/portfolio" },
        },
      ],
    },
    portfolio: {
      metadata: {
        title: "Portfolio",
        description: "Portraits, fashion stories, weddings and places remembered in light.",
      },
      intro: {
        eyebrow: "A collection of moments",
        titleFirst: "Stories in",
        titleSecond: "soft focus.",
        body: "Photographs with room to breathe, made with the people who let me see a little closer.",
        countLabel: "FRAMES · AND COUNTING",
      },
      filterAriaLabel: "Filter portfolio by category",
      viewImageLabel: "View {alt} from {title}",
      categoryLabels: {
        "All work": "All work",
        Portrait: "Portrait",
        Fashion: "Fashion",
        Wedding: "Wedding",
        Event: "Event",
        Commercial: "Commercial",
        Product: "Product",
        Lifestyle: "Lifestyle",
        "Travel & landscape": "Travel & landscape",
      },
      photoCountLabel: "photographs",
      viewStoryLabel: "View story",
      empty: {
        eyebrow: "A note from the studio",
        allTitle: "The gallery is taking shape.",
        categoryTitle: "This collection is growing.",
        allBody: "New photographs are being gathered here. Let's start planning the one you want to tell.",
        categoryBody: "There aren't any photographs in this collection just yet. Explore all work or start a conversation.",
        startAction: { label: "Start a conversation", href: "/contact" },
        allAction: "View all work",
      },
    },
    project: {
      backAction: { label: "Back to the portfolio", href: "/portfolio" },
      previewNotice: "Admin preview · this gallery is not public",
      relatedEyebrow: "Stay a little longer",
      relatedTitle: "More stories",
      allAction: { label: "All work", href: "/portfolio" },
      notFoundTitle: "Project not found",
    },
    contact: {
      metadata: {
        title: "Contact",
        description: "Start a conversation about portraits, weddings and brand photography.",
      },
      intro: {
        eyebrow: "The first hello",
        titleFirst: "Tell me what",
        titleSecond: "you're",
        titleEmphasis: "imagining.",
        body: "Big plans, half-formed ideas, a date you've been dreaming about — I'd love to hear.",
        aside: "USUALLY REPLIES WITHIN TWO WORKING DAYS",
      },
      details: {
        eyebrow: "A note, a call, a coffee",
        title: "Start anywhere.",
        body: "Share a few details below and I'll be in touch to hear more. No pressure, just a conversation.",
      },
      form: {
        nameLabel: "Your name *",
        emailLabel: "Email address *",
        serviceLabel: "What are you dreaming up? *",
        servicePlaceholder: "Choose a session",
        serviceOptions: [
          { value: "Portraits", label: "Portraits" },
          { value: "Fashion & editorial", label: "Fashion & editorial" },
          { value: "Wedding", label: "Wedding" },
          { value: "Events", label: "Events" },
          { value: "Commercial & product", label: "Commercial & product" },
          { value: "Lifestyle & travel", label: "Lifestyle & travel" },
          { value: "Something else", label: "Something else" },
        ],
        dateLabel: "When are you thinking?",
        messageLabel: "A little about it *",
        messagePlaceholder: "The people, the place, the feeling…",
        honeypotLabel: "Leave this field empty",
        submitLabel: "Send your note",
        pendingLabel: "Sending your note…",
        successMessage: "Thank you — your note is on its way.",
        validationError: "Please check the details and try again.",
        setupError: "The enquiry form is not configured yet. Please email the studio directly.",
        deliveryError: "Your message could not be sent just now. Please email the studio directly.",
      },
    },
    privacy: {
      metadata: {
        title: "Privacy",
        description: "How the studio handles enquiry and gallery information.",
      },
      eyebrow: "The practical details",
      titleFirst: "Your privacy",
      titleSecond: "matters.",
      updatedLabel: "Last updated:",
      updatedDate: "December 2026",
      sections: [
        {
          title: "Information you share",
          body: "When you send an enquiry, the information you provide is used only to respond to you and discuss your photography project. Do not send sensitive personal information through this site.",
        },
        {
          title: "Photographs and private galleries",
          body: "Client photographs are shared only with the people authorized for that gallery. Gallery access links should be treated as private. Please contact the studio if you need access removed or have a concern about an image.",
        },
      ],
      contactTitle: "Contact",
      contactBody: "For privacy questions, write to",
    },
  },
  visibility: defaultVisibility,
  viewer: {
    title: "Photograph viewer",
    countAnnouncement: "Photograph {current} of {count}",
    openImageLabel: "View {alt}",
    closeLabel: "Close photograph viewer",
    photographLabel: "Photograph",
    previousLabel: "Previous photograph",
    nextLabel: "Next photograph",
    zoomInLabel: "Zoom in",
    zoomOutLabel: "Zoom out",
    fullscreenLabel: "Enter fullscreen",
    exitFullscreenLabel: "Exit fullscreen",
    fullscreenUnavailable: "Fullscreen is unavailable in this browser.",
    fullscreenError: "Fullscreen could not be changed. Check your browser permissions.",
  },
});

