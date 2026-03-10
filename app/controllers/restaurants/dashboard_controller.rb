# app/controllers/restaurants/dashboard_controller.rb
class Restaurants::DashboardController < Restaurants::BaseController
  def index
    # Format guard: browser back button kabhi kabhi JSON Accept header ke sath request restore karta hai
    # Merchant dashboard HTML-only hai, so JSON ko gracefully handle karo (no crash).
    respond_to do |format|
      format.html do
        restaurant = current_restaurant

        total_items = restaurant.menu_items.count
        available   = restaurant.menu_items.where(status: "available").count
        unavailable = restaurant.menu_items.where(status: "unavailable").count

        @kpis = [
          { label: "Total menu items", value: total_items },
          { label: "Available items", value: available, meta: "Visible to customers" },
          { label: "Unavailable items", value: unavailable, meta: "Hidden / out of stock" }
        ]
      end

      # Any non-HTML format (like application/json) -> return 406 instead of UnknownFormat error
      format.any { head :not_acceptable }
    end
  end
end
