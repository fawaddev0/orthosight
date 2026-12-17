import { supabase } from '../auth/client'

export interface Playlist {
  exercises: string[]
  precautions: string[]
}

export async function loadPlaylist(userId: string): Promise<Playlist | null> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('saved_exercises').select('exercises, precautions').eq('user_id', userId).maybeSingle()
  if (error) throw error
  if (!data) return null
  if (!Array.isArray(data.exercises) || !data.exercises.every((item: unknown) => typeof item === 'string') || !Array.isArray(data.precautions) || !data.precautions.every((item: unknown) => typeof item === 'string')) throw new Error('Invalid saved playlist.')
  return { exercises: data.exercises as string[], precautions: data.precautions as string[] }
}

export async function savePlaylist(userId: string, playlist: Playlist): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('saved_exercises').upsert({ user_id: userId, ...playlist, updated_at: new Date().toISOString() })
  if (error) throw error
}
