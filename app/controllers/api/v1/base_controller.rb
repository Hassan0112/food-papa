class Api::V1::BaseController < ActionController::API
  include Pundit::Authorization
  before_action :authenticate_user!

  rescue_from Pundit::NotAuthorizedError do
    render json: { error: 'Not authorized' }, status: :forbidden
  end
end
