/**
 * Menu Filter + Search (Category Buttons) + View More
 * ------------------------------------------------------------
 * Goals:
 * - Filter menu items by category (All / Burger / Pizza etc.)
 * - Search menu items by name (h3 text)
 * - View More: initially show limited cards, expand to show all
 * - Turbo-safe (works with turbo:load + avoids duplicate listeners)
 *
 * Assumptions:
 * - <section data-menu-root> wraps the whole menu UI
 * - Filter buttons have: .filter-btn + data-category="burger"
 * - Menu cards have: .menu-card + data-category="burger"
 * - Search input has: #searchInput
 * - View More button has: #viewMoreBtn
 * - Optional: data-initial-cards="6" on menu root
 */
function initMenuFilters() {
  // 1) Scope everything inside the Menu root so we don't bind globally
  //    (prevents conflicts on other pages & supports Turbo renders)
  const menuRoot = document.querySelector("[data-menu-root]");
  if (!menuRoot) return; // Not on menu page

  // 2) Cache important UI nodes inside menuRoot only
  const searchInput = menuRoot.querySelector("#searchInput");
  const filterBtns = Array.from(menuRoot.querySelectorAll(".filter-btn"));
  const viewMoreBtn = menuRoot.querySelector("#viewMoreBtn");

  // 3) Guard: if there are no filter buttons, there's nothing to initialize
  if (filterBtns.length === 0) return;

  // 4) Turbo + caching protection:
  //    - When Turbo re-visits / re-renders, this function may run again
  //    - Use a dataset flag on the menu root to prevent double event binding
  if (menuRoot.dataset.menuFiltersInit === "true") return;
  menuRoot.dataset.menuFiltersInit = "true";

  // 4.1) View More config:
  // - Read initial limit from data-initial-cards (fallback: 6)
  const initialCount = parseInt(menuRoot.dataset.initialCards || "6", 10);

  // 4.2) View More state:
  // - Store expansion state on menuRoot dataset so it survives predictable flows
  if (!menuRoot.dataset.menuExpanded) menuRoot.dataset.menuExpanded = "false";

  // 5) Single source of truth (current filter state)
  let activeCategory = "all"; // default: show all items
  let activeQuery = "";       // default: no search filter

  // 6) Always read cards from DOM (safe for partial updates / Turbo)
  function getCards() {
    return Array.from(menuRoot.querySelectorAll(".menu-card"));
  }

  /**
   * 7) Apply category + search filters + view more limit to all menu cards
   * - Category match: card.dataset.category === activeCategory
   * - Search match: card <h3> includes activeQuery
   * - View More:
   *    - collapsed => show first N matching cards only
   *    - expanded  => show all matching cards
   */
  function applyFilters() {
    const cards = getCards();
    const expanded = (menuRoot.dataset.menuExpanded === "true");

    // 7.1) First pass: compute which cards match
    const matchedCards = [];

    cards.forEach((card) => {
      // Category from HTML: data-category="pizza"
      const cat = (card.dataset.category || "").toLowerCase().trim();

      // Category condition:
      // - if "all" => allow everything
      // - otherwise exact match
      const matchesCategory =
        activeCategory === "all" || cat === activeCategory;

      // Search condition:
      // - match text inside card title (<h3>)
     // Prefer the actual menu item name (your card uses <p class="menu-item-name">)
      const nameText = (
        card.querySelector(".menu-item-name")?.textContent ||
        card.querySelector(".menu-restaurant")?.textContent || // fallback
        card.textContent || ""
      ).toLowerCase().trim();
      const matchesSearch = nameText.includes(activeQuery);

      const matches = matchesCategory && matchesSearch;

      // Show/hide based on filter/search
      card.style.display = matches ? "" : "none";

      // Always reset viewmore hidden class before we re-apply it
      card.classList.remove("is-hidden-by-viewmore");

      if (matches) matchedCards.push(card);
    });

    // 7.2) View More logic (only applies to matched cards)
    if (!expanded) {
      matchedCards.forEach((card, index) => {
        if (index >= initialCount) {
          card.classList.add("is-hidden-by-viewmore");
        }
      });

      // Show View More only if we actually have more than initialCount matches
      if (viewMoreBtn) {
        if (matchedCards.length > initialCount) {
          viewMoreBtn.classList.remove("is-hidden");
        } else {
          viewMoreBtn.classList.add("is-hidden");
        }
      }
    } else {
      // Expanded => show all matches, hide button
      if (viewMoreBtn) viewMoreBtn.classList.add("is-hidden");
    }
  }

  // 8) SEARCH INPUT HANDLER
  //    Updates activeQuery as user types and re-filters cards
  if (searchInput) {
    searchInput.addEventListener("input", () => {
      activeQuery = searchInput.value.toLowerCase().trim();

      // Reset View More to collapsed when user changes query
      menuRoot.dataset.menuExpanded = "false";

      applyFilters();
    });
  }

  // 9) CATEGORY BUTTON HANDLERS
  //    - Toggle active class for UI feedback
  //    - Update activeCategory + re-filter cards
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault(); // defensive: avoid default navigation/submit behavior

      // Remove active from all buttons, then activate clicked one
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      // Read category from button data attribute
      activeCategory = (btn.dataset.category || "all").toLowerCase().trim();

      // Reset View More to collapsed when category changes
      menuRoot.dataset.menuExpanded = "false";

      // Re-apply filters
      applyFilters();
    });
  });

  // 9.1) VIEW MORE HANDLER
  if (viewMoreBtn) {
    viewMoreBtn.addEventListener("click", (e) => {
      e.preventDefault();

      // Expand and re-apply to show all matching cards
      menuRoot.dataset.menuExpanded = "true";
      applyFilters();
    });
  }

  // 10) Baseline render on init (so default state applies immediately)
  applyFilters();
}

/**
 * Bootstrapping hooks
 * ------------------------------------------------------------
 * - DOMContentLoaded: normal full page load
 * - turbo:load: Turbo navigation load
 */
document.addEventListener("DOMContentLoaded", initMenuFilters);
document.addEventListener("turbo:load", initMenuFilters);
