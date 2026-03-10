class Admin::DashboardController < Admin::BaseController
  def index
    # KPI cards for main admin dashboard landing
    @kpis = [
      { label: "Total Users", value: User.count, meta: "All registered users" },
      { label: "Orders (7d)", value: Order.where("created_at >= ?", 7.days.ago).count, meta: "All statuses" },
      { label: "Revenue (7d)", value: Order.where(status: :delivered).where("created_at >= ?", 7.days.ago).sum(:total_amount), meta: "Delivered only" },
      { label: "Delivered (7d)", value: Order.where(status: :delivered).where("created_at >= ?", 7.days.ago).count, meta: "Delivered orders" }
    ]
  end
end
