import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

import { initialDocs } from '../../../src/utils/helpers.js'

export const dynamic = 'force-dynamic'

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://zvrxwktoddjiyweyyryb.supabase.co'
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp2cnh3a3RvZGRqaXl3ZXl5cnliIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4ODMwMDMxMywiZXhwIjoyMTAzODc2MzEzfQ.0TaKPVS0geZcuFQ1vz-UEMSLSWV_yiqrmoCJwe90QHk'
  return createClient(url, key)
}

export async function GET() {
  try {
    const supabase = getSupabase()
    let { data, error } = await supabase.from('docs').select('*').order('created_at', { ascending: true })
    
    // Auto-seed data awal jika tabel docs di Supabase masih kosong
    if (!error && (!data || data.length === 0)) {
      await supabase.from('docs').insert(initialDocs)
      const res = await supabase.from('docs').select('*').order('created_at', { ascending: true })
      data = res.data
    }

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ docs: data || [] })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const supabase = getSupabase()
    const item = await request.json()
    if (item.id) {
      const { error } = await supabase.from('docs').upsert({ ...item })
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    } else {
      const { error } = await supabase.from('docs').insert({ ...item })
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    }
    const { data: all } = await supabase.from('docs').select('*').order('created_at', { ascending: true })
    return NextResponse.json({ success: true, docs: all })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function DELETE(request) {
  try {
    const supabase = getSupabase()
    const { id } = await request.json()
    const { error } = await supabase.from('docs').delete().eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const { data: all } = await supabase.from('docs').select('*').order('created_at', { ascending: true })
    return NextResponse.json({ success: true, docs: all })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
