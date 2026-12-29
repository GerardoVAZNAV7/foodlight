import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useUserStore } from '@/stores/userStore'
import './assets/global.css'
import './assets/semaforo-original.css'

const app = createApp(App).use(createPinia()).use(router)

// La sesión se carga antes de mostrar la app
useUserStore().init().finally(() => app.mount('#app'))
