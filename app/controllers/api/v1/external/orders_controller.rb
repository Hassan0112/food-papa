class Api::V1::External::OrdersController < Api::V1::External::BaseController

    def show 
        order = Order.includes(:order_items).find(params[:id])
        render json: order.as_json(include: :order_items)
    end

    def update
        order = Order.find(params[:id])
        order.update!(status: params[:status])
        render json: { status: "updated" }
    end
end





#     order = Order.find(5)
# order.order_items.each do |item|
#   ...
# end
# toh Rails pehle order table se record fetch karega,
# phir har .order_items call ke liye ek alag SQL query chalayega.
# Is problem ko N + 1 query problem kehte hain.

# includes(:order_items) likhne se Rails eager loading karta hai —
# matlab ek JOIN-like extra query chala kar pehle se hi 
#saare related order_items memory mein le aata hai.