import { NavLink, Route, Routes } from 'react-router'
import { useCart } from './cart.ts'
import CartPage from './pages/CartPage.tsx'
import Catalog from './pages/Catalog.tsx'
import Staff from './pages/Staff.tsx'
import Track from './pages/Track.tsx'

export default function App() {
  const { count } = useCart()
  return (
    <>
      <header className="header">
        <span className="logo">💐 Цветочная лавка</span>
        <nav>
          <NavLink to="/" end>Каталог</NavLink>
          <NavLink to="/cart">Корзина{count > 0 && <span className="badge">{count}</span>}</NavLink>
          <NavLink to="/track">Мой заказ</NavLink>
          <NavLink to="/staff">Сотрудникам</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Catalog />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/track" element={<Track />} />
          <Route path="/track/:code" element={<Track />} />
          <Route path="/staff" element={<Staff />} />
          <Route path="*" element={<p>Страница не найдена</p>} />
        </Routes>
      </main>
    </>
  )
}
