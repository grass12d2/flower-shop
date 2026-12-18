// Демонстрация состояния гонки (задание 3, эксперимент).
// 10 покупателей одновременно заказывают подсолнух, которого на складе осталось 3 шт.
// Скрипт выводит остаток сразу после гонки, затем отменяет свои заказы.
// Запуск (сервер должен работать): node scripts/race.mjs
//   BASE=http://localhost:8080 node scripts/race.mjs — приложение в Docker
import { existsSync, readFileSync } from "node:fs";

const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "") + "/api";
let TOKEN = process.env.STAFF_TOKEN;
const envFile = new URL("../server/.env", import.meta.url);
if (!TOKEN && existsSync(envFile)) {
  TOKEN = readFileSync(envFile, "utf8").match(/^STAFF_TOKEN\s*=\s*"?([^"\n]+)"?/m)?.[1];
}
if (!TOKEN) { console.log("Не найден STAFF_TOKEN"); process.exit(2); }

async function post(path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { method: "POST", headers, body: JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const stockOf = async (id) => (await (await fetch(BASE + "/flowers")).json()).find((f) => f.id === id).stock;
const customer = { customerName: "Гонка", phone: "+7 900 000-00-00", address: "ул. Тестовая, 1" };

const flower = (await (await fetch(BASE + "/flowers")).json()).find((f) => f.name === "Подсолнух");
const start = flower.stock;
if (start < 3) { console.log("На складе меньше 3 подсолнухов"); process.exit(2); }
// Резервируем лишнее, чтобы на складе осталось ровно 3 шт.
const reserve = start > 3 ? (await post("/orders", { ...customer, items: [{ flowerId: flower.id, quantity: start - 3 }] })).data : null;

const results = await Promise.all(Array.from({ length: 10 }, () =>
  post("/orders", { ...customer, items: [{ flowerId: flower.id, quantity: 1 }] })));
const ok = results.filter((r) => r.status === 201);
console.log(`Остаток перед гонкой: 3; оформлено заказов: ${ok.length} из 10; остаток после: ${await stockOf(flower.id)}`);

// Уборка: сотрудник отменяет заказы, цветы возвращаются на склад
for (const r of ok) await post(`/staff/orders/${r.data.id}/status`, { status: "CANCELLED" }, TOKEN);
if (reserve) await post(`/staff/orders/${reserve.id}/status`, { status: "CANCELLED" }, TOKEN);
console.log(`После отмены остаток: ${await stockOf(flower.id)}`);
