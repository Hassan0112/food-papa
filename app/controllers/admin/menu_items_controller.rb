class Admin::MenuItemsController < Admin::BaseController
  before_action :ensure_admin_or_staff

  def index
    # Load menu items with restaurant to avoid N+1 queries
    # Order by category + name for clean admin listing
    # NOTE: If category is blank/nil, it will sort weird — we handle that with COALESCE
    @menu_items = MenuItem
      .includes(:restaurant)
      .order(Arel.sql("COALESCE(NULLIF(category, ''), 'zzz_uncategorized') ASC"), :name)
  end

  def export
    send_data MenuItem.to_csv,
            filename: "menu-item-#{Time.current.strftime('%Y%m%d-%H%M')}.csv",
              type: "text/csv"
  end

    def import
        begin
        imported = MenuItem.import_csv(params[:file])
        redirect_to admin_menu_items_path, notice:"#{imported} menu item(s) imported successfully."
        rescue ArgumentError => e
            redirect_to admin_menu_items_path, alert: e.message
        rescue StandardError => e
            redirect_to admin_menu_items_path, alert: "Import failed: #{e.message}"
        end
    end


  private

    def ensure_admin_or_staff
        redirect_to root_path, alert: "Access denied." unless current_user.admin? || current_user.staff?
    end
end