// app/javascript/user_dropdown.js
// ------------------------------------------------------------
// Stable dropdown toggle (click-based)
// - Multiple dropdowns supported
// - Turbo-safe: re-init on turbo:load
// - Closes on outside click + ESC
// ------------------------------------------------------------

function initUserDropdowns() {
  const roots = Array.from(document.querySelectorAll("[data-user-dropdown]"));
  if (roots.length === 0) return;

  roots.forEach((root) => {
    // Prevent duplicate binding per element (Turbo visits)
    if (root.dataset.bound === "true") return;
    root.dataset.bound = "true";

    const btn = root.querySelector("[data-user-dropdown-button]");
    const menu = root.querySelector("[data-user-dropdown-menu]");
    if (!btn || !menu) return;

    const open = () => {
      root.classList.add("is-open");
      btn.setAttribute("aria-expanded", "true");
    };

    const close = () => {
      root.classList.remove("is-open");
      btn.setAttribute("aria-expanded", "false");
    };

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      root.classList.contains("is-open") ? close() : open();
    });

    document.addEventListener("click", (e) => {
      if (!root.contains(e.target)) close();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  });
}

document.addEventListener("DOMContentLoaded", initUserDropdowns);
document.addEventListener("turbo:load", initUserDropdowns);

document.addEventListener("turbo:before-cache", () => {
  document.querySelectorAll("[data-user-dropdown]").forEach((root) => {
    root.dataset.bound = "false";
    root.classList.remove("is-open");
  });
});
