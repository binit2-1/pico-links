import { Logo } from "@/components/logo";

const Loader = () => (
  <div role="status" aria-label="Loading" className="flex flex-col items-center gap-5">
    <Logo size={40} className="animate-pulse" />
    <div className="h-0.5 w-24 overflow-hidden rounded-full bg-kumo-tint">
      <div className="h-full w-1/3 animate-[loader_1.1s_ease-in-out_infinite] rounded-full bg-kumo-contrast" />
    </div>
  </div>
);

export default Loader;
