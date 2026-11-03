"use client"

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, CornerDownRight, Link2, LoaderCircle, Search, Trash2 } from "lucide-react";
import Button from "@/components/ui/button";
import { isValidUrl } from "@/lib/url-validation";
import { cn } from "@/lib/utils";
import { authService } from "@/services/auth.service";
import { linksService } from "@/services/links.service";
import type { LinkResponse as Link, Pagination } from "@/types/links";

const COPIED_RESET_MS = 2000;
const PAGE_SIZE = 5;
const TONES = { primary: "#B9EBD8", copy: "#BBD0FF", neutral: "#F1F1F1", danger: "#FF6961" };

const errorMessage = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const panelClass = "border border-neutral-900/15 bg-white";
const eyebrowClass = "text-xs tracking-widest text-neutral-600 uppercase";

const CopyButton = ({ copied, label, onCopy, children }: { copied: boolean; label: string; onCopy: () => void; children?: React.ReactNode }) => (
  <Button
    size={children ? "default" : "icon"}
    tone={TONES.copy}
    onClick={onCopy}
    aria-label={`Copy ${label}`}
    title={copied ? "Copied" : "Copy link"}
  >
    {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
    {children && (copied ? "Copied" : children)}
  </Button>
);

const LinkWorkspace = () => {
  const [userId, setUserId] = useState<string | null>(null);
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: PAGE_SIZE, total: 0, total_pages: 1 });

  const [url, setUrl] = useState("");
  const [shortening, setShortening] = useState(false);
  const [shortenError, setShortenError] = useState("");
  const [latest, setLatest] = useState<Link | null>(null);

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadLinks = async (targetPage = page) => {
    setLoading(true);
    setLoadError("");
    try {
      const user = await authService.me();
      setUserId(user.id);
      const res = await linksService.getAllLinks(targetPage, PAGE_SIZE);
      setLinks(res.links);
      setPagination(res.pagination);
      setPage(res.pagination.page);
    } catch (err) {
      setLoadError(errorMessage(err, "Failed to load your links"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    loadLinks();
  }, []);

  const filteredLinks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return links;
    return links.filter((l) => l.short_url.toLowerCase().includes(q) || l.original_url.toLowerCase().includes(q));
  }, [links, query]);

  // Paging is server-side; search only filters the page currently loaded.
  const totalPages = Math.max(1, pagination.total_pages);
  const currentPage = pagination.page;
  const pageStart = (currentPage - 1) * pagination.limit;
  const visibleLinks = filteredLinks;

  // Only act on rows the user can see, so a search or page change can't hide what a bulk delete removes.
  const selectedVisible = visibleLinks.filter((l) => selected.has(l.code)).map((l) => l.code);
  const allSelected = visibleLinks.length > 0 && selectedVisible.length === visibleLinks.length;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isValidUrl(url)) {
      setShortenError("Enter a valid URL, e.g. https://example.com");
      return;
    }

    setShortening(true);
    setShortenError("");
    try {
      const created = await linksService.shortenLink({ original_url: url });
      const link: Link = { ...created, original_url: url, click_count: 0, created_at: new Date().toISOString() };
      setLatest(link);
      setUrl("");
      setSelected(new Set());
      await loadLinks(1);
    } catch (err) {
      setShortenError(errorMessage(err, "Failed to create link"));
    } finally {
      setShortening(false);
    }
  };

  const copyLink = async ({ code, short_url }: Link) => {
    await navigator.clipboard.writeText(short_url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((current) => (current === code ? null : current)), COPIED_RESET_MS);
  };

  const toggleOne = (code: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(code)) next.add(code);
      return next;
    });

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(visibleLinks.map((l) => l.code)));

  const goToPage = (next: number) => {
    setSelected(new Set());
    loadLinks(next);
  };

  const deleteCodes = async (codes: string[]) => {
    if (!userId || codes.length === 0) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await linksService.deleteLinks(userId, codes);
      const removed = new Set(codes);
      setSelected((prev) => new Set([...prev].filter((c) => !removed.has(c))));
      setLatest((prev) => (prev && removed.has(prev.code) ? null : prev));
      // Fall back a page if the delete emptied the current one.
      const emptied = codes.length >= links.length && currentPage > 1;
      await loadLinks(emptied ? currentPage - 1 : currentPage);
    } catch (err) {
      setDeleteError(errorMessage(err, "Failed to delete links"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <header>
        <h1 className="font-display text-3xl sm:text-4xl">Generate</h1>
        <p className="mt-1 text-neutral-600">Shorten a long URL and manage every link you&apos;ve made.</p>
      </header>

      <section aria-labelledby="new-link-heading" className={cn(panelClass, "p-4 sm:p-6")}>
        <h2 id="new-link-heading" className="font-display text-xl">New short link</h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <label htmlFor="long-url" className="sr-only">Long URL</label>
            <input
              id="long-url"
              type="text"
              required
              placeholder="https://example.com/a/very/long/url"
              value={url}
              aria-invalid={shortenError !== ""}
              aria-describedby="long-url-error"
              onChange={(e) => {
                setUrl(e.target.value);
                setShortenError("");
              }}
              className="h-10 w-full border-b-2 border-dashed border-neutral-400 bg-transparent text-lg outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-900 aria-invalid:border-red-600"
            />
            <p id="long-url-error" role="alert" className="mt-1 text-sm text-red-700 empty:hidden">{shortenError}</p>
          </div>
          <Button type="submit" tone={TONES.primary} disabled={shortening}>
            <span className={shortening ? "invisible" : undefined}>Shorten</span>
            {shortening && <LoaderCircle className="absolute size-5 animate-spin" />}
          </Button>
        </form>

        {latest && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-[#B9EBD8]/40 p-3 animate-in fade-in slide-in-from-top-1">
            <div className="max-w-full min-w-0">
              <p className={eyebrowClass}>Your short link is ready</p>
              <a href={latest.short_url} target="_blank" rel="noreferrer" className="mt-1 block truncate font-display text-lg hover:underline">
                {latest.short_url}
              </a>
            </div>
            <CopyButton copied={copiedCode === latest.code} label={latest.short_url} onCopy={() => copyLink(latest)}>
              Copy
            </CopyButton>
          </div>
        )}
      </section>

      <section aria-labelledby="your-links-heading" className={cn(panelClass, "min-w-0")}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
          <h2 id="your-links-heading" className="font-display text-xl">Your links</h2>
          <div className="flex w-full min-w-0 items-center gap-3 sm:w-auto">
            <label className="flex h-10 w-full min-w-0 items-center gap-2 border border-neutral-900/15 px-2 focus-within:border-neutral-900">
              <Search aria-hidden className="size-4 shrink-0 text-neutral-500" />
              <span className="sr-only">Search links</span>
              <input
                type="search"
                placeholder="Search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                }}
                className="w-full min-w-0 bg-transparent text-base outline-none sm:w-48 sm:text-sm"
              />
            </label>
          </div>
        </div>

        {deleteError && <p role="alert" className="px-4 pb-3 text-sm text-red-700 sm:px-6">{deleteError}</p>}

        {loading && (
          <div aria-label="Loading links" className="flex flex-col gap-3 border-t border-neutral-900/15 p-4 sm:px-6">
            {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse bg-neutral-100" />)}
          </div>
        )}

        {!loading && loadError && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-900/15 p-4 sm:px-6">
            <p role="alert" className="text-sm text-red-700">{loadError}</p>
            <Button tone={TONES.neutral} onClick={() => loadLinks()}>Retry</Button>
          </div>
        )}

        {!loading && !loadError && links.length === 0 && (
          <div className="flex flex-col items-center gap-2 border-t border-neutral-900/15 px-4 py-16 text-center">
            <Link2 aria-hidden className="size-8 text-neutral-400" />
            <p className="font-display text-lg">No links yet</p>
            <p className="text-sm text-neutral-600">Shorten your first URL above and it will appear here.</p>
          </div>
        )}

        {!loading && !loadError && links.length > 0 && (
          <>
            <div className="flex min-h-14 items-center gap-3 border-y border-neutral-900/15 bg-neutral-50 px-4 sm:px-6">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                aria-label="Select all links"
                className="size-5 shrink-0 sm:size-4 cursor-pointer accent-neutral-900"
              />
              {selectedVisible.length > 0 ? (
                <div className="flex flex-1 items-center justify-between gap-3">
                  <span className="text-sm font-medium">{selectedVisible.length} selected</span>
                  <Button tone={TONES.danger} onClick={() => deleteCodes(selectedVisible)} disabled={deleting}>
                    <Trash2 className="size-4" />
                    Delete
                  </Button>
                </div>
              ) : (
                <div className={cn(eyebrowClass, "flex flex-1 items-center gap-3")}>
                  <span className="flex-1 lg:hidden">Select all</span>
                  <span className="hidden flex-1 lg:block">Link</span>
                  <span className="hidden w-28 lg:block">Created</span>
                  <span className="hidden w-[5.5rem] lg:block" aria-hidden />
                </div>
              )}
            </div>

            {visibleLinks.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-neutral-600">No links match &ldquo;{query}&rdquo;.</p>
            ) : (
              <ul className="divide-y divide-neutral-900/10">
                {visibleLinks.map((link) => (
                  <li
                    key={link.code}
                    className={cn(
                      "flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors sm:px-6 lg:flex-nowrap",
                      selected.has(link.code) ? "bg-[#BBD0FF]/25" : "hover:bg-neutral-50",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(link.code)}
                      onChange={() => toggleOne(link.code)}
                      aria-label={`Select ${link.short_url}`}
                      className="size-5 shrink-0 sm:size-4 cursor-pointer accent-neutral-900"
                    />
                    <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-[calc(100%-1.75rem)] lg:basis-0">
                      <a
                        href={link.short_url}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate font-medium hover:underline"
                      >
                        {link.short_url}
                      </a>
                      <p className="mt-0.5 flex items-center gap-1 text-sm text-neutral-500" title={link.original_url}>
                        <CornerDownRight aria-hidden className="size-3.5 shrink-0" />
                        <span className="truncate">{link.original_url}</span>
                      </p>
                    </div>
                    <span className="ml-8 flex-1 text-sm text-neutral-600 sm:ml-7 lg:ml-0 lg:w-28 lg:flex-none lg:shrink-0">{formatDate(link.created_at)}</span>
                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="icon"
                        tone={TONES.neutral}
                        onClick={() => deleteCodes([link.code])}
                        disabled={deleting}
                        aria-label={`Delete ${link.short_url}`}
                        title="Delete link"
                      >
                        <Trash2 className="size-4 text-red-700" />
                      </Button>
                      <CopyButton
                        copied={copiedCode === link.code}
                        label={link.short_url}
                        onCopy={() => copyLink(link)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {totalPages > 1 && (
              <nav aria-label="Links pagination" className="flex items-center justify-between gap-3 border-t border-neutral-900/15 px-4 py-3 sm:px-6">
                <p className="text-sm text-neutral-600">
                  {pageStart + 1}–{pageStart + links.length} of {pagination.total}
                </p>
                <div className="flex items-center gap-3">
                  <Button
                    size="icon"
                    tone={TONES.neutral}
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="text-sm tabular-nums">Page {currentPage} of {totalPages}</span>
                  <Button
                    size="icon"
                    tone={TONES.neutral}
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    aria-label="Next page"
                    className="disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default LinkWorkspace;
