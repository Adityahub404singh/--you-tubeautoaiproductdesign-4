interface RazorpayCheckoutResponse {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

interface RazorpayCheckoutOptions {
  key?: string
  amount: number
  currency: string
  name: string
  description: string
  order_id: string
  handler: (response: RazorpayCheckoutResponse) => Promise<void>
  prefill: { email: string; name: string }
  theme: { color: string }
  modal: { ondismiss: () => void }
}

interface Window {
  Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void }
}
