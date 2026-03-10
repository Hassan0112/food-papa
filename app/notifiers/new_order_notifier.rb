# To deliver this notification:
#
# NewOrderNotifier.with(record: @post, message: "New post").deliver(User.all)

class NewOrderNotifier < ApplicationNotifier
  recipients -> { User.admin }
  #Agar admin + staff (kitchen) dono ko notify karna hai:
  #recipients -> { User.where(role: [User.roles[:staff], User.roles[:admin]]) }

  # Real-time push via ActionCable

  deliver_by :action_cable do |config|
    config.channel = "OrderNotificationsChannel"
    config.message = ->{
      {
        title: "New order ##{record.id}",
        url: url,
        created_at: record.created_at
      }
    }
  end

  notification_methods do
    def url
      # URL helpers notifier mein available hote hain
      Rails.application.routes.url_helpers.admin_order_path(record)
    end
  end
  
  # Add your delivery methods
  #
  # deliver_by :email do |config|
  #   config.mailer = "UserMailer"
  #   config.method = "new_post"
  # end
  #
  # bulk_deliver_by :slack do |config|
  #   config.url = -> { Rails.application.credentials.slack_webhook_url }
  # end
  #
  # deliver_by :custom do |config|
  #   config.class = "MyDeliveryMethod"
  # end

  # Add required params
  #
  # required_param :message

  # Compute recipients without having to pass them in
  #
  # recipients do
  #   params[:record].thread.all_authors
  # end
end
