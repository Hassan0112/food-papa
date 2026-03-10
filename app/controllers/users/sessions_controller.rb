class Users::SessionsController < Devise::SessionsController
  before_action :redirect_if_already_signed_in, only: [:new]

  private

  def redirect_if_already_signed_in
    return unless user_signed_in?

    if current_user.restaurant_admin?
      redirect_to restaurants_root_path
    else
      redirect_to root_path
    end
  end
end
