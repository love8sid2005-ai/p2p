/**
 * Лаборатория: квиз с прогрессом, кольцо (HiDPI + авто), gossip dial + бары.
 */
(function () {
  "use strict";

  const LETTERS = ["A", "B", "C", "D"];

  function initGlitch() {
    document.querySelectorAll(".glitch-hover").forEach((el) => {
      el.dataset.text = el.textContent.trim();
    });
  }

  function updateQuizCount(n) {
    document.querySelectorAll("[data-lab-count='quiz']").forEach((el) => {
      el.textContent = String(n);
    });
    const maxEl = document.getElementById("labQuizScoreMax");
    if (maxEl) maxEl.textContent = "/ " + n;
  }

  function setScoreDisplay(score, total) {
    const v = document.getElementById("labQuizScoreVal");
    if (v) v.textContent = String(score);
  }

  function renderProgress(total, currentIdx) {
    const wrap = document.getElementById("labQuizProgress");
    if (!wrap) return;
    wrap.innerHTML = "";
    for (let i = 0; i < total; i++) {
      const d = document.createElement("span");
      d.className = "lab-quiz__seg";
      if (i < currentIdx) d.classList.add("is-done");
      if (i === currentIdx) d.classList.add("is-current");
      wrap.appendChild(d);
    }
  }

  function initQuiz() {
    const root = document.getElementById("labQuizRoot");
    const kn = window.P2PKnowledge;
    if (!root || !kn || !kn.quiz) {
      if (root) root.innerHTML = "<p class=\"lab-panel__sub\">База квиза не загружена.</p>";
      return;
    }

    const total = kn.quiz.length;
    updateQuizCount(total);

    let idx = 0;
    let score = 0;
    let keyHandler = null;

    function removeKeyHandler() {
      if (keyHandler) {
        document.removeEventListener("keydown", keyHandler);
        keyHandler = null;
      }
    }

    function gradeFor(pct) {
      if (pct >= 0.92) return { l: "S", t: "Отличное владение материалом" };
      if (pct >= 0.75) return { l: "A", t: "Сильный результат" };
      if (pct >= 0.58) return { l: "B", t: "Хорошая база" };
      if (pct >= 0.42) return { l: "C", t: "Стоит повторить разделы" };
      return { l: "↻", t: "Прогоните трек ещё раз" };
    }

    function render() {
      removeKeyHandler();
      setScoreDisplay(score, total);
      const q = kn.quiz[idx];

      if (!q) {
        renderProgress(total, total);
        const pct = score / total;
        const g = gradeFor(pct);
        root.innerHTML =
          '<div class="lab-quiz__finish">' +
          '<div class="lab-quiz__grade mono">' +
          g.l +
          "</div>" +
          "<p class=\"lab-quiz__finish-title\">Трек завершён</p>" +
          "<p class=\"lab-quiz__finish-sub\">" +
          g.t +
          "</p>" +
          '<p class="lab-quiz__finish-score mono">' +
          score +
          " / " +
          total +
          " · " +
          Math.round(pct * 100) +
          "%</p>" +
          '<button type="button" class="lab-btn-primary lab-btn-primary--wide" id="labQuizAgain">Пройти снова</button>' +
          "</div>";
        document.getElementById("labQuizAgain")?.addEventListener("click", () => {
          idx = 0;
          score = 0;
          render();
        });
        return;
      }

      renderProgress(total, idx);

      root.innerHTML =
        '<p class="lab-quiz__qtext"></p>' +
        '<div class="lab-quiz__choices"></div>' +
        '<p class="lab-quiz__explain" hidden></p>' +
        '<p class="lab-quiz__hint mono">или клавиши 1–4</p>';

      root.querySelector(".lab-quiz__qtext").textContent = q.q;
      const choices = root.querySelector(".lab-quiz__choices");
      const explain = root.querySelector(".lab-quiz__explain");

      function pick(i) {
        const buttons = choices.querySelectorAll(".lab-quiz__choice");
        const b = buttons[i];
        if (!b || b.disabled) return;
        buttons.forEach((x) => {
          x.disabled = true;
        });
        if (i === q.correct) {
          b.classList.add("is-correct");
          score += 1;
          setScoreDisplay(score, total);
        } else {
          b.classList.add("is-wrong");
          const ok = buttons[q.correct];
          if (ok) ok.classList.add("is-correct");
        }
        explain.hidden = false;
        explain.textContent = q.explain;
        window.setTimeout(() => {
          idx += 1;
          render();
        }, 1200);
      }

      q.choices.forEach((text, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "lab-quiz__choice";
        b.innerHTML =
          '<span class="lab-quiz__letter mono">' +
          (LETTERS[i] || String(i + 1)) +
          "</span>" +
          '<span class="lab-quiz__choice-text">' +
          text +
          "</span>";
        b.addEventListener("click", () => pick(i));
        choices.appendChild(b);
      });

      keyHandler = (e) => {
        if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
        const k = e.key;
        if (k >= "1" && k <= "4") {
          const n = parseInt(k, 10) - 1;
          if (n < q.choices.length) pick(n);
        }
      };
      document.addEventListener("keydown", keyHandler);
    }

    render();
  }

  function initRing() {
    const canvas = document.getElementById("labRingCanvas");
    const status = document.getElementById("labRingStatus");
    const hopsEl = document.getElementById("labRingHops");
    const btnStep = document.getElementById("labRingStep");
    const btnReset = document.getElementById("labRingReset");
    const btnAuto = document.getElementById("labRingAuto");
    if (!canvas || !canvas.getContext) return;

    const ctx = canvas.getContext("2d");
    let accent = "#5ee0d0";
    let dpr = 1;
    const n = 16;
    let cur = 0;
    let target = 11;
    let hops = 0;
    const path = [];
    let autoTimer = null;

    function readAccent() {
      accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#5ee0d0";
    }

    function resize() {
      readAccent();
      const wrap = canvas.parentElement;
      if (!wrap) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = Math.max(300, Math.min(420, w * 0.55));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }

    function nodePos(i, cx, cy, r) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), a };
    }

    function draw() {
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.38;

      ctx.clearRect(0, 0, w, h);

      const grd = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.2);
      grd.addColorStop(0, "rgba(94, 224, 208, 0.06)");
      grd.addColorStop(1, "transparent");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(120, 140, 180, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(120, 140, 180, 0.08)";
      ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) {
        const p = nodePos(i, cx, cy, r);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      if (path.length > 1) {
        const lg = ctx.createLinearGradient(0, 0, w, h);
        lg.addColorStop(0, accent);
        lg.addColorStop(1, "rgba(199, 146, 234, 0.9)");
        ctx.strokeStyle = lg;
        ctx.lineWidth = 3;
        ctx.lineJoin = "round";
        ctx.shadowColor = accent;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        for (let p = 0; p < path.length; p++) {
          const pt = nodePos(path[p], cx, cy, r - 6);
          if (p === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      for (let i = 0; i < n; i++) {
        const p = nodePos(i, cx, cy, r);
        const isCur = i === cur;
        const isT = i === target;
        const rad = isCur ? 11 : isT ? 9 : 5;
        if (isCur) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad + 6, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(94, 224, 208, 0.15)";
          ctx.fill();
        }
        if (isT) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad + 5, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(199, 146, 234, 0.12)";
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fillStyle = isCur ? accent : isT ? "#c792ea" : "rgba(140, 160, 200, 0.45)";
        ctx.fill();
        ctx.fillStyle = "rgba(220, 225, 240, 0.75)";
        ctx.font = "600 11px IBM Plex Sans, JetBrains Mono, monospace";
        ctx.fillText(String(i), p.x + rad + 5, p.y + 4);
      }
    }

    function cyclicDist(a, b) {
      const d = (b - a + n) % n;
      const back = (a - b + n) % n;
      return d <= back ? d : -back;
    }

    function stepOnce() {
      if (cur === target) {
        if (status) status.textContent = "Цель достигнута. Сброс для новой партии.";
        stopAuto();
        return;
      }
      const dist = cyclicDist(cur, target);
      const step = dist >= 0 ? Math.max(1, Math.floor(Math.abs(dist) / 2)) : -Math.max(1, Math.floor(Math.abs(dist) / 2));
      cur = (cur + step + n) % n;
      path.push(cur);
      hops += 1;
      if (hopsEl) hopsEl.textContent = String(hops);
      if (status) {
        status.textContent =
          cur === target
            ? "Сошлись за " + hops + " hop — O(log)-подобная идея на кольце."
            : "Hop " + hops + " · узел " + cur + " → ключ " + target;
      }
      draw();
      if (cur === target) stopAuto();
    }

    function stopAuto() {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
      if (btnAuto) btnAuto.classList.remove("is-active");
    }

    function reset() {
      stopAuto();
      cur = Math.floor(Math.random() * n);
      do {
        target = Math.floor(Math.random() * n);
      } while (target === cur);
      hops = 0;
      path.length = 0;
      path.push(cur);
      if (hopsEl) hopsEl.textContent = "0";
      if (status) status.textContent = "Старт @" + cur + " → ключ " + target + " · «Шаг» или «Авто»";
      draw();
    }

    btnStep?.addEventListener("click", () => {
      stopAuto();
      stepOnce();
    });
    btnReset?.addEventListener("click", reset);
    btnAuto?.addEventListener("click", () => {
      if (autoTimer) {
        stopAuto();
        return;
      }
      btnAuto.classList.add("is-active");
      autoTimer = window.setInterval(() => {
        if (cur === target) stopAuto();
        else stepOnce();
      }, 520);
    });

    window.addEventListener("resize", resize);
    resize();
    reset();
  }

  function initGossip() {
    const elN = document.getElementById("labGossipN");
    const elF = document.getElementById("labGossipF");
    const elR = document.getElementById("labGossipR");
    const out = document.getElementById("labGossipOut");
    const pctEl = document.getElementById("labGossipPct");
    const arc = document.getElementById("labGossipArc");
    const bars = document.getElementById("labGossipBars");
    const nVal = document.getElementById("labGossipNVal");
    const fVal = document.getElementById("labGossipFVal");
    const rVal = document.getElementById("labGossipRVal");
    if (!elN || !elF || !elR || !out) return;

    const R = 52;
    const C = 2 * Math.PI * R;

    function tick() {
      const N = parseInt(elN.value, 10);
      const f = parseInt(elF.value, 10);
      const r = parseInt(elR.value, 10);
      if (nVal) nVal.textContent = String(N);
      if (fVal) fVal.textContent = String(f);
      if (rVal) rVal.textContent = String(r);

      let inf = 1;
      const series = [inf];
      for (let round = 0; round < r; round++) {
        const spread = Math.min(N - inf, inf * f);
        inf = Math.min(N, inf + spread);
        series.push(inf);
      }
      const pct = (inf / N) * 100;
      if (pctEl) pctEl.textContent = pct.toFixed(1);
      if (arc) {
        arc.style.strokeDasharray = String(C);
        arc.style.strokeDashoffset = String(C * (1 - pct / 100));
      }

      if (bars) {
        bars.innerHTML = "";
        const maxH = 100;
        series.forEach((v, i) => {
          const h = maxH * (v / N);
          const bar = document.createElement("div");
          bar.className = "lab-gossip__bar";
          bar.style.height = h + "%";
          bar.title = "r" + i + ": " + v + " узлов";
          bars.appendChild(bar);
        });
      }

      out.textContent =
        "После " +
        r +
        " раундов: ≈ " +
        inf +
        " / " +
        N +
        " узлов в курсе слуха (дискретная модель полного графа).";
    }

    [elN, elF, elR].forEach((el) => el.addEventListener("input", tick));
    tick();
  }

  function boot() {
    initGlitch();
    initQuiz();
    initRing();
    initGossip();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
