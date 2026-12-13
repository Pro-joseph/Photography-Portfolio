import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  children: ReactNode;
};

export function SiteLink({ href, children, ...props }: Props) {
  if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) {
    const opensNewTab = /^https?:\/\//i.test(href);
    return (
      <a
        href={href}
        rel={opensNewTab ? "noreferrer" : undefined}
        target={opensNewTab ? "_blank" : undefined}
        {...props}
      >
        {children}
      </a>
    );
  }
  return <Link href={href} {...props}>{children}</Link>;
}
