/**
 * Stripe Checkout (Rails + Turbo) — NO alerts
 * ------------------------------------------------------------
 * Objectives:
 *  - Initialize Stripe Payment Element on first visit (no hard reload needed)
 *  - Support Turbo navigations (turbo:load)
 *  - Avoid double initialization and duplicated submit handlers
 *  - No browser alert() popups — use inline error messaging instead
 */

/**
 * Wait until Stripe.js is available on window.
 * This prevents race conditions when Stripe loads slightly late.
 */
function waitForStripe() {
  return new Promise((resolve, reject) => {
    if (typeof Stripe !== "undefined") return resolve();

    let attempts = 0;
    const maxAttempts = 50; // ~5 seconds (50 x 100ms)

    const checkInterval = setInterval(() => {
      attempts++;

      if (typeof Stripe !== "undefined") {
        clearInterval(checkInterval);
        resolve();
      } else if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        reject(new Error("Stripe.js failed to load"));
      }
    }, 100);
  });
}

/**
 * Centralized helper to show errors inline (instead of alert()).
 */
function showPaymentError(message) {
  const errorBox = document.getElementById("payment-errors");
  if (errorBox) errorBox.innerText = message || "";
}

/**
 * Main initializer (runs only on checkout page, and only once per visit).
 */
async function initCheckoutStripe() {
  // Guard: only run on checkout page where the payment form exists
  const form = document.getElementById("payment-form");
  if (!form) return;

  // Guard: prevent double init (Turbo back/forward, partial navigations)
  // IMPORTANT: "true" sirf successful init ke baad set hoga
  if (form.dataset.stripeInitialized === "true") return;

  // Mark as initializing (so we can safely retry on failure)
  form.dataset.stripeInitialized = "initializing";

  // Clear any old error message
  showPaymentError("");

  // Wait for Stripe.js to be ready
  try {
    await waitForStripe();
  } catch (e) {
    console.error(e);
    showPaymentError("Payment system failed to load. Please refresh the page.");

    // IMPORTANT: allow retry (Stripe might load after this)
    form.dataset.stripeInitialized = "false";
    return;
  }

  // Public key from meta tag <meta name="stripe-public-key" content="...">
  const publicKey =
    document.querySelector('meta[name="stripe-public-key"]')?.content;

  if (!publicKey || publicKey === "pk_test_placeholder") {
    showPaymentError("Payment system not configured. Please contact support.");
    form.dataset.stripeInitialized = "false";
    return;
  }

  // Rails CSRF token for secure POST request
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content;
  if (!csrfToken) {
    console.error("CSRF token missing!");
    showPaymentError("Security token missing. Please refresh and try again.");
    form.dataset.stripeInitialized = "false";
    return;
  }

  // Ensure Stripe mount container exists
  const paymentElementContainer = document.getElementById("payment-element");
  if (!paymentElementContainer) {
    console.error("Payment element container not found!");
    showPaymentError("Payment UI failed to load. Please refresh and try again.");
    form.dataset.stripeInitialized = "false";
    return;
  }

  // If Turbo cached an old instance, unmount it cleanly
  try {
    if (form.__stripePaymentElement && typeof form.__stripePaymentElement.unmount === "function") {
      form.__stripePaymentElement.unmount();
    }
  } catch (e) {
    console.warn("Stripe unmount warning:", e);
  }

  // Clear container to avoid stale Stripe DOM when Turbo caches pages
  paymentElementContainer.innerHTML = "";

  // Initialize Stripe client
  const stripe = Stripe(publicKey);

  try {
    /**
     * Create PaymentIntent on the server and receive client_secret.
     * Expected JSON:
     *  - { client_secret: "...", payment_intent_id: "pi_..." }
     */
    const response = await fetch("/checkout/pay", {
      method: "POST",
      headers: {
        "X-CSRF-Token": csrfToken,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({}),
    });

    // If backend accidentally redirected (HTML), JSON parse break hota hai
    const contentType = response.headers.get("content-type") || "";
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    if (!contentType.includes("application/json")) {
      throw new Error("Server did not return JSON. Check /checkout/pay response (maybe redirect/HTML).");
    }

    const data = await response.json();

    if (!data.client_secret) {
      console.error("PaymentIntent error payload:", data);
      showPaymentError(data.error || "Failed to initialize payment. Please try again.");
      form.dataset.stripeInitialized = "false";
      return;
    }

    // Use explicit ID if provided, else derive from client_secret format
    const paymentIntentId =
      data.payment_intent_id || data.client_secret.split("_secret_")[0];

    /**
     * Create Elements bound to this PaymentIntent (Payment Element mode).
     */
    const elements = stripe.elements({ clientSecret: data.client_secret });
    const paymentElement = elements.create("payment");

    // Mount the Payment Element UI
    paymentElement.mount("#payment-element");

    // Keep reference for cleanup (Turbo cache)
    form.__stripePaymentElement = paymentElement;

    /**
     * Attach submit handler once.
     * This avoids stacking handlers across Turbo navigations.
     *
     * IMPORTANT: We remove old handler before re-attaching
     * (Turbo cache me old handler reh sakta hai)
     */
    if (form.__stripeSubmitHandler) {
      form.removeEventListener("submit", form.__stripeSubmitHandler);
    }

    form.__stripeSubmitHandler = async (e) => {
      e.preventDefault();

      const submitButton = document.getElementById("submit-button");

      // Disable submit button during processing to avoid duplicate payments
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Processing...";
      }

      // Clear any old error message (no alert popups)
      showPaymentError("");

      /**
       * Confirm payment:
       * - May redirect for authentication (3DS) if required
       * - redirect: "if_required" keeps UX smooth when no redirect is needed
       */
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url:
            window.location.origin +
            "/checkout/success?payment_intent=" +
            paymentIntentId,
        },
        redirect: "if_required",
      });

      if (result.error) {
        // Inline error only — no alert()
        showPaymentError(result.error.message || "Payment failed. Please try again.");

        // Re-enable button for retry
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = "Pay Now";
        }
        return;
      }

      // If payment succeeded without redirect, go to success page
      const finalPaymentIntentId = result.paymentIntent?.id || paymentIntentId;
      window.location.href =
        "/checkout/success?payment_intent=" + finalPaymentIntentId;
    };

    form.addEventListener("submit", form.__stripeSubmitHandler);

    // SUCCESS: mark initialized only at the end
    form.dataset.stripeInitialized = "true";
  } catch (error) {
    console.error("Checkout error:", error);
    showPaymentError("An error occurred. Please refresh the page and try again.");

    // IMPORTANT: allow retry
    form.dataset.stripeInitialized = "false";
  }
}

/**
 * Lifecycle hooks:
 * - DOMContentLoaded: full page load
 * - turbo:load: Turbo navigation (common in Rails 7)
 */
document.addEventListener("DOMContentLoaded", initCheckoutStripe);
document.addEventListener("turbo:load", initCheckoutStripe);

/**
 * Turbo caches the page for back/forward navigation.
 * We clean the Stripe mount container so the next visit initializes cleanly.
 */
document.addEventListener("turbo:before-cache", () => {
  const el = document.getElementById("payment-element");
  if (el) el.innerHTML = "";

  const form = document.getElementById("payment-form");
  if (form) {
    // Remove submit handler to avoid “dead form” on back
    if (form.__stripeSubmitHandler) {
      form.removeEventListener("submit", form.__stripeSubmitHandler);
      form.__stripeSubmitHandler = null;
    }

    // Unmount old element if possible
    try {
      if (form.__stripePaymentElement && typeof form.__stripePaymentElement.unmount === "function") {
        form.__stripePaymentElement.unmount();
      }
    } catch (e) {}
    form.__stripePaymentElement = null;

    // Reset init flag for next visit
    form.dataset.stripeInitialized = "false";
  }
});
