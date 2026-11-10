"use client"

import { useEffect, useMemo, useRef, useState } from "react";
import NumberFlow from "@number-flow/react";
import type { FormEvent } from "react";
import { Check, Copy, CornerDownRight, Link2, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { Input } from "@cloudflare/kumo/components/input";
import { Pagination as KumoPagination } from "@cloudflare/kumo/components/pagination";
import PageHeader, { cardClass } from "@/components/dashboard/page-header";
import Skeleton from "@/components/dashboard/skeleton";
import Button from "@/components/ui/button";
import { NEW_LINK_EVENT } from "@/lib/new-link";
import { isValidUrl } from "@/lib/url-validation";
import { cn } from "@/lib/utils";
import { linksService } from "@/services/links.service";
import type { LinkResponse as Link, Pagination } from "@/types/links";

const COPIED_RESET_MS = 2000;
const PAGE_SIZE = 5;

const errorMessage = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

const stripProtocol = (url: string) => url.replace(/^https?:\/\//, "");

const NAME_MAX = 80;

const checkboxClass = "size-4 shrink-0 cursor-pointer rounded accent-kumo-brand";

const CopyButton = ({ copied, label, onCopy, children }: { copied: boolean; label: string; onCopy: () => void; children?: React.ReactNode }) => (
  <Button
    variant={children ? "secondary" : "ghost"}
    size={children ? "sm" : "icon-sm"}
    onClick={onCopy}
    aria-label={`Copy ${label}`}
    title={copied ? "Copied" : "Copy link"}
  >
    {copied ? <Check className="size-3.5 text-kumo-success" /> : <Copy className="size-3.5" />}
    {children && (copied ? "Copied" : children)}
  </Button>
);

// Placeholder rows shaped like the real ones: checkbox, name/short URL/destination, clicks, date.
const LinkRowsSkeleton = ({ rows = PAGE_SIZE }: { rows?: number }) => (
  <div aria-label="Loading links" role="status">
    <div className="h-10 border-y border-kumo-line bg-kumo-recessed/60" />
    <ul className="divide-y divide-kumo-line">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-4 px-6 py-3">
          <Skeleton width={100} className="size-4! shrink-0 rounded" />
          <div className="flex min-w-0 flex-1 flex-col gap-2 py-0.5">
            <Skeleton width={[34, 26, 40, 30, 22][i % 5]} className="h-3.5" />
            <Skeleton width={[58, 46, 64, 52, 40][i % 5]} className="h-3" />
          </div>
          <div className="hidden w-16 lg:block"><Skeleton width={50} className="ml-auto h-3" /></div>
          <div className="hidden w-28 lg:block"><Skeleton width={70} className="h-3" /></div>
          <div className="w-[6.75rem]"><Skeleton width={100} className="h-6 rounded-lg" /></div>
        </li>
      ))}
    </ul>
  </div>
);

// The whole links page before the session check finishes (see ShellSkeleton).
export const LinksSkeleton = () => (
  <>
    <PageHeader title="Links" />
    <div className={cn(cardClass, "p-6")}>
      <div className="w-32"><Skeleton width={100} className="h-3.5" /></div>
      <div className="mt-2.5 w-64"><Skeleton width={100} className="h-3" /></div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1"><Skeleton width={100} className="h-9 rounded-lg" /></div>
        <div className="sm:w-48"><Skeleton width={100} className="h-9 rounded-lg" /></div>
        <div className="sm:w-24"><Skeleton width={100} className="h-10 rounded-lg" /></div>
      </div>
    </div>
    <div className={cn(cardClass, "mt-8 overflow-hidden")}>
      <div className="flex items-center justify-between gap-3 px-6 py-4">
        <div className="w-24"><Skeleton width={100} className="h-3.5" /></div>
        <div className="w-60"><Skeleton width={100} className="h-8 rounded-lg" /></div>
      </div>
      <LinkRowsSkeleton />
    </div>
  </>
);

