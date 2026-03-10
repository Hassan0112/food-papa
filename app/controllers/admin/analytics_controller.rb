class Admin::AnalyticsController < Admin::BaseController
  def index
    # 1) KPI = Key Performance Indicators (top summary cards)
    #    - These are quick business snapshot numbers for the Analytics page
    #    - Keep them lightweight (aggregate queries, no heavy record loading)
    @kpis = build_analytics_kpis

    # 2) Daily revenue trend (Delivered orders only)
    #    - group_by_day comes from groupdate gem
    #    - sum(:total_amount) returns a date => revenue hash for Chartkick line_chart
    @daily_revenue = Order
      .where(status: :delivered)
      .group_by_day(:created_at)
      .sum(:total_amount)

    # 3) Top-selling menu items (Top 10)
    #    - Join order_items through orders to aggregate quantity
    #    - group by menu_items.name and sum quantities
    #    - sort desc and pick top 10 for Chartkick bar_chart
    @top_items = MenuItem
      .joins(restaurant: { orders: :order_items })
      .group("menu_items.name")
      .sum("order_items.quantity")
      .sort_by { |_item, qty| -qty }
      .first(10)

    # 4) Order status distribution
    #    - Returns { "delivered" => 10, "pending" => 5, ... }
    #    - Works directly with Chartkick pie_chart
    @status_distribution = Order.group(:status).count
  end

  private

  def build_analytics_kpis
    # KPI metrics for the Analytics dashboard cards

    # Revenue today (Delivered)
    revenue_today = Order
      .where(status: :delivered)
      .where("created_at >= ?", Time.zone.now.beginning_of_day)
      .sum(:total_amount)

    # Revenue last 7 days (Delivered)
    revenue_7d = Order
      .where(status: :delivered)
      .where("created_at >= ?", 7.days.ago)
      .sum(:total_amount)

    # Orders last 7 days (all statuses)
    orders_7d = Order.where("created_at >= ?", 7.days.ago).count

    # Delivered rate (Delivered / Total) for last 7 days
    total_7d = orders_7d
    delivered_7d = Order.where(status: :delivered).where("created_at >= ?", 7.days.ago).count
    delivered_rate_7d = total_7d.zero? ? 0 : ((delivered_7d.to_f / total_7d) * 100).round(1)

    [
      { label: "Revenue Today", value: revenue_today, meta: "Delivered orders" },
      { label: "Revenue (7d)", value: revenue_7d, meta: "Delivered orders" },
      { label: "Orders (7d)", value: orders_7d, meta: "All statuses" },
      { label: "Delivered Rate (7d)", value: "#{delivered_rate_7d}%", meta: "Delivered / Total" }
    ]
  end
end
