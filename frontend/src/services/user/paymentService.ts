import api from '../api/axios'
import type { ApiResponse } from '../../types/auth'
import type {
  CompletePurchaseResult,
  RazorpayPaymentResponse,
  StartPaymentResult,
} from '../../types/payment'

export async function startPayment(
  orderId: string,
): Promise<StartPaymentResult> {
  const response = await api.post<ApiResponse<StartPaymentResult>>(
    `/orders/${encodeURIComponent(orderId)}/payment`,
  )

  return response.data.data
}

export async function verifyPayment(
  orderId: string,
  response: RazorpayPaymentResponse,
): Promise<CompletePurchaseResult> {
  const result = await api.post<ApiResponse<CompletePurchaseResult>>(
    `/orders/${encodeURIComponent(orderId)}/payment/verify`,
    {
      provider: 'razorpay',
      payment: {
        paymentId: response.razorpay_payment_id,
        signature: response.razorpay_signature,
      },
    },
  )

  return result.data.data
}

export async function claimFreeOrder(
  orderId: string,
): Promise<CompletePurchaseResult> {
  const response = await api.post<ApiResponse<CompletePurchaseResult>>(
    `/orders/${encodeURIComponent(orderId)}/claim`,
  )

  return response.data.data
}
