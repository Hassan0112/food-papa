// ==================================================
// CART POPUP MODULE
// --------------------------------------------------
// Responsibilities:
// 1. Open popup when item is added to cart
// 2. Display item image, name, price, quantity
// 3. Handle + / − quantity controls
// 4. Sync quantity changes with Rails backend
// 5. Allow user to close popup safely
// ==================================================

// --------------------------------------------------
// STEP -1: Wrap setup in init function
// Turbo navigation (back to menu) me DOMContentLoaded dobara nahi chalta,
// is liye turbo:load pe bhi initialize karna zaroori hai.
// --------------------------------------------------
function initCartPopupModule() {

  // ------------------------------------------------
  // STEP 0: Cache DOM element references (once)
  // ------------------------------------------------
  const overlay  = document.getElementById("cartPopupOverlay"); // popup background overlay
  const img      = document.getElementById("popupItemImage");  // item image
  const nameEl   = document.getElementById("popupItemName");   // item name text
  const qtyEl    = document.getElementById("popupQty");        // quantity number
  const plusBtn  = document.getElementById("popupPlus");       // + button
  const minusBtn = document.getElementById("popupMinus");      // − button
  const closeBtn = document.getElementById("popupCloseBtn");   // X (close) button

  // If popup is not present on this page, stop execution
  if (!overlay) return;

  // NEW: If key popup controls are missing, stop execution safely
  if (!plusBtn || !minusBtn || !closeBtn || !qtyEl) return;

  // ------------------------------------------------
  // STEP 0.5: Prevent double-binding (Turbo cache restore / multiple visits)
  // ------------------------------------------------
  if (overlay.dataset.popupBound === "1") return;
  overlay.dataset.popupBound = "1";

  // ------------------------------------------------
  // STEP 1: Internal popup state
  // ------------------------------------------------
  let currentItemId = null; // menu_item ID currently shown
  let currentQty    = 1;    // current quantity in popup
  let unitPrice     = 0;    // single item price (number)

  // NEW: Track whether this popup open is "cancellable"
  // Meaning: popup opened due to first add (0 → 1) and user can cancel via X/outside click
  let cancellableFirstAdd = false;

  // NEW: Track whether user interacted with popup (+/-)
  // If user interacts, we treat it as "confirmed", so closing should NOT rollback
  let userInteracted = false;

  // NEW: Helper to keep navbar badge behavior consistent (0 => hidden + blank)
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

  // NEW: Helper to locate the relevant menu card for current item
  function findCurrentMenuCard() {
    return document.querySelector(
      `.menu-card .qty-btn[data-item-id="${currentItemId}"]`
    )?.closest(".menu-card");
  }

  // NEW: Helper to sync menu-card UI to a given qty (and minus visibility)
  function syncMenuCardQty(qty) {
    const menuCard = findCurrentMenuCard();
    if (!menuCard) return;

    const qtyDisplay = menuCard.querySelector(".qty-count");
    const minusBtn   = menuCard.querySelector(".qty-minus");

    const q = Number(qty) || 0;

    if (qtyDisplay) {
      qtyDisplay.dataset.qty = String(q);
      qtyDisplay.textContent = String(q);

      if (q > 0) {
        qtyDisplay.classList.remove("is-hidden");
      } else {
        qtyDisplay.classList.add("is-hidden");
      }
    }

    if (minusBtn) {
      if (q >= 1) {
        minusBtn.classList.remove("is-hidden");
      } else {
        minusBtn.classList.add("is-hidden");
      }
    }
  }

  // =================================================
  // OPEN CART POPUP
  // -------------------------------------------------
  // This function is called from cart_quantity.js
  // ONLY when item is added first time (0 → 1)
  // =================================================
  window.openCartPopup = function (data) {

    currentItemId = data.id;
    currentQty    = data.qty || 1;
    unitPrice     = parseFloat(data.price);

    // NEW: popup opened on first add (0 → 1) should be cancellable
    cancellableFirstAdd = (currentQty === 1);
    userInteracted = false;

    img.src = data.image;
    nameEl.textContent = data.name;
    qtyEl.textContent  = currentQty;

    document.getElementById("popupUnitPrice")
      .textContent = unitPrice.toFixed(2);

    updateTotal();
    overlay.classList.remove("hidden");
  };

  // =================================================
  // UPDATE TOTAL PRICE
  // =================================================
  function updateTotal() {
    const total = unitPrice * currentQty;
    document.getElementById("popupTotalPrice")
      .textContent = total.toFixed(2);
  }

  // =================================================
  // CLOSE POPUP
  // =================================================
  function closeCartPopup() {
    overlay.classList.add("hidden");
  }

  // NEW: Rollback first add if user closes popup immediately
  async function rollbackFirstAddIfNeeded() {
    // Rollback only if:
    // 1) popup was opened as first add (0→1),
    // 2) user did not interact (+/-),
    // 3) currentQty is still 1 (still that initial add)
    if (!cancellableFirstAdd || userInteracted || currentQty !== 1) return;

    await fetch(`/cart/update/${currentItemId}`, {
      method: "POST",
      headers: {
        "X-CSRF-Token": document
          .querySelector('meta[name="csrf-token"]')
          .getAttribute("content"),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ quantity: 0 })
    });

    // Sync menu card UI back to 0
    syncMenuCardQty(0);

    // Update navbar cart badge (rollback removes 1)
    const cartBadge = document.getElementById("cartCount");
    if (cartBadge) {
      const badgeNow = parseInt(cartBadge.textContent || "0", 10) || 0;
      updateCartBadge(Math.max(badgeNow - 1, 0));
    }

    // Reset internal state
    currentQty = 0;
    qtyEl.textContent = "0";
    updateTotal();
  }

  // NEW: HARD CANCEL on X (remove item completely even if qty increased)
  async function cancelAndRemoveItemCompletely() {
    if (!currentItemId) return;

    const qtyToRemove = Number(currentQty) || 0;
    if (qtyToRemove <= 0) return;

    // Backend: force quantity = 0
    await fetch(`/cart/update/${currentItemId}`, {
      method: "POST",
      headers: {
        "X-CSRF-Token": document
          .querySelector('meta[name="csrf-token"]')
          .getAttribute("content"),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ quantity: 0 })
    });

    // Sync menu card UI back to 0
    syncMenuCardQty(0);

    // Navbar badge: subtract the FULL qty shown in popup
    const cartBadge = document.getElementById("cartCount");
    if (cartBadge) {
      const badgeNow = parseInt(cartBadge.textContent || "0", 10) || 0;
      updateCartBadge(Math.max(badgeNow - qtyToRemove, 0));
    }

    // Reset popup state
    currentQty = 0;
    qtyEl.textContent = "0";
    updateTotal();
  }

  // =================================================
  // INCREASE QUANTITY (+)
  // =================================================
  plusBtn.addEventListener("click", function () {

    // NEW: user interacted -> treat popup as confirmed (no rollback on close)
    userInteracted = true;
    cancellableFirstAdd = false;

    currentQty++;
    qtyEl.textContent = currentQty;
    updateTotal();

    // NEW: Sync menu-card UI + navbar badge
    syncMenuCardQty(currentQty);

    const cartBadge = document.getElementById("cartCount");
    if (cartBadge) {
      const badgeCount = (parseInt(cartBadge.textContent || "0", 10) || 0) + 1;
      updateCartBadge(badgeCount);
    }

    fetch(`/cart/add/${currentItemId}`, {
      method: "POST",
      headers: {
        "X-CSRF-Token": document
          .querySelector('meta[name="csrf-token"]')
          .getAttribute("content")
      }
    })
    .catch(function (err) {
      console.error("Cart add failed (popup):", err);
    });
  });

  // =================================================
  // DECREASE QUANTITY (−)
  // -------------------------------------------------
  // UX:
  // - Qty > 1 → decrement
  // - Qty = 1 → remove item & close popup
  // =================================================
  minusBtn.addEventListener("click", function () {

    // NEW: user interacted -> treat popup as confirmed (no rollback on close)
    userInteracted = true;
    cancellableFirstAdd = false;

    // ---------------------------------------------
    // CASE 1: Quantity greater than 1
    // ---------------------------------------------
    if (currentQty > 1) {

      currentQty--;
      qtyEl.textContent = currentQty;
      updateTotal();

      // NEW: Sync menu-card UI + navbar badge
      syncMenuCardQty(currentQty);

      const cartBadge = document.getElementById("cartCount");
      if (cartBadge) {
        const badgeCount = Math.max((parseInt(cartBadge.textContent || "0", 10) || 0) - 1, 0);
        updateCartBadge(badgeCount);
      }

      fetch(`/cart/update/${currentItemId}`, {
        method: "POST",
        headers: {
          "X-CSRF-Token": document
            .querySelector('meta[name="csrf-token"]')
            .getAttribute("content"),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ quantity: currentQty })
      })
      .catch(function (err) {
        console.error("Cart update failed (popup):", err);
      });

      return;
    }

    // ---------------------------------------------
    // CASE 2: Quantity is 1
    // Remove item completely & close popup
    // ---------------------------------------------
    fetch(`/cart/update/${currentItemId}`, {
      method: "POST",
      headers: {
        "X-CSRF-Token": document
          .querySelector('meta[name="csrf-token"]')
          .getAttribute("content"),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ quantity: 0 })
    })
    .catch(function (err) {
      console.error("Cart remove failed (popup):", err);
    });

    // Sync menu card UI back to 0
    syncMenuCardQty(0);

    // Update navbar cart badge
    const cartBadge = document.getElementById("cartCount");
    if (cartBadge) {
      const badgeCount = Math.max((parseInt(cartBadge.textContent || "0", 10) || 0) - 1, 0);
      updateCartBadge(badgeCount);
    }

    // Close popup after removal
    closeCartPopup();
  });

  // =================================================
  // CLOSE POPUP (X button)
  // =================================================
  closeBtn.addEventListener("click", async function (e) {
    e.preventDefault();
    e.stopPropagation();

    // IMPORTANT:
    // - If user only added 1 and didn’t touch +/- => rollbackFirstAddIfNeeded() will remove it
    // - If user increased quantity in popup => cancelAndRemoveItemCompletely() will remove ALL qty
    try {
      if (userInteracted) {
        await cancelAndRemoveItemCompletely();
      } else {
        await rollbackFirstAddIfNeeded();
      }
    } catch (err) {
      console.error("Cancel on X failed:", err);
    }

    closeCartPopup();
  });

  // =================================================
  // CLOSE POPUP (click outside the card)
  // =================================================
  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) {
      // IMPORTANT: Outside click should ONLY close popup (no rollback / no cancel)
      closeCartPopup();
    }
  });

}

