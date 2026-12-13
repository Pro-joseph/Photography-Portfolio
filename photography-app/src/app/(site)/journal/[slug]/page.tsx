import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { JournalImage } from "@/components/journal-image";
import { SiteLink } from "@/components/site-link";
import { getSiteAppearance } from "@/lib/site-appearance";
import { getJournalStorySlug } from "@/lib/site-content";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound } from "next/navigation";

type JournalStoryPageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

async function findStory(slug: string) {
  const content = await getSiteContent();
  const stories = content.pages.journal.stories;
  const index = stories.findIndex((_, storyIndex) => getJournalStorySlug(stories, storyIndex) === slug);
  return index < 0 ? null : { content, index, story: stories[index] };
}

export async function generateMetadata({ params }: JournalStoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await findStory(slug);
  if (
    !result
    || !result.content.visibility.pages.journal
    || !result.content.visibility.sections.journal.stories
  ) {
    return { title: "Story not found" };
  }
  return {
    title: result.story.title,
    description: result.story.body.slice(0, 160),
  };
}

export default async function JournalStoryPage({ params }: JournalStoryPageProps) {
  const { slug } = await params;
  const [result, appearance] = await Promise.all([findStory(slug), getSiteAppearance()]);
  if (
    !result
    || !result.content.visibility.pages.journal
    || !result.content.visibility.sections.journal.stories
  ) {
    notFound();
  }

  const { story } = result;
  const paragraphs = story.body.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);

  return (
    <main className="page-main journal-story-page" id="main-content">
      <div className="journal-story-back">
        <SiteLink className="text-link" href={`/journal?principle=${story.imageId}`}>
          <ArrowLeft aria-hidden="true" size={15} /> {story.category}
        </SiteLink>
      </div>
      <header className="journal-story-header">
        <p className="eyebrow">{story.category} · {story.date}</p>
        <h1>{story.title}</h1>
      </header>
      <div className="journal-story-image">
        <JournalImage
          sizes="(max-width: 760px) 100vw, 82vw"
          src={appearance.images[story.imageId]}
        />
      </div>
      <article className="journal-story-body">
        {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </article>
    </main>
  );
}
