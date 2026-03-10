# Preview all emails at http://localhost:3000/rails/mailers/order_mailer
class OrderMailerPreview < ActionMailer::Preview
    def send_mail
        OrderMailer.send_mail(Order.first)
    end
end
