import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Запросы /api/... сервер разработки Vite пересылает на бэкенд.
    // Для браузера фронтенд и API находятся на одном адресе (localhost:5173),
    // поэтому не нужна настройка CORS.
    proxy: { '/api': 'http://localhost:3000' },
  },
})
