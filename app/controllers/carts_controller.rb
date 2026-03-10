class CartsController < ApplicationController
  # -------------------------------
  # Cart Session Contract
  # session[:cart]               => { "menu_item_id" => qty }
  # session[:cart_restaurant_id] => restaurant ID that owns this cart
  # -------------------------------

  def show
    ensure_cart_initialized

    # Build cart line items for UI
    @cart_items = session[:cart].map do |menu_item_id, qty|
      item = MenuItem.find(menu_item_id)

      {
        menu_item: item,
        quantity: qty,
        subtotal: item.price * qty
      }
    end

    @total = @cart_items.sum { |i| i[:subtotal] }
  end

  # -------------------------------
  # Mini cart (drawer + badge sync)
  # -------------------------------
  def mini
    ensure_cart_initialized

    items = session[:cart].map do |id, qty|
      item = MenuItem.find(id)

      {
        id: id.to_s,
        name: item.name,
        price: item.price,
        quantity: qty,
        subtotal: item.price * qty
      }
    end

    total = items.sum { |i| i[:subtotal] }
    cart_count = items.sum { |i| i[:quantity].to_i }

    respond_to do |format|
      format.html { render partial: "home/mini_cart", locals: { items: items, total: total } }
      format.json { render json: { items: items, total: total, cart_count: cart_count } }
    end
  end

  # -------------------------------
  # Add item to cart (Single Restaurant Guard)
  #
  # Behavior:
  # 1) If cart is empty => lock cart to that restaurant
  # 2) If cart already locked to another restaurant => clear cart and re-lock
  # 3) Then add item quantity
  # -------------------------------
  def add_item
    ensure_cart_initialized

    item_id = params[:menu_item_id].to_s
    item = MenuItem.find(item_id)

    enforce_single_restaurant!(incoming_restaurant_id: item.restaurant_id)

    session[:cart][item_id] ||= 0
    session[:cart][item_id] += 1

    # If you want to stay on same page (for popup UX), prefer JSON in your JS flow.
    # Keeping HTML redirect for your existing flow:
    redirect_to cart_path, notice: "Item added successfully"
  end

  # -------------------------------
  # Update quantity (Single Restaurant Guard)
  #
  # Use-case:
  # - +/- buttons on cards or cart page
  #
  # Important:
  # - If quantity becomes 0 => remove item
  # - If cart becomes empty => also clear cart_restaurant_id
  # -------------------------------
  def update_quantity
    ensure_cart_initialized                #User ne "Add to cart" button dabaya 
                                           # :menu_item_id ye routes se a rahi ha params se item ka ID mila            
    item_id = params[:menu_item_id].to_s     #Session ke andar cart hash check hota hai
    qty     = params[:quantity].to_i

    # Optional but recommended:
    # If restaurant_id is passed from UI, use it to detect leaving/switching context.
    if params[:restaurant_id].present?
      enforce_single_restaurant!(incoming_restaurant_id: params[:restaurant_id].to_i)
    end

    if qty <= 0
      session[:cart].delete(item_id)
    else
      session[:cart][item_id] = qty
    end

    cleanup_cart_if_empty!

    cart_count = session[:cart].values.sum

    respond_to do |format|
      format.html { redirect_to cart_path }
      format.json { render json: { ok: true, cart_count: cart_count } }
    end
  end

  # -------------------------------
  # Remove item
  # -------------------------------
  def remove_item
    ensure_cart_initialized

    session[:cart].delete(params[:menu_item_id].to_s)
    cleanup_cart_if_empty!

    cart_count = session[:cart].values.sum

    respond_to do |format|
      format.html { redirect_to cart_path, notice: "Item removed." }
      format.json { render json: { ok: true, cart_count: cart_count } }
    end
  end

  private

  # Ensure session keys exist so the rest of controller stays stable
  def ensure_cart_initialized
    session[:cart] ||= {}
  end

  # -------------------------------
  # Enforce "single restaurant cart"
  #
  # If the cart is already bound to a restaurant and the incoming restaurant differs:
  # - Clear cart (set to zero)
  # - Re-bind to new restaurant
  #
  # This covers:
  # - User tries to add item from different restaurant
  # - User navigated to another restaurant and performs cart actions
  # -------------------------------
  def enforce_single_restaurant!(incoming_restaurant_id:)
    incoming_restaurant_id = incoming_restaurant_id.to_i
    current_cart_restaurant_id = session[:cart_restaurant_id].to_i

    # If cart is empty, just bind it to incoming restaurant.
    if session[:cart].blank?
      session[:cart_restaurant_id] = incoming_restaurant_id
      return
    end

    # If cart has items but restaurant mismatches => reset cart to zero.
    if current_cart_restaurant_id.present? && current_cart_restaurant_id != 0 &&
       current_cart_restaurant_id != incoming_restaurant_id
      reset_cart!
      session[:cart_restaurant_id] = incoming_restaurant_id
    end

    # If restaurant_id was not yet set but cart has items (legacy state) => bind it
    if session[:cart_restaurant_id].blank?
      session[:cart_restaurant_id] = incoming_restaurant_id
    end
  end

  # Clear cart and restaurant binding
  def reset_cart!
    session[:cart] = {}
    session[:cart_restaurant_id] = nil
  end

  # If cart became empty after removals, remove restaurant lock too.
  def cleanup_cart_if_empty!
    if session[:cart].blank?
      session[:cart_restaurant_id] = nil
    end
  end
end



# session[:cart] ek temporary storage hota hai jo har user ke browser ke liye unique hota hai.

# Iska matlab:

# Jab koi user website open karta hai

# Rails us user ke liye ek session banata hai

# Yeh session server par ya cookie me store hota hai

# Tum us session me kuch bhi rakh sakte ho (hash, array, values)

# session[:cart] basically ek HASH hai (key-value storage).