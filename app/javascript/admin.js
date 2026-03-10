// app/javascript/admin.js
// ------------------------------------------------------------
// Admin-only JS entrypoint.
// This file powers interactive admin UI behavior:
// - Sync page title into the top header (based on current page content)
// - Mobile sidebar open/close (burger + backdrop + ESC key)
// - Dark mode toggle (persists in localStorage)
// - Profile dropdown open/close (click + outside click + ESC key)
// - Loads ActionCable channels only for admin pages (e.g., notifications)
// ------------------------------------------------------------

// Small DOM helpers for cleaner code
function qs(selector, root = document) {
  return root.querySelector(selector);
}

function qsa(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

// ------------------------------------------------------------
// 1) Header Title Sync
// Reads <div data-page-title="..."> inside #admin_content and updates header title.
// Works with Turbo navigation (frame swaps).
// ------------------------------------------------------------
function syncAdminHeaderTitle() {
  const marker = qs("#admin_content [data-page-title]");
  const title = marker?.dataset.pageTitle;
  const header = qs(".admin-header__title");

  if (title && header) header.textContent = title;
}

// ------------------------------------------------------------
// 2) Sidebar Toggle (mobile)
// Assumes these exist in layout:
// - [data-role="sidebar"]          => the sidebar element
// - [data-role="sidebar-backdrop"] => overlay behind sidebar (mobile)
// - [data-role="sidebar-toggle"]   => burger button in header
// ------------------------------------------------------------
function setSidebarOpen(isOpen) {
  const sidebar = qs('[data-role="sidebar"]');
  const backdrop = qs('[data-role="sidebar-backdrop"]');
  const toggleBtn = qs('[data-role="sidebar-toggle"]');

  if (!sidebar || !backdrop || !toggleBtn) return;

  sidebar.classList.toggle("is-open", isOpen);
  backdrop.classList.toggle("is-open", isOpen);
  toggleBtn.setAttribute("aria-expanded", String(isOpen));
}

function initSidebar() {
  const toggleBtn = qs('[data-role="sidebar-toggle"]');
  const backdrop = qs('[data-role="sidebar-backdrop"]');

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => setSidebarOpen(true));
  }

  if (backdrop) {
    backdrop.addEventListener("click", () => setSidebarOpen(false));
  }

  // ESC closes the sidebar for accessibility / keyboard navigation
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setSidebarOpen(false);
  });
}

// ------------------------------------------------------------
// 3) Theme Toggle (light/dark)
// Stores selection in localStorage and applies to <html data-theme="...">.
// Assumes a button exists: [data-role="theme-toggle"].
// ------------------------------------------------------------
function initThemeToggle() {
  const btn = qs('[data-role="theme-toggle"]');
  if (!btn) return;

  const root = document.documentElement;

  // Load saved theme if available
  const saved = localStorage.getItem("admin_theme");
  if (saved) root.setAttribute("data-theme", saved);

  btn.addEventListener("click", () => {
    const current = root.getAttribute("data-theme") || "light";
    const next = current === "dark" ? "light" : "dark";

    root.setAttribute("data-theme", next);
    localStorage.setItem("admin_theme", next);
  });
}

// ------------------------------------------------------------
// 4) Profile Dropdown (header)
// Assumes these exist:
// - [data-role="profile-btn"]
// - [data-role="profile-menu"] with data-state="closed|open"
// ------------------------------------------------------------
function initProfileDropdown() {
  const btn = qs('[data-role="profile-btn"]');
  const menu = qs('[data-role="profile-menu"]');

  if (!btn || !menu) return;

  function open() {
    menu.dataset.state = "open";
    btn.setAttribute("aria-expanded", "true");
  }

  function close() {
    menu.dataset.state = "closed";
    btn.setAttribute("aria-expanded", "false");
  }

  function toggle() {
    menu.dataset.state === "open" ? close() : open();
  }

  // Toggle dropdown on button click
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggle();
  });

  // Click outside closes dropdown
  document.addEventListener("click", () => close());

  // ESC closes dropdown
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
}

// ------------------------------------------------------------
// 5) Active Sidebar Link Sync (optional, but improves UX)
// If your sidebar links include: data-nav-path="/admin/users"
// This marks the correct item active even for nested routes like /admin/users/123.
// ------------------------------------------------------------
function syncActiveNav() {
  const path = window.location.pathname;
  const links = qsa(".admin-sidebar__item[data-nav-path]");

  links.forEach((link) => {
    const navPath = link.dataset.navPath;
    const isActive = navPath && path.startsWith(navPath);

    link.classList.toggle("is-active", isActive);

    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

// ------------------------------------------------------------
// 6) Boot function
// Ensures all UI behaviors are initialized whenever Turbo renders a page/frame.
// ------------------------------------------------------------
function bootAdminUI() {
  initSidebar();
  initThemeToggle();
  initProfileDropdown();
  syncActiveNav();
  syncAdminHeaderTitle();
}

// Full page load (Turbo)
document.addEventListener("turbo:load", bootAdminUI);

// Frame load (Turbo Frame swaps) - only re-sync what's needed
document.addEventListener("turbo:frame-load", (e) => {
  if (e.target?.id === "admin_content") {
    syncActiveNav();
    syncAdminHeaderTitle();
  }
});

// ------------------------------------------------------------
// 7) Admin-only ActionCable channels
// Keeps real-time features limited to admin pages.
// ------------------------------------------------------------
import "channels";
