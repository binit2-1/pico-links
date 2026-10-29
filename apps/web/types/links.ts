export interface Link {
  code: string;
  original_url: string;
  created_at: string;
  expires_at: string | null;
  click_count: number;
}

export interface CreateLinkInput {
  original_url: string;
  expires_at?: string | null;
}