// デスク小物ノート：重ね図と凡例・比較表の連動、目次の現在地、読み進みバー。
// すべてイベント駆動（常時ループなし）。innerHTML は使わない。
(() => {
  "use strict";

  // 凡例・比較表の列にふれると、重ね図の同じ番号を強調する
  const setActive = (fig, ref, on) => {
    document.querySelectorAll(`[data-fig="${fig}"][data-ref="${ref}"]`).forEach((el) => el.classList.toggle("is-active", on));
  };
  const keyFrom = (target) => (target instanceof Element ? target.closest("[data-fig][data-ref]") : null);
  ["pointerover", "focusin"].forEach((type) => document.addEventListener(type, (event) => {
    const key = keyFrom(event.target);
    if (key) setActive(key.dataset.fig, key.dataset.ref, true);
  }));
  ["pointerout", "focusout"].forEach((type) => document.addEventListener(type, (event) => {
    const key = keyFrom(event.target);
    if (!key) return;
    const next = keyFrom(event.relatedTarget);
    if (next && next.dataset.fig === key.dataset.fig && next.dataset.ref === key.dataset.ref) return;
    setActive(key.dataset.fig, key.dataset.ref, false);
  }));

  // 読み進みバー（記事のみ）
  const bar = document.querySelector(".page-guide .progress span");
  if (bar) {
    let queued = false;
    const update = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    window.addEventListener("scroll", () => {
      if (!queued) { queued = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  // 目次の現在地
  const links = [...document.querySelectorAll(".toc a[href^='#']")];
  if (links.length && "IntersectionObserver" in window) {
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.remove("is-current"));
        const link = byId.get(entry.target.id);
        if (link) link.classList.add("is-current");
      });
    }, { rootMargin: "0px 0px -70% 0px" });
    byId.forEach((_, id) => { const h = document.getElementById(id); if (h) observer.observe(h); });
  }
})();
