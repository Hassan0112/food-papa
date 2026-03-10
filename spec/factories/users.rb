FactoryBot.define do
  factory :user do
    email { "user#{SecureRandom.hex(4)}@gmail.com" }
    password { "password123" }
    role { :regular }
    restaurant { nil }
  end
end
