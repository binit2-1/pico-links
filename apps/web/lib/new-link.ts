// "Create link" points at /dashboard/generate#new. Coming from another page, the workspace
// sees the hash on mount; already on the page, Next's hash navigation doesn't fire `hashchange`,
// so the link also dispatches this event for the workspace to focus its input.
export const NEW_LINK_HREF = "/dashboard/generate#new";
export const NEW_LINK_EVENT = "picolinks:new-link";

export const requestNewLink = () => {
  setTimeout(() => window.dispatchEvent(new Event(NEW_LINK_EVENT)), 0);
};
