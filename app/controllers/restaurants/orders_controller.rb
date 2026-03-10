class Restaurants::OrdersController < Restaurants::BaseController
  before_action :set_order, only: [:show, :update_status]

  def index
    @orders = scoped_orders.order(created_at: :desc).page(params[:page]).per(20)
    @kpis = [
      { label: "Orders (7d)", value: scoped_orders.where("created_at >= ?", 7.days.ago).count, meta: "This restaurant" },
      { label: "Pending", value: scoped_orders.where(status: "pending").count },
      { label: "Preparing", value: scoped_orders.where(status: "preparing").count },
      { label: "Revenue (7d)", value: scoped_orders.where(status: "delivered").where("created_at >= ?", 7.days.ago).sum(:total_amount), meta: "Delivered only" }
    ]
  end

  def show
  end

  def update_status
    new_status = params[:status].to_s

    # Merchant-only statuses (restaurant portal scope)
    allowed = %w[pending preparing ready_for_pickup cancelled]

    unless allowed.include?(new_status)
      return redirect_to restaurants_order_path(@order), alert: "Invalid status."
    end

    @order.update!(status: new_status)
    redirect_to restaurants_order_path(@order), notice: "Order status updated."
  rescue ActiveRecord::RecordInvalid => e
    redirect_to restaurants_order_path(@order), alert: e.record.errors.full_messages.first
  end

  

   private

  def set_order
    @order = scoped_orders.find(params[:id])
  end

  def scoped_orders
    # OPTION A (best): if Order belongs_to :restaurant
    if Order.reflect_on_association(:restaurant)
      current_restaurant.orders
    else
      # OPTION B: if Order has order_items -> menu_item -> restaurant
      Order.joins(order_items: :menu_item).where(menu_items: { restaurant_id: current_restaurant.id }).distinct
    end
  end
end