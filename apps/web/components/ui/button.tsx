import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";

const SIZES = {
  default: { root: "[--depth:6px]", face: "h-10 px-5 font-display text-sm tracking-wide uppercase" },
  icon: { root: "[--depth:4px]", face: "size-8" },
};

type ButtonProps = ComponentProps<"button"> & {
  tone?: string;
  size?: keyof typeof SIZES;
};

const Button = ({ tone = "#BBD0FF", size = "default", type = "button", className, style, children, ...props }: ButtonProps) => (
  <button
    type={type}
    className={cn(
      "group relative inline-flex shrink-0 cursor-pointer pb-(--depth) outline-offset-2 focus-visible:outline-2 focus-visible:outline-neutral-900 disabled:cursor-wait",
      SIZES[size].root,
      className,
    )}
    style={{ "--tone": tone, ...style } as CSSProperties}
    {...props}
  >
    <span
      aria-hidden
      className="absolute inset-x-0 top-(--depth) bottom-0 bg-[color-mix(in_srgb,var(--tone),black_16%)]"
    />
    <span
      className={cn(
        "relative flex items-center justify-center gap-2 bg-(--tone) text-neutral-900 transition-[translate] duration-75 group-active:translate-y-(--depth) group-disabled:translate-y-(--depth)",
        SIZES[size].face,
      )}
    >
      {children}
    </span>
  </button>
);

export default Button;
