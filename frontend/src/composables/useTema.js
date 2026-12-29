import { ref } from 'vue'

const guardado = localStorage.getItem('foodlight-theme')
const oscuro = ref(guardado ? guardado === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches)

function aplicar() {
  document.documentElement.toggleAttribute('data-theme', oscuro.value)
  if (oscuro.value) document.documentElement.setAttribute('data-theme', 'dark')
}
aplicar()

export function useTema() {
  return {
    oscuro,
    cambiarTema() {
      oscuro.value = !oscuro.value
      localStorage.setItem('foodlight-theme', oscuro.value ? 'dark' : 'light')
      aplicar()
    },
  }
}
