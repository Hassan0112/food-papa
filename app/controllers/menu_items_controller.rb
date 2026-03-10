class MenuItemsController < ApplicationController
    before_action :authenticate_user!
    before_action :require_staff_or_admin!

    def new
        @menu_item = MenuItem.new
    end

    def index
        #“Menu items ke saath unka restaurant bhi pehle se load kar do”
            #taake view me menu_item.restaurant call karne par bar-bar DB hit (N+1) na ho.
        @menu_items = MenuItem.includes(:restaurant).order(created_at: :desc)
    end

    def create
        @menu_item = MenuItem.new(menu_item_params)

        if @menu_item.save
            redirect_to menu_items_path, notice: "Menu item created successfully."
        else
            render :new, status: :unprocessable_entity
        end
    end

    def edit
        
    end

    def update
        if @menu_item.update(menu_item_params)
            redirect_to menu_items_path, notice: "Menu item updated successfully."
        else
            render :edit, status: :unprocessable_entity
        end
    end

    def destroy
        @menu_item.destroy
        redirect_to menu_items_path, notice: "Menu item removed from menu."
    end






    private

    def menu_item_params
        params.require(:menu_item).permit(:restaurant_id, :name, :description, :price, :image, :status)
    end

    def require_staff_or_admin!
        unless current_user.staff? || current_user.admin?
           redirect_to root_path, alert: "You are not authorized to access the POS."
        end
    end
end