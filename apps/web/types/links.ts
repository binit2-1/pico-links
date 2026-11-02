export interface ShortenedLink {
  code: string;
  short_url: string;
}

export interface CreateLinkInput {
  original_url: string;
  expires_at?: string | null;
}

export interface GetLinksResponse extends ShortenedLink {
  original_url: string;
  click_count: number;
  created_at: string;
}
