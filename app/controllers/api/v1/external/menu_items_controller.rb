module Api
  module V1
    module External
      class MenuItemsController < Api::V1::External::BaseController

        def index
          items = MenuItem.includes(:restaurant).where(status: "available")

          render json: items.map { |item|
            {
              id: item.id,
              name: item.name,
              description: item.description,
              price: item.price,
              category: item.category,
              status: item.status,
              restaurant: {
                id: item.restaurant.id,
                name: item.restaurant.name
              }
            }
          }
        end

      end
    end
  end
end
