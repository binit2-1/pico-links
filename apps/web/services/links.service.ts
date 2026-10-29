import { apiRequest } from "@/lib/api-client";
import type { Link, CreateLinkInput } from "@/types/links";

export const linksService = {
  shortenLink: async (input: CreateLinkInput): Promise<Link> => {
    return await apiRequest<Link>("/api/v1/links/shorten", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
};