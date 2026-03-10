import consumer from "./consumer";

function currentRestaurantId() {
  const el = document.querySelector('meta[name="current-restaurant-id"]');
  return el ? el.content : null;
}

function showToast({ title, message }) {
  const stack = document.getElementById("toastStack");
  if (!stack) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `
    <div class="toast__title">${title}</div>
    <div class="toast__msg">${message}</div>
  `;

  stack.appendChild(toast);

  // Auto-dismiss after 4 seconds
  setTimeout(() => {
    toast.classList.add("toast--hide");
    setTimeout(() => toast.remove(), 1000);
  }, 4000);
}

const rid = currentRestaurantId();

if (rid) {
  consumer.subscriptions.create(
    { channel: "RestaurantOrdersChannel", restaurant_id: rid },
    {
      received(data) {
        if (data?.type === "new_order") {
          showToast({
            title: `New Order #${data.order_id}`,
            message: `Total: $${data.total_amount} • Status: ${data.status} • ${data.placed_at}`
          });
        }
      }
    }
  );
}
