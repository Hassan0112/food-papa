class Staff::DashboardController < Staff::BaseController
 
  def index
      authorize(:dashboard, :staff?)
  end
end
