import { apiRequest } from "@/lib/api-client";
import type { ShortenLinkResponse, ShortenLinkRequest, ListLinksResponse } from "@/types/links";

export const linksService = {
  shortenLink: async (input: ShortenLinkRequest): Promise<ShortenLinkResponse> => {
    return await apiRequest<ShortenLinkResponse>("/api/v1/links/shorten", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  getAllLinks: (page: number, limit: number) =>
    apiRequest<ListLinksResponse>(`/api/v1/links?page=${page}&limit=${limit}`, { method: "GET" }),
  // A null or blank name clears it.
  renameLink: (code: string, name: string | null) =>
    apiRequest<{ code: string; name: string | null }>(`/api/v1/links/${encodeURIComponent(code)}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  deleteLinks: (codes: string[]) =>
    apiRequest<{ deleted: number }>("/api/v1/links", {
      method: "DELETE",
      body: JSON.stringify({ codes }),
    }),
};
