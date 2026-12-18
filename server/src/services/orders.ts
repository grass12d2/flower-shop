// Бизнес-логика заказов. Маршруты (routes/) только принимают HTTP-запросы
// и вызывают эти функции, поэтому логику легко читать и проверять отдельно.
import { randomBytes } from "node:crypto";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";
import type { OrderStatus, PaymentMethod } from "../generated/prisma/enums.js";
import { canChange } from "../orderStatus.js";

export interface NewOrder {
  customerName: string;
  phone: string;
  address: string;
  comment?: string;
  items: { flowerId: number; quantity: number }[];
}

// Что загружать вместе с заказом
const withDetails = {
  items: { include: { flower: { select: { name: true, emoji: true } } } },
  payment: true,
} as const;

// Код отслеживания: 9 случайных байт → 12 символов base64url (72 бита).
// Последовательный id угадать легко (1, 2, 3...), случайный код — нет.
function newTrackingCode(): string {
  return randomBytes(9).toString("base64url");
}

// ---------- Оформление заказа ----------
export async function createOrder(input: NewOrder) {
  // Одинаковые позиции объединяем: [{id:1,q:2},{id:1,q:3}] → {id:1,q:5}
  const wanted = new Map<number, number>();
  for (const { flowerId, quantity } of input.items) {
    wanted.set(flowerId, (wanted.get(flowerId) ?? 0) + quantity);
  }

  // Интерактивная транзакция: либо выполняются все действия, либо ни одно.
  // Исключение внутри функции откатывает (ROLLBACK) всю транзакцию.
  return prisma.$transaction(async (tx) => {
    const flowers = await tx.flower.findMany({ where: { id: { in: [...wanted.keys()] } } });
    if (flowers.length !== wanted.size) throw new HttpError(400, "В заказе есть несуществующий товар");

    let total = 0;
    for (const flower of flowers) {
      const quantity = wanted.get(flower.id)!;
      // Условное списание остатка: UPDATE ... SET stock = stock - q WHERE id = ? AND stock >= q.
      // Проверка и списание — одна SQL-команда, поэтому два одновременных
      // покупателя не смогут купить последний пион дважды.
      const { count } = await tx.flower.updateMany({
        where: { id: flower.id, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      if (count === 0) throw new HttpError(409, `Недостаточно товара «${flower.name}» на складе`);
      total += flower.price * quantity; // цена берётся из базы, а не из запроса клиента
    }

    return tx.order.create({
      data: {
        trackingCode: newTrackingCode(),
        customerName: input.customerName,
        phone: input.phone,
        address: input.address,
        comment: input.comment,
        total,
        items: {
          create: flowers.map((f) => ({ flowerId: f.id, quantity: wanted.get(f.id)!, price: f.price })),
        },
      },
      include: withDetails,
    });
  });
}

// ---------- Просмотр заказа покупателем ----------
export async function findByTrackingCode(code: string) {
  const order = await prisma.order.findUnique({ where: { trackingCode: code }, include: withDetails });
  if (!order) throw new HttpError(404, "Заказ не найден");
  // Место в очереди: сколько заказов NEW оформлено раньше этого, плюс один
  const queuePosition = order.status === "NEW"
    ? await prisma.order.count({ where: { status: "NEW", id: { lt: order.id } } }) + 1
    : null;
  return { ...order, queuePosition };
}

// ---------- Очередь заказов ----------
export function listOrders(status?: OrderStatus) {
  return prisma.order.findMany({
    where: status ? { status } : { status: { notIn: ["PAID", "CANCELLED"] } },
    orderBy: { id: "asc" }, // первым пришёл — первым обслужен (FIFO)
    include: withDetails,
    take: 100,
  });
}

// Флорист берёт из очереди самый старый заказ.
// Два флориста могут нажать кнопку одновременно и получить один и тот же заказ.
// Поэтому статус меняется условно: «NEW → ASSEMBLING, только если заказ всё ещё NEW».
// Кто не успел (count = 0), пробует следующий заказ.
export async function takeNextOrder() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const next = await prisma.order.findFirst({
      where: { status: "NEW" },
      orderBy: { id: "asc" },
      select: { id: true },
    });
    if (!next) return null; // очередь пуста

    const { count } = await prisma.order.updateMany({
      where: { id: next.id, status: "NEW" },
      data: { status: "ASSEMBLING" },
    });
    if (count === 1) return prisma.order.findUnique({ where: { id: next.id }, include: withDetails });
  }
  throw new HttpError(409, "Очередь сейчас занята, повторите попытку");
}

// ---------- Смена статуса ----------
export async function changeStatus(id: number, to: OrderStatus) {
  if (to === "PAID") throw new HttpError(400, "Оплата принимается отдельной операцией");
  if (to === "CANCELLED") return cancelOrder(id);

  const order = await getOrder(id);
  if (!canChange(order.status, to)) {
    throw new HttpError(409, `Нельзя перевести заказ из ${order.status} в ${to}`);
  }
  // Условие status: order.status защищает от одновременной смены статуса двумя сотрудниками
  const { count } = await prisma.order.updateMany({ where: { id, status: order.status }, data: { status: to } });
  if (count === 0) throw new HttpError(409, "Статус заказа уже изменён, обновите страницу");
  return getOrder(id);
}

// Отмена: статус CANCELLED и возврат цветов на склад — в одной транзакции
export async function cancelOrder(id: number, onlyIfNew = false) {
  const cancellable: OrderStatus[] = onlyIfNew ? ["NEW"] : ["NEW", "ASSEMBLING", "DELIVERING"];
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id, status: { in: cancellable } },
      data: { status: "CANCELLED" },
    });
    if (count === 0) throw new HttpError(409, "Этот заказ уже нельзя отменить");
    const items = await tx.orderItem.findMany({ where: { orderId: id } });
    for (const item of items) {
      await tx.flower.update({ where: { id: item.flowerId }, data: { stock: { increment: item.quantity } } });
    }
  });
  return getOrder(id);
}

// ---------- Оплата после доставки ----------
export async function payOrder(id: number, method: PaymentMethod) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id } });
    if (!order) throw new HttpError(404, "Заказ не найден");
    const { count } = await tx.order.updateMany({ where: { id, status: "DELIVERED" }, data: { status: "PAID" } });
    if (count === 0) throw new HttpError(409, "Оплата возможна только после доставки");
    // Сумма — из заказа, а не из запроса: сотрудник не может «ошибиться» в сумме.
    // Уникальный orderId в таблице payments не даст создать вторую оплату.
    await tx.payment.create({ data: { orderId: id, amount: order.total, method } });
  });
  return getOrder(id);
}

async function getOrder(id: number) {
  const order = await prisma.order.findUnique({ where: { id }, include: withDetails });
  if (!order) throw new HttpError(404, "Заказ не найден");
  return order;
}
