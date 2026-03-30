/**
 * Кастомный курсор — неоновая «стрела-шеврон» (видимая замена system cursor:none).
 */
(function () {
  "use strict";

  const POINTER =
    "a, button, [role='button'], input, textarea, select, label, summary, .btn, [data-open-modal], .protocol-card, .glossary-chip, .bento__cell, .card__more, .header-cli, .header-assist, .header-cmd, .header-theme, .fab__btn, .cli-dock__icon, .cmd-palette__item, .back-top, .lab-quiz__choice, .lab-btn-primary, .lab-btn-ghost, .lab-path-card, .lab-btn-solid, .lab-btn-outline, .mesh-assist__chip, .mesh-assist__action, .mesh-assist__send, .mesh-assist__close, .mesh-assist__composer-inner, .cursor-pointer-target";

  function init() {
    const arrow = document.getElementById("cursorArrow");
    if (!arrow || window.matchMedia("(pointer: coarse)").matches) return;

    document.body.classList.add("has-cursor-arrow");

    let raf = 0;
    let mx = 0;
    let my = 0;

    function paint() {
      raf = 0;
      arrow.style.left = mx + "px";
      arrow.style.top = my + "px";
    }

    window.addEventListener(
      "mousemove",
      (e) => {
        mx = e.clientX;
        my = e.clientY;
        const t = e.target;
        let isPointer = false;
        if (t && typeof t.closest === "function") {
          isPointer = !!t.closest(POINTER);
        }
        arrow.classList.toggle("cursor-arrow--pointer", isPointer);
        if (!raf) raf = requestAnimationFrame(paint);
      },
      { passive: true }
    );

    document.documentElement.addEventListener("mouseleave", () => {
      arrow.classList.add("cursor-arrow--hidden");
    });
    document.documentElement.addEventListener("mouseenter", () => {
      arrow.classList.remove("cursor-arrow--hidden");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
