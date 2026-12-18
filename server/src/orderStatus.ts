// Конечный автомат статусов заказа: все разрешённые переходы описаны в одном месте.
import type { OrderStatus } from "./generated/prisma/enums.js";

export const transitions: Record<OrderStatus, OrderStatus[]> = {
  NEW: ["ASSEMBLING", "CANCELLED"],
  ASSEMBLING: ["DELIVERING", "CANCELLED"],
  DELIVERING: ["DELIVERED", "CANCELLED"],
  DELIVERED: ["PAID"],
  PAID: [],      // конечный статус
  CANCELLED: [], // конечный статус
};

export function canChange(from: OrderStatus, to: OrderStatus): boolean {
  return transitions[from].includes(to);
}
