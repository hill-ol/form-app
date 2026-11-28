import { PostgrestClient } from '@supabase/postgrest-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!

export const supabase = new PostgrestClient(supabaseUrl, { schema: 'public' })
