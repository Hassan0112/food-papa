class AddRiderToOrders < ActiveRecord::Migration[7.1]
  def change
    add_reference :orders, :rider, foreign_key: { to_table: :users }, index: true
    add_column :orders, :claimed_at, :datetime
  end
end
