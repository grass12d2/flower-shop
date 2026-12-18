import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api, ApiError, errorText } from '../api.ts'
import { rub, statusTitle, type Order, type OrderStatus, type PaymentMethod } from '../types.ts'

// Токен хранится в sessionStorage: он исчезнет при закрытии вкладки
const KEY = 'staff-token'

export default function Staff() {
  const [token, setToken] = useState(() => sessionStorage.getItem(KEY) ?? '')
  const [orders, setOrders] = useState<Order[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [version, setVersion] = useState(0) // изменение версии заставляет перезагрузить список

  useEffect(() => {
    if (!token) return
    const load = () => api<Order[]>('/staff/orders', { token })
      .then(setOrders)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) logout()
        setMessage(errorText(e))
      })
    load()
    const timer = setInterval(load, 5000) // опрос: новые заказы появляются без перезагрузки
    return () => clearInterval(timer)
  }, [token, version])

  function logout() {
    sessionStorage.removeItem(KEY)
    setToken('')
  }

  // Общий шаблон для всех действий: выполнить запрос, показать результат, обновить список
  async function run(action: () => Promise<unknown>, done: string) {
    setMessage(null)
    try {
      await action()
      setMessage(done)
    } catch (e) {
      setMessage(errorText(e))
    }
    setVersion((v) => v + 1)
  }

  const takeNext = () => run(async () => {
    const order = await api<Order | null>('/staff/queue/next', { method: 'POST', token })
    if (!order) throw new Error('Очередь пуста')
  }, 'Заказ взят в работу')

  const setStatus = (o: Order, status: OrderStatus) =>
    run(() => api(`/staff/orders/${o.id}/status`, { body: { status }, token }), `Заказ № ${o.id}: ${statusTitle[status]}`)

  const pay = (o: Order, method: PaymentMethod) =>
    run(() => api(`/staff/orders/${o.id}/payment`, { body: { method }, token }), `Заказ № ${o.id} оплачен`)

  if (!token) return <Login onLogin={(t) => { sessionStorage.setItem(KEY, t); setToken(t) }} />

  const queue = orders.filter((o) => o.status === 'NEW')
  const active = orders.filter((o) => o.status !== 'NEW')

  return (
    <>
      <h1>Панель сотрудника <button className="secondary small" onClick={logout}>Выйти</button></h1>
      {message && <p className="note">{message}</p>}

      <h2>Очередь: {queue.length}</h2>
      <button onClick={takeNext} disabled={queue.length === 0}>Взять следующий заказ</button>
      <OrderTable orders={queue} />

      <h2>В работе: {active.length}</h2>
      <OrderTable orders={active} actions={(o) => (
        <>
          {o.status === 'ASSEMBLING' && <button onClick={() => setStatus(o, 'DELIVERING')}>Передать курьеру</button>}
          {o.status === 'DELIVERING' && <button onClick={() => setStatus(o, 'DELIVERED')}>Доставлен</button>}
          {o.status === 'DELIVERED' && <>
            <button onClick={() => pay(o, 'CASH')}>Оплата наличными</button>
            <button onClick={() => pay(o, 'CARD')}>Оплата картой</button>
          </>}
          {['ASSEMBLING', 'DELIVERING'].includes(o.status) &&
            <button className="secondary" onClick={() => setStatus(o, 'CANCELLED')}>Отменить</button>}
        </>
      )} />
    </>
  )
}

function OrderTable({ orders, actions }: { orders: Order[]; actions?: (o: Order) => ReactNode }) {
  if (orders.length === 0) return <p className="muted">Нет заказов</p>
  return (
    <table>
      <thead>
        <tr>
          <th>№</th><th>Состав</th><th>Покупатель</th><th>Сумма</th><th>Статус</th>
          {actions && <th />}
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id}>
            <td>{o.id}</td>
            <td>{o.items.map((i) => `${i.flower.emoji}×${i.quantity}`).join(' ')}</td>
            <td>
              {o.customerName}<br /><small>{o.phone}, {o.address}</small>
              {o.comment && <><br /><small>💬 {o.comment}</small></>}
            </td>
            <td>{rub(o.total)}</td>
            <td>{statusTitle[o.status]}</td>
            {actions && <td className="actions">{actions(o)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    try {
      await api('/staff/orders', { token: value }) // проверяем токен пробным запросом
      onLogin(value)
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <form onSubmit={onSubmit} className="form">
      <h1>Вход для сотрудников</h1>
      <input type="password" placeholder="Токен сотрудника" value={value} onChange={(e) => setValue(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button>Войти</button>
    </form>
  )
}
