import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, errorText } from '../api.ts'
import { rub, statusTitle, type Order, type OrderStatus } from '../types.ts'

const steps: OrderStatus[] = ['NEW', 'ASSEMBLING', 'DELIVERING', 'DELIVERED', 'PAID']

export default function Track() {
  const { code } = useParams() // часть адреса /track/:code
  const [order, setOrder] = useState<Order | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    if (!code) return
    const load = () => api<Order>(`/orders/${code}`)
      .then((o) => { setOrder(o); setError(null) })
      .catch((e) => setError(errorText(e)))
    load()
    // Опрос сервера каждые 5 секунд: статус меняют сотрудники
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer) // при уходе со страницы таймер нужно остановить
  }, [code])

  async function cancel() {
    if (!order || !confirm('Отменить заказ?')) return
    try {
      setOrder(await api<Order>(`/orders/${order.trackingCode}/cancel`, { method: 'POST' }))
    } catch (e) {
      setError(errorText(e))
    }
  }

  function onFind(e: FormEvent) {
    e.preventDefault()
    if (input.trim()) navigate(`/track/${input.trim()}`)
  }

  if (!code) {
    return (
      <form onSubmit={onFind} className="form">
        <h1>Мой заказ</h1>
        <input placeholder="Код заказа" value={input} onChange={(e) => setInput(e.target.value)} />
        <button>Найти</button>
      </form>
    )
  }
  if (error) return <p className="error">{error}</p>
  if (!order) return <p>Загрузка…</p>

  const current = steps.indexOf(order.status)
  return (
    <>
      <h1>Заказ № {order.id}</h1>
      <p>Код для отслеживания: <code>{order.trackingCode}</code> — сохраните его.</p>
      {order.status === 'CANCELLED' ? (
        <p className="error">Заказ отменён</p>
      ) : (
        <ol className="steps">
          {steps.map((s, i) => (
            <li key={s} className={i < current ? 'done' : i === current ? 'current' : ''}>{statusTitle[s]}</li>
          ))}
        </ol>
      )}
      {order.queuePosition && <p>Место в очереди: <b>{order.queuePosition}</b></p>}
      <ul>
        {order.items.map((i) => (
          <li key={i.id}>{i.flower.emoji} {i.flower.name} × {i.quantity} — {rub(i.price * i.quantity)}</li>
        ))}
      </ul>
      {/* Персональные данные приходят с сервера уже замаскированными (вариант 15) */}
      <p>Получатель: {order.customerName}, {order.phone}<br />Адрес: {order.address}</p>
      <p className="muted"><small>🔒 Телефон и адрес показаны частично: страницу заказа открывает любой, у кого есть код.
        Полные данные видит только сотрудник магазина.</small></p>
      <p>К оплате при получении: <b>{rub(order.total)}</b></p>
      {order.payment && <p>Оплачено: {rub(order.payment.amount)} ({order.payment.method === 'CASH' ? 'наличные' : 'карта'})</p>}
      {order.status === 'NEW' && <button className="secondary" onClick={cancel}>Отменить заказ</button>}
    </>
  )
}
