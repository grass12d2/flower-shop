// Проверка индивидуального задания (вариант 15): маскирование персональных данных.
// Запуск (сервер должен работать): node scripts/check-mask.mjs
//   BASE=http://localhost:8080 node scripts/check-mask.mjs — приложение в Docker
// Токен сотрудника берётся из переменной STAFF_TOKEN или из файла server/.env.
import { existsSync, readFileSync } from "node:fs";

const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "") + "/api";
let TOKEN = process.env.STAFF_TOKEN;
const envFile = new URL("../server/.env", import.meta.url);
if (!TOKEN && existsSync(envFile)) {
  TOKEN = readFileSync(envFile, "utf8").match(/^STAFF_TOKEN\s*=\s*"?([^"\n]+)"?/m)?.[1];
}
if (!TOKEN) { console.log("Не найден STAFF_TOKEN"); process.exit(2); }

let passed = 0, failed = 0;
function check(name, ok, details = "") {
  if (ok) { passed++; console.log(`  ✔ ${name}`); }
  else { failed++; console.log(`  ✖ ${name} ${details}`); }
}
async function call(method, path, body, token) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, text, data: text ? JSON.parse(text) : null };
}

const secret = {
  customerName: "Анна Петрова",
  phone: "+7 (900) 123-45-67",
  address: "ул. Садовая, д. 5, кв. 12",
  comment: "Домофон 12, позвонить Ивану +7 911 000-11-22",
};
// Фрагменты, которых не должно быть ни в одном ответе покупателю
const leaks = ["900", "123-45", "Петрова", "Садовая", "кв. 12", "Домофон", "911"];
const leaked = (text) => leaks.filter((s) => text.includes(s));

console.log(`Проверка маскирования ${BASE}`);
const created = await call("POST", "/orders", { ...secret, items: [{ flowerId: 2, quantity: 1 }] });
const o = created.data;
console.log("1. Ответ при оформлении заказа");
check("заказ создан → 201", created.status === 201);
check("телефон замаскирован: +7 *** ***-45-67", o.phone === "+7 *** ***-45-67", o.phone);
check("адрес замаскирован: ул. Сад***", o.address === "ул. Сад***", o.address);
check("фамилия сокращена: Анна П.", o.customerName === "Анна П.", o.customerName);
check("комментарий не возвращается", o.comment === null);
check("в теле ответа нет полных персональных данных", leaked(created.text).length === 0, leaked(created.text).join(", "));

console.log("2. Страница отслеживания");
const tracked = await call("GET", `/orders/${o.trackingCode}`);
check("GET /orders/:code → маска, без утечек", tracked.data.phone === o.phone && leaked(tracked.text).length === 0,
  leaked(tracked.text).join(", "));
const bypass = await call("GET", `/orders/${o.trackingCode}?full=1&unmask=true`);
check("параметры запроса не отключают маскирование", leaked(bypass.text).length === 0);

console.log("3. Сотрудник видит полные данные");
const list = await call("GET", "/staff/orders", undefined, TOKEN);
const full = list.data.find((x) => x.id === o.id);
check("в панели сотрудника полный телефон, адрес, имя и комментарий",
  full?.phone === secret.phone && full.address === secret.address && full.customerName === secret.customerName && full.comment === secret.comment);
check("без токена полные данные недоступны → 401", (await call("GET", "/staff/orders")).status === 401);

console.log("4. Разные записи одного номера");
const formats = ["89001234567", "8 900 123 45 67", "+79001234567"];
const masks = [];
for (const phone of formats) {
  const r = await call("POST", "/orders", { ...secret, phone, items: [{ flowerId: 2, quantity: 1 }] });
  masks.push(r.data.phone);
  await call("POST", `/orders/${r.data.trackingCode}/cancel`);
}
check("все записи номера дают одну маску", masks.every((m) => m === "+7 *** ***-45-67"), masks.join(" | "));

console.log("5. Отмена заказа покупателем");
const cancelled = await call("POST", `/orders/${o.trackingCode}/cancel`);
check("ответ на отмену тоже замаскирован", cancelled.data.status === "CANCELLED" && leaked(cancelled.text).length === 0);

console.log(`\nИтог: пройдено ${passed}, не пройдено ${failed}`);
process.exit(failed ? 1 : 0);
