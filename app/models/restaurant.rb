class Restaurant < ApplicationRecord
    has_one_attached :image


    has_many :menu_items,dependent: :destroy
    has_many :orders,dependent: :destroy
    validates :food_type, presence: true

end
