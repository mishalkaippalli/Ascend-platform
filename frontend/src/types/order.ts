export interface OrderSummary {
  orderId: string
  status: 'pending' | 'completed'
  currency: 'INR'
  items: {
    bookId: string
    title: string
    unitPriceInPaise: number
  }[]
  totalInPaise: number
}

export interface CheckoutOrder extends OrderSummary {
  status: 'pending'
  excludedItems: {
    bookId: string
    reason: 'unavailable' | 'already_owned'
  }[]
}
