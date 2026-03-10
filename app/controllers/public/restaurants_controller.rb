module Public
  class RestaurantsController < ApplicationController
    layout "public"

    def index
      @restaurants = Restaurant.with_attached_image.order(:name)
    end

    def show
      @restaurant = Restaurant.with_attached_image.find(params[:id])

      # Enforce single-restaurant cart rule
      if session[:cart].present? &&
         session[:cart_restaurant_id].present? &&
         session[:cart_restaurant_id].to_i != @restaurant.id
        session[:cart] = {}
        session[:cart_restaurant_id] = nil
      end

      @menu_items = @restaurant.menu_items.where(status: "available").order(:name)
    end
  end
end
