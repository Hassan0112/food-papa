class SetDefaultFoodTypeOnRestaurants < ActiveRecord::Migration[7.1]
   def change
    change_column_default :restaurants, :food_type, from: nil, to: "Food"
    change_column_null :restaurants, :food_type, false
  end
end
