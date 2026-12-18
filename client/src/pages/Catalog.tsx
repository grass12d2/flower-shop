import { useEffect, useState } from 'react'
import { api, errorText } from '../api.ts'
import { useCart } from '../cart.ts'
import { rub, type Flower } from '../types.ts'

export default function Catalog() {
  const [flowers, setFlowers] = useState<Flower[]>([])
  const [error, setError] = useState<string | null>(null)
  const { cart, setQuantity } = useCart()

  // Загрузка каталога один раз — при первом показе страницы
  useEffect(() => {
    api<Flower[]>('/flowers').then(setFlowers).catch((e) => setError(errorText(e)))
  }, [])

  if (error) return <p className="error">{error}</p>

  return (
    <>
      <h1>Каталог</h1>
      <div className="grid">
        {flowers.map((f) => {
          const inCart = cart[f.id] ?? 0
          return (
            <article key={f.id} className="card">
              <div className="emoji">{f.emoji}</div>
              <h3>{f.name}</h3>
              <p className="muted">{f.description}</p>
              <p><b>{rub(f.price)}</b> · в наличии {f.stock} шт.</p>
              {f.stock === 0 ? (
                <button disabled>Нет в наличии</button>
              ) : inCart === 0 ? (
                <button onClick={() => setQuantity(f.id, 1)}>В корзину</button>
              ) : (
                <div className="qty">
                  <button onClick={() => setQuantity(f.id, inCart - 1)}>−</button>
                  <span>{inCart}</span>
                  <button onClick={() => setQuantity(f.id, inCart + 1)} disabled={inCart >= f.stock}>+</button>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
