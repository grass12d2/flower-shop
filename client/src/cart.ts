// Корзина: тип данных, контекст React и хук для доступа к нему
import { createContext, useContext } from 'react'

export type Cart = Record<number, number> // id цветка → количество

export interface CartApi {
  cart: Cart
  setQuantity: (flowerId: number, quantity: number) => void
  clear: () => void
  count: number
}

export const CartContext = createContext<CartApi | null>(null)

export function useCart(): CartApi {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart вызван вне CartProvider')
  return ctx
}
