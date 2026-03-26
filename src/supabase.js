import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://nyvhtcvalgkvjfajzcmw.supabase.co'
const supabaseKey = 'sb_publishable_wo_aVEpoMOnrcruboCXPZQ_lFkYTsvz'

export const supabase = createClient(supabaseUrl, supabaseKey)