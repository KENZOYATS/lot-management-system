// supabase.js
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = 'https://yanrtcztabwrzrfmkhai.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlhbnJ0Y3p0YWJ3cnpyZm1raGFpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2NTk0NjAsImV4cCI6MjA4OTIzNTQ2MH0.Wmzg-qfKIrXs2pUIACGA-dx1cFnW9S7sppVmqPz1ThY'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)