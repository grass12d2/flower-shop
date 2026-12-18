// Бизнес-логика заказов. Маршруты (routes/) только принимают HTTP-запросы
// и вызывают эти функции, поэтому логику легко читать и проверять отдельно.
import { randomBytes } from "node:crypto";
import { prisma } from "../db.js";
import { HttpError } from "../errors.js";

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
