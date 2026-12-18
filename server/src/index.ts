// Точка входа сервера API
import express from "express";
import { z } from "zod";
import { config } from "./config.js";
import { prisma } from "./db.js";
import { errorHandler } from "./errors.js";
import { flowersRouter } from "./routes/flowers.js";
import { ordersRouter } from "./routes/orders.js";
import { staffRouter } from "./routes/staff.js";

z.config(z.locales.ru()); // сообщения zod об ошибках — на русском

const app = express();
app.disable("x-powered-by");              // не сообщать, что сервер написан на Express
app.use(express.json({ limit: "20kb" })); // разбор JSON; слишком большое тело → 413

app.get("/api/health", (_req, res) => { res.json({ ok: true }); });
app.use("/api/flowers", flowersRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/staff", staffRouter);
app.use("/api", (_req, res) => { res.status(404).json({ error: "Нет такого адреса API" }); });
app.use(errorHandler); // обработчик ошибок подключается последним

const server = app.listen(config.port, () => {
  console.log(`API: http://localhost:${config.port}/api`);
});

// Корректное завершение (Ctrl+C, docker stop): закрыть соединения с БД
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close();
    prisma.$disconnect().finally(() => process.exit(0));
  });
}
