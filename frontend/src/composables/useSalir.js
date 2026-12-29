import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/userStore'

export function useSalir() {
  const store = useUserStore()
  const router = useRouter()
  return async () => {
    try { await store.logout() } finally { router.push('/login') }
  }
}
