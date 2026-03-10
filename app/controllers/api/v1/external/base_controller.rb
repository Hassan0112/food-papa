module Api
  module V1
    module External
      class BaseController < ActionController::API

        before_action :authenticate_api_client!

        private

        def authenticate_api_client!
          api_key = request.headers["X-Api-Key"]
          @api_client = ApiClient.find_by(api_key: api_key, active: true)

          unless @api_client
            render json: { error: "Unauthorized - Invalid API Key" }, status: :unauthorized
          end
        end

      end
    end
  end
end
