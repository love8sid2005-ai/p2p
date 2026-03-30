/**
 * Mesh Intelligence (Mesh-5): чат с «печатью», typing-indicator; база P2PKnowledge (не внешний API).
 */
(function () {
  "use strict";

  let openState = false;

  function $(id) {
    return document.getElementById(id);
  }

  function scrollThread() {
    const th = $("meshAssistThread");
    if (th) th.scrollTop = th.scrollHeight;
  }

  function appendUserMessage(text) {
    const th = $("meshAssistThread");
    if (!th) return;
    const row = document.createElement("div");
    row.className = "mesh-assist__msg mesh-assist__msg--user";
    const bubble = document.createElement("div");
    bubble.className = "mesh-assist__bubble mesh-assist__bubble--user";
    bubble.textContent = text;
    row.appendChild(bubble);
    th.appendChild(row);
    scrollThread();
  }

  function showTypingRow() {
    const th = $("meshAssistThread");
    if (!th) return null;
    const row = document.createElement("div");
    row.className = "mesh-assist__msg mesh-assist__msg--bot mesh-assist__msg--typing";
    row.innerHTML =
      '<div class="mesh-assist__avatar mesh-assist__avatar--pulse" aria-hidden="true"></div>' +
      '<div class="mesh-assist__typing"><span></span><span></span><span></span></div>';
    th.appendChild(row);
    scrollThread();
    return row;
  }

  function appendBotMessageShell() {
    const th = $("meshAssistThread");
    if (!th) return null;
    const row = document.createElement("div");
    row.className = "mesh-assist__msg mesh-assist__msg--bot";
    row.innerHTML =
      '<div class="mesh-assist__avatar" aria-hidden="true"><span class="mesh-assist__avatar-inner">5</span></div>' +
      '<div class="mesh-assist__bubble-wrap">' +
      '<div class="mesh-assist__bubble mesh-assist__bubble--bot"></div>' +
      "</div>";
    th.appendChild(row);
    scrollThread();
    const bubble = row.querySelector(".mesh-assist__bubble--bot");
    return { row, bubble };
  }

  function streamTo(el, text, onDone) {
    if (!el) {
      onDone?.();
      return;
    }
    el.textContent = "";
    let i = 0;
    function step() {
      if (i >= text.length) {
        onDone?.();
        return;
      }
      const burst = Math.min(text.length - i, 1 + (Math.random() > 0.65 ? 2 : 0));
      i += burst;
      el.textContent = text.slice(0, i);
      scrollThread();
      window.setTimeout(step, i >= text.length ? 0 : 12 + Math.random() * 28);
    }
    step();
  }

  function appendActions(result, afterRow) {
    const th = $("meshAssistThread");
    if (!th || (!result.modal && !result.anchor)) return;
    const wrap = document.createElement("div");
    wrap.className = "mesh-assist__actions";
    if (result.modal) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mesh-assist__action";
      b.innerHTML = '<span class="mesh-assist__action-ic" aria-hidden="true">◇</span> Глубже в модалке';
      b.addEventListener("click", () => {
        if (window.__p2pOpenModal) {
          window.__p2pOpenModal(result.modal);
        } else {
          window.location.href = "index.html?modal=" + encodeURIComponent(result.modal);
        }
        close();
      });
      wrap.appendChild(b);
    }
    if (result.anchor) {
      const b2 = document.createElement("button");
      b2.type = "button";
      b2.className = "mesh-assist__action mesh-assist__action--secondary";
      b2.innerHTML =
        '<span class="mesh-assist__action-ic" aria-hidden="true">↗</span> ' +
        (result.anchor.endsWith(".html") ? "Открыть страницу" : "К разделу");
      b2.addEventListener("click", () => {
        if (result.anchor.endsWith(".html")) {
          window.location.href = result.anchor;
        } else {
          const el = document.querySelector(result.anchor);
          if (el) {
            const header = document.querySelector(".site-header");
            const off = header ? header.offsetHeight : 0;
            const top = el.getBoundingClientRect().top + window.scrollY - off - 12;
            window.scrollTo({ top, behavior: "smooth" });
          } else {
            window.location.href = "index.html" + result.anchor;
          }
          close();
        }
      });
      wrap.appendChild(b2);
    }
    if (afterRow && afterRow.parentNode === th) {
      afterRow.after(wrap);
    } else {
      th.appendChild(wrap);
    }
    scrollThread();
  }

  function runQuery(raw) {
    const q = raw.trim();
    if (!q) return;
    appendUserMessage(q);
    const kn = window.P2PKnowledge;
    if (!kn || typeof kn.matchExpert !== "function") {
      const typing = showTypingRow();
      window.setTimeout(() => {
        typing?.remove();
        const { row, bubble } = appendBotMessageShell();
        streamTo(bubble, "База знаний не загружена (p2p-knowledge.js).", null);
      }, 400);
      return;
    }
    const result = kn.matchExpert(q);
    const typing = showTypingRow();
    const delay = 320 + Math.random() * 380;
    window.setTimeout(() => {
      typing?.remove();
      const { row, bubble } = appendBotMessageShell();
      streamTo(bubble, result.text, () => appendActions(result, row));
    }, delay);
  }

  function seedWelcome() {
    const th = $("meshAssistThread");
    if (!th || th.dataset.seeded) return;
    th.dataset.seeded = "1";
    const typing = showTypingRow();
    window.setTimeout(() => {
      typing?.remove();
      const { row, bubble } = appendBotMessageShell();
      streamTo(
        bubble,
        "Mesh-5 · режим курса P2P. Спросите про DHT, торренты, NAT, Sybil, IPFS — ответ строится из локальной базы тезиса (без внешнего ChatGPT). Ниже — быстрые темы.",
        null
      );
    }, 500);
  }

  function open() {
    const root = $("meshAssist");
    if (!root) return;
    seedWelcome();
    root.hidden = false;
    root.setAttribute("aria-hidden", "false");
    openState = true;
    document.body.classList.add("mesh-assist-open");
    $("meshAssistInput")?.focus();
  }

  function close() {
    const root = $("meshAssist");
    if (!root) return;
    root.hidden = true;
    root.setAttribute("aria-hidden", "true");
    openState = false;
    document.body.classList.remove("mesh-assist-open");
  }

  function toggle() {
    if (openState) close();
    else open();
  }

  function appendBubble(role, text) {
    if (role === "user") appendUserMessage(text);
    else {
      const { row, bubble } = appendBotMessageShell();
      streamTo(bubble, text, null);
    }
  }

  function init() {
    const root = $("meshAssist");
    if (!root) return;

    $("meshAssistClose")?.addEventListener("click", () => close());
    $("meshAssistBackdrop")?.addEventListener("click", () => close());
    $("meshAssistSend")?.addEventListener("click", () => {
      const inp = $("meshAssistInput");
      if (!inp) return;
      runQuery(inp.value);
      inp.value = "";
    });
    $("meshAssistInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        const inp = $("meshAssistInput");
        if (!inp) return;
        runQuery(inp.value);
        inp.value = "";
      }
    });

    document.querySelectorAll("[data-assist-chip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = btn.getAttribute("data-assist-chip") || "";
        runQuery(t);
      });
    });

    document.querySelectorAll("#openMeshAssist, #heroOpenAssist, #fabAssist").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        open();
        document.querySelector(".fab")?.classList.remove("is-open");
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && (e.code === "Slash" || e.key === "/" || e.key === "?")) {
        e.preventDefault();
        toggle();
      }
      if (e.key === "Escape" && openState) {
        close();
      }
    });
  }

  window.P2PAssist = { open, close, toggle, runQuery, appendBubble };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
