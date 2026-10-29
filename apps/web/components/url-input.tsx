import * as React from "react";
import { HighlightButton } from "@/components/buttons/highlight-button";
import { cn } from "@/lib/utils";

// Light-page well: a soft hairline outline, a darker top that fades lighter toward the
// bottom, and a gentle inset shadow so the field reads as pressed into the page.
const INPUT_SURFACE =
  "border-transparent bg-linear-to-b from-[#ececec] to-[#f4f4f4] text-neutral-900 placeholder:text-neutral-400 " +
  "shadow-[0_0_0_1px_rgb(0_0_0/0.1),inset_0_2px_4px_rgb(0_0_0/0.12),inset_0_0_0_1px_rgb(0_0_0/0.04),0_1px_0_rgb(255_255_255/0.9)] " +
  "hover:from-[#e8e8e8] hover:to-[#f1f1f1] " +
  "focus:from-[#e6e6e6] focus:to-[#f0f0f0] focus:shadow-[0_0_0_1px_rgb(0_0_0/0.14),inset_0_2px_5px_rgb(0_0_0/0.16),inset_0_0_0_1px_rgb(0_0_0/0.05),0_1px_0_rgb(255_255_255/0.9)]";

const UrlInput = ({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) => {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <form className="flex flex-row items-center gap-2">
        <input
          type="text"
          placeholder="Enter URL"
          className={cn(
            "h-12 w-md rounded-[10px] border px-4 text-sm font-medium caret-blue-500 outline-none",
            "transition-[background-color,box-shadow,color] duration-300 ease-[cubic-bezier(0.34,1.35,0.64,1)]",
            "disabled:pointer-events-none disabled:opacity-50",
            INPUT_SURFACE,
            className,
          )}
          {...props}
        />
        <HighlightButton
          variant="default"
          highlightColor="rgb(255 255 255 / 0.95)"
          borderColor="rgb(255 255 255 / 1)"
        >
          Shorten
        </HighlightButton>
      </form>
    </div>
  );
};

export default UrlInput;
