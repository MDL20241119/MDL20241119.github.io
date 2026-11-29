(() => {
  "use strict";
  const header = document.getElementById("chapter-header");
  const nav = header?.querySelector(".chapter-nav");
  if (!nav) return;
  const items = Array.from(nav.querySelectorAll("a[href^='#']"));
  const chapters = items.map((a) => document.getElementById(a.hash.slice(1)));
  if (chapters.length !== 3 || chapters.some((item) => !item)) return;
  const stops = [0, 46, 73, 100];
  let pending = false;
  let active = -1;
  const update = () => {
    pending = false;
    const root = document.scrollingElement || document.documentElement;
    const scroll = Math.max(0, root.scrollTop);
    const end = Math.max(0, root.scrollHeight - root.clientHeight);
    const offset = header.getBoundingClientRect().bottom + 16;
    const starts = [0, ...chapters.slice(1).map(chapter => Math.max(0, chapter.getBoundingClientRect().top + scroll - offset)), end];
    let next = 0;
    for (let i = 1; i < chapters.length; i++) {
      if (scroll >= starts[i]) next = i;
    }
    const span = Math.max(1, starts[next + 1] - starts[next]);
    const part = Math.max(0, Math.min(1, (scroll - starts[next]) / span));
    const position = stops[next] + (stops[next + 1] - stops[next]) * part;
    nav.style.setProperty("--chapter-position", position.toFixed(4) + "%");
    nav.style.setProperty("--chapter-fill", position.toFixed(3) + "%");
    if (next !== active) {
      active = next;
      nav.dataset.stage = String(next);
      items.forEach((a, i) => {
        if (next === i) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    }
  };
  const schedule = () => {
    if (!pending) {
      pending = true;
      window.requestAnimationFrame(update);
    }
  };
  const resize = () => {
    document.documentElement.style.setProperty("--omc-head", Math.ceil(header.getBoundingClientRect().height) + "px");
    schedule();
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("load", resize);
  window.addEventListener("hashchange", schedule);
  window.addEventListener("pageshow", resize);
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(resize);
    observer.observe(header);
    const main = document.getElementById("main");
    if (main) observer.observe(main);
  }
  resize();
  update();
})();
