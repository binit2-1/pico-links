import Link from "next/link";
import { cn } from "@/lib/utils";
import { SITE_NAME } from "@/lib/site";

// Plain <img>: the site is a static export, so there's no image optimizer to route through.
export const Logo = ({ size = 24, className }: { size?: number; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    src="/logo.png"
    srcSet="/logo.png 1x, /logo@2x.png 2x"
    width={size}
    height={size}
    alt=""
    aria-hidden
    draggable={false}
    className={cn("shrink-0 select-none", className)}
  />
);

type WordmarkProps = {
  size?: "sm" | "md";
  iconOnly?: boolean;
  href?: string;
  className?: string;
};

const SIZES = {
  sm: { icon: 22, text: "text-[17px]" },
  md: { icon: 26, text: "text-xl" },
};

export const Wordmark = ({ size = "md", iconOnly = false, href = "/", className }: WordmarkProps) => {
  const s = SIZES[size];
  return (
    <Link
      href={href}
      aria-label={`${SITE_NAME} home`}
      className={cn(
        "flex items-center gap-1.5 rounded-md text-neutral-950 outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <Logo size={s.icon} />
      {!iconOnly && (
        <span className={cn("font-medium tracking-[-0.02em]", s.text)}>{SITE_NAME}</span>
      )}
    </Link>
  );
};

export default Logo;
