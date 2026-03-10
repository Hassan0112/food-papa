class Restaurants::SettingsController < Restaurants::BaseController
  def index
    # No heavy logic needed.
    # Page is mostly links to Devise edit registration (profile/password),
    # plus a logout action.
  end
end
