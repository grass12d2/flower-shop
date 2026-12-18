// Единственный экземпляр клиента Prisma на всё приложение.
// Prisma 7 подключается к PostgreSQL через драйвер-адаптер (библиотека pg).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";
import { config } from "./config.js";

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: config.databaseUrl }),
});
