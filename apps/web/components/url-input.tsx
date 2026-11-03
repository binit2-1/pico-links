"use client"

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, Check, Copy, LoaderCircle, X } from "lucide-react";
import type { ShortenLinkResponse } from "@/types/links";
import { linksService } from "@/services/links.service";
import { isValidUrl } from "@/lib/url-validation";
import Button from "@/components/ui/button";

const IDLE_PASTELS = ["#FFD6FF", "#E7C6FF", "#C8B6FF", "#B8C0FF", "#BBD0FF"];
const LINK_SHADES = ["#FFD6FF", "#C8B6FF", "#BBD0FF", "#B9EBD8", "#FFDCC2"];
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
  const [links, setLinks] = useState<ShortenLinkResponse[]>([]);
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

  const copyLink = async ({ code, short_url }: ShortenLinkResponse) => {
    await navigator.clipboard.writeText(short_url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((current) => (current === code ? null : current)), STATUS_RESET_MS);
  };

  const clearLinks = async() => {
    try{
      localStorage.removeItem("links");
      setLinks([]);
    } catch(err) {
      setError(err instanceof Error ? err.message : "Failed to delete links");
      setStatus("error")
    }
  } 

  const statusColor = status === "error" || status === "success" ? STATUS_COLORS[status] : idlePastel;

  return (
    <div className="relative w-full max-w-xl" style={{ "--status": statusColor } as React.CSSProperties}>
      <form
        className="flex items-end gap-3 border-b-2 border-dashed border-(--status) pb-2 transition-colors duration-300"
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
          className="min-w-10 flex-1 bg-transparent text-xl text-neutral-900 outline-none placeholder:text-neutral-500 sm:text-2xl"
        />
        <Button type="submit" tone={statusColor} disabled={status === "loading"}>
          <span className={status === "loading" ? "invisible" : undefined}>Shorten</span>
          {status === "loading" && <LoaderCircle className="absolute size-5 animate-spin" />}
        </Button>
      </form>
      <p role="status" className="mt-2 text-sm text-red-700">
        {status === "error" && error}
      </p>

      {links.length > 0 && (
        <div className="absolute top-full mt-3 w-full pb-6">
          <div className="w-full flex flex-row justify-between">
            <p className="mb-2 text-xs tracking-widest text-neutral-600 uppercase">
              Recent
            </p>
            <p 
              className="mb-2 flex flex-row text-xs tracking-widest text-neutral-600 uppercase gap-2 cursor-pointer hover:text-neutral-900"
              onClick={clearLinks}
            >
              <span><X className="size-4"/></span>
              Clear
            </p>
          </div>
          <ul className="flex flex-col gap-2 mt-2">
            {links.map((link, index) => (
              <li
                key={link.code}
                className="flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1"
              >
                <a
                  href={link.short_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-0 items-center gap-2 text-sm text-neutral-900 hover:underline"
                >
                  <ArrowDownRight className="size-4 shrink-0 text-neutral-600" />
                  <span className="truncate">{link.short_url}</span>
                </a>
                <Button
                  size="icon"
                  tone={LINK_SHADES[index % LINK_SHADES.length]}
                  onClick={() => copyLink(link)}
                  aria-label={`Copy ${link.short_url}`}
                >
                  {copiedCode === link.code ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </li>
            ))}
          </ul>
          <Link
            href="/dashboard/generate"
            className="mt-3 inline-flex items-center gap-1 text-xs tracking-widest text-neutral-600 uppercase outline-offset-2 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-neutral-900"
          >
            See more
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      )}
    </div>
  );
};

export default UrlInput;
