class Restaurants::BaseController < ApplicationController
    layout "restaurant"
    before_action :authenticate_user!
    before_action :require_restaurant_admin!
    before_action :require_restaurant_context!

    helper_method :current_restaurant


  rescue_from ActiveRecord::RecordNotFound do
    redirect_to restaurants_root_path, alert: "Record not found."
  end

  private

  def require_restaurant_admin!
    redirect_to root_path, alert: "Access denied." unless current_user&.restaurant_admin?
  end

  def require_restaurant_context!
    redirect_to root_path, alert: "Restaurant not linked." unless current_restaurant
  end

  def current_restaurant
    current_user.restaurant
  end
end
