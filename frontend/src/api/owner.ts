import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AppointmentStatus } from '../components/ui/Pill'
import type { Theme } from '../lib/brand'
import { api, call, type ApiError } from './client'
import type { DayHours } from './public'

// Shapes mirror backend/app/schemas/owner.py and dashboard.py

export interface Appointment {
  id: number
  booking_id: string
  start_time: string
  end_time: string
  status: AppointmentStatus
  note: string | null
  service: { id: number; name: string; price: string }
  customer: { id: number; name: string; phone: string }
  whatsapp_url: string
}

export interface AppointmentList {
  timezone: string
  date_from: string
  date_to: string
  summary: { bookings: number; no_shows: number; estimated_revenue: string }
  appointments: Appointment[]
}

export interface MonthStats {
  month: string
  timezone: string
  bookings: number
  completed: number
  no_shows: number
  cancelled: number
  no_show_rate: number
  estimated_revenue: string
  busiest_day: string | null
  by_weekday: { weekday: number; name: string; bookings: number }[]
  by_day: { date: string; bookings: number }[]
}

export interface OwnerService {
  id: number
  name: string
  duration_min: number
  price: string
  is_active: boolean
}

export interface BusinessProfile {
  id: number
  name: string
  slug: string
  phone: string
  plan: string
  timezone: string
  theme: Theme
}

export const ownerKeys = {
  day: (date: string) => ['owner', 'appointments', date, date] as const,
  range: (from: string, to: string) => ['owner', 'appointments', from, to] as const,
  stats: (month: string) => ['owner', 'stats', month] as const,
  services: ['owner', 'services'] as const,
  hours: ['owner', 'hours'] as const,
  business: ['owner', 'business'] as const,
}

export const useAppointments = (from: string, to: string = from) =>
  useQuery<AppointmentList, ApiError>({
    queryKey: ownerKeys.range(from, to),
    queryFn: () => call(api.get('/appointments', { params: { from, to } })),
    refetchInterval: 60_000, // new online bookings appear without a reload
  })

export const useMonthStats = (month: string) =>
  useQuery<MonthStats, ApiError>({
    queryKey: ownerKeys.stats(month),
    queryFn: () => call(api.get('/stats', { params: { month } })),
  })

export const useWorkingHours = () =>
  useQuery<DayHours[], ApiError>({ queryKey: ownerKeys.hours, queryFn: () => call(api.get('/working-hours')) })

export const useOwnerServices = () =>
  useQuery<OwnerService[], ApiError>({ queryKey: ownerKeys.services, queryFn: () => call(api.get('/services')) })

export const useBusinessProfile = () =>
  useQuery<BusinessProfile, ApiError>({ queryKey: ownerKeys.business, queryFn: () => call(api.get('/business')) })

export function useSetStatus() {
  const qc = useQueryClient()
  return useMutation<Appointment, ApiError, { id: number; status: AppointmentStatus }>({
    mutationFn: ({ id, status }) => call(api.patch(`/appointments/${id}`, { status })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'appointments'] })
      void qc.invalidateQueries({ queryKey: ['owner', 'stats'] })
    },
  })
}

// --- setup mutations ---------------------------------------------------------------------------

export interface ServiceInput {
  name: string
  duration_min: number
  price: string
  is_active?: boolean
}

export function useSaveService() {
  const qc = useQueryClient()
  return useMutation<OwnerService, ApiError, { id?: number; data: Partial<ServiceInput> }>({
    mutationFn: ({ id, data }) => call(id ? api.patch(`/services/${id}`, data) : api.post('/services', data)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ownerKeys.services }),
  })
}

export function useDeleteService() {
  const qc = useQueryClient()
  return useMutation<void, ApiError, number>({
    mutationFn: (id) => call(api.delete(`/services/${id}`)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ownerKeys.services }),
  })
}

export interface WeekInput {
  days: { weekday: number; sessions: { open_time: string; close_time: string }[] }[]
}

export function useSaveHours() {
  const qc = useQueryClient()
  return useMutation<DayHours[], ApiError, WeekInput>({
    mutationFn: (body) => call(api.put('/working-hours', body)),
    onSuccess: (data) => qc.setQueryData(ownerKeys.hours, data),
  })
}

export type BusinessUpdate = Partial<Pick<BusinessProfile, 'name' | 'slug' | 'phone' | 'timezone'>> & { theme?: Theme }

export function useSaveBusiness() {
  const qc = useQueryClient()
  return useMutation<BusinessProfile, ApiError, BusinessUpdate>({
    mutationFn: (body) => call(api.patch('/business', body)),
    onSuccess: (data) => qc.setQueryData(ownerKeys.business, data),
  })
}
