// Маршруты покупателя. Все ответы проходят через toPublicOrder:
// персональные данные покупателю отдаются только в замаскированном виде (вариант 15).
import { Router } from "express";
import { z } from "zod";
import { toPublicOrder } from "../mask.js";
import { cancelOrder, createOrder, findByTrackingCode } from "../services/orders.js";

export const ordersRouter = Router();

// Схема входных данных. Всё, что пришло от клиента, считается недоверенным:
// zod проверяет типы, длины и диапазоны и отбрасывает лишние поля.
const newOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Укажите имя").max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/, "Телефон в формате +7 900 123-45-67"),
  address: z.string().trim().min(5, "Укажите адрес доставки").max(300),
  comment: z.string().trim().max(500).optional(),
  items: z.array(z.object({
    flowerId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(101), // 101 роза — максимум :)
  })).min(1, "Корзина пуста").max(20),
});

const codeSchema = z.string().regex(/^[A-Za-z0-9_-]{12}$/);

// POST /api/orders — оформить заказ
ordersRouter.post("/", async (req, res) => {
  const input = newOrderSchema.parse(req.body); // при ошибке — ZodError → 400
  const order = await createOrder(input);
  res.status(201).json(toPublicOrder(order));
});

// GET /api/orders/:code — статус заказа по коду отслеживания
ordersRouter.get("/:code", async (req, res) => {
  res.json(toPublicOrder(await findByTrackingCode(codeSchema.parse(req.params.code))));
});

// POST /api/orders/:code/cancel — покупатель отменяет заказ, пока он в очереди
ordersRouter.post("/:code/cancel", async (req, res) => {
  const order = await findByTrackingCode(codeSchema.parse(req.params.code));
  await cancelOrder(order.id, true);
  res.json(toPublicOrder(await findByTrackingCode(order.trackingCode)));
});
