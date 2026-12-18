import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, errorText } from '../api.ts'
import { useCart } from '../cart.ts'
import { rub, type Flower, type Order } from '../types.ts'

export default function CartPage() {
  const { cart, setQuantity, clear } = useCart()
  const [flowers, setFlowers] = useState<Flower[]>([])
  const [form, setForm] = useState({ customerName: '', phone: '', address: '', comment: '' })
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    api<Flower[]>('/flowers').then(setFlowers).catch((e) => setError(errorText(e)))
  }, [])

  const lines = flowers.filter((f) => cart[f.id]).map((f) => ({ flower: f, quantity: cart[f.id] }))
  // Сумма здесь — только подсказка. Сервер пересчитает её по ценам из базы.
  const total = lines.reduce((sum, l) => sum + l.flower.price * l.quantity, 0)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSending(true)
    try {
      const order = await api<Order>('/orders', {
        body: {
          ...form,
          comment: form.comment || undefined,
          items: lines.map((l) => ({ flowerId: l.flower.id, quantity: l.quantity })),
        },
      })
      clear()
      navigate(`/track/${order.trackingCode}`)
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }

  if (lines.length === 0) return <p>Корзина пуста. <Link to="/">Перейти в каталог</Link></p>

  return (
    <>
      <h1>Корзина</h1>
      <table>
        <tbody>
          {lines.map(({ flower, quantity }) => (
            <tr key={flower.id}>
              <td>{flower.emoji} {flower.name}</td>
              <td className="qty">
                <button onClick={() => setQuantity(flower.id, quantity - 1)}>−</button>
                <span>{quantity}</span>
                <button onClick={() => setQuantity(flower.id, quantity + 1)}>+</button>
              </td>
              <td className="right">{rub(flower.price * quantity)}</td>
            </tr>
          ))}
          <tr><td colSpan={2}><b>Итого</b></td><td className="right"><b>{rub(total)}</b></td></tr>
        </tbody>
      </table>

      <h2>Доставка</h2>
      <form onSubmit={onSubmit} className="form">
        <input placeholder="Имя" required value={form.customerName}
          onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
        <input placeholder="Телефон, например +7 900 123-45-67" required value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input placeholder="Адрес доставки" required value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <textarea placeholder="Комментарий (необязательно)" value={form.comment}
          onChange={(e) => setForm({ ...form, comment: e.target.value })} />
        <p className="note">💵 Оплата <b>после доставки</b> — наличными или картой курьеру.</p>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={sending}>{sending ? 'Отправка…' : 'Оформить заказ'}</button>
      </form>
    </>
  )
}
