class AddressesController < ApplicationController
    before_action :authenticate_user!

    def index
        @address = current_user.addresses
    end

    def new
        @address = current_user.address.new
    end

    def create 
        address = current_user.address.new(params)
        if address.save
            redirect_to address_path, notice: "Address added."
        else
            render :new
        end
    end

    def update
        address = current_user.addreses.find(params[:id])
        if addresses.update(adresses_params)
            redirect_to addresses_path, notice: "Address updated."
        else
        render :edit
    end

    def destroy
        @address = current_user.address.find(params[:id])
        @address.destroy
        redirect_to addresses_path, notice: "Address deleted."
    end



    private

    def adress_params
        params.require(:address).permit(:street, :city, :phone, :postal_code)
    end

end