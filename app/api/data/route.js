import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// Nonaktifkan cache Vercel & Next.js sepenuhnya
export const dynamic = 'force-dynamic'
export const revalidate = 0
export const fetchCache = 'force-no-store'

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://zvrxwktoddjiyweyyryb.supabase.co'
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2cnh3a3RvZGRqaXl3ZXl5cnliIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4ODMwMDMxMywiZXhwIjoyMTAzODc2MzEzfQ.0TaKPVS0geZcuFQ1vz-UEMSLSWV_yiqrmoCJwe90QHk'
  return createClient(url, key)
}

export async function GET() {
  try {
    const supabase = getSupabase()

    const [
      { data: personnel },
      { data: docs },
      { data: announcements },
      { data: reports },
      { data: emergencyContacts },
      { data: logbookCategories }
    ] = await Promise.all([
      supabase.from('personnel').select('*').order('created_at', { ascending: true }),
      supabase.from('docs').select('*').order('created_at', { ascending: true }),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }),
      supabase.from('reports').select('*').order('created_at', { ascending: false }),
      supabase.from('emergency_contacts').select('*').order('created_at', { ascending: true }),
      supabase.from('logbook_categories').select('*').order('created_at', { ascending: true }),
    ])

    // Remap snake_case ke camelCase untuk logbook categories
    const logbookMapped = (logbookCategories || []).map(c => ({
      ...c,
      nativeUrl: c.native_url,
      sheetsUrl: c.sheets_url,
    }))

    // Sensor field password_default agar tidak bocor ke browser publik
    const safePersonnel = (personnel || []).map(p => {
      const { password_default, ...rest } = p;
      return rest;
    });

    return NextResponse.json(
      {
        personnel: safePersonnel,
        docs: docs || [],
        announcements: announcements || [],
        reports: reports || [],
        emergencyContacts: emergencyContacts || [],
        logbookCategories: logbookMapped,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          'CDN-Cache-Control': 'no-store',
          'Vercel-CDN-Cache-Control': 'no-store',
        },
      }
    )
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
