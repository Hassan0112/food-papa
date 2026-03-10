class Admin::OrdersController < Admin::BaseController
  before_action :set_order, only: [:show, :update_status]
  before_action :ensure_admin_or_staff

  def index

    # 1) KPI cards (real DB snapshot)
    #    - build_order_kpis returns an array of KPI hashes
    @kpis = build_order_kpis
    
    #    - includes(:user) avoids N+1 queries if you show user info in table
    @orders = Order.includes(:user).order(created_at: :desc).page(params[:page]).per(8)
  end

  def show
    
  end

  def update_status
    # 3) Update order status safely
    #    - Whitelist allowed statuses
    new_status = params[:status].to_s

    allowed_statuses = %w[pending preparing ready_for_pickup assigned out_for_delivery delivered cancelled]

    unless allowed_statuses.include?(new_status)
      redirect_to admin_order_path(@order), alert: "Invalid status." and return
    end

    # 4) Persist change; if saved then send email notification async
    if @order.update(status: new_status)
      OrderMailer.send_mail(@order).deliver_later
      redirect_to admin_order_path(@order), notice: "Order updated successfully."
    else
      redirect_to admin_order_path(@order), alert: "Unable to update order."
    end
  end

  private

    def set_order
        # Find order by ID for show / update_status
        @order = Order.find(params[:id])
    end

    def ensure_admin_or_staff
        # Staff or Admin only
        unless current_user&.admin? || current_user&.staff?
        redirect_to root_path, alert: "Access denied."
        end
    end

    def build_order_kpis
        total_orders   = Order.count
        orders_7d      = Order.where("created_at >= ?", 7.days.ago).count
        delivered_7d   = Order.where(status: :delivered).where("created_at >= ?", 7.days.ago).count
        revenue_7d     = Order.where(status: :delivered).where("created_at >= ?", 7.days.ago).sum(:total_amount)

        [
            { label: "Total Orders", value: total_orders, meta: "All time orders" },
            { label: "Orders (7d)", value: orders_7d, meta: "Created in last 7 days" },
            { label: "Delivered (7d)", value: delivered_7d, meta: "Delivered orders" },
            { label: "Revenue (7d)", value: revenue_7d, meta: "Delivered only" }
        ]
  end
end
