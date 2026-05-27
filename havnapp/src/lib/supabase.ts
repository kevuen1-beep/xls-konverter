import { createClient } from '@supabase/supabase-js'
import type { SupabaseHarbor } from '../types/harbor'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('HavnApp: Supabase env vars missing — Supabase features disabled')
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '')

export async function fetchSupabaseHarbors(): Promise<SupabaseHarbor[]> {
  const { data, error } = await supabase
    .from('harbors')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Supabase fetch error:', error.message)
    return []
  }
  return (data ?? []) as SupabaseHarbor[]
}

export async function submitHarbor(
  harbor: Omit<SupabaseHarbor, 'id' | 'created_at' | 'user_id'>
): Promise<{ error: string | null }> {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: 'Not authenticated' }

  const { error } = await supabase.from('harbors').insert([
    { ...harbor, user_id: user.id },
  ])

  return { error: error?.message ?? null }
}

export async function sendMagicLink(email: string): Promise<{ error: string | null }> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  })
  return { error: error?.message ?? null }
}
