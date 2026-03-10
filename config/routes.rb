Rails.application.routes.draw do
  mount ActionCable.server => "/cable"

  root 'home#index'

   devise_for :users, controllers: {
    registrations: "users/registrations",
    sessions: "users/sessions"
  }
  # for mini cart partial
  get "cart/mini", to: "carts#mini"

  #for tracking order status
  resources :addresses
  resources :orders, only: [:index, :show]   # user side

  #for rider to pick_up claim order
  namespace :rider do

    resources :orders, only: [:index , :show] do
      post :claim, on: :member
      patch :confirm_pickup, on: :member
      get :my_orders, on: :collection
      patch :start_delivery, on: :member
      patch :mark_delivered, on: :member

    end

  end

  namespace :api do
    namespace :v1 do

      # INTERNAL API (authenticated with Devise)

      # EXTERNAL THIRD-PARTY API
      namespace :external do
        resources :orders, only: [:show, :update]
        resources :menu_items, only: [:index]
      end

    end
  end

  # Admin
  #“Namespaced Routes with Nested Resource Actions”
  #member route → Ek specific order par action chalana (ID required)
  namespace :admin do
    root to: "dashboard#index"
    get    "analytics", to: "analytics#index"
    get "settings", to: "settings#index"

    resources :users, only: [:index, :show]

    #Namespaced Resource Routes with Collection Actions
    resources :menu_items do
      collection do
        get :export   # CSV download
        post :import    # CSV upload
      end
    end

    resources :orders do
      patch :update_status, on: :member
    end
  end

  # Merchant / Restaurant Portal
  namespace :restaurants, path: "merchant" do
    resource :profile, only: [:edit, :update]
    root to: "dashboard#index"

    get "analytics", to: "analytics#index"
    get "settings",  to: "settings#index"

    # Dashboard resource ki zaroorat nahi agar root dashboard#index hai
    # resources :dashboard, only: [:show]

    resources :menu_items do
      collection do
        get  :export
        post :import
      end
    end

    resources :orders, only: [:index, :show] do
      patch :update_status, on: :member
    end
  end

  # Customer-side restaurants listing/detail (Foodpanda-style)
    namespace :public do
      resources :restaurants, only: [:index, :show]
    end





  # Staff dashboard
  namespace :staff do
    get "dashboard/index"
  end

  # POS
  namespace :pos do
    resources :menu_items
  end

  # Cart  #Nested Routes inside a Singular Resource
  get "/cart/mini", to: "carts#mini_cart"
  resource :cart, only: [:show] do
    post "add/:menu_item_id", to: "carts#add_item", as: "add_item"
    post "remove/:menu_item_id", to: "carts#remove_item", as: "remove_item"
    post "update/:menu_item_id", to: "carts#update_quantity", as: "update_item"
  end

  # Checkout
  resource :checkout, only: [:new, :create]
  post "checkout/pay", to: "checkouts#pay"
  get "checkout/success", to: "checkouts#success", as: :checkout_success
 
  #webbhook
  post "/webhooks/stripe", to: "webhooks/stripe#create"


  # Rails health check
  get "up" => "rails/health#show", as: :rails_health_check
end

# i want you to tell how and where we get request 
# to webhook and how event is make Explain in roman urdu i want to clear my concept 