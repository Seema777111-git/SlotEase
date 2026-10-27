import { useMutation, useQuery } from '@tanstack/react-query'
import type { Theme } from '../lib/brand'
import { api, call, type ApiError } from './client'

// Shapes mirror backend/app/schemas/public.py

export interface DayHours {
  weekday: number // 0 = Monday
  is_open: boolean
  sessions: { open_time: string; close_time: string }[]
}

export interface PublicBusiness {
  name: string
  slug: string
  phone: string
  timezone: string
  theme: Theme
  hours: DayHours[]
  booking_window_days: number
  slot_step_min: number
}

export interface PublicService {
  id: number
  name: string
  duration_min: number
  price: string
}

export interface Slot {
  start_time: string
  end_time: string
  label: string
}

export interface SlotsResponse {
  date: string
  timezone: string
  service_id: number
  duration_min: number
  is_open: boolean
  slots: Slot[]
}

export interface BookingRequest {
  service_id: number
  start_time: string
  name: string
  phone: string
  note?: string
}

export interface BookingResponse {
  booking_id: string
  service: string
  start_time: string
  end_time: string
  status: string
  message: string
  business: string
  customer: string
  notification: { sent: boolean; channel: string; whatsapp_url: string }
}

export const useBusiness = (slug: string) =>
  useQuery<PublicBusiness, ApiError>({
    queryKey: ['public', slug],
    queryFn: () => call(api.get(`/public/${slug}`)),
    retry: (count, err) => err.status !== 404 && count < 2,
  })

export const useServices = (slug: string) =>
  useQuery<PublicService[], ApiError>({
    queryKey: ['public', slug, 'services'],
    queryFn: () => call(api.get(`/public/${slug}/services`)),
  })

export const useSlots = (slug: string, serviceId: number | null, date: string | null) =>
  useQuery<SlotsResponse, ApiError>({
    queryKey: ['public', slug, 'slots', serviceId, date],
    queryFn: () => call(api.get(`/public/${slug}/slots`, { params: { service_id: serviceId, date } })),
    enabled: serviceId !== null && date !== null,
    staleTime: 15_000,
    refetchOnWindowFocus: true, // a customer coming back sees slots others just took
  })

export const useCreateBooking = (slug: string) =>
  useMutation<BookingResponse, ApiError, BookingRequest>({
    mutationFn: (body) => call(api.post(`/public/${slug}/bookings`, body)),
  })
