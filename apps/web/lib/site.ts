// Set NEXT_PUBLIC_SITE_URL to the deployed frontend origin when building.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "Puny URL";
export const SITE_DESCRIPTION = "Shorten any long link into a tiny, shareable URL in one click. Free, fast and no sign-up needed.";
