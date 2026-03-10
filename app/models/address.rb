class Address < ApplicationRecord
  belongs_to :user
  validates :street, :city, :phone, :postal_code, presence: true
end
