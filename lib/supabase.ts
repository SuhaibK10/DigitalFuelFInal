import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Types for our database
export type FuelType = {
  id: number
  code: string
  name: string
  price: number
  is_active: boolean
}

export type Tank = {
  id: number
  tank_number: string
  fuel_type_id: number
  capacity: number
  current_stock: number
  is_active: boolean
  fuel_types?: FuelType
}

export type TokenOrder = {
  id: number
  order_number: string
  customer_name: string
  customer_phone: string
  vehicle_number?: string
  fuel_type_id: number
  quantity_liters: number
  amount: number
  payment_id?: string
  payment_status: 'pending' | 'success' | 'failed'
  created_at: string
  fuel_types?: FuelType
}

export type FuelToken = {
  id: number
  order_id: number
  token_code: string
  fuel_type_id: number
  quantity: number
  amount: number
  status: 'paid' | 'used' | 'expired' | 'cancelled'
  expires_at: string
  used_at?: string
  used_by?: string
  created_at: string
  fuel_types?: FuelType
  token_orders?: TokenOrder
}

export type DipReading = {
  id: number
  tank_id: number
  reading_date: string
  opening_dip?: number
  closing_dip?: number
  opening_totalizer?: number
  closing_totalizer?: number
  purchase_qty: number
  entered_by?: string
  status: 'draft' | 'submitted' | 'approved'
  created_at: string
  tanks?: Tank
}

export type Profile = {
  id: string
  name: string
  email: string
  role: 'admin' | 'supervisor' | 'operator'
  phone?: string
}
