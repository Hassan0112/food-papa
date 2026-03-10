/**
 * Restaurant Card Filter (Category Buttons + Search)
 * ------------------------------------------------------------
 * Scope: ONLY inside [data-restaurants-root]
 * - Filters restaurant cards by:
 *   1) Category (data-category)
 *   2) Search query (restaurant name + cuisine text)
 * - No impact on restaurant show page menu filtering
 */
function initRestaurantFilters() {
  const restaurantsRoot = document.querySelector("[data-restaurants-root]");
  if (!restaurantsRoot) return;

  // Turbo + caching protection
  if (restaurantsRoot.dataset.restaurantFiltersInit === "true") return;
  restaurantsRoot.dataset.restaurantFiltersInit = "true";

  // Cache UI nodes inside restaurantsRoot only
  const filterBtns = Array.from(
    restaurantsRoot.querySelectorAll(".restaurant-filter-btn")
  );

  const cards = Array.from(
    restaurantsRoot.querySelectorAll(".menu-card")
  );

  // Home-search input (scoped)
  const searchInput =
    restaurantsRoot.querySelector(".restaurant-search-input") ||
    restaurantsRoot.querySelector("#searchInput"); // fallback if you keep the ID

  if (filterBtns.length === 0 || cards.length === 0) return;

  let activeCategory = "all";
  let activeQuery = "";

  function normalize(str) {
    return (str || "").toLowerCase().trim();
  }

  function getCardSearchText(card) {
    // Target the restaurant name + food type/cuisine text (from your markup)
    const name = card.querySelector(".menu-restaurant")?.textContent;
    const cuisine = card.querySelector(".menu-item-name")?.textContent;

    // Also include data-category as a searchable keyword (optional but useful)
    const category = card.dataset.category;

    return normalize(`${name || ""} ${cuisine || ""} ${category || ""}`);
  }

  function applyFilters() {
    cards.forEach((card) => {
      const cardCategory = normalize(card.dataset.category || "all");

      const matchesCategory =
        activeCategory === "all" || cardCategory === activeCategory;

      const matchesSearch =
        activeQuery === "" || getCardSearchText(card).includes(activeQuery);

      const matches = matchesCategory && matchesSearch;

      card.style.display = matches ? "" : "none";
    });
  }

  // CATEGORY BUTTON HANDLERS
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();

      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      activeCategory = normalize(btn.dataset.category || "all");
      applyFilters();
    });
  });

  // SEARCH HANDLER (home only, scoped)
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      activeQuery = normalize(e.target.value);
      applyFilters();
    });

    // Optional: ESC clears search quickly (nice UX)
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.target.value = "";
        activeQuery = "";
        applyFilters();
      }
    });
  }

  // Initial render
  applyFilters();
}

document.addEventListener("DOMContentLoaded", initRestaurantFilters);
document.addEventListener("turbo:load", initRestaurantFilters);
