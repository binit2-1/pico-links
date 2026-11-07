// Dashboard light/dark mode. Kumo resolves its tokens with light-dark(), keyed off
// `data-mode="dark"` on an ancestor; we set it on <html> so portalled menus and
// tooltips follow too. The public pages don't use it, so the attribute is removed
// when the dashboard unmounts.
export type Theme = "light" | "dark";

const KEY = "dashboard-theme";

export const readTheme = (): Theme => {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // storage blocked; fall through to the system preference
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

const EVENT = "picolinks:theme";

export const applyTheme = (theme: Theme) => {
  document.documentElement.dataset.mode = theme;
  window.dispatchEvent(new Event(EVENT));
};

export const clearTheme = () => {
  delete document.documentElement.dataset.mode;
  window.dispatchEvent(new Event(EVENT));
};

// For useSyncExternalStore: the theme currently applied to <html> ("light" on the server).
export const subscribeTheme = (onChange: () => void) => {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
};
export const getAppliedTheme = (): Theme => (document.documentElement.dataset.mode === "dark" ? "dark" : "light");
export const getServerTheme = (): Theme => "light";

export const saveTheme = (theme: Theme) => {
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // storage blocked; the choice still applies for this visit
  }
};
