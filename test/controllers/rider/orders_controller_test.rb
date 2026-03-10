require "test_helper"

class Rider::OrdersControllerTest < ActionDispatch::IntegrationTest
  test "should get index" do
    get rider_orders_index_url
    assert_response :success
  end
end
