import { defineStore } from 'pinia'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

export interface Toast {
  id: number
  tone: ToastTone
  title: string
  message?: string
}

let seq = 0

export const useToastStore = defineStore('toast', {
  state: () => ({ items: [] as Toast[] }),
  actions: {
    push(tone: ToastTone, title: string, message?: string) {
      const id = ++seq
      this.items.push({ id, tone, title, message })
      if (import.meta.client) {
        setTimeout(() => this.dismiss(id), 5000)
      }
      return id
    },
    success(title: string, message?: string) {
      return this.push('success', title, message)
    },
    error(title: string, message?: string) {
      return this.push('error', title, message)
    },
    info(title: string, message?: string) {
      return this.push('info', title, message)
    },
    warning(title: string, message?: string) {
      return this.push('warning', title, message)
    },
    dismiss(id: number) {
      this.items = this.items.filter((t) => t.id !== id)
    },
  },
})
