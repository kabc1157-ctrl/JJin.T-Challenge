import { NextResponse } from 'next/server'

function readAuthCookie(request: Request) {
  const raw = request.headers.get('cookie')?.split('; ').find(item => item.startsWith('jjin.auth='))
  if (!raw) return null
  try { return JSON.parse(decodeURIComponent(raw.slice('jjin.auth='.length))) as { access_token?: string } } catch { return null }
}

export async function POST(request: Request) {
  const auth = readAuthCookie(request)
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!auth?.access_token || !base || !key) return NextResponse.json({ error: '인증 또는 Supabase 환경변수가 없습니다.' }, { status: 401 })
  const token = auth.access_token
  const userResponse = await fetch(base + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + token } })
  const user = await userResponse.json()
  if (!userResponse.ok || !user.id) return NextResponse.json({ error: 'Supabase 사용자 확인에 실패했습니다.', detail: user }, { status: 401 })
  const profile = await request.json()
  const saveResponse = await fetch(base + '/rest/v1/account_profiles?on_conflict=user_id', {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ user_id: user.id, nickname: String(profile.name || ''), character_shape: String(profile.shape || 'star'), character_color: String(profile.color || '#EE8068') })
  })
  const detail = await saveResponse.text()
  if (!saveResponse.ok) return NextResponse.json({ error: '프로필 저장에 실패했습니다.', detail }, { status: saveResponse.status })
  return NextResponse.json({ ok: true, user_id: user.id })
}