class Staff::BaseController < ApplicationController
  layout "staff"
  before_action :require_staff!

  private

  def require_staff!
    unless current_user&.staff? || current_user&.admin?
      redirect_to root_path, alert: 'You are not authorized to access staff area.'
    end
  end
end
