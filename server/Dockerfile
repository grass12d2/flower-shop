# Образ сервера API
FROM node:24-alpine
WORKDIR /app

# Сначала только описание зависимостей: пока package*.json не меняются,
# Docker берёт слой с node_modules из кэша, и пересборка идёт быстро
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

# Затем исходный код и сборка TypeScript → JavaScript (папка dist)
COPY . .
RUN npx prisma generate && npm run build

EXPOSE 3000
# При старте: применить миграции, заполнить каталог (если пуст), запустить сервер
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node dist/index.js"]
