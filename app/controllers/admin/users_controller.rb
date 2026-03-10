class Admin::UsersController < Admin::BaseController
  before_action :set_user, only: [:show]

  def index
    # 1) Read search term from query params (e.g., /admin/users?q=john)
    #    - to_s avoids nil errors
    #    - strip removes extra spaces
    @search_query = params[:q].to_s.strip

    # 2) KPI = Key Performance Indicators (top summary cards)
    #    - These are real database metrics shown at the top of the Users page
    #    - Keep them fast: use COUNT queries (no heavy record loading)
    @kpis = build_user_kpis

    # 3) Base query:
    #    - left_joins(:orders): users with zero orders still appear
    #    - COUNT(orders.id): returns orders_count per user without loading order records
    #    - group("users.id"): required for aggregate COUNT
    #    - order(created_at: :desc): newest users first
    users_scope = User
      .left_joins(:orders)
      .select("users.*, COUNT(orders.id) AS orders_count")
      .group("users.id")
      .order(created_at: :desc)

    # 4) Optional search filter (name/email)
    #    NOTE: Remove "users.name" if your users table doesn't have a name column.
    if @search_query.present?
      like = "%#{@search_query}%"
      users_scope = users_scope.where("users.email ILIKE ? OR users.name ILIKE ?", like, like)
    end

    # 5) Final result set for the view
    @users = users_scope.page(params[:page]).per(5)
  end

  def show
    # Orders list for a single user (latest first)
    @orders = @user.orders.order(created_at: :desc)
  end

  private

  def set_user
    # Find the user by ID from the URL: /admin/users/:id
    @user = User.find(params[:id])
  end

  def build_user_kpis
    # KPI metrics for the Users dashboard cards
    total_users = User.count
    new_users_7d = User.where("created_at >= ?", 7.days.ago).count
    users_with_orders = User.joins(:orders).distinct.count
    total_orders = Order.count

    [
      { label: "Total Users", value: total_users, meta: "All registered users" },
      { label: "New Users (7d)", value: new_users_7d, meta: "Created in last 7 days" },
      { label: "Users with Orders", value: users_with_orders, meta: "At least 1 order" },
      { label: "Total Orders", value: total_orders, meta: "All time orders" }
    ]
  end
end
