import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Sessions & services",
  description: "Photography for portraits, weddings and thoughtful brands.",
};

const services = [
  {
    number: "01",
    title: "Portraits",
    detail: "For the people becoming more themselves.",
    image: "photo-1524504388940-b1c1722653e1",
  },
  {
    number: "02",
    title: "Weddings",
    detail: "A true-to-you record of the whole lovely day.",
    image: "photo-1519741497674-611481863552",
  },
  {
    number: "03",
    title: "Stories for brands",
    detail: "Images with a point of view and a pulse.",
    image: "photo-1539109136881-3be0616acf4b",
  },
  {
    number: "04",
    title: "Gatherings",
    detail: "The little moments that make a day yours.",
    image: "photo-1511285560929-80b456fea0bc",
  },
  {
    number: "05",
    title: "Objects & places",
    detail: "Considered images for things made with care.",
    image: "photo-1500530855697-b586d89ba3ee",
  },
  {
    number: "06",
    title: "Life on the move",
    detail: "Travel and lifestyle stories, near or far.",
    image: "photo-1473116763249-2faaef81ccda",
  },
];

export default function ServicesPage() {
  return (
    <main className="page-main services-page" id="main-content">
      <section className="page-intro">
        <p className="eyebrow">Ways we can work together</p>
        <h1>Good stories<br /><em>start here.</em></h1>
        <div className="page-intro-foot">
          <p>Every session starts with a conversation, a little intention and plenty of room to be yourself.</p>
          <span>PORTRAITS · WEDDINGS · BRAND STORIES</span>
        </div>
      </section>
      <section className="service-list">
        {services.map((service) => (
          <article className="service-row" key={service.number}>
            <span className="service-number">{service.number}</span>
            <div className="service-row-image">
              <Image
                alt=""
                fill
                sizes="(max-width: 700px) 35vw, 24vw"
                src={`https://images.unsplash.com/${service.image}?auto=format&fit=crop&w=900&q=82`}
              />
            </div>
            <div className="service-row-title">
              <h2>{service.title}</h2>
              <p>{service.detail}</p>
            </div>
            <Link className="service-arrow" href="/contact" aria-label={`Ask about ${service.title}`}>
              <ArrowUpRight size={20} />
            </Link>
          </article>
        ))}
      </section>
      <div className="services-note">
        <p className="eyebrow">No two stories are alike</p>
        <p>Tell me a little about yours and I&apos;ll put together a thoughtful, no-pressure proposal.</p>
        <Link className="outline-link" href="/contact">Start a conversation <ArrowUpRight size={15} /></Link>
      </div>
    </main>
  );
}
