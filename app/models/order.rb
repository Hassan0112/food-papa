class Order < ApplicationRecord
  class AlreadyClaimed < StandardError; end
  class InvalidPickup < StandardError; end
  class InvalidTransition < StandardError; end

  after_create_commit :notify_admins
  after_create_commit :broadcast_new_order
  after_update_commit :broadcast_tracking_update, if: :saved_change_to_status?

  belongs_to :user
  belongs_to :restaurant
  has_many :order_items, dependent: :destroy

  belongs_to :rider, class_name: "User", optional: true
  scope :available_for_riders, -> { where(status: "ready_for_pickup", rider_id: nil) }


  enum status: {
    pending: "pending",
    preparing: "preparing",
    ready_for_pickup: "ready_for_pickup",
    assigned: "assigned",
    picked_up: "picked_up",
    out_for_delivery: "out_for_delivery",
    delivered: "delivered",
    cancelled: "cancelled"
  }
  #! (bang) = Rails convention me matlab:
  #Yeh method strict hai — agar kuch ghalat ho, error raise karega / exception throw karega.
  #claim_by! ka matlab  balke yeh hai ke method fail ho to loud + explicit ho:
  #claim_by (without !) usually “quietly false/true return” style ho sakta hai.
  def claim_by!(rider_user)
    with_lock do
      raise AlreadyClaimed if rider_id.present?
      raise AlreadyClaimed unless ready_for_pickup?

      update!(
        rider_id: rider_user.id,
        status: "assigned",
        claimed_at: Time.current
      )
    end
  end

  def confirm_pickup_by!(rider_user)
    with_lock do 
      raise InvalidPickup, "Order not assigned" unless assigned?
      raise InvalidPickup, "Not your order" unless rider_id == rider_user.id

      update!(status: :picked_up)
    end
  end

  def start_delivery_by!(rider_user)
    with_lock do
      raise InvalidTransition, "Not your order" unless rider_id == rider_user.id
      raise InvalidTransition, "Order must be picked up first" unless picked_up?

      update!(status: :out_for_delivery)
    end
  end

  
  def mark_delivered_by!(rider_user)
    with_lock do
      raise InvalidTransition, "Not your order" unless rider_id == rider_user.id
      raise InvalidTransition, "Order must be out for delivery" unless out_for_delivery?
      update!(status: :delivered)
    end
  end


  private

  def notify_admins
    NewOrderNotifier.with(record: self).deliver
  end

  # Direct ActionCable stream (per-admin channel)
  def broadcast_new_order
    admins = User.where(role: 2) # or: User.where(role: "admin") if role is string

    admins.find_each do |admin|
      ActionCable.server.broadcast(
        "order_notifications:#{admin.to_gid_param}",
        {
          order_id: id,              # real order id
          restaurant_id: restaurant_id,
          status: status,
          url: "/admin/orders/#{id}" # optional for click navigation
        }
      )
    end
  end

  def broadcast_rider_availability
    return unless saved_change_to_status? || saved_change_to_rider_id?

    stream = "rider_available_orders"

    if ready_for_pickup? && rider_id.nil?
      Turbo::StreamsChannel.broadcast_prepend_to(
        stream,
        target: "available_orders",
        partial: "rider/orders/order_card",
        locals: { order: self }
      )
    else
      Turbo::StreamsChannel.broadcast_remove_to(
        stream,
        target: ActionView::RecordIdentifier.dom_id(self)
      )
    end
  end

  def broadcast_tracking_update
    Turbo::StreamsChannel.broadcast_replace_to(
      "order_tracking_#{id}",
      target: "order_tracking_#{id}",
      partial: "orders/tracking",
      locals: { order: self }
    )
  end
end
