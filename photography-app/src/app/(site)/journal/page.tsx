import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Journal",
  description: "Notes from the road, recent sessions and little things worth remembering.",
};

const stories = [
  {
    date: "02.06.25",
    category: "On the road",
    title: "A slower kind of summer in Provence",
    image: "photo-1533104816931-20fa691ff6ca",
  },
  {
    date: "18.04.25",
    category: "Behind the frame",
    title: "What happens when we leave room for the unexpected",
    image: "photo-1517841905240-472988babdf9",
  },
  {
    date: "09.02.25",
    category: "A few thoughts",
    title: "Making photographs that feel like your own",
    image: "photo-1500530855697-b586d89ba3ee",
  },
];

export default function JournalPage() {
  return (
    <main className="page-main journal-page" id="main-content">
      <section className="page-intro">
        <p className="eyebrow">Field notes & passing thoughts</p>
        <h1>A life in<br /><em>little frames.</em></h1>
        <div className="page-intro-foot">
          <p>Stories from the places I go, the people I meet and the moments in between.</p>
          <span>THE JOURNAL · FIELD NOTES</span>
        </div>
      </section>
      <section className="journal-list">
        {stories.map((story, index) => (
          <article className={`journal-card${index === 0 ? " journal-featured" : ""}`} key={story.title}>
            <div className="journal-image">
              <Image
                alt=""
                fill
                sizes={index === 0 ? "(max-width: 760px) 100vw, 60vw" : "(max-width: 760px) 100vw, 30vw"}
                src={`https://images.unsplash.com/${story.image}?auto=format&fit=crop&w=1300&q=85`}
              />
            </div>
            <div className="journal-card-copy">
              <p className="eyebrow">{story.category} · {story.date}</p>
              <h2>{story.title}</h2>
              <Link className="text-link" href="/portfolio">
                Read the story <ArrowUpRight size={15} />
              </Link>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
