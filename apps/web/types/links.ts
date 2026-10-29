export interface ShortenedLink {
  code: string;
  short_url: string;
}

export interface CreateLinkInput {
  original_url: string;
  expires_at?: string | null;
}
