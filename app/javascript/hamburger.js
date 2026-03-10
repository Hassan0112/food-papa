document.addEventListener("DOMContentLoaded", () => {
  const nav = document.getElementById("mainNavbar");
  const toggle = document.getElementById("navToggle");

  if (nav && toggle) {
    toggle.addEventListener("click", () => {
      nav.classList.toggle("open");
    });
  }
});
