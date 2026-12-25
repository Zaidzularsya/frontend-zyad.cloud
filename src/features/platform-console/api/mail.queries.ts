import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { Ref } from 'vue'

import {
  mailApi,
  type MailCategory,
  type MailSenderPayload,
  type MailTransportPayload,
} from './mail.api'

export const mailKeys = {
  all: ['platform-console', 'mail'] as const,
  transports: () => [...mailKeys.all, 'transports'] as const,
  senders: () => [...mailKeys.all, 'senders'] as const,
}

export function useMailTransportsQuery(enabled?: Ref<boolean>) {
  return useQuery({
    queryKey: mailKeys.transports(),
    queryFn: () => mailApi.listTransports(),
    enabled,
  })
}

export function useMailSendersQuery(enabled?: Ref<boolean>) {
  return useQuery({
    queryKey: mailKeys.senders(),
    queryFn: () => mailApi.listSenders(),
    enabled,
  })
}

export function useMailMutations() {
  const client = useQueryClient()
  // Hasil uji transport (last_test_*) dan status slot pengirim bergantung pada transport.
  const refreshAll = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: mailKeys.transports() }),
      client.invalidateQueries({ queryKey: mailKeys.senders() }),
    ])
  return {
    createTransport: useMutation({
      mutationFn: (p: MailTransportPayload) => mailApi.createTransport(p),
      onSuccess: refreshAll,
    }),
    updateTransport: useMutation({
      mutationFn: (v: { id: string; payload: MailTransportPayload }) =>
        mailApi.updateTransport(v.id, v.payload),
      onSuccess: refreshAll,
    }),
    saveSender: useMutation({
      mutationFn: (v: { category: MailCategory; payload: MailSenderPayload }) =>
        mailApi.saveSender(v.category, v.payload),
      onSuccess: () => client.invalidateQueries({ queryKey: mailKeys.senders() }),
    }),
    testTransport: useMutation({
      mutationFn: (v: { id: string; to?: string; fromEmail?: string }) =>
        mailApi.testTransport(v.id, v.to, v.fromEmail),
      onSuccess: refreshAll,
    }),
    testSender: useMutation({
      mutationFn: (v: { category: MailCategory; to?: string }) =>
        mailApi.testSender(v.category, v.to),
      // Uji pengirim (sumber db) mencatat last_test_* pada transport.
      onSuccess: refreshAll,
    }),
  }
}
