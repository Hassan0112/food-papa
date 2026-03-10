class CreateApiClients < ActiveRecord::Migration[7.1]
  def change
    create_table :api_clients do |t|
      t.string  :name
      t.string  :api_key
      t.boolean :active, default: true, null: false 
      t.timestamps
    end
  end
end
