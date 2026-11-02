"use client"

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  generate: "Generate",
};

const toLabel = (segment: string) =>
  LABELS[segment] ?? decodeURIComponent(segment).replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

// Only mounted after the client-side auth check, so reading window.location here can't cause a hydration mismatch.
const Breadcrumbs = () => {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  const crumbs = [
    { href: "/", label: "Home" },
    ...segments.map((segment, i) => ({
      href: "/" + segments.slice(0, i + 1).join("/"),
      label: toLabel(segment),
    })),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(({ href, label }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: label,
      item: window.location.origin + href,
    })),
  };

  return (
    <nav aria-label="Breadcrumb" className="border-b border-neutral-900/15 px-4 sm:px-6">
      <ol className="flex h-11 items-center gap-2 overflow-x-auto text-sm whitespace-nowrap">
        {crumbs.map(({ href, label }, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={href}>
              {i > 0 && (
                <li aria-hidden role="presentation" className="text-neutral-400">
                  <ChevronRight className="size-4" />
                </li>
              )}
              <li>
                {last ? (
                  <span aria-current="page" className="font-display tracking-wide text-neutral-900 uppercase">
                    {label}
                  </span>
                ) : (
                  <Link
                    href={href}
                    className="text-neutral-600 outline-offset-4 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900"
                  >
                    {label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </nav>
  );
};

export default Breadcrumbs;
