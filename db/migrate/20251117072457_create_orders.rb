class CreateOrders < ActiveRecord::Migration[7.1]
  def change
    create_table :orders do |t|
      t.references :restaurant, null: false, foreign_key: true
      t.references :user, null: false, foreign_key: true
      t.string :status
      t.decimal :total_amount
      t.string :payment_status

      t.timestamps
    end
  end
end
