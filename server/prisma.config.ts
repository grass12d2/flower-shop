// Настройки Prisma CLI (migrate, generate, studio, db seed)
import "dotenv/config"; // прочитать переменные из файла .env
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Пустая строка допустима для prisma generate (например, при сборке образа Docker).
    // Командам, которым нужна база (migrate, db seed, studio), адрес обязателен.
    url: process.env.DATABASE_URL ?? "",
  },
});