const LinkWorkspace = () => {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: PAGE_SIZE, total: 0, total_pages: 1 });

  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [shortening, setShortening] = useState(false);
  const [shortenError, setShortenError] = useState("");
  const [latest, setLatest] = useState<Link | null>(null);

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  // Inline rename: the code being edited and its draft name.
  const [editing, setEditing] = useState<{ code: string; draft: string } | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // "Create link" in the sidebar and top bar lands here; focus the input so the user can paste right away.
  useEffect(() => {
    const focusInput = () => {
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    if (window.location.hash === "#new") focusInput();
    window.addEventListener(NEW_LINK_EVENT, focusInput);
    return () => window.removeEventListener(NEW_LINK_EVENT, focusInput);
  }, []);

  const loadLinks = async (targetPage = page) => {
    setLoading(true);
    setLoadError("");
    try {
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
    return links.filter(
      (l) =>
        l.short_url.toLowerCase().includes(q) ||
        l.original_url.toLowerCase().includes(q) ||
        (l.name ?? "").toLowerCase().includes(q),
    );
  }, [links, query]);

  // Paging is server-side; search only filters the page currently loaded.
  const currentPage = pagination.page;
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
      const trimmedName = name.trim() || null;
      const created = await linksService.shortenLink({ original_url: url, name: trimmedName });
      const link: Link = { ...created, original_url: url, name: trimmedName, click_count: 0, created_at: new Date().toISOString() };
      setLatest(link);
      setUrl("");
      setName("");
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

  const startRename = (link: Link) => {
    setRenameError("");
    setEditing({ code: link.code, draft: link.name ?? "" });
  };

  const saveRename = async () => {
    if (!editing) return;
    setRenaming(true);
    setRenameError("");
    try {
      const { name: saved } = await linksService.renameLink(editing.code, editing.draft.trim() || null);
      setLinks((prev) => prev.map((l) => (l.code === editing.code ? { ...l, name: saved } : l)));
      setLatest((prev) => (prev && prev.code === editing.code ? { ...prev, name: saved } : prev));
      setEditing(null);
    } catch (err) {
      setRenameError(errorMessage(err, "Failed to rename link"));
    } finally {
      setRenaming(false);
    }
  };

  const deleteCodes = async (codes: string[]) => {
    if (codes.length === 0) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await linksService.deleteLinks(codes);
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
    <>
      <PageHeader title="Links" />

      <section id="new" aria-labelledby="new-link-heading" className={cn(cardClass, "scroll-mt-24 p-6")}>
        <h2 id="new-link-heading" className="text-sm font-medium text-kumo-default">New short link</h2>
        <p className="mt-1 text-[13px] text-kumo-subtle">Paste a long URL and we&apos;ll give you a short one.</p>
        <form onSubmit={handleSubmit} noValidate className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <Input
              ref={inputRef}
              aria-label="Long URL"
              id="long-url"
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://example.com/a/very/long/url"
              value={url}
              variant={shortenError ? "error" : "default"}
              aria-invalid={shortenError !== ""}
              aria-describedby="long-url-error"
              onChange={(e) => {
                setUrl(e.target.value);
                setShortenError("");
              }}
              className="w-full"
            />
            <p id="long-url-error" role="alert" className="mt-1.5 text-xs text-kumo-danger empty:hidden">{shortenError}</p>
          </div>
          <Input
            aria-label="Name (optional)"
            placeholder="Name (optional)"
            maxLength={NAME_MAX}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full sm:w-48"
          />
          <Button type="submit" disabled={shortening}>
            <span className={shortening ? "invisible" : undefined}>Shorten</span>
            {shortening && <LoaderCircle aria-label="Shortening" className="absolute size-4 animate-spin" />}
          </Button>
        </form>

        {latest && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-kumo-success-tint px-4 py-3 ring ring-kumo-success/25 animate-in fade-in slide-in-from-top-1">
            <div className="max-w-full min-w-0">
              <p className="text-xs text-kumo-success">{latest.name ? `“${latest.name}” is ready` : "Your short link is ready"}</p>
              <a href={latest.short_url} target="_blank" rel="noreferrer" className="mt-0.5 block truncate font-medium text-kumo-default hover:underline">
                {stripProtocol(latest.short_url)}
              </a>
            </div>
            <CopyButton copied={copiedCode === latest.code} label={latest.short_url} onCopy={() => copyLink(latest)}>
              Copy
            </CopyButton>
          </div>
        )}
      </section>

      <section aria-labelledby="your-links-heading" className={cn(cardClass, "mt-8 min-w-0 overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <h2 id="your-links-heading" className="text-sm font-medium text-kumo-default">
            Your links
            <span className="ml-2 font-normal text-kumo-inactive tabular-nums">
              {loading && pagination.total === 0 ? <span className="inline-block w-5 align-middle"><Skeleton width={100} className="h-3" /></span> : <NumberFlow value={pagination.total} />}
            </span>
          </h2>
          <Input
            type="search"
            size="sm"
            aria-label="Search links"
            placeholder="Search this page"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full sm:w-60"
          />
        </div>

        {deleteError && <p role="alert" className="px-6 pb-3 text-sm text-kumo-danger">{deleteError}</p>}

        {loading && <LinkRowsSkeleton />}

        {!loading && loadError && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-kumo-line px-6 py-4">
            <p role="alert" className="text-sm text-kumo-danger">{loadError}</p>
            <Button variant="secondary" size="sm" onClick={() => loadLinks()}>Retry</Button>
          </div>
        )}

        {!loading && !loadError && links.length === 0 && (
          <div className="flex flex-col items-center gap-2 border-t border-kumo-line px-6 py-16 text-center">
            <Link2 aria-hidden className="size-6 text-kumo-inactive" />
            <p className="text-sm font-medium text-kumo-default">No links yet</p>
            <p className="text-[13px] text-kumo-subtle">Shorten your first URL above and it will appear here.</p>
          </div>
        )}

        {!loading && !loadError && links.length > 0 && (
          <>
            <div className="flex min-h-10 items-center gap-4 border-y border-kumo-line bg-kumo-recessed/60 px-6 text-xs text-kumo-subtle">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                aria-label="Select all links"
                className={checkboxClass}
              />
              {selectedVisible.length > 0 ? (
                <div className="flex flex-1 items-center justify-between gap-3 py-1">
                  <span className="font-medium text-kumo-default">{selectedVisible.length} selected</span>
                  <Button variant="danger" size="sm" onClick={() => deleteCodes(selectedVisible)} disabled={deleting}>
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>
              ) : (
                <div className="flex flex-1 items-center gap-4">
                  <span className="flex-1 lg:hidden">Select all</span>
                  <span className="hidden flex-1 lg:block">Link</span>
                  <span className="hidden w-16 text-right lg:block">Clicks</span>
                  <span className="hidden w-28 lg:block">Created</span>
                  <span className="hidden w-[6.75rem] lg:block" aria-hidden />
                </div>
              )}
            </div>

            {visibleLinks.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-kumo-subtle">No links match &ldquo;{query}&rdquo;.</p>
            ) : (
              <ul className="divide-y divide-kumo-line">
                {visibleLinks.map((link) => (
                  <li
                    key={link.code}
                    className={cn(
                      "flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-3 transition-colors lg:flex-nowrap",
                      selected.has(link.code) ? "bg-kumo-tint" : "hover:bg-kumo-recessed/60",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(link.code)}
                      onChange={() => toggleOne(link.code)}
                      aria-label={`Select ${link.short_url}`}
                      className={checkboxClass}
                    />
                    <div className="min-w-0 flex-1 basis-[calc(100%-2rem)] lg:basis-0">
                      {editing?.code === link.code ? (
                        <form
                          className="flex items-center gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveRename();
                          }}
                        >
                          <Input
                            size="sm"
                            autoFocus
                            aria-label={`Name for ${link.short_url}`}
                            placeholder="Name this link"
                            maxLength={NAME_MAX}
                            value={editing.draft}
                            onChange={(e) => setEditing({ code: link.code, draft: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") setEditing(null);
                            }}
                            className="w-full max-w-64"
                          />
                          <Button type="submit" size="sm" disabled={renaming}>Save</Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
                        </form>
                      ) : link.name ? (
                        <p className="truncate text-sm font-medium text-kumo-default">{link.name}</p>
                      ) : null}
                      {editing?.code === link.code && renameError && (
                        <p role="alert" className="mt-1 text-xs text-kumo-danger">{renameError}</p>
                      )}
                      <a
                        href={link.short_url}
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                          "block truncate hover:underline",
                          link.name || editing?.code === link.code
                            ? "mt-0.5 text-[13px] text-kumo-default"
                            : "text-sm font-medium text-kumo-default",
                        )}
                      >
                        {stripProtocol(link.short_url)}
                      </a>
                      <p className="mt-0.5 flex items-center gap-1 text-[13px] text-kumo-subtle" title={link.original_url}>
                        <CornerDownRight aria-hidden className="size-3 shrink-0 text-kumo-inactive" />
                        <span className="truncate">{stripProtocol(link.original_url)}</span>
                      </p>
                    </div>
                    <span className="ml-8 text-[13px] text-kumo-default tabular-nums lg:ml-0 lg:w-16 lg:text-right">
                      {link.click_count.toLocaleString()}
                      <span className="text-kumo-subtle lg:hidden"> clicks</span>
                    </span>
                    <span className="flex-1 text-[13px] text-kumo-subtle lg:w-28 lg:flex-none lg:shrink-0">{formatDate(link.created_at)}</span>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => startRename(link)}
                        aria-label={link.name ? `Rename ${link.name}` : `Name ${link.short_url}`}
                        title={link.name ? "Rename" : "Add a name"}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <CopyButton
                        copied={copiedCode === link.code}
                        label={link.short_url}
                        onCopy={() => copyLink(link)}
                      />
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => deleteCodes([link.code])}
                        disabled={deleting}
                        aria-label={`Delete ${link.short_url}`}
                        title="Delete link"
                        className="hover:bg-kumo-danger-tint hover:text-kumo-danger"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="border-t border-kumo-line px-6 py-3">
              <KumoPagination page={currentPage} setPage={goToPage} perPage={pagination.limit} totalCount={pagination.total} />
            </div>
          </>
        )}
      </section>
    </>
  );
};

export default LinkWorkspace;
