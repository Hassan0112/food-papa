class AddFoodTypeToRestaurants < ActiveRecord::Migration[7.1]
  def change
    add_column :restaurants, :food_type, :string
  end
end
