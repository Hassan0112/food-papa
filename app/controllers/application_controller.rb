class ApplicationController < ActionController::Base
  include Pundit::Authorization
  before_action :set_cart_count
  before_action :redirect_rider_to_rider_area
  before_action :redirect_restaurant_admin_to_merchant
  before_action :set_no_cache_headers


  # ------------------------------------------------------------
  # Dynamic layout selection
  # ------------------------------------------------------------
  # Rails will call the method `layout_by_resource` on every request
  # and use the returned string as the layout file name.
  #
  # Example:
  # - returns "admin"       -> uses app/views/layouts/admin.html.erb
  # - returns "application" -> uses app/views/layouts/application.html.erb
  # ------------------------------------------------------------
  layout :layout_by_resource


  rescue_from Pundit::NotAuthorizedError do
    redirect_to root_path, alert: 'You are not authorized to perform this action.'
  end

  # ============================================================
  # POST-LOGIN ROUTING
  # - Admin: always goes to dashboard
  # - Regular user: goes back to the page they were trying to access
  #   (e.g., /checkout), otherwise fallback to home
  # ============================================================

  # Login ke baad redirect
  # def after_sign_in_path_for(resource)
  #   return admin_root_path if resource.respond_to?(:admin?) && resource.admin?
  #   return rider_orders_path if resource.respond_to?(:rider?) && resource.rider?

  #   stored_location_for(resource) || root_path
  # end

  # # Signup ke baad redirect
  # def after_sign_up_path_for(resource)
  #    return rider_orders_path if resource.respond_to?(:rider?) && resource.rider?
  #   return admin_root_path if resource.respond_to?(:admin?) && resource.admin?

  #   stored_location_for(resource) || root_path
  # end


  
  private

  def set_cart_count
    # session[:cart] looks like { "5" => 2, "8" => 1 }
    # We sum quantities to show total items in cart icon
    @cart_count = session[:cart]&.values&.sum || 0
  end

  # ------------------------------------------------------------
  # Choose which layout to render for the current request
  # ------------------------------------------------------------
  # Goal:
  # - When an ADMIN is visiting Devise pages (e.g. /users/edit),
  #   we want the Admin Dashboard UI (sidebar/header) to remain consistent,
  #   so we render Devise views inside the "admin" layout.
  #
  # How it works:
  # - devise_controller?    => true only for Devise controllers
  #   (sessions, registrations, passwords, etc.)
  # - current_user&.admin?  => safe check (won't crash if current_user is nil)
  #
  # Result:
  # - Admin user on Devise pages -> "admin" layout
  # - Everyone else              -> "application" layout
  # ------------------------------------------------------------
  def layout_by_resource
    return "admin" if devise_controller? && current_user&.admin?
    "application"
  end

  #“Agar object me rider? method exist karta hai AND user rider hai, to rider orders page return karo.”
  def rider_redirect_path(resource)
    return rider_orders_path if resource.respond_to?(:rider?) && resource.rider?
  end

  def redirect_rider_to_rider_area
    return unless user_signed_in?
    return unless current_user.rider?

    # Allow rider namespace and Devise routes (login/logout/edit profile)
    return if request.path.start_with?("/rider")
    return if request.path.start_with?("/users")

    # Allow assets + turbo streams + rails internal endpoints
    return if request.path.start_with?("/rails")
    return if request.path.start_with?("/assets")

    redirect_to rider_orders_path
  end

  def redirect_restaurant_admin_to_merchant
    return unless user_signed_in?
    return unless current_user.restaurant_admin?

    # Allowed paths
    return if request.path.start_with?("/merchant")
    return if request.path.start_with?("/users")
    return if request.path.start_with?("/cable")

    # Customer pages par hi alert dikhayein
    redirect_to restaurants_root_path, alert: "Merchant account: Customer area access not allowed."
  end

  # press back button after login it send back to sign in page 
  #Yeh behavior mostly logout nahi hota — actually browser Back pe “previous page” (login form) 
  #ko cache se restore kar deta hai. Turbo + Devise ke sath yeh common hai: aap login kar ke
  #merchant dashboard pe chalay gaye, phir back dabaya to browser login page wapas dikha deta hai,
  #lekin aapka session usually still alive hota hai.
  #Kabhi kabhi aapko lagta hai logout ho gaya, kyun ke aap login page dekh rahe hote ho.

  #Login page ko cache hone se rok do
   #Aur agar user already logged-in ho, to sign_in page par aane hi na do (merchant ko dashboard pe
  def set_no_cache_headers
    return unless devise_controller?

    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
  end

end
