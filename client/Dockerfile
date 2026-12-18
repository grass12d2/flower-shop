# Этап 1: сборка фронтенда (нужен Node.js)
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Этап 2: раздача готовых файлов веб-сервером nginx.
# В итоговый образ попадает только папка dist — без Node.js и исходников.
FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