// --------------------------------------------------
// STEP -2: Run on first load + every Turbo visit
// --------------------------------------------------
document.addEventListener("DOMContentLoaded", initCartPopupModule);
document.addEventListener("turbo:load", initCartPopupModule);

// --------------------------------------------------
// STEP -3: Turbo snapshot fix (Back button issue)
// Turbo HTML cache me dataset flags save ho jate hain,
// magar event listeners restore nahi hotay,
// is liye cache se pehle binding flag reset karo.
// --------------------------------------------------
document.addEventListener("turbo:before-cache", () => {
  const overlay = document.getElementById("cartPopupOverlay");
  if (!overlay) return;

  overlay.classList.add("hidden");
  overlay.dataset.popupBound = "0";
  delete window.openCartPopup;
});


// cart_popup_continue.js BUTTON
// ==================================================
// POPUP "CONTINUE SHOPPING" — Close-Only Controller
// --------------------------------------------------
// Business Goal:
// - When the user clicks "Continue Shopping", we close the popup UI only.
// - No rollback. No cart mutation. No backend calls.
// - This aligns with your “click outside to close” behavior.
//
// Operational Notes:
// - Turbo-friendly (runs on turbo:load)
// - Prevents duplicate listeners across Turbo navigations
// - Safe on pages where popup/button doesn't exist
// ==================================================

