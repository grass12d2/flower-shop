import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

// Ошибка, о которой можно сообщить клиенту: код HTTP + понятный текст
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Обработчик ошибок Express (4 параметра). Express 5 сам передаёт сюда
// исключения из async-обработчиков.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err instanceof z.ZodError) {
    return res.status(400).json({ error: "Некорректные данные", fields: z.flattenError(err).fieldErrors });
  }
  // Ошибки разбора тела запроса в express.json(): некорректный JSON или слишком большой размер
  const status = (err as { status?: number }).status;
  if (status === 400) return res.status(400).json({ error: "Некорректный JSON" });
  if (status === 413) return res.status(413).json({ error: "Слишком большой запрос" });
  // Неожиданная ошибка: подробности — только в журнал сервера, клиенту — общий текст.
  // Стек вызовов и текст SQL-ошибки помогли бы злоумышленнику изучить систему.
  console.error(err);
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
}
