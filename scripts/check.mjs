// Автоматическая проверка API магазина цветов.
// Запуск (сервер должен работать):
//   node scripts/check.mjs                         — API на http://localhost:3000
//   BASE=http://localhost:8080 node scripts/check.mjs — приложение в Docker
// Токен сотрудника берётся из переменной STAFF_TOKEN или из файла server/.env.
// Скрипт создаёт и отменяет заказы — запускайте его на учебной базе.
import { existsSync, readFileSync } from "node:fs";

const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
let TOKEN = process.env.STAFF_TOKEN;
const envFile = new URL("../server/.env", import.meta.url);
if (!TOKEN && existsSync(envFile)) {
  TOKEN = readFileSync(envFile, "utf8").match(/^STAFF_TOKEN\s*=\s*"?([^"\n]+)"?/m)?.[1];
}

let passed = 0, failed = 0;
function check(name, ok, details = "") {
  if (ok) { passed++; console.log(`  ✔ ${name}`); }
  else { failed++; console.log(`  ✖ ${name} ${details}`); }
}

async function call(method, path, body, token) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + "/api" + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}
const staff = (method, path, body) => call(method, path, body, TOKEN);
const customer = { customerName: "Проверка", phone: "+7 900 000-00-00", address: "ул. Тестовая, 1" };
const stockOf = async (id) => (await call("GET", "/flowers")).data.find((f) => f.id === id).stock;

console.log(`Проверка ${BASE}`);
if (!TOKEN) { console.log("Не найден STAFF_TOKEN"); process.exit(2); }

console.log("1. Каталог и проверка входных данных");
check("GET /api/health → 200", (await call("GET", "/health")).status === 200);
const flowers = (await call("GET", "/flowers")).data;
check("каталог не пуст", Array.isArray(flowers) && flowers.length > 0);
const [a, b] = flowers.filter((f) => f.stock >= 10);
const bad = await call("POST", "/orders", { customerName: "", phone: "abc", address: "", items: [] });
check("некорректный заказ → 400 с перечнем полей", bad.status === 400 && bad.data.fields?.phone);
const neg = await call("POST", "/orders", { ...customer, items: [{ flowerId: a.id, quantity: -5 }] });
check("отрицательное количество → 400", neg.status === 400);
const ghost = await call("POST", "/orders", { ...customer, items: [{ flowerId: 999999, quantity: 1 }] });
check("несуществующий товар → 400", ghost.status === 400);

console.log("2. Оформление заказа");
const stockA = await stockOf(a.id);
const created = await call("POST", "/orders", {
  ...customer,
  items: [{ flowerId: a.id, quantity: 2, price: 1 }, { flowerId: b.id, quantity: 1 }, { flowerId: a.id, quantity: 1 }],
});
const order = created.data;
check("заказ создан → 201, статус NEW", created.status === 201 && order.status === "NEW");
check("сумма посчитана сервером по ценам из базы (поле price от клиента игнорируется)",
  order.total === a.price * 3 + b.price, `total=${order?.total}`);
check("одинаковые позиции объединены", order.items.length === 2);
check("код отслеживания: 12 случайных символов", /^[A-Za-z0-9_-]{12}$/.test(order.trackingCode));
check("остаток уменьшился на 3", (await stockOf(a.id)) === stockA - 3);

const tooMuch = await call("POST", "/orders", {
  ...customer, items: [{ flowerId: a.id, quantity: 1 }, { flowerId: b.id, quantity: 101 }],
});
check("нехватка товара → 409", tooMuch.status === 409, `status=${tooMuch.status}`);
check("транзакция откатилась: остаток первой позиции не изменился", (await stockOf(a.id)) === stockA - 3);

console.log("3. Отслеживание заказа");
const tracked = await call("GET", `/orders/${order.trackingCode}`);
check("заказ найден по коду, указано место в очереди", tracked.status === 200 && tracked.data.queuePosition >= 1);
check("неизвестный код → 404", (await call("GET", "/orders/AAAAAAAAAAAA")).status === 404);
check("код неверного формата → 400", (await call("GET", "/orders/1")).status === 400);

console.log("4. Доступ к панели сотрудника");
check("без токена → 401", (await call("GET", "/staff/orders")).status === 401);
check("с неверным токеном → 401", (await call("GET", "/staff/orders", undefined, "wrong-token-1234567")).status === 401);
check("с верным токеном → 200", (await staff("GET", "/staff/orders")).status === 200);

