class RestaurantOrdersChannel < ApplicationCable::Channel
  def subscribed
    # Guardrail: only allow restaurant_admins to subscribe
    reject unless current_user&.role == "restaurant_admin" || current_user&.role == 4


    # current_restaurant should be resolvable for restaurant_admin
    # If you already have a helper in Restaurants::BaseController, reuse similar logic here.
    restaurant_id = params[:restaurant_id].to_i
    reject if restaurant_id <= 0

    # Stream for only this restaurant
    stream_from "restaurant_orders:#{restaurant_id}"  end
end
