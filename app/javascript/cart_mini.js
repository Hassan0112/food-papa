// ============================================
// MINI CART DROPDOWN HANDLER
// Shows cart items in navbar without redirect
//
// Core strategy (single source of truth):
// - Server session[:cart] is authoritative
// - Mini cart pulls HTML from server partial
// - Badge must NEVER be guessed with -1 (qty can be > 1)
// - After any cart mutation, we re-sync badge from server JSON
// - If current page is /cart or /checkout, we soft-refresh it (Turbo replace)
// ============================================

document.addEventListener("turbo:load", function () {

  // ------------------------------------------------------------
  // STEP 0: On every Turbo visit, reconcile badge from server truth
  // Why:
  // - Badge can drift across pages if we do local math
  // - Turbo navigation doesn't guarantee full reload
  // ------------------------------------------------------------
  syncCartBadgeFromServer().catch(() => {});

  // ------------------------------------------------------------
  // STEP 1: Prevent duplicate bindings (Turbo visits)
  // Why:
  // - turbo:load can fire multiple times
  // - document listeners stack => double or triple execution
  // ------------------------------------------------------------
  if (!window.__miniCartBound) {
    window.__miniCartBound = true;

    // ----------------------------------------------------------
    // Helper: Always resolve current DOM nodes
    // Why:
    // - Turbo back/forward restores cached DOM
    // - Old references can become stale after navigation
    // ----------------------------------------------------------
    function getMiniCartElements() {
      return {
        cartToggle: document.getElementById("cartToggle"),
        cartDropdown: document.getElementById("cartDropdown"),
      };
    }

    // ----------------------------------------------------------
    // Helper: Sync menu-card quantity UI (Home/Menu page only)
    // Why:
    // - If user removes an item via mini cart,
    //   the menu card should immediately reflect qty=0
    // ----------------------------------------------------------
    function syncMenuCardQuantity(itemId, nextQty) {
      const anyBtn = document.querySelector(
        `.menu-card .qty-btn[data-item-id="${itemId}"]`
      );
      if (!anyBtn) return;

      const menuCard = anyBtn.closest(".menu-card");
      if (!menuCard) return;

      const qtyDisplay = menuCard.querySelector(".qty-count");
      const minusBtn   = menuCard.querySelector(".qty-minus");

      const q = Number(nextQty) || 0;

      // Update qty label
      if (qtyDisplay) {
        qtyDisplay.dataset.qty = String(q);
        qtyDisplay.textContent = String(q);
        qtyDisplay.classList.toggle("is-hidden", q <= 0);
      }

      // Update minus button visibility
      if (minusBtn) {
        minusBtn.classList.toggle("is-hidden", q <= 0);
      }
    }

    // ----------------------------------------------------------
    // Helper: Refresh cart-dependent pages (Cart + Checkout)
    // Why:
    // - /cart and /checkout are server-rendered snapshots
    // - After mini-cart mutation, they become stale until re-render
    //
    // Approach:
    // - Turbo.visit(..., { action: "replace" }) = soft refresh
    // - Fallback to location.reload()
    // ----------------------------------------------------------
    function refreshCartDependentPagesIfNeeded() {
      const path = window.location.pathname || "";

      const isCartPage = path === "/cart" || path.startsWith("/cart/");
      const isCheckoutPage = path === "/checkout" || path.startsWith("/checkout/");

      if (!isCartPage && !isCheckoutPage) return;

      // Close drawer first to avoid UI glitches during refresh
      const { cartDropdown } = getMiniCartElements();
      if (cartDropdown) cartDropdown.classList.add("hidden");

      if (window.Turbo && typeof window.Turbo.visit === "function") {
        window.Turbo.visit(window.location.href, { action: "replace" });
      } else {
        window.location.reload();
      }
    }

    // ----------------------------------------------------------
    // STEP 2: Toggle dropdown on cart icon click
    // - Open/close drawer
    // - When opening, pull fresh HTML partial
    // ----------------------------------------------------------
    document.addEventListener("click", function (event) {
      const { cartToggle, cartDropdown } = getMiniCartElements();
      if (!cartToggle || !cartDropdown) return;

      const toggleClicked = event.target.closest("#cartToggle");
      if (!toggleClicked) return;

      event.preventDefault();
      event.stopPropagation();

      cartDropdown.classList.toggle("hidden");

      if (!cartDropdown.classList.contains("hidden")) {
        loadMiniCart(cartDropdown);
      }
    });

    // ----------------------------------------------------------
    // STEP 3: Auto-close dropdown (click outside)
    // ----------------------------------------------------------
    document.addEventListener("click", function (event) {
      const { cartToggle, cartDropdown } = getMiniCartElements();
      if (!cartToggle || !cartDropdown) return;

      const clickedOutside =
        !cartToggle.contains(event.target) && !cartDropdown.contains(event.target);

      if (clickedOutside) cartDropdown.classList.add("hidden");
    });

    // ----------------------------------------------------------
    // STEP 4: Remove item from mini cart (X button)
    // IMPORTANT:
    // - We NEVER do "-1 badge math" anymore
    // - We ALWAYS re-sync badge from server JSON
    // - Fixes your bug where badge shows leftover numbers
    // ----------------------------------------------------------
    document.addEventListener("click", async function (event) {
      const removeBtn = event.target.closest(".mini-cart__remove");
      if (!removeBtn) return;

      const { cartDropdown } = getMiniCartElements();
      if (!cartDropdown) return;

      const row = removeBtn.closest(".mini-cart__item");
      const itemId = row?.dataset?.itemId;
      if (!itemId) return;

      event.preventDefault();
      event.stopPropagation();

      const csrf = document.querySelector('meta[name="csrf-token"]')?.content;
      if (!csrf) return;

      try {
        // ------------------------------------------
        // Server mutation: hard remove (qty = 0)
        // ------------------------------------------
        await fetch(`/cart/update/${itemId}`, {
          method: "POST",
          headers: {
            "X-CSRF-Token": csrf,
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify({ quantity: 0 })
        });

        // ------------------------------------------
        // Local UI sync (menu card -> qty 0)
        // ------------------------------------------
        syncMenuCardQuantity(itemId, 0);

        // ------------------------------------------
        // Refresh drawer HTML (latest server snapshot)
        // ------------------------------------------
        if (!cartDropdown.classList.contains("hidden")) {
          loadMiniCart(cartDropdown);
        }

        // ------------------------------------------
        // CRITICAL: Badge reconciliation from server truth
        // Fixes: leftover badge values after removing qty>1 items
        // ------------------------------------------
        await syncCartBadgeFromServer();

        // ------------------------------------------
        // If we're on /cart or /checkout, soft-refresh page content
        // ------------------------------------------
        refreshCartDependentPagesIfNeeded();

      } catch (err) {
        console.error("Mini cart remove failed:", err);
      }
    });
  }

  // ------------------------------------------------------------
  // Fetch mini cart HTML partial from Rails
  // - Uses Accept: text/html so Rails returns partial HTML
  // ------------------------------------------------------------
  function loadMiniCart(cartDropdown) {
    fetch("/cart/mini", {
      headers: { "Accept": "text/html" }
    })
      .then(response => response.text())
      .then(html => {
        renderMiniCart(cartDropdown, html);
      })
      .catch(err => {
        console.error("Mini cart load failed:", err);
        cartDropdown.innerHTML = "<p class='empty-cart'>Cart is empty</p>";
      });
  }

  // ------------------------------------------------------------
  // Render mini cart HTML inside drawer
  // ------------------------------------------------------------
  function renderMiniCart(cartDropdown, html) {
    cartDropdown.innerHTML = html;
  }

  // ------------------------------------------------------------
  // Update NAVBAR cart badge helper (UI only)
  // - This function does not "calculate", it only renders
  // ------------------------------------------------------------
  function updateCartBadge(count) {
    const cartBadge = document.getElementById("cartCount");
    if (!cartBadge) return;

    const n = Number(count) || 0;

    if (n > 0) {
      cartBadge.textContent = String(n);
      cartBadge.classList.remove("hidden");
    } else {
      cartBadge.textContent = "";
      cartBadge.classList.add("hidden");
    }
  }

  // ------------------------------------------------------------
  // Server reconciliation: single source of truth for badge
  // Why:
  // - Prevents drift when item qty > 1
  // - Prevents "badge stuck" when cart becomes empty
  //
  // REQUIREMENT:
  // - Your /cart/mini endpoint must support JSON and return cart_count
  //   (or items[] with quantities so we can compute)
  // ------------------------------------------------------------
  async function syncCartBadgeFromServer() {
    const res = await fetch("/cart/mini", {
      headers: { "Accept": "application/json" }
    });

    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("application/json")) {
      // If server didn't return JSON, we skip silently (no drift fix here)
      return;
    }

    const data = await res.json();

    // Preferred: server provides cart_count
    if (typeof data.cart_count !== "undefined") {
      updateCartBadge(data.cart_count);
      return;
    }

    // Fallback: compute from items[]
    const computed = (data.items || []).reduce((sum, it) => {
      return sum + (Number(it.quantity) || 0);
    }, 0);

    updateCartBadge(computed);
  }

  // ------------------------------------------------------------
  // Public refresh hook (called from other modules)
  // - Useful if cart_quantity.js updates server and wants mini-cart refresh
  // ------------------------------------------------------------
  window.refreshMiniCart = function () {
    const cartDropdown = document.getElementById("cartDropdown");
    if (!cartDropdown) return;

    if (!cartDropdown.classList.contains("hidden")) {
      loadMiniCart(cartDropdown);
    }

    // Also keep badge correct after any external cart change
    syncCartBadgeFromServer().catch(() => {});
  };

});

// ------------------------------------------------------------
// Turbo cache hook: close drawer before caching
// Why:
// - Prevents drawer from being "stuck open" when using back button
// ------------------------------------------------------------
document.addEventListener("turbo:before-cache", function () {
  const cartDropdown = document.getElementById("cartDropdown");
  if (cartDropdown) cartDropdown.classList.add("hidden");
});
