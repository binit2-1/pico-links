import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  primary: "btn-brand",
  secondary: "bg-kumo-base text-kumo-default ring ring-kumo-line hover:bg-kumo-tint",
  ghost: "text-kumo-subtle hover:bg-kumo-tint hover:text-kumo-default",
  danger: "bg-kumo-base text-kumo-danger ring ring-kumo-line hover:ring-kumo-danger/30",
};

const SIZES = {
  sm: "h-8 gap-1.5 px-3 text-[13px]",
  default: "h-10 gap-2 px-4 text-sm",
  icon: "size-9",
  "icon-sm": "size-8",
};

export type ButtonVariant = keyof typeof VARIANTS;

type BaseProps = {
  variant?: ButtonVariant;
  size?: keyof typeof SIZES;
};

type ButtonProps = BaseProps & (({ href?: undefined } & ComponentProps<"button">) | ({ href: string } & ComponentProps<"a">));

export const buttonClass = (variant: ButtonVariant = "primary", size: keyof typeof SIZES = "default", className?: string) =>
  cn(
    "relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-medium whitespace-nowrap outline-none transition-colors duration-150",
    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:shrink-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );

const Button = ({ variant = "primary", size = "default", className, children, ...props }: ButtonProps) => {
  const classes = buttonClass(variant, size, className);

  if (props.href !== undefined) {
    return (
      <a className={classes} {...(props as ComponentProps<"a">)}>
        {children}
      </a>
    );
  }

  const { type = "button", ...rest } = props as ComponentProps<"button">;
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
};

export default Button;
