class OrderMailer < ApplicationMailer
    default from: "test1@gmail.com"

    def send_mail(order)
        @order = order
        @user = order.user
        mail(to: @user.email, subject: "Order ##{order.id} Status Update")
    end
end
