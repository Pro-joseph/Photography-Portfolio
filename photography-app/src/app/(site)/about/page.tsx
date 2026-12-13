import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { cropPositionStyle } from "@/lib/image-crop";
import { getSiteAppearance } from "@/lib/site-appearance";

export const metadata: Metadata = {
  title: "About",
  description: "Meet the photographer behind the studio and learn how it works.",
};

export default async function AboutPage() {
  const appearance = await getSiteAppearance();

  return (
    <main className="page-main" id="main-content">
      <section className="page-intro">
        <p className="eyebrow">The person behind the lens</p>
        <h1>Curious by<br /><em>nature.</em></h1>
        <div className="page-intro-foot">
          <p>A photographer, people-watcher and collector of moments that ask to be kept.</p>
          <span>BASED ANYWHERE THE LIGHT IS GOOD</span>
        </div>
      </section>
      <section className="about-story">
        <div className="about-portrait">
          <Image
            alt="A relaxed portrait in a sunlit room"
            fill
            sizes="(max-width: 760px) 100vw, 45vw"
            src={appearance.images.aboutPortrait}
            style={{ objectPosition: cropPositionStyle(appearance.imageCrops.aboutPortrait) }}
          />
          <span>Usually behind the camera</span>
        </div>
        <div className="about-copy">
          <p className="eyebrow">Hello, I&apos;m your photographer</p>
          <h2>I believe the good stuff happens <em>in between.</em></h2>
          <p>
            The deep breath before the ceremony. The way the afternoon light lands on your kitchen
            table. The laugh that arrives once you forget there&apos;s a camera in the room.
          </p>
          <p>
            That&apos;s where I like to be: close enough to notice, far enough away for things to
            unfold. My work is guided by feeling, a little curiosity and the belief that real life
            is already beautiful.
          </p>
          <Link className="text-link" href="/contact">
            Tell me your story <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        </div>
      </section>
      <section className="about-note">
        <p className="eyebrow">A few things I bring along</p>
        <div className="about-values">
          <p>Patience <span>01</span></p>
          <p>Curiosity <span>02</span></p>
          <p>Good film <span>03</span></p>
          <p>An open mind <span>04</span></p>
        </div>
      </section>
    </main>
  );
}
