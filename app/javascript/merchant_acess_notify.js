document.addEventListener("turbo:load", () => {
  const flash = document.querySelector(".flash, .alert, .notice");
  if (!flash) return;

  setTimeout(() => {
    flash.style.transition = "opacity 0.3s ease";
    flash.style.opacity = "0";
    setTimeout(() => flash.remove(), 350);
  }, 3000);
});