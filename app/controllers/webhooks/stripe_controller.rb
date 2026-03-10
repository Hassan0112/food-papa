class Webhooks::StripeController < ApplicationController
  skip_before_action :verify_authenticity_token
  skip_before_action :authenticate_user!, raise: false

  def create
    payload = request.body.read
    sig_header = request.env["HTTP_STRIPE_SIGNATURE"]
    secret = Rails.application.credentials.dig(:stripe, :webhook_secret)

    begin
      event = Stripe::Webhook.construct_event(payload, sig_header, secret)
    rescue JSON::ParserError, Stripe::SignatureVerificationError => e
      return render json: { error: e.message }, status: 400
    end

    case event["type"]
    when "payment_intent.succeeded"
      payment_intent = event.data.object

      # IMPORTANT: metadata keys are strings
      order_id = payment_intent.metadata["order_id"]

      if order_id.blank?
        Rails.logger.warn "Stripe webhook: No order_id found in metadata"
        return render json: { status: "ignored_no_order_id" }, status: 200
      end

      order = Order.find_by(id: order_id)
      if order.nil?
        Rails.logger.warn "Stripe webhook: Order not found id=#{order_id}"
        return render json: { status: "ignored_order_not_found" }, status: 200
      end

      # Idempotency baseline: if already paid, ignore duplicates
      if order.payment_status == "paid"
        return render json: { status: "already_paid" }, status: 200
      end

      # Optional: amount verification (recommended)
      expected_cents = (order.total_amount.to_f * 100).to_i
      received_cents = payment_intent.amount_received || payment_intent.amount

      if received_cents != expected_cents
        Rails.logger.error "Stripe webhook: Amount mismatch order=#{order.id} expected=#{expected_cents} got=#{received_cents}"
        return render json: { status: "amount_mismatch" }, status: 200
      end

      order.update!(
        payment_status: "paid",
        status: "preparing"
      )
    end

    render json: { status: "ok" }, status: 200
  end
end
