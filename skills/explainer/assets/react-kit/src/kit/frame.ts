// Talks to the EngramQuest viewer. The viewer shows the built page in a sandbox="allow-scripts"
// srcdoc iframe that fills the reading window; the page scrolls inside it. The viewer sends
// {type:"engram-quest-theme", dark} on load and ignores the page's {type:"engram-quest-resize",
// height} messages. They are still posted because a checking tool reads the page height from them.

export function initFrame() {
  const root = document.documentElement;
  // Until the theme message arrives, follow the system, so a dark-mode reader gets no white flash.
  root.classList.toggle("dark", window.matchMedia("(prefers-color-scheme: dark)").matches);
  const embedded = window.parent !== window;
  const app = document.getElementById("root")!;
  let last = 0;
  let queued = false;
  // One message per frame at most, so height animations do not flood the parent.
  const postHeight = (force = false) => {
    if (!embedded || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const h = Math.ceil(app.getBoundingClientRect().height);
      if (h === last && !force) return;
      last = h;
      window.parent.postMessage({ type: "engram-quest-resize", height: h }, "*");
    });
  };
  window.addEventListener("message", (e) => {
    const d = e.data;
    if (!d || d.type !== "engram-quest-theme") return;
    root.classList.toggle("dark", !!d.dark);
    postHeight(true); // a checking tool may have attached after the first height: resend it
  });
  if (embedded) new ResizeObserver(() => postHeight()).observe(app);
}
