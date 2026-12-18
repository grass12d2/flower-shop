// Модульные тесты маскирования: npm test (в каталоге server)
import assert from "node:assert/strict";
import { test } from "node:test";
import { maskAddress, maskName, maskPhone, toPublicOrder } from "../src/mask.js";

test("телефон: разные записи одного номера дают одинаковую маску", () => {
  for (const p of ["+7 900 123-45-67", "+7 (900) 123-45-67", "89001234567", "8 900 123 45 67"]) {
    assert.equal(maskPhone(p), "+7 *** ***-45-67");
  }
});

test("телефон: иностранный номер и номер почти без цифр", () => {
  assert.equal(maskPhone("+375 29 123-45-67"), "*** ***-45-67");
  assert.equal(maskPhone("(((( 12 ))))"), "***");
});

test("телефон: в маске не больше 4 цифр номера", () => {
  const masked = maskPhone("+7 911 234-56-78");
  assert.equal(masked.replace(/\D/g, ""), "75678"); // 7 — код страны, 5678 — последние цифры
});

test("адрес: пример из задания", () => {
  assert.equal(maskAddress("ул. Садовая, 5"), "ул. Сад***");
  assert.equal(maskAddress("ул. Садовая, д. 5, кв. 12"), "ул. Сад***");
});

test("адрес: цифры скрываются, короткий адрес раскрыт не более чем наполовину", () => {
  assert.equal(maskAddress("5-я линия, 10"), "*-я ли***"); // 13 символов → видно 6
  assert.equal(maskAddress("ул. Мира, 2"), "ул. М***"); // 11 символов → видно 5
  assert.ok(!/\d/.test(maskAddress("Невский пр., 28, кв. 4")));
});

test("имя: фамилия сокращается до инициала", () => {
  assert.equal(maskName("Анна Петрова"), "Анна П.");
  assert.equal(maskName("  Иван  Сергеевич Петров "), "Иван С. П.");
  assert.equal(maskName("Анна"), "Анна");
});

test("toPublicOrder: комментарий скрыт, остальные поля не изменились", () => {
  const order = { id: 7, total: 1220, customerName: "Анна Петрова", phone: "89001234567",
    address: "ул. Садовая, 5", comment: "позвонить Ивану +7 911 000-11-22" };
  const pub = toPublicOrder(order);
  assert.deepEqual(pub, { id: 7, total: 1220, customerName: "Анна П.", phone: "+7 *** ***-45-67",
    address: "ул. Сад***", comment: null });
  assert.equal(order.phone, "89001234567"); // исходный объект не изменён
});
