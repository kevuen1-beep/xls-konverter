export type HarborType = 'marina' | 'anchorage' | 'small' | 'unknown'

export interface SupabaseHarbor {
  id: string
  created_at: string
  name: string
  lat: number
  lng: number
  depth: number | null
  price: number | null
  facilities: string[] | null
  notes: string | null
  type: HarborType
  user_id: string
}

export interface HarborFeatureProps {
  id: string
  name: string
  depth: number | null
  price: number | null
  facilities: string[]
  notes: string | null
  type: HarborType
  source: 'overpass' | 'supabase'
}

export interface HarborFormData {
  name: string
  lat: string
  lng: string
  depth: string
  price: string
  type: HarborType
  facilities: string[]
  notes: string
}
