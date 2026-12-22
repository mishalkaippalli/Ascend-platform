import type { RazorpayConstructor } from '../../types/payment'

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor
  }
}

let checkoutScript: Promise<RazorpayConstructor> | undefined

export function loadRazorpayCheckout(): Promise<RazorpayConstructor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  if (checkoutScript) return checkoutScript

  checkoutScript = new Promise<RazorpayConstructor>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true

    const fail = () => {
      clearTimeout(timeout)
      script.onload = null
      script.onerror = null
      script.remove()
      reject(new Error('Could not load payment checkout. Please try again.'))
    }

    const timeout = window.setTimeout(fail, 15000)

    script.onload = () => {
      if (!window.Razorpay) {
        fail()
        return
      }

      clearTimeout(timeout)
      script.onload = null
      script.onerror = null
      resolve(window.Razorpay)
    }

    script.onerror = fail
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    checkoutScript = undefined
    throw error
  })

  return checkoutScript
}