function initPopupContinueButton() {
  // -----------------------------------------------
  // 1) Resolve the button + popup overlay (fresh DOM)
  //    Turbo can replace DOM between visits.
  // -----------------------------------------------
  const continueBtn = document.getElementById("popupContinueBtn");
  const overlay = document.getElementById("cartPopupOverlay");

  // If we're not on a page that has the popup, exit cleanly.
  if (!continueBtn || !overlay) return;

  // -----------------------------------------------
  // 2) Duplicate-binding guard
  //    Turbo back/forward can re-run init.
  // -----------------------------------------------
  if (continueBtn.dataset.continueBound === "1") return;
  continueBtn.dataset.continueBound = "1";

  // -----------------------------------------------
  // 3) Close-only action
  //    We ONLY add the "hidden" class (same as your popup close UI).
  //    This is intentional: no cancel/rollback logic should run here.
  // -----------------------------------------------
  function closePopupUIOnly() {
    overlay.classList.add("hidden");
  }

  // -----------------------------------------------
  // 4) Click handler
  //    stopPropagation() prevents click from bubbling into other handlers.
  // -----------------------------------------------
  continueBtn.addEventListener("click", function (e) {
    e.preventDefault();     // keep UX clean (no form submits / no focus weirdness)
    e.stopPropagation();    // avoid bubbling into overlay/document handlers

    closePopupUIOnly();
  });
}

// --------------------------------------------------
// Bootstrapping
// --------------------------------------------------
document.addEventListener("DOMContentLoaded", initPopupContinueButton);
document.addEventListener("turbo:load", initPopupContinueButton);

// --------------------------------------------------
// Turbo snapshot hygiene
// - Turbo caches DOM state, but not JS listeners.
// - Reset the binding flag so it can re-bind on restore.
// --------------------------------------------------
document.addEventListener("turbo:before-cache", () => {
  const continueBtn = document.getElementById("popupContinueBtn");
  if (continueBtn) continueBtn.dataset.continueBound = "0";
});


function initPopupAddedToCartButton() {
  const addedBtn = document.getElementById("popupAddedBtn");
  const overlay = document.getElementById("cartPopupOverlay");

  if (!addedBtn || !overlay) return;

  if (addedBtn.dataset.addedBound === "1") return;
  addedBtn.dataset.addedBound = "1";

  addedBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    // Close UI only (no rollback, no cancel)
    overlay.classList.add("hidden");
  });
}

document.addEventListener("DOMContentLoaded", initPopupAddedToCartButton);
document.addEventListener("turbo:load", initPopupAddedToCartButton);

document.addEventListener("turbo:before-cache", () => {
  const addedBtn = document.getElementById("popupAddedBtn");
  if (addedBtn) addedBtn.dataset.addedBound = "0";
});


