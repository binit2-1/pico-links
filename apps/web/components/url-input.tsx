"use client"

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, LoaderCircle, X } from "lucide-react";
import { ArrowRightIcon, ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr";
import type { ShortenLinkResponse } from "@/types/links";
import { linksService } from "@/services/links.service";
import { isValidUrl } from "@/lib/url-validation";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STATUS_RESET_MS = 2000;
const MAX_LINKS = 5;

type Status = "idle" | "loading" | "error" | "success";

const eyebrow = "text-[10px] tracking-[0.2em] text-neutral-500 uppercase";
const iconButton =
  "flex size-8 cursor-pointer items-center justify-center rounded-md text-neutral-500 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-ring";

const UrlInput = () => {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [links, setLinks] = useState<ShortenLinkResponse[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "success") return;
    const timer = setTimeout(() => setStatus("idle"), STATUS_RESET_MS);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    const savedLinks = localStorage.getItem("links");
    if (!savedLinks) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount
      setLinks(JSON.parse(savedLinks));
    } catch (error) {
      console.error("Corrupted local storage found, resetting links storage.", error);
      localStorage.removeItem("links");
      setLinks([]);
    }
  }, []);

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!isValidUrl(url)) {
      setError("Enter a valid URL, e.g. https://example.com");
      setStatus("error");
      return;
    }

    setStatus("loading");
    setError("");

    try {
      const link = await linksService.shortenLink({ original_url: url });
      const updatedLinks = [link, ...links].slice(0, MAX_LINKS);
      setLinks(updatedLinks);
      localStorage.setItem("links", JSON.stringify(updatedLinks));
      setUrl("");
      setStatus("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create link");
      setStatus("error");
    }
  };

  const copyLink = async ({ code, short_url }: ShortenLinkResponse) => {
    await navigator.clipboard.writeText(short_url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((current) => (current === code ? null : current)), STATUS_RESET_MS);
  };

  const clearLinks = () => {
    try {
      localStorage.removeItem("links");
    } catch {
      // storage may be blocked; clearing the in-memory list is still what the user asked for
    }
    setLinks([]);
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} noValidate>
        <div className="relative">
          <input
            id="url"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste a long URL"
            aria-label="URL to shorten"
            aria-invalid={status === "error"}
            aria-describedby="url-error"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (status === "error") setStatus("idle");
            }}
            className={cn(
              "h-14 w-full border-b bg-transparent pr-24 text-lg text-white caret-white outline-none transition-colors duration-300 placeholder:text-neutral-600",
              status === "error" ? "border-red-400" : "border-neutral-700 hover:border-neutral-500 focus:border-white",
            )}
          />
          <div className="absolute top-1/2 right-0 flex -translate-y-1/2 items-center gap-1">
            {status === "loading" ? (
              <LoaderCircle aria-label="Shortening" className="mr-2 size-4 animate-spin text-neutral-400" />
            ) : status === "success" ? (
              <Check aria-label="Shortened" className="mr-2 size-4 text-emerald-400" />
            ) : (
              <>
                {url && (
                  <button type="button" aria-label="Clear input" onClick={() => setUrl("")} className={iconButton}>
                    <X aria-hidden className="size-3.5" />
                  </button>
                )}
                <button type="submit" aria-label="Shorten" className={buttonClass("primary", "icon-sm", "rounded-full")}>
                  <ArrowRightIcon aria-hidden weight="bold" className="size-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </form>
      <p id="url-error" role="status" className="mt-3 min-h-4 text-xs text-red-400">
        {status === "error" && error}
      </p>

      <div
        className="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
        style={{ gridTemplateRows: links.length > 0 ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          <div className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <span className={eyebrow}>Recent</span>
              <button
                type="button"
                onClick={clearLinks}
                className="flex cursor-pointer items-center gap-1 rounded-sm text-[10px] tracking-widest text-neutral-500 uppercase outline-none transition-colors hover:text-neutral-300 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden className="size-2.5" />
                Clear
              </button>
            </div>
            <ul className="flex flex-col">
              {links.map((link) => (
                <li key={link.code} className="group flex items-center justify-between gap-3 animate-in fade-in">
                  <a
                    href={link.short_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-w-0 items-center gap-1.5 py-1.5 text-sm text-neutral-200 transition-colors hover:text-white"
                  >
                    <ArrowUpRightIcon aria-hidden className="size-3.5 shrink-0 text-neutral-500" />
                    <span className="truncate">{link.short_url.replace(/^https?:\/\//, "")}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => copyLink(link)}
                    aria-label={`Copy ${link.short_url}`}
                    className={iconButton}
                  >
                    {copiedCode === link.code ? (
                      <Check aria-hidden className="size-3.5 text-emerald-400" />
                    ) : (
                      <Copy aria-hidden className="size-3.5" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <Link
              href="/dashboard/generate"
              className="mt-4 inline-flex items-center gap-1 rounded-sm text-xs text-neutral-500 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-ring"
            >
              See all in dashboard
              <ArrowRight aria-hidden className="size-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UrlInput;
