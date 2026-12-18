// Маршруты сотрудника (флорист, курьер). Все требуют токен.
import { Router } from "express";
import { z } from "zod";
import { requireStaff } from "../auth.js";
import { OrderStatus, PaymentMethod } from "../generated/prisma/enums.js";
import { changeStatus, listOrders, payOrder, takeNextOrder } from "../services/orders.js";

export const staffRouter = Router();
staffRouter.use(requireStaff); // middleware для всех маршрутов ниже

const idSchema = z.coerce.number().int().positive();

// GET /api/staff/orders?status=NEW — очередь и активные заказы
staffRouter.get("/orders", async (req, res) => {
  const status = z.enum(OrderStatus).optional().parse(req.query.status);
  res.json(await listOrders(status));
});

// POST /api/staff/queue/next — взять следующий заказ из очереди
staffRouter.post("/queue/next", async (_req, res) => {
  const order = await takeNextOrder();
  if (!order) return res.status(204).end(); // 204 No Content: очередь пуста
  res.json(order);
});

// POST /api/staff/orders/:id/status   { "status": "DELIVERING" }
staffRouter.post("/orders/:id/status", async (req, res) => {
  const { status } = z.object({ status: z.enum(OrderStatus) }).parse(req.body);
  res.json(await changeStatus(idSchema.parse(req.params.id), status));
});

// POST /api/staff/orders/:id/payment  { "method": "CASH" }
staffRouter.post("/orders/:id/payment", async (req, res) => {
  const { method } = z.object({ method: z.enum(PaymentMethod) }).parse(req.body);
  res.json(await payOrder(idSchema.parse(req.params.id), method));
});
