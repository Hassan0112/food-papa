class Restaurants::ProfilesController < Restaurants::BaseController
  before_action :set_restaurant

  def edit; end

  def update
    if @restaurant.update(profile_params)
      redirect_to restaurants_settings_path, notice: "Restaurant profile updated successfully."
    else
      Rails.logger.debug("Restaurant update failed: #{@restaurant.errors.full_messages}")

      # Clears any rolled-back attachment state from memory
      @restaurant.reload

      flash.now[:alert] = @restaurant.errors.full_messages.to_sentence.presence || "Could not update restaurant profile."
      render :edit, status: :unprocessable_content
    end
  end

  private

  def set_restaurant
    @restaurant = current_restaurant
  end

  def profile_params
    params.fetch(:restaurant, {}).permit(:image, :food_type)
end
end
