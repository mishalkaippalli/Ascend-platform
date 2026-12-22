export interface RazorpayCheckout {
  provider: 'razorpay'
  amountInPaise: number
  currency: 'INR'
  checkout: {
    gatewayOrderId: string
    keyId: string
  }
}

export type StartPaymentResult = RazorpayCheckout

export interface CompletePurchaseResult {
  orderId: string
  status: 'completed'
}

export interface RazorpayPaymentResponse {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

export interface RazorpayOptions {
  key: string
  order_id: string
  amount: number
  currency: 'INR'
  name: string
  handler: (response: RazorpayPaymentResponse) => void
  modal: {
    ondismiss: () => void
  }
}

export interface RazorpayInstance {
  open(): void
  on(event: 'payment.failed', handler: () => void): void
}

export interface RazorpayConstructor {
  new (options: RazorpayOptions): RazorpayInstance
}
