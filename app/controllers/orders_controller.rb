class OrdersController < ApplicationController
  before_action :authenticate_user!
  before_action :set_order, only: [:show]

  def index
     @user   = current_user
    @orders = current_user.orders.order(created_at: :desc)
  end

  def show
        @order = current_user.orders
                         .includes(order_items: :menu_item)
                         .find(params[:id])
  end

  private

  def set_order
    @order = current_user.orders.find(params[:id])
  end
