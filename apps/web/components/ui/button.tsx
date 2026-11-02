import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";

const SIZES = {
  default: "h-10 px-5 font-display text-sm tracking-wide uppercase",
  icon: "size-10",
};

type BaseProps = {
  tone?: string;
  size?: keyof typeof SIZES;
};

type ButtonProps = BaseProps & (({ href?: undefined } & ComponentProps<"button">) | ({ href: string } & ComponentProps<"a">));

const Button = ({ tone = "#BBD0FF", size = "default", className, style, children, ...props }: ButtonProps) => {
  const rootClass = cn(
    "group relative inline-flex shrink-0 cursor-pointer pb-1.5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-neutral-900 disabled:cursor-wait",
    className,
  );
  const rootStyle = { "--depth": "6px", "--tone": tone, ...style } as CSSProperties;
  const content = (
    <>
      <span
        aria-hidden
        className="absolute inset-x-0 top-(--depth) bottom-0 bg-[color-mix(in_srgb,var(--tone),black_16%)]"
      />
      <span
        className={cn(
          "relative flex flex-1 items-center justify-center gap-2 bg-(--tone) text-neutral-900 transition-[translate] duration-75 group-active:translate-y-(--depth) group-disabled:translate-y-(--depth)",
          SIZES[size],
        )}
      >
        {children}
      </span>
    </>
  );

  if (props.href !== undefined) {
    return (
      <a className={rootClass} style={rootStyle} {...(props as ComponentProps<"a">)}>
        {content}
      </a>
    );
  }

  const { type = "button", ...rest } = props as ComponentProps<"button">;
  return (
    <button type={type} className={rootClass} style={rootStyle} {...rest}>
      {content}
    </button>
  );
};

export default Button;
