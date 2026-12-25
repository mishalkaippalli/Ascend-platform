type StoreDestination = 'cart' | 'wishlist'

const additions = new EventTarget()

export function notifyBookAdded(destination: StoreDestination, userId: string) {
  additions.dispatchEvent(new CustomEvent(destination, { detail: userId }))
}

export function onBookAdded(destination: StoreDestination, userId: string, notify: () => void) {
  function handleAddition(event: Event) {
    if ((event as CustomEvent<string>).detail === userId) notify()
  }
  additions.addEventListener(destination, handleAddition)
  return () => additions.removeEventListener(destination, handleAddition)
}
