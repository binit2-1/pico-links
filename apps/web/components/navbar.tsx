import Link from "next/link";
import { GithubLogo } from "@phosphor-icons/react/dist/ssr";
import Button from "@/components/ui/button";
import Logo from "@/components/logo";

const Navbar = () => (
  <header className="flex h-16 items-center justify-between border-b border-neutral-900/15 px-4 sm:px-6">
    <Link href="/" className="flex items-center gap-2 outline-offset-4 focus-visible:outline-2 focus-visible:outline-neutral-900">
      <Logo className="h-8 w-auto" />
      <span className="font-display text-xl tracking-wide text-neutral-900">puny url</span>
    </Link>
    <nav className="flex items-center gap-3">
      <Button
        href="https://github.com/binit2-1/puny-url"
        target="_blank"
        rel="noreferrer"
        size="icon"
        tone="#B9EBD8"
        aria-label="View on GitHub"
      >
        <GithubLogo weight="fill" className="size-5" />
      </Button>
      <Button href="/login" tone="#FFDCC2">Login</Button>
    </nav>
  </header>
);

export default Navbar;
