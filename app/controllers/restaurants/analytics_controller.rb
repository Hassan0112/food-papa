class Restaurants::AnalyticsController < Restaurants::BaseController
  def index
    # 1) KPI = Key Performance Indicators (top summary cards)
    #    - Restaurant-scoped snapshot numbers for the Analytics page
    #    - Keep them lightweight (aggregate queries, no heavy record loading)
    @kpis = build_analytics_kpis

    # 2) Daily revenue trend (Delivered orders only) for this restaurant
    #    - group_by_day comes from groupdate gem
    #    - sum(:total_amount) returns a date => revenue hash for Chartkick line_chart
    @daily_revenue = current_restaurant.orders
      .where(status: :delivered)
      .where("created_at >= ?", 30.days.ago)
      .group_by_day(:created_at)
      .sum(:total_amount)

    # 3) Top-selling menu items (Top 10) for this restaurant
    #    - Join order_items + menu_item to aggregate quantities
    #    - group by menu_items.name and sum quantities
    #    - sort desc and pick top 10 for Chartkick bar_chart
    #
    # NOTE: This assumes:
    # - Order has_many :order_items
    # - OrderItem belongs_to :menu_item
    # - MenuItem belongs_to :restaurant
    @top_items = OrderItem
      .joins(:menu_item, :order)
      .where(orders: { restaurant_id: current_restaurant.id })
      .where("orders.created_at >= ?", 30.days.ago)
      .group("menu_items.name")
      .sum("order_items.quantity")
      .sort_by { |_name, qty| -qty }
      .first(10)

    # 4) Order status distribution for this restaurant (all-time or 30d; choose one)
    #    - Returns { "delivered" => 10, "pending" => 5, ... }
    #    - Works directly with Chartkick pie_chart
    @status_distribution = current_restaurant.orders
      .where("created_at >= ?", 30.days.ago)
      .group(:status)
      .count

    # 5) Optional customer metric (Customers != Users CRUD)
    #    - Unique customers who ordered from this restaurant in the last 30 days
    @unique_customers_30d = current_restaurant.orders
      .where("created_at >= ?", 30.days.ago)
      .select(:user_id)
      .distinct
      .count
  end

  private

  def build_analytics_kpis
    # KPI metrics for the Restaurant Analytics dashboard cards
    restaurant_orders = current_restaurant.orders

    # Revenue today (Delivered)
    revenue_today = restaurant_orders
      .where(status: :delivered)
      .where("created_at >= ?", Time.zone.now.beginning_of_day)
      .sum(:total_amount)

    # Revenue last 30 days (Delivered)
    revenue_30d = restaurant_orders
      .where(status: :delivered)
      .where("created_at >= ?", 30.days.ago)
      .sum(:total_amount)

    # Orders last 30 days (all statuses)
    orders_30d = restaurant_orders
      .where("created_at >= ?", 30.days.ago)
      .count

    # Pending (live) orders
    pending_live = restaurant_orders.where(status: :pending).count

    [
      { label: "Revenue Today", value: revenue_today, meta: "Delivered orders" },
      { label: "Revenue (30d)", value: revenue_30d, meta: "Delivered only" },
      { label: "Orders (30d)", value: orders_30d, meta: "All statuses" },
      { label: "Pending (live)", value: pending_live, meta: "Needs action" }
    ]
  end
end
