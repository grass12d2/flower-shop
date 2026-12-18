// Типы данных, которые возвращает API. Они повторяют модели schema.prisma.
export type OrderStatus = 'NEW' | 'ASSEMBLING' | 'DELIVERING' | 'DELIVERED' | 'PAID' | 'CANCELLED'
export type PaymentMethod = 'CASH' | 'CARD'

export interface Flower {
  id: number
  name: string
  description: string
  emoji: string
  price: number
  stock: number
}

export interface OrderItem {
  id: number
  flowerId: number
  quantity: number
  price: number
  flower: { name: string; emoji: string }
}

export interface Order {
  id: number
  trackingCode: string
  customerName: string
  phone: string
  address: string
  comment: string | null // покупателю не возвращается (null), виден только сотруднику
  status: OrderStatus
  total: number
  createdAt: string
  items: OrderItem[]
  payment: { amount: number; method: PaymentMethod; paidAt: string } | null
  queuePosition?: number | null
}

export const statusTitle: Record<OrderStatus, string> = {
  NEW: 'В очереди',
  ASSEMBLING: 'Собирается',
  DELIVERING: 'Доставляется',
  DELIVERED: 'Доставлен, ожидает оплаты',
  PAID: 'Оплачен',
  CANCELLED: 'Отменён',
}

export const rub = (n: number) => `${n.toLocaleString('ru-RU')} ₽`
