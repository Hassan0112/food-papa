class CheckoutsController < ApplicationController
  before_action :require_login_for_checkout

  # Checkout page (review cart before payment)
  def new
    @cart = session[:cart] || {}
    @menu_items = MenuItem.where(id: @cart.keys)
    #Cart ke andar jitni item IDs hain, un IDs ke mutabiq database se MenuItem records nikaalo
  end

  # User clicks “Pay Now” -> we create Order + Stripe PaymentIntent
  def pay
    cart = session[:cart] || {}
    return render json: { error: "Cart is empty" }, status: :bad_request if cart.empty?

    # Load menu items in one query (IDs come from session cart)
    menu_items = MenuItem.where(id: cart.keys)
    return render json: { error: "No valid items" }, status: :bad_request if menu_items.empty?

    # ----------------------------------------------------------------
    # MVP RULE (Foodpanda-style):
    # One order = one restaurant
    # If cart contains items from multiple restaurants -> block for now
    # (Later you can implement order splitting per restaurant)
    # ----------------------------------------------------------------
    restaurant_ids = menu_items.pluck(:restaurant_id).uniq
    if restaurant_ids.length != 1
      return render json: {
        error: "Cart contains items from multiple restaurants. Please checkout one restaurant at a time."
      }, status: :unprocessable_entity
    end

    restaurant_id = restaurant_ids.first
    amount = calculate_total(menu_items, cart)

    # ----------------------------------------------------------------
    # STEP 1: Create Order record (unpaid) before Stripe PaymentIntent
    # This allows mapping Stripe callbacks/webhooks to a real Order
    # ----------------------------------------------------------------
    order = Order.create!(
      user: current_user,
      restaurant_id: restaurant_id,
      status: "pending",           # operational status (pending/accepted/preparing/etc.)
      payment_status: "unpaid",    # payment lifecycle (unpaid/paid/failed/refunded)
      total_amount: amount
    )

    # ----------------------------------------------------------------
    # STEP 2: Convert cart (session hash) into order_items (line items)
    # IMPORTANT:
    # - Avoid MenuItem.find inside loop (N+1 query)
    # - Use preloaded menu_items to ensure only valid items are inserted
    # - Extra guard: ensure each item belongs to the same restaurant_id
    # ----------------------------------------------------------------
    items_by_id = menu_items.index_by { |m| m.id.to_s }

    cart.each do |menu_item_id, quantity|
      item = items_by_id[menu_item_id.to_s]
      next unless item # skip stale IDs silently (or raise if you prefer strictness)

      # Safety: enforce same restaurant
      next unless item.restaurant_id == restaurant_id

      qty = quantity.to_i
      next if qty <= 0

      order.order_items.create!(
        menu_item: item,
        quantity: qty,
        unit_price: item.price,
        subtotal: item.price * qty
      )
    end
    # ----------------------------------------------------------------
    # STEP 2.5: Notify Restaurant Portal in real-time (toast trigger)
    # Broadcast only to the restaurant that owns this order
    # ----------------------------------------------------------------
    ActionCable.server.broadcast(
      "restaurant_orders:#{order.restaurant_id}",
      {
        type: "new_order",
        order_id: order.id,
        restaurant_id: order.restaurant_id,
        total_amount: order.total_amount.to_f,
        status: order.status,
        placed_at: order.created_at.strftime("%d %b %Y %I:%M %p")
      }
    )


    # ----------------------------------------------------------------
    # STEP 3: Create Stripe PaymentIntent and store order_id in metadata
    # This is crucial for webhook-based reconciliation
    # ----------------------------------------------------------------
    payment_intent = Stripe::PaymentIntent.create(
      amount: (amount * 100).to_i, # dollars -> cents
      currency: "usd",
      metadata: {
        order_id: order.id,        # used later in success/webhook
        user_id: current_user.id
      }
    )

    render json: {
      client_secret: payment_intent.client_secret,
      order_id: order.id,
      payment_intent_id: payment_intent.id
      #mene Stripe se mila hua client_secret aur PaymentIntent ID front-end ko JSON me bhejte ho.
      #Wahan se user payment karta hai.
    }
  rescue Stripe::StripeError => e
    # Stripe-level failure (card/intent/permission)
    render json: { error: e.message }, status: :unprocessable_entity
  end

  # User returns from Stripe redirect
  def success
    @order = nil

    # Stripe sends payment_intent param on return (depending on integration)
    if params[:payment_intent].present?
      begin
        payment_intent = Stripe::PaymentIntent.retrieve(params[:payment_intent])
        order_id = payment_intent.metadata.order_id

        # Only allow the current user to fetch their own order
        @order = Order.find_by(id: order_id, user: current_user)
      rescue => e
        Rails.logger.error "Stripe success error: #{e.message}"
      end
    end

    # Fallback strategies if payment_intent is missing
    @order ||= Order.find_by(id: params[:order_id], user: current_user)
    @order ||= current_user.orders.order(created_at: :desc).first

    if @order.nil?
      redirect_to root_path, alert: "Order not found."
      return
    end

    # Clear cart only after successful return (webhook should be the source of truth later)
    session[:cart] = {}
  end

  private

  # ------------------------------------------------------------
  # Gatekeeping layer: checkout requires authentication
  # - Cart remains saved in session
  # - User is redirected to login with a clear message
  # - After login, user returns to the original checkout path
  # ------------------------------------------------------------
  def require_login_for_checkout
    return if user_signed_in?

    store_location_for(:user, request.fullpath)
    flash[:auth_banner] = "Your item is added to the cart. Please log in or sign up to proceed with checkout."
    redirect_to new_user_session_path
  end

  # Calculates total from menu_items and cart quantities (session stores string keys)
  def calculate_total(menu_items, cart)
    menu_items.sum do |item|
      qty = cart[item.id.to_s].to_i
      item.price * qty
    end
  end
end
