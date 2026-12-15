// Uplift — a small install line, never a popup.
// Chrome and Android fire beforeinstallprompt. iPhone Safari has no event, so
// the line gives the one plain step instead. It is shown only when the browser
// can install the app and the app is not already installed.

export function initInstall() {
  const lines = [...document.querySelectorAll("[data-install-line]")];
  if (!lines.length) return;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const safari = ios && /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent);
  let deferred = null;

  const show = (mode) => {
    for (const line of lines) {
      line.hidden = false;
      const button = line.querySelector("[data-install]");
      if (button) button.hidden = mode !== "prompt";
      if (mode === "ios") {
        const text = line.querySelector("[data-install-copy]");
        if (text) text.textContent = "Add Uplift to your home screen from the Share menu.";
      }
    }
  };

  if (standalone) return;
  if (safari) show("ios");
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferred = event;
    show("prompt");
  });
  window.addEventListener("appinstalled", () => {
    for (const line of lines) line.hidden = true;
  });
  for (const button of document.querySelectorAll("[data-install]")) {
    button.addEventListener("click", async () => {
      if (!deferred) return;
      deferred.prompt();
      try {
        await deferred.userChoice;
      } catch {
        // The choice is the browser's to keep.
      }
      deferred = null;
      for (const line of lines) line.hidden = true;
    });
  }
}
