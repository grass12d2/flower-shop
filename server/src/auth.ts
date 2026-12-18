// Упрощённая защита панели сотрудника: общий секрет в заголовке
// Authorization: Bearer <STAFF_TOKEN>. Полноценные учётные записи с паролями
// и сеансами разбираются в практической работе FraudGuard.
import { createHash, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "./config.js";
import { HttpError } from "./errors.js";

const sha256 = (s: string) => createHash("sha256").update(s).digest();
const expected = sha256(config.staffToken);

export function requireStaff(req: Request, _res: Response, next: NextFunction) {
  const header = req.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  // Сравнение за постоянное время: по времени ответа нельзя подобрать токен
  // посимвольно. Хеши выравнивают длину — timingSafeEqual требует равных длин.
  if (!timingSafeEqual(sha256(token), expected)) {
    throw new HttpError(401, "Нужен токен сотрудника");
  }
  next();
}
