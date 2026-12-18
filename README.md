# Цветочная лавка

Интернет-магазин цветов с очередью заказов и оплатой после доставки.
Практическая работа по дисциплине «Технологии и методы программирования»
(СПбГУПТД, направление 10.03.01 «Информационная безопасность»).

| Слой | Технологии |
|------|------------|
| Клиент | React 19, TypeScript, Vite, React Router |
| Сервер | Node.js, Express 5, zod, TypeScript |
| База данных | PostgreSQL 17, ORM Prisma 7 (миграции, драйвер-адаптер pg) |
| Развёртывание | Docker Compose: контейнеры `db`, `server`, `web` (nginx) |

![Каталог](docs/screenshots/catalog.png)

## Возможности

- **Покупатель** (без регистрации): каталог, корзина (сохраняется в `localStorage`),
  оформление заказа, отслеживание по случайному коду, место в очереди, отмена заказа в очереди.
- **Сотрудник** (вход по токену): очередь заказов FIFO, «Взять следующий заказ»,
  передача курьеру, отметка о доставке, приём оплаты наличными или картой, отмена.

## Защита

- сумма заказа считается только на сервере по ценам из базы, поля `price` и `total` из запроса отбрасываются;
- все входные данные проверяются схемами zod, тело запроса ограничено 20 КБ;
- оформление заказа — транзакция с условным списанием остатка (`UPDATE … WHERE stock >= q`),
  поэтому последний товар нельзя продать дважды;
- жизненный цикл заказа — конечный автомат (`server/src/orderStatus.ts`), смена статуса условная;
- заказ открывается по случайному коду из 72 бит (`crypto.randomBytes`), а не по номеру (защита от IDOR);
- оплата только в статусе `DELIVERED`, уникальный индекс `payments.order_id` не даёт оплатить заказ дважды;
- токен сотрудника сравнивается за постоянное время (`timingSafeEqual`) и передаётся в заголовке `Authorization`;
- клиент получает общий текст ошибки, подробности остаются в журнале сервера;
- наружу открыт только порт 8080 на `127.0.0.1`, API и база доступны лишь внутри сети Docker.

## Структура

```
flower-shop/
├── compose.yaml            контейнеры: db (PostgreSQL), server, web
├── api.http                запросы к API для HTTP-клиента WebStorm
├── scripts/check.mjs       автоматическая проверка API (32 проверки)
├── scripts/race.mjs        демонстрация состояния гонки
├── server/                 бэкенд: Express + Prisma
│   ├── prisma/             schema.prisma, migrations/, seed.ts
│   └── src/                index.ts, config.ts, db.ts, errors.ts, auth.ts,
│                           orderStatus.ts, services/orders.ts, routes/
└── client/                 фронтенд: React + Vite
    └── src/                main.tsx, App.tsx, api.ts, types.ts, cart.ts,
                            CartProvider.tsx, pages/ (Catalog, CartPage, Track, Staff)
```

## Запуск в режиме разработки

```bash
docker compose up -d db                 # PostgreSQL 17 в контейнере

cd server
cp .env.example .env                    # и заменить STAFF_TOKEN на свою случайную строку
npm install                             # установка пакетов + prisma generate
npx prisma migrate deploy               # применить миграции
npx prisma db seed                      # Каталог: 8 позиций
npm run dev                             # API: http://localhost:3000/api

cd ../client
npm install
npm run dev                             # http://localhost:5173
```

Проверка API (из корня проекта, сервер должен работать): `node scripts/check.mjs`.

## Запуск всего приложения в Docker

```bash
docker compose up -d --build            # собрать образы и запустить
# приложение: http://localhost:8080, токен сотрудника: docker-staff-token-change-me
BASE=http://localhost:8080 STAFF_TOKEN=docker-staff-token-change-me node scripts/check.mjs
docker compose down                     # остановить (данные в томе pgdata сохраняются)
docker compose down -v                  # остановить и удалить данные
```

## История разработки

Каждое задание методических указаний оформлено отдельным коммитом:
подготовка окружения → задание 1 (схема и миграция) → задание 2 (API заказа) →
задание 3 (очередь, статусы, оплата) → задание 4 (клиент React) → задание 5 (панель сотрудника, Docker).

| Панель сотрудника | Отслеживание заказа |
|---|---|
| ![Панель сотрудника](docs/screenshots/staff.png) | ![Отслеживание](docs/screenshots/track.png) |
