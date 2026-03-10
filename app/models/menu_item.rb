# app/models/menu_item.rb
require "csv"

class MenuItem < ApplicationRecord
  belongs_to :restaurant
  has_one_attached :image

  CATEGORIES = %w[burger pizza pasta fries drinks desserts uncategorized].freeze
  STATUSES   = %w[available unavailable].freeze

  # CHANGED: added `presence: true` so blank/nil category is blocked (prevents empty data-category in UI)
  validates :category, presence: true, inclusion: { in: CATEGORIES }

  validates :name, presence: true
  validates :price, presence: true, numericality: { greater_than_or_equal_to: 0 }
  validates :status, inclusion: { in: STATUSES }

  scope :available, -> { where(status: "available") }

  # CHANGED: removed/disabled `active` scope because "active" isn't in STATUSES
  # scope :active, -> { where(status: "active") }

  def self.to_csv(scope: all)
    CSV.generate(headers: true) do |csv|
      csv << %w[id name description price category status created_at updated_at]
      scope.find_each do |item|
        csv << [item.id, item.name, item.description, item.price, item.category, item.status, item.created_at, item.updated_at]
      end
    end
  end
  def self.import_csv(file, restaurant:)
    raise ArgumentError, "No file provided" unless file
    raise ArgumentError, "Restaurant is required" unless restaurant

    imported = 0
    failed_messages = []

    CSV.foreach(file.path, headers: true).with_index(2) do |row, line_no|
      item = restaurant.menu_items.find_or_initialize_by(id: row["id"])

      item.assign_attributes(
        name:        row["name"].to_s.strip,
        description: row["description"],
        price:       row["price"],
        category:    row["category"].to_s.downcase.strip,
        status:      row["status"].to_s.downcase.strip
      )

      if item.save
        imported += 1
      else
        failed_messages << "Line #{line_no}: #{item.errors.full_messages.join(', ')}"
      end
    end

    raise ArgumentError, failed_messages.first(5).join(" | ") if failed_messages.any?
    imported
  end
end
