// デスク小物ノート：寸法の図と比較表の連動、目次の現在地、読み進みバー。
// すべてイベント駆動（常時ループなし）。innerHTML は使わない。
(() => {
  "use strict";

  // 比較表の列にふれると、寸法の図の同じ型番を強調する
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

  // 机サイズ診断：入力した机とモニターの数字を、型番ごとの公式仕様（行の data-*）と比べる。
  // 判定は公式の寸法だけ。並べる順は「当てはまる → 要確認 → 当てはまらない」（グループの順は変えない）
  const checker = document.querySelector(".checker");
  if (checker) {
    const form = checker.querySelector(".checker-form");
    const summary = checker.querySelector("[data-out='summary']");
    const num = (name) => {
      const el = form.elements.namedItem(name);
      const v = el ? parseFloat(el.value) : NaN;
      return Number.isFinite(v) && v > 0 ? v : null;
    };
    const pick = (name) => { const el = form.querySelector(`input[name='${name}']:checked`); return el ? el.value : ""; };
    const pair = (text) => (text || "").split(",").map(Number);
    const mm = (v) => `約${Math.round(v)}mm`;
    const kg = (v) => `約${Math.round(v * 10) / 10}kg`;
    const RANK = { ok: 0, info: 0, check: 1, ng: 2 };  // info（任意の数字が空）は行の状態を変えない
    const LABEL = { ok: "当てはまる", check: "要確認", ng: "当てはまらない" };

    const para = (text) => { const p = document.createElement("p"); p.textContent = text; return p; };

    // 1行ぶんの判定：[状態, 理由] を集めて、いちばん悪い状態をその行の状態にする
    const judge = (row, v) => {
      const out = [];
      const add = (state, text) => out.push([state, text]);
      const d = row.dataset;
      if (d.kind === "arm") {
        const [lo, hi] = pair(d.clamp);
        if (v.t === null) add("check", `天板の厚さを入れると、クランプが挟めるか（${lo}〜${hi}mm）を見ます`);
        else if (v.t >= lo && v.t <= hi) add("ok", `天板の厚さ ${v.t}mm は、クランプの範囲 ${lo}〜${hi}mm に入る`);
        else add("ng", `天板の厚さ ${v.t}mm は、クランプの範囲 ${lo}〜${hi}mm の外`);
        if (v.apron !== "no") add("check", "幕板があると、クランプが天板を挟めないことがある。付けたい縁の裏をのぞいて確かめる");
        const max = Number(d.inch);
        if (v.inch !== null) add(v.inch <= max ? "ok" : "ng", `${v.inch}インチは、${max}インチまでの範囲${v.inch <= max ? "に入る" : "を超える"}`);
        const [klo, khi] = pair(d.kg);
        if (v.kgBare === null) add("check", `スタンドを除く質量を入れると、1台 ${klo}〜${khi}kg の範囲に入るかを見ます`);
        else add(v.kgBare >= klo && v.kgBare <= khi ? "ok" : "ng", `1台 ${v.kgBare}kg（スタンドを除く）は、${klo}〜${khi}kg の範囲${v.kgBare >= klo && v.kgBare <= khi ? "に入る" : "の外"}`);
        if (d.monitors === "1" && v.count === 2) add("check", "1台用のアーム。2台なら2本要る");
        if (d.monitors === "2" && v.count === 1) add("check", "2台用のアーム。1台だけなら1台用で足りる");
      } else if (d.kind === "desk") {
        const w = Number(d.w), dep = Number(d.d), load = Number(d.load);
        if (d.place === "on-desk") {
          if (v.w === null || v.d === null) add("check", `今の机の横幅と奥行きを入れると、本体 ${w}×${dep}mm が載るかを見ます`);
          else if (v.w >= w && v.d >= dep) add("ok", `本体 ${w}×${dep}mm は、今の机 ${v.w}×${v.d}mm に載る`);
          else add("ng", `本体 ${w}×${dep}mm は、今の机 ${v.w}×${v.d}mm からはみ出す`);
        }
        if (v.total !== null) {
          const rest = w - v.total;
          if (rest >= 0) add("ok", `横幅 ${w}mm に、${v.count}台の幅 ${mm(v.total)} が収まり、${mm(rest)} 残る`);
          else {
            add("check", `横幅 ${w}mm から、${v.count}台の幅 ${mm(v.total)} が ${mm(-rest)} はみ出す` + (v.count === 2 ? `（左右に分ければ片側 ${mm(-rest / 2)}）` : "")
              + `。置けるかは、${v.count === 2 ? "2台のスタンドの足が天板に並んで" : "スタンドの足が天板に"}載るかで決まる。足の寸法はモニターの仕様表で確かめる`);
            if (d.note && v.count === 2 && v.inch !== null && v.inch <= Number(d.noteInch)) add("info", `メーカーは、天板の幅を「${d.note}」幅としている`);
          }
        }
        if (v.kgStand === null) add("check", `スタンド込みの質量を入れると、耐荷重 ${load}kg と比べます`);
        else {
          const sum = v.kgStand * v.count;
          add(sum <= load ? "ok" : "ng", `モニター${v.count}台で ${kg(sum)}。耐荷重 ${load}kg ${sum <= load ? `の内で、残り ${kg(load - sum)}（アームを付けるなら、その質量も足す）` : "を超える"}`);
        }
      } else if (d.kind === "stand") {
        const w = Number(d.w), dep = Number(d.d), load = Number(d.load);
        if (v.w === null || v.d === null) add("check", `机の横幅と奥行きを入れると、台 ${w}×${dep}mm が載るかを見ます`);
        else if (v.w >= w && v.d >= dep) add("ok", `台 ${w}×${dep}mm は机に載る。奥の縁に寄せると、手前に ${mm(v.d - dep)} 残る`);
        else add("ng", `台 ${w}×${dep}mm は、机 ${v.w}×${v.d}mm からはみ出す`);
        if (d.clamp) {
          const [lo, hi] = pair(d.clamp);
          if (v.t === null) add("check", `天板の厚さを入れると、固定のクランプ（${lo}〜${hi}mm）が挟めるかを見ます`);
          else add(v.t >= lo && v.t <= hi ? "ok" : "ng", `天板の厚さ ${v.t}mm は、クランプの範囲 ${lo}〜${hi}mm ${v.t >= lo && v.t <= hi ? "に入る" : "の外"}`);
          if (v.apron !== "no") add("check", "幕板があると、クランプが天板を挟めないことがある");
        }
        if (v.kgStand === null) add("check", `スタンド込みの質量を入れると、総耐荷重 ${load}kg と比べます`);
        else {
          const sum = v.kgStand * v.count;
          add(sum <= load ? "ok" : "ng", `モニター${v.count}台で ${kg(sum)}。総耐荷重 ${load}kg ${sum <= load ? "の内" : "を超える"}`);
        }
        if (v.count === 2) add("check", `2台のスタンドの足が、台の横幅 ${w}mm に並んで載るかを、モニターの仕様表で確かめる`);
      }
      const state = out.reduce((s, [st]) => (RANK[st] > RANK[s] ? st : s), "ok");
      return [state, out];
    };

    const update = () => {
      const count = pick("count") === "1" ? 1 : 2;
      const inch = num("inch");
      const outer = num("outer_w");
      const one = outer !== null ? outer : (inch !== null ? inch * 25.4 * 16 / Math.sqrt(337) : null);
      const v = {
        w: num("desk_w"), d: num("desk_d"), t: num("desk_t"), apron: pick("apron") || "unknown",
        count, inch, kgBare: num("kg_bare"), kgStand: num("kg_stand"),
        total: one !== null ? one * count : null,
      };

      // 上のまとめ：今の机に、モニターが横に並ぶか
      const lines = [];
      if (v.total === null) lines.push("画面サイズか外形の横幅を入れると、モニターの幅を計算します。");
      else {
        const what = outer !== null ? "外形" : "画面だけ。ふちは入っていない";
        lines.push(`${count}台の横幅は ${mm(v.total)}（${what}）。`);
        if (v.w !== null) {
          const rest = v.w - v.total;
          lines.push(rest >= 0 ? `横幅 ${v.w}mm の机に${count === 2 ? "並び" : "収まり"}、${mm(rest)} 残ります。`
            : `横幅 ${v.w}mm の机から ${mm(-rest)} はみ出します` + (count === 2 ? `（左右に分ければ片側 ${mm(-rest / 2)}）。` : "。"));
        }
      }
      summary.replaceChildren(...lines.map(para));

      checker.querySelectorAll(".checker-group").forEach((group) => {
        const list = group.querySelector(".checker-list");
        const rows = [...list.children].map((row, i) => {
          const [state, reasons] = judge(row, v);
          row.dataset.state = state;
          row.querySelector("[data-out='badge']").textContent = LABEL[state];
          const ul = row.querySelector("[data-out='reasons']");
          ul.replaceChildren(...reasons.map(([st, text]) => {
            const li = document.createElement("li");
            li.dataset.state = st;
            li.textContent = text;
            return li;
          }));
          return { row, state, i: Number(row.dataset.order ?? (row.dataset.order = i)) };
        });
        rows.sort((a, b) => RANK[a.state] - RANK[b.state] || a.i - b.i).forEach(({ row }) => list.appendChild(row));
      });
    };
    form.addEventListener("input", update);
    form.addEventListener("submit", (event) => event.preventDefault());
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
