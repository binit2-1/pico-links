import { apiRequest } from "@/lib/api-client";
import type { ShortenedLink, CreateLinkInput } from "@/types/links";

export const linksService = {
  shortenLink: async (input: CreateLinkInput): Promise<ShortenedLink> => {
    return await apiRequest<ShortenedLink>("/api/v1/links/shorten", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
};