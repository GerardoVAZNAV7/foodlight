import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': '/src' }
  },
  // El backend se ve en la misma dirección que la página, para que la cookie de sesión funcione.
  server: { port: 5174, strictPort: true, proxy: { '/api': process.env.BACKEND_URL || 'http://127.0.0.1:3001' } },
})
