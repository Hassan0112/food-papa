class Rider::BaseController < ApplicationController
  before_action :authenticate_user!
  before_action :ensure_rider!

  private

  def ensure_rider!
    return if current_user&.rider?
    redirect_to root_path, alert: "Unauthorized access."
  end
end
