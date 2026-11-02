import { apiRequest } from "@/lib/api-client";
import type { ShortenedLink, CreateLinkInput, GetLinksResponse } from "@/types/links";

export const linksService = {
  shortenLink: async (input: CreateLinkInput): Promise<ShortenedLink> => {
    return await apiRequest<ShortenedLink>("/api/v1/links/shorten", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  getAllLinks: (userId: string) =>
    apiRequest<GetLinksResponse[]>(`/api/v1/links/${userId}`, { method: "GET" }),
  deleteLinks: (userId: string, codes: string[]) =>
    apiRequest<{ deleted: number }>(`/api/v1/links/${userId}`, {
      method: "DELETE",
      body: JSON.stringify({ codes }),
    }),
};
