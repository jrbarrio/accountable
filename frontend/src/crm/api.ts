import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, ApiError } from '../shared/client'
import type {
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Kind,
  OrganizationDetail,
  OrganizationRow,
} from './types'

const useList = <T>(kind: Kind) =>
  useQuery<T[], ApiError>({ queryKey: [kind], queryFn: () => api<T[]>(`/${kind}`) })

export const useRecord = <T>(kind: Kind, id: number) =>
  useQuery<T, ApiError>({
    queryKey: [kind, id],
    queryFn: () => api<T>(`/${kind}/${id}`),
    enabled: Number.isSafeInteger(id),
  })

export const useOrganizations = () => useList<OrganizationRow>('organizations')
export const useContacts = () => useList<Contact>('contacts')
export const useDeals = () => useList<Deal>('deals')

export const useOrganization = (id: number) => useRecord<OrganizationDetail>('organizations', id)
export const useContact = (id: number) => useRecord<ContactDetail>('contacts', id)
export const useDeal = (id: number) => useRecord<DealDetail>('deals', id)

export const useDashboard = () =>
  useQuery<Dashboard, ApiError>({ queryKey: ['dashboard'], queryFn: () => api('/dashboard') })

/** A save, followed by fetching everything on screen again, so every figure stays correct. */
export function useSave<Variables, Saved = unknown>(save: (variables: Variables) => Promise<Saved>) {
  const queryClient = useQueryClient()
  return useMutation<Saved, ApiError, Variables>({
    mutationFn: save,
    onSuccess: () => queryClient.invalidateQueries(),
  })
}

export function useDeleteRecord(kind: Kind, id: number) {
  const queryClient = useQueryClient()
  return useMutation<void, ApiError, void>({
    mutationFn: () => api(`/${kind}/${id}`, 'DELETE'),
    // The deleted record's own data is left alone: fetching it again could only fail.
    onSuccess: () =>
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) => !(queryKey[0] === kind && queryKey[1] === id),
      }),
  })
}
