require "rails_helper"


RSpec.describe User, type: :model do
    it "is Invalid without email" do
        user = User.new(email: :nil)
        expect(user).not_to be_valid
    end

    describe "associations" do
        it { is_expected.to belong_to(:restaurant).optional }
        it { is_expected.to have_many(:orders).dependent(:destroy) }
        it { is_expected.to have_many(:addresses).dependent(:destroy) }
        it { is_expected.to have_many(:assigned_orders).class_name("Order").with_foreign_key(:rider_id)}
    end

    describe "validations" do
        it "requires restaurant_id when role is restaurant_admin" do
            user = build(:user, role: :restaurant_admin, restaurant: nil)
            expect(user).not_to be_valid
            expect(user.errors[:restaurant_id]).to be_present
        end

        it "does not require restaurant_id when role is regular" do
            user = build(:user, role: :regular, restaurant: nil)
            expect(user).to be_valid
        end
    end

    describe "roles" do 
        it "defines presents roles" do
            expect(User.roles.keys).to contain_exactly("regular", "staff", "admin", "rider", "restaurant_admin")
        end
    end

    describe "default role" do
        it "defaults role to regular for new records" do
            user = User.new
            expect(user.role).to eq("regular")
        end

        it "does not override role if already set" do
            user = User.new(role: :admin)
            expect(user.role).to eq("admin")
        end
    end


end