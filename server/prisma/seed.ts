// Начальное заполнение каталога: npx prisma db seed
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const flowers = [
  { name: "Роза красная", emoji: "🌹", price: 190, stock: 50, description: "Классическая роза, 60 см" },
  { name: "Тюльпан", emoji: "🌷", price: 90, stock: 80, description: "Голландский тюльпан, разные цвета" },
  { name: "Подсолнух", emoji: "🌻", price: 150, stock: 20, description: "Яркий летний подсолнух" },
  { name: "Ромашка", emoji: "🌼", price: 60, stock: 100, description: "Садовая ромашка" },
  { name: "Гербера", emoji: "🌸", price: 120, stock: 40, description: "Гербера, розовая или оранжевая" },
  { name: "Лилия", emoji: "💮", price: 250, stock: 15, description: "Белая ароматная лилия" },
  { name: "Гиацинт", emoji: "🪻", price: 170, stock: 25, description: "Сиреневый гиацинт" },
  { name: "Пион", emoji: "🌺", price: 320, stock: 5, description: "Сезонный пион, ограниченное количество" },
];

async function main() {
  // upsert — «вставить или обновить»: повторный запуск seed не создаёт дубликатов
  for (const f of flowers) {
    await prisma.flower.upsert({ where: { name: f.name }, update: {}, create: f });
  }
  console.log(`Каталог: ${await prisma.flower.count()} позиций`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