console.log("5. Жизненный цикл и оплата после доставки");
check("оплата заказа в статусе NEW → 409", (await staff("POST", `/staff/orders/${order.id}/payment`, { method: "CASH" })).status === 409);
check("переход NEW → DELIVERED запрещён → 409", (await staff("POST", `/staff/orders/${order.id}/status`, { status: "DELIVERED" })).status === 409);
check("неизвестный статус → 400", (await staff("POST", `/staff/orders/${order.id}/status`, { status: "LOST" })).status === 400);
// Берём заказы из очереди, пока не дойдём до нашего (FIFO)
let taken;
for (let i = 0; i < 100; i++) {
  const r = await staff("POST", "/staff/queue/next");
  if (r.status !== 200) break;
  if (r.data.id === order.id) { taken = r.data; break; }
}
check("заказ взят из очереди, статус ASSEMBLING", taken?.status === "ASSEMBLING");
const s1 = await staff("POST", `/staff/orders/${order.id}/status`, { status: "DELIVERING" });
const s2 = await staff("POST", `/staff/orders/${order.id}/status`, { status: "DELIVERED" });
check("ASSEMBLING → DELIVERING → DELIVERED", s1.data?.status === "DELIVERING" && s2.data?.status === "DELIVERED");
const paid = await staff("POST", `/staff/orders/${order.id}/payment`, { method: "CARD", amount: 1 });
check("оплата принята, сумма равна сумме заказа", paid.data?.status === "PAID" && paid.data.payment?.amount === order.total);
check("повторная оплата → 409", (await staff("POST", `/staff/orders/${order.id}/payment`, { method: "CASH" })).status === 409);
check("отмена оплаченного заказа → 409", (await staff("POST", `/staff/orders/${order.id}/status`, { status: "CANCELLED" })).status === 409);

console.log("6. Отмена заказа покупателем");
const before = await stockOf(b.id);
const o2 = (await call("POST", "/orders", { ...customer, items: [{ flowerId: b.id, quantity: 4 }] })).data;
const c1 = await call("POST", `/orders/${o2.trackingCode}/cancel`);
check("заказ в очереди отменён, товар вернулся на склад", c1.data?.status === "CANCELLED" && (await stockOf(b.id)) === before);
check("повторная отмена → 409", (await call("POST", `/orders/${o2.trackingCode}/cancel`)).status === 409);

console.log("7. Одновременные запросы (гонки)");
// 10 покупателей одновременно покупают товар, которого осталось 3 шт.
const rare = flowers.find((f) => f.id !== a.id && f.id !== b.id);
const rareStock = await stockOf(rare.id);
const extra = rareStock - 3;
let reserve;
if (extra > 0) reserve = (await call("POST", "/orders", { ...customer, items: [{ flowerId: rare.id, quantity: extra }] })).data;
const race = await Promise.all(Array.from({ length: 10 }, () =>
  call("POST", "/orders", { ...customer, items: [{ flowerId: rare.id, quantity: 1 }] })));
const ok = race.filter((r) => r.status === 201);
check(`из 10 одновременных заказов прошли ровно 3`, ok.length === 3, `прошло ${ok.length}`);
check("остаток не ушёл в минус", (await stockOf(rare.id)) === 0);
// 5 сотрудников одновременно берут заказы из очереди: каждый заказ — только одному
const grabs = await Promise.all(Array.from({ length: 5 }, () => staff("POST", "/staff/queue/next")));
const ids = grabs.filter((r) => r.status === 200).map((r) => r.data.id);
check("каждый заказ выдан только одному сотруднику", new Set(ids).size === ids.length && ids.length >= 3,
  `выданы: ${ids.join(", ")}`);
// Уборка: отменяем свои заказы, цветы возвращаются на склад
for (const r of ok) await staff("POST", `/staff/orders/${r.data.id}/status`, { status: "CANCELLED" });
if (reserve) await staff("POST", `/staff/orders/${reserve.id}/status`, { status: "CANCELLED" });
check("после отмены остаток восстановлен", (await stockOf(rare.id)) === rareStock);

console.log(`\nИтог: пройдено ${passed}, не пройдено ${failed}`);
process.exit(failed ? 1 : 0);
