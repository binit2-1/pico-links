export interface ShortenLinkResponse {
  code: string;
  short_url: string;
}

export interface ShortenLinkRequest {
  original_url: string;
  expires_at?: string | null;
}

export interface LinkResponse extends ShortenLinkResponse {
  original_url: string;
  click_count: number;
  created_at: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface ListLinksResponse {
  links: LinkResponse[];
  pagination: Pagination;
}
