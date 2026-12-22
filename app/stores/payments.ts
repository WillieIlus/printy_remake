import { defineStore } from 'pinia'
import { usePrototypeStore } from '~/stores/prototype'
import type { ActionPayload } from '~/services/mock/workflow'

export const usePaymentsStore = defineStore('payments-domain', () => {
  const core = usePrototypeStore()
  const forJob = (jobId: string) => core.view.payments.find(payment => payment.jobId === jobId)
  const simulate = (jobId: string, action: string, payload?: ActionPayload) => core.runAction(jobId, action, payload)
  return { forJob, simulate }
})
