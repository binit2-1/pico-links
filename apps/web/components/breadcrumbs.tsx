"use client"

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  generate: "Links",
};

const toLabel = (segment: string) =>
  LABELS[segment] ?? decodeURIComponent(segment).replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

// Only mounted after the client-side auth check, so reading window.location here can't cause a hydration mismatch.
const Breadcrumbs = () => {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  const crumbs = segments.map((segment, i) => ({
    href: "/" + segments.slice(0, i + 1).join("/"),
    label: toLabel(segment),
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ href: "/", label: "Home" }, ...crumbs].map(({ href, label }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: label,
      item: window.location.origin + href,
    })),
  };

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 overflow-x-auto text-[13px] whitespace-nowrap">
        {crumbs.map(({ href, label }, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={href}>
              {i > 0 && (
                <li aria-hidden role="presentation" className="text-kumo-inactive">
                  /
                </li>
              )}
              <li>
                {last ? (
                  <span aria-current="page" className="font-medium text-kumo-default">
                    {label}
                  </span>
                ) : (
                  <Link
                    href={href}
                    className="rounded-sm text-kumo-subtle outline-none transition-colors hover:text-kumo-default focus-visible:ring-2 focus-visible:ring-ring"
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
