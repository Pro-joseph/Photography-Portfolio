import type { Metadata } from "next";
import { getJournalStorySlug } from "@/lib/site-content";
import { getSiteContent } from "@/lib/site-content-data";
import { notFound, redirect } from "next/navigation";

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
    title: result.story.title ?? "Journal photograph",
    description: result.story.body?.slice(0, 160) ?? "A photograph from the journal.",
  };
}

export default async function JournalStoryPage({ params }: JournalStoryPageProps) {
  const { slug } = await params;
  const result = await findStory(slug);
  if (
    !result
    || !result.content.visibility.pages.journal
    || !result.content.visibility.sections.journal.stories
  ) {
    notFound();
  }

  redirect(`/journal?principle=${result.story.principleId}`);
}
