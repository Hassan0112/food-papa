class User < ApplicationRecord
  belongs_to :restaurant, optional: true
  validates :restaurant_id, presence: true, if: :restaurant_admin?
  has_many :orders, dependent: :destroy
  has_many :addresses, dependent: :destroy
  
  has_many :assigned_orders, class_name: "Order", foreign_key: :rider_id

  devise :database_authenticatable,
         :registerable,
         :recoverable,
         :rememberable,
         :validatable,
         :jwt_authenticatable,
         jwt_revocation_strategy: Devise::JWT::RevocationStrategies::Null


  # Role system
  enum role: { regular: 0, staff: 1, admin: 2, rider: 3, restaurant_admin: 4 }

  # Default role initializer
  after_initialize do
    self.role ||= :regular if self.has_attribute?(:role)
  end
end
