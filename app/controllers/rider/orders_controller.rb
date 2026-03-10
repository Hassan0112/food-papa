class Rider::OrdersController < Rider::BaseController
  def index
    @orders = Order.available_for_riders.order(created_at: :asc)
  end

  def my_orders
    @orders = current_user.assigned_orders
                          .where(status: %i[assigned picked_up out_for_delivery])
                          .order(updated_at: :desc)
  end

  def show
    @order = Order.find(params[:id])
    ensure_owner!(@order)
  end

 def claim
  order = Order.find(params[:id])
  order.claim_by!(current_user)

  # Remove from ALL riders available list
  Turbo::StreamsChannel.broadcast_remove_to(
    "rider_available_orders",
    target: ActionView::RecordIdentifier.dom_id(order)
  )

  respond_to do |format|
    format.turbo_stream do
      redirect_to rider_order_path(order), notice: "Order claimed."
    end

    format.html do
      redirect_to rider_order_path(order), notice: "Order claimed."
    end

    format.json do
      render json: { ok: true, order_id: order.id }, status: :ok
    end
  end
  rescue Order::AlreadyClaimed
    respond_to do |format|
      format.turbo_stream do
        redirect_to rider_orders_path, alert: "Order already claimed by another rider."
      end
      format.html do
        redirect_to rider_orders_path, alert: "Order already claimed by another rider."
      end
      format.json do
        render json: { error: "Order already claimed by another rider." }, status: :conflict
      end
    end
  end

  def confirm_pickup
    order = Order.find(params[:id])
    order.confirm_pickup_by!(current_user)
    redirect_to rider_order_path(order), notice: "Pickup confirmed."
  rescue Order::InvalidPickup => e
    redirect_to rider_order_path(order), alert: e.message
  end

  def start_delivery
    order = Order.find(params[:id])
    order.start_delivery_by!(current_user)
    redirect_to rider_order_path(order), notice: "Order is now out for delivery."
  rescue Order::InvalidTransition => e
    redirect_to rider_order_path(order), alert: e.message
  end

  def mark_delivered
    order = Order.find(params[:id])
    order.mark_delivered_by!(current_user)
    redirect_to rider_order_path(order), notice: "Order marked as delivered."
  rescue Order::InvalidTransition => e
    redirect_to rider_order_path(order), alert: e.message
  end

  private

  def ensure_owner!(order)
    if order.rider_id.present? && order.rider_id != current_user.id
      redirect_to rider_orders_path, alert: "You cannot access this order."
    end
  end
end
