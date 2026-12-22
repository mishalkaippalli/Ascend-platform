import { useEffect, useRef, useState } from 'react'

import { loadRazorpayCheckout } from '../../services/payment/razorpayCheckout'
import { claimFreeOrder, startPayment, verifyPayment } from '../../services/user/paymentService'
import type { RazorpayPaymentResponse } from '../../types/payment'

type PaymentState =
  | 'idle'
  | 'starting'
  | 'checkout_open'
  | 'verifying'
  | 'verification_failed'
  | 'completed'

interface CheckoutPaymentProps {
  orderId: string
  amountInPaise: number
  onCompleted: () => void
}

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
})

export function CheckoutPayment({
  orderId,
  amountInPaise,
  onCompleted,
}: CheckoutPaymentProps) {
  const [paymentState, setPaymentState] = useState<PaymentState>('idle')
  const [paymentResponse, setPaymentResponse] = useState<RazorpayPaymentResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const paymentInProgress = useRef(false)
  const mounted = useRef(false)
  const isFree = amountInPaise === 0

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function confirmPayment(response: RazorpayPaymentResponse) {
    setPaymentResponse(response)
    setPaymentState('verifying')
    setError(null)

    try {
      await verifyPayment(orderId, response)

      if (mounted.current) {
        setPaymentState('completed')
        onCompleted()
      }
    } catch {
      if (mounted.current) {
        setPaymentState('verification_failed')
        setError('Could not confirm your payment. Please retry verification.')
      }
    } finally {
      paymentInProgress.current = false
    }
  }

  function retryVerification() {
    if (!paymentResponse || paymentInProgress.current) return

    paymentInProgress.current = true
    void confirmPayment(paymentResponse)
  }

  async function handleClaim() {
    if (paymentInProgress.current) return

    paymentInProgress.current = true
    setPaymentState('starting')
    setError(null)

    try {
      await claimFreeOrder(orderId)

      if (mounted.current) {
        setPaymentState('completed')
        onCompleted()
      }
    } catch {
      if (mounted.current) {
        setPaymentState('idle')
        setError('Could not claim your books. Please try again.')
      }
    } finally {
      paymentInProgress.current = false
    }
  }

  async function handlePay() {
    if (paymentInProgress.current) return

    paymentInProgress.current = true
    setPaymentState('starting')
    setError(null)

    try {
      const Razorpay = await loadRazorpayCheckout()
      if (!mounted.current) return

      const payment = await startPayment(orderId)
      if (!mounted.current) return

      let successReceived = false

      const checkout = new Razorpay({
        key: payment.checkout.keyId,
        order_id: payment.checkout.gatewayOrderId,
        amount: payment.amountInPaise,
        currency: payment.currency,
        name: 'Ascend',
        handler: (response) => {
          if (successReceived) return
          successReceived = true
          void confirmPayment(response)
        },
        modal: {
          ondismiss: () => {
            if (successReceived) return

            paymentInProgress.current = false
            if (mounted.current) setPaymentState('idle')
          },
        },
      })

      checkout.on('payment.failed', () => {
        if (!successReceived && mounted.current) {
          setError('Payment failed. You can try again.')
        }
      })

      setPaymentState('checkout_open')
      checkout.open()
    } catch {
      paymentInProgress.current = false
      if (mounted.current) {
        setPaymentState('idle')
        setError('Could not start payment. Please try again.')
      }
    }
  }

  const busy =
    paymentState === 'starting' ||
    paymentState === 'checkout_open' ||
    paymentState === 'verifying'

  const buttonLabels: Record<PaymentState, string> = {
    idle: isFree ? 'Claim books' : `Pay ${priceFormatter.format(amountInPaise / 100)}`,
    starting: isFree ? 'Claiming books…' : 'Preparing payment…',
    checkout_open: 'Payment checkout is open',
    verifying: 'Confirming your payment…',
    verification_failed: 'Retry verification',
    completed: 'Purchase successful',
  }

  if (paymentState === 'completed') {
    return <p role="status" className="mt-4 font-medium text-primary">Purchase successful.</p>
  }

  function handleAction() {
    if (paymentState === 'verification_failed') {
      retryVerification()
    } else if (isFree) {
      void handleClaim()
    } else {
      void handlePay()
    }
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        onClick={handleAction}
        className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-background transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
      >
        {buttonLabels[paymentState]}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-error">{error}</p>
      )}
    </div>
  )
}
