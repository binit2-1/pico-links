import type { ReactNode } from "react";

// Duotone page title: the page name in ink, the context in gray.
const PageHeader = ({ title, muted, children }: { title: string; muted?: ReactNode; children?: ReactNode }) => (
  <header className="mb-10 flex flex-wrap items-end justify-between gap-4">
    <h1 className="text-2xl font-medium tracking-[-0.025em] text-kumo-default sm:text-[28px]">
      {title}
      {muted && <span className="text-kumo-inactive"> {muted}</span>}
    </h1>
    {children}
  </header>
);

export const cardClass = "rounded-xl bg-kumo-base ring ring-kumo-line";

export default PageHeader;
