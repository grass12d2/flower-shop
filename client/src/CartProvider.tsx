// Поставщик корзины: хранит состояние и делится им со всеми страницами.
// Содержимое сохраняется в localStorage, чтобы не пропадало при обновлении страницы.
import { useEffect, useState, type ReactNode } from 'react'
import { CartContext, type Cart } from './cart.ts'

const KEY = 'flower-shop-cart'

function load(): Cart {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Cart
  } catch {
    return {}
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(load)

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(cart))
  }, [cart])

  function setQuantity(flowerId: number, quantity: number) {
    setCart((prev) => {
      const next = { ...prev } // состояние не изменяем, а создаём новый объект
      if (quantity > 0) next[flowerId] = quantity
      else delete next[flowerId]
      return next
    })
  }

  const count = Object.values(cart).reduce((a, b) => a + b, 0)
  return (
    <CartContext.Provider value={{ cart, setQuantity, clear: () => setCart({}), count }}>
      {children}
    </CartContext.Provider>
  )
}
