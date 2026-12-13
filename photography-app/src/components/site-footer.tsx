import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { site } from "@/lib/site";

export function SiteFooter({ siteName }: { siteName: string }) {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div>
          <p className="eyebrow">Have something in mind?</p>
          <Link className="footer-invite" href="/contact">
            Let&apos;s make it <span>meaningful.</span>
            <ArrowUpRight aria-hidden="true" size={27} strokeWidth={1.2} />
          </Link>
        </div>
        <a className="footer-email" href={`mailto:${site.email}`}>
          {site.email}
        </a>
      </div>
      <div className="footer-bottom">
        <Link className="footer-mark" href="/" aria-label={`${siteName} home`}>
          {siteName}<span>®</span>
        </Link>
        <p>Photographs made with feeling. {new Date().getFullYear()}</p>
        <div className="footer-links">
          <Link href="/privacy">Privacy</Link>
          <a href={site.socialUrl} target="_blank" rel="noreferrer">
            Instagram ↗
          </a>
          <Link href="/admin/login">Studio login</Link>
        </div>
      </div>
    </footer>
  );
}
