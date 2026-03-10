class Restaurants::MenuItemsController < Restaurants::BaseController
  before_action :set_menu_item, only: %i[show edit update destroy]

  def index
    # Load menu items with restaurant to avoid N+1 queries
    # Order by category + name for clean admin listing
    # NOTE: If category is blank/nil, it will sort weird — we handle that with COALESCE
    @menu_items = current_restaurant.menu_items
      .order(Arel.sql("COALESCE(NULLIF(category, ''), 'zzz_uncategorized') ASC"), :name)
  end

  def show; end

  def new
    @menu_item = current_restaurant.menu_items.new
  end

  def create
    @menu_item = current_restaurant.menu_items.new(menu_item_params)
    if @menu_item.save
      redirect_to restaurants_menu_items_path, notice: "Menu item created."
    else
      flash.now[:alert] = "Could not create menu item."
      render :new, status: :unprocessable_entity
    end
  end

  def edit; end

  def update
    if @menu_item.update(menu_item_params)
      redirect_to restaurants_menu_items_path, notice: "Menu item updated."
    else
      flash.now[:alert] = "Could not update menu item."
      render :edit, status: :unprocessable_entity
    end
  end

  def destroy
    @menu_item.destroy
    redirect_to restaurants_menu_items_path, notice: "Menu item deleted."
  end

  def export
    send_data MenuItem.to_csv(scope: current_restaurant.menu_items),
              filename: "menu-items-#{Time.current.strftime('%Y%m%d-%H%M')}.csv",
              type: "text/csv"
  end

  def import
    imported = MenuItem.import_csv(params[:file], restaurant: current_restaurant)
    redirect_to restaurants_menu_items_path, notice: "#{imported} menu item(s) imported."
  rescue ArgumentError => e
    redirect_to restaurants_menu_items_path, alert: e.message
  rescue StandardError => e
    redirect_to restaurants_menu_items_path, alert: "Import failed: #{e.message}"
  end

  private
  #Main menu item ko sirf us restaurant ke items mein se dhoondhoon jo
  # currently logged-in restaurant hai.”
  def set_menu_item
    @menu_item = current_restaurant.menu_items.find(params[:id])
  end

  def menu_item_params
    params.require(:menu_item).permit(:name, :description, :price, :category, :status, :image)
    # restaurant_id intentionally NOT permitted
  end
end
