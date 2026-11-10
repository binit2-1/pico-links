// The session cookies are httpOnly, so the page can't see them. This remembers whether the
// last auth check succeeded, letting the header show the right buttons on first paint while
// the real check (/auth/me, which may also refresh the token) runs in the background.
const KEY = "signed-in";

export const readAuthHint = (): boolean | null => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
};

export const saveAuthHint = (signedIn: boolean) => {
  try {
    localStorage.setItem(KEY, signedIn ? "1" : "0");
  } catch {
    // storage blocked; the header falls back to a skeleton until the check finishes
  }
};
