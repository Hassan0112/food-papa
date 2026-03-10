// ============================================
// CART QUANTITY HANDLER (Add with + / − buttons)
// --------------------------------------------
// • Updates menu-card quantity UI
// • Syncs backend cart state
// • Updates navbar cart badge
// • Opens popup only on first add (0 → 1)
// • Shows minus button when quantity ≥ 1
// • Prevents double-trigger / auto-add bugs
// ============================================

// -----------------------------------------
// HELPER FUNCTION
// Controls visibility of minus (−) button
// Rule:
//   qty >= 1 → SHOW minus
//   qty == 0 → HIDE minus
// -----------------------------------------
function syncMinusVisibility(menuCardEl, qty) {
  if (!menuCardEl) return;
  const minusBtn = menuCardEl.querySelector(".qty-minus");
  if (!minusBtn) return;

  if (qty >= 1) {
    minusBtn.classList.remove("is-hidden");
  } else {
    minusBtn.classList.add("is-hidden");
  }
}

// -----------------------------------------
// HELPER FUNCTION
// Controls visibility + value of NAVBAR badge
// Rule:
//   count >= 1 → SHOW badge + number
//   count == 0 → HIDE badge + blank text
// -----------------------------------------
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

// -----------------------------------------
// STEP -1: Attach ONE global click listener
// (Turbo back/forward ya page restore me handlers lost nahi honge)
// -----------------------------------------
if (!window.__cartQtyClickBound) {
  window.__cartQtyClickBound = true;

  document.addEventListener("click", function (e) {
    const button = e.target.closest(".qty-btn");
    if (!button) return;

    // --------------------------------
    // STEP 2: Read item context
    // --------------------------------
    const action = button.dataset.action; // add-to-cart | remove-from-cart
    const itemId = button.dataset.itemId;

    // IMPORTANT:
    // Cart page (button_to forms) me .qty-btn ho sakta hai
    // magar data-action / data-item-id nahi hota.
    // Aisi situation me JS intercept mat kare — Rails form submit hone do.
    if (!action || !itemId) return;

    // IMPORTANT:
    // Menu page me .menu-card milta hai (yahi JS flow ka target hai)
    // Agar menu-card nahi mila, to safe exit (no intercept)
    const menuCard = button.closest(".menu-card");
    if (!menuCard) return;

    // Ab menu flow handle karna hai, is liye default behavior block karo
    e.preventDefault();
    e.stopPropagation();

    const qtyDisplay = menuCard.querySelector(".qty-count");
    if (!qtyDisplay) return;

    // Current quantity before action
    let currentQty = parseInt(qtyDisplay.dataset.qty || "0", 10);
    const prevQty = currentQty;

    // --------------------------------
    // STEP 3: HANDLE ADD (+)
    // --------------------------------
    if (action === "add-to-cart") {
      currentQty += 1;

      fetch(`/cart/add/${itemId}`, {
        method: "POST",
        headers: {
          "X-CSRF-Token": document
            .querySelector('meta[name="csrf-token"]')
            .getAttribute("content"),
        },
      }).catch(function (err) {
        console.error("Cart add failed:", err);
      });
    }

    // --------------------------------
    // STEP 4: HANDLE REMOVE (−)
    // --------------------------------
    if (action === "remove-from-cart") {
      // Guard: prevent negative quantity
      if (currentQty <= 0) return;

      currentQty -= 1;

      fetch(`/cart/update/${itemId}`, {
        method: "POST",
        headers: {
          "X-CSRF-Token": document
            .querySelector('meta[name="csrf-token"]')
            .getAttribute("content"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ quantity: currentQty }),
      }).catch(function (err) {
        console.error("Cart update failed:", err);
      });
    }

    // --------------------------------
    // STEP 5: Update menu-card quantity UI
    // --------------------------------
    qtyDisplay.dataset.qty = String(currentQty);
    qtyDisplay.textContent = String(currentQty);

    if (currentQty > 0) {
      qtyDisplay.classList.remove("is-hidden");
    } else {
      qtyDisplay.classList.add("is-hidden");
    }

    // --------------------------------
    // STEP 5.1: Sync minus button visibility
    // --------------------------------
    syncMinusVisibility(menuCard, currentQty);

    // --------------------------------
    // STEP 5.2: OPEN CART POPUP
    // Only when quantity goes from 0 → 1
    // --------------------------------
    if (
      prevQty === 0 &&
      currentQty === 1 &&
      typeof window.openCartPopup === "function"
    ) {
      const itemName =
        menuCard.querySelector("h3")?.textContent?.trim() || "Item";
      const itemImage = menuCard.querySelector(".menu-img img")?.src || "";
      const rawPrice = menuCard.querySelector(".menu-price")?.textContent || "$0";
      const itemPrice = rawPrice.replace("$", "").trim();

      window.openCartPopup({
        id: itemId,
        name: itemName,
        image: itemImage,
        price: itemPrice,
        qty: 1,
      });
    }

    // --------------------------------
    // STEP 6: Update NAVBAR cart badge
    // --------------------------------
    const cartBadge = document.getElementById("cartCount");
    if (cartBadge) {
      const currentBadge = parseInt(cartBadge.textContent || "0", 10) || 0;

      const nextBadge =
        action === "add-to-cart"
          ? currentBadge + 1
          : Math.max(currentBadge - 1, 0);

      updateCartBadge(nextBadge);
    }
  });
}

// -----------------------------------------
// STEP 0: Initial UI state on page load
// Ensures quantity + minus button are correct
// (Turbo navigation me yeh har visit pe run hona chahiye)
// -----------------------------------------
function initCartQuantityUI() {
  document.querySelectorAll(".menu-card").forEach(function (menuCard) {
    const qtyDisplay = menuCard.querySelector(".qty-count");
    if (!qtyDisplay) return;

    const qty = parseInt(qtyDisplay.dataset.qty || "0", 10);

    if (qty > 0) {
      qtyDisplay.classList.remove("is-hidden");
      qtyDisplay.textContent = String(qty);
    } else {
      qtyDisplay.classList.add("is-hidden");
      qtyDisplay.textContent = "0";
    }

    syncMinusVisibility(menuCard, qty);
  });

  const cartBadge = document.getElementById("cartCount");
  if (cartBadge) {
    const n = parseInt(cartBadge.textContent || "0", 10) || 0;
    updateCartBadge(n);
  }
}

// Run on first load + every Turbo visit
document.addEventListener("DOMContentLoaded", initCartQuantityUI);
document.addEventListener("turbo:load", initCartQuantityUI);
