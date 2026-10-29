"use client"

import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowUp, Check, Copy, LoaderCircle } from "lucide-react";
import type { ShortenedLink } from "@/types/links";
import { linksService } from "@/services/links.service";
import { isValidUrl } from "@/lib/url-validation";

const IDLE_PASTELS = ["#FFBF7A", "#FDB6DC", "#A7C7E7", "#C3B1E1", "#B5EAD7"];
const STATUS_COLORS = { error: "#FF6961", success: "#8BF2B3" };
const STATUS_RESET_MS = 2000;
const MAX_LINKS = 5;

// Picked once per page load on the client; the server renders the first pastel.
const clientPastel = IDLE_PASTELS[Math.floor(Math.random() * IDLE_PASTELS.length)];
const useIdlePastel = () =>
  useSyncExternalStore(() => () => {}, () => clientPastel, () => IDLE_PASTELS[0]);

type Status = "idle" | "loading" | "error" | "success";

const UrlInput = () => {
  const idlePastel = useIdlePastel();
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [links, setLinks] = useState<ShortenedLink[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "error" && status !== "success") return;
    const timer = setTimeout(() => setStatus("idle"), STATUS_RESET_MS);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(()=> {
    const savedLinks = localStorage.getItem("links")

    if(savedLinks) {
      
      try {
        setLinks(JSON.parse(savedLinks))
      } catch (error) {
        console.error("Corrupted local storage found, resetting links storage.", error);
        localStorage.removeItem("links");
        setLinks([]);
      }
    }

  }, [])

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if(!isValidUrl(url)) {
      setError("Enter a valid URL, e.g. https://example.com")
      setStatus("error")
      return
    }

    setStatus("loading");
    setError("");

    try {
      const link = await linksService.shortenLink({ original_url: url });
      const updatedLinks = [link, ...links].slice(0, MAX_LINKS)
      setLinks(updatedLinks);
      localStorage.setItem("links", JSON.stringify(updatedLinks))
      setUrl("");
      setStatus("success");


    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create link");
      setStatus("error");
    }
  };

  const copyLink = async ({ code, short_url }: ShortenedLink) => {
    await navigator.clipboard.writeText(short_url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((current) => (current === code ? null : current)), STATUS_RESET_MS);
  };

  const statusColor = status === "error" || status === "success" ? STATUS_COLORS[status] : idlePastel;

  return (
    <div
      className="relative w-full max-w-md"
      style={{ "--status": statusColor, "--pastel": idlePastel } as React.CSSProperties}
    >
      <form
        className="flex h-12 items-center gap-2 rounded-none border-2 border-(--status) bg-white pr-1.5 pl-3 transition-colors duration-300 sm:h-14 sm:pr-2 sm:pl-4"
        onSubmit={handleSubmit}
      >
        <input
          id="url"
          type="text"
          required
          placeholder="Enter URL"
          aria-label="URL to shorten"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="min-w-10 flex-1 bg-transparent text-base text-neutral-900 outline-none placeholder:text-neutral-400"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          aria-label="Shorten"
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-none bg-(--status) text-[#FAFAFA] transition-[background-color,scale] duration-300 active:scale-95 disabled:cursor-wait"
        >
          {status === "loading" ? <LoaderCircle className="size-5 animate-spin" /> : <ArrowUp className="size-5" strokeWidth={2.5} />}
        </button>
      </form>
      <p role="status" className="mt-2 text-sm text-(--status)">
        {status === "error" && error}
      </p>

      {links.length > 0 && (
        <ul className="absolute top-full mt-3 flex w-full flex-col gap-2">
          {links.map((link) => (
            <li
              key={link.code}
              className="flex h-12 items-center justify-between gap-2 rounded-none bg-(--pastel) pr-2 pl-4 shadow-[inset_0_0_10px_rgb(255_255_255/0.6),0_0_6px_var(--pastel)] animate-in fade-in slide-in-from-top-1"
            >
              <a
                href={link.short_url}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 truncate text-sm text-neutral-900 hover:underline"
              >
                {link.short_url}
              </a>
              <button
                type="button"
                onClick={() => copyLink(link)}
                aria-label={`Copy ${link.short_url}`}
                className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-none text-neutral-900 hover:bg-white/40 active:scale-95"
              >
                {copiedCode === link.code ? <Check className="size-4" /> : <Copy className="size-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default UrlInput;
