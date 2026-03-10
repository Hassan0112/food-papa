// ============================================
// HERO SLIDER (2 DOTS)
// --------------------------------------------
// • Dot click se slide change
// • Auto-rotate every 2 seconds
// • Turbo friendly (turbo:load)
// • Double-binding guard + interval cleanup
// ============================================

if (!window.__heroDotsBound) {
  window.__heroDotsBound = true;

  // --------------------------------------------
  // GLOBAL TIMER HANDLE
  // (Turbo navigation me multiple intervals stack na hon)
  // --------------------------------------------
  window.__heroSliderInterval = window.__heroSliderInterval || null;

  // --------------------------------------------
  // STEP 0: INIT FUNCTION (runs on DOMContentLoaded + turbo:load)
  // --------------------------------------------
  function initHeroDots() {
    const slider = document.getElementById("home");
    const track  = slider?.querySelector(".hero-track");
    const dotsEl = document.getElementById("heroDots");
    if (!slider || !track || !dotsEl) return;

    const slides = Array.from(track.querySelectorAll(".hero-slide"));
    const dots   = Array.from(dotsEl.querySelectorAll(".dot"));
    if (slides.length === 0 || slides.length !== dots.length) return;

    // --------------------------------------------
    // STEP 0.1: Prevent double click-binding on same DOM
    // --------------------------------------------
    if (dotsEl.dataset.bound === "true") return;
    dotsEl.dataset.bound = "true";

    let index = 0;

    // --------------------------------------------
    // STEP 1: Set active slide + dot
    // --------------------------------------------
    function setActive(i) {
      index = Math.max(0, Math.min(i, slides.length - 1));
      track.style.transform = `translateX(-${index * 100}%)`;

      dots.forEach(d => d.classList.remove("is-active"));
      slides.forEach(s => s.classList.remove("is-active"));

      dots[index].classList.add("is-active");
      slides[index].classList.add("is-active");
    }

    // --------------------------------------------
    // STEP 2: Next slide (loop)
    // --------------------------------------------
    function nextSlide() {
      const next = (index + 1) % slides.length;
      setActive(next);
    }

    // --------------------------------------------
    // STEP 3: Auto-rotate every 2 seconds
    // (reset on user click for better UX)
    // --------------------------------------------
    function startAuto() {
      if (window.__heroSliderInterval) {
        clearInterval(window.__heroSliderInterval);
        window.__heroSliderInterval = null;
      }
      window.__heroSliderInterval = setInterval(nextSlide, 3000);
    }

    // --------------------------------------------
    // STEP 4: Dot click handler
    // --------------------------------------------
    dotsEl.addEventListener("click", function (e) {
      const btn = e.target.closest(".dot");
      if (!btn) return;

      const i = parseInt(btn.dataset.index || "0", 10);
      setActive(i);

      // Reset timer after manual navigation
      startAuto();
    });

    // --------------------------------------------
    // STEP 5: Default state
    // --------------------------------------------
    setActive(0);
    startAuto();
  }

  // --------------------------------------------
  // STEP 6: Turbo cache cleanup
  // (interval clear + re-init allowed)
  // --------------------------------------------
  document.addEventListener("turbo:before-cache", function () {
    if (window.__heroSliderInterval) {
      clearInterval(window.__heroSliderInterval);
      window.__heroSliderInterval = null;
    }

    const dotsEl = document.getElementById("heroDots");
    if (dotsEl) dotsEl.dataset.bound = "false";
  });

  // --------------------------------------------
  // STEP 7: Run on first load + every Turbo visit
  // --------------------------------------------
  document.addEventListener("DOMContentLoaded", initHeroDots);
  document.addEventListener("turbo:load", initHeroDots);
}
