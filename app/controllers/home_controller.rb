class HomeController < ApplicationController
  layout "public"

  def index
    # Restaurants for Home restaurant-cards (Foodpanda-style)
    @restaurants = Restaurant.order(:name)

    # If you still need menu items somewhere else, keep it,
    # but your Home target-state is restaurant cards, not items.
    @menu_items = MenuItem.where(status: "available").includes(:restaurant).order(:name)
  end
end
