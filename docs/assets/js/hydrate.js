// Uplift — take over the build-time first screen once, before the page binds.
// The static block stays as the fallback when JavaScript does not run.

/** Replace the static first-screen children with live nodes once. */
export function hydrateFirstScreen(root = document) {
  const mount = root.querySelector(".page[data-first-screen]");
  if (!mount) return;
  mount.replaceChildren(...mount.cloneNode(true).childNodes);
  mount.removeAttribute("data-first-screen");
  mount.dataset.hydrated = "true";
}
