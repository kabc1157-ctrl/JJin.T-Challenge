'use client'

import { useEffect, useMemo, useState } from 'react'

type Tab = 'home' | 'exercise' | 'me' | 'challenge' | 'chat'
type Person = { name: string; color: string; shape: 'circle' | 'flower' | 'star' | 'square' | 'triangle'; done: boolean; minutes: number }
type SavedVideo = { id: number; title: string; url: string; note: string; kind: string; duration?: number }
type WorkoutPlaylist = { id: number; name: string; videoIds: number[] }
type Challenge = { id: string; name: string; goal: string; type: '운동' | '독서'; status: 'active' | 'completed' | 'paused' }
type AuthUser = { id: string; email: string; access_token: string; refresh_token?: string }

function setCookie(name: string, value: string, maxAge = 60 * 60 * 24 * 30) { document.cookie = name + '=' + encodeURIComponent(value) + '; Max-Age=' + maxAge + '; Path=/; SameSite=Lax' }
function getCookie(name: string) { const prefix = name + '='; const match = document.cookie.split('; ').find(item => item.startsWith(prefix)); return match ? decodeURIComponent(match.slice(prefix.length)) : '' }
function removeCookie(name: string) { setCookie(name, '', 0) }

async function supabaseAuth(mode: 'login' | 'signup', email: string, password: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!base || !key) throw new Error('Supabase 환경변수가 Vercel에 설정되지 않았어요.')
  const endpoint = mode === 'login' ? '/auth/v1/token?grant_type=password' : '/auth/v1/signup'
  const response = await fetch(base + endpoint, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error_description || data.msg || data.message || '로그인에 실패했어요.')
  return data as { access_token?: string; refresh_token?: string; user?: { id?: string; email?: string } }
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    setError('')
    if (!email.trim() || password.length < 6) { setError('이메일과 6자 이상의 비밀번호를 입력해 주세요.'); return }
    setBusy(true)
    try {
      const data = await supabaseAuth(mode, email.trim(), password)
      if (!data.access_token) {
        setError('가입 확인 메일을 확인한 뒤 로그인해 주세요.')
        setMode('login')
      } else {
        const user = { id: data.user?.id || userIdFromToken(data.access_token), email: data.user?.email || email.trim(), access_token: data.access_token, refresh_token: data.refresh_token }
        setCookie('jjin.auth', JSON.stringify(user))
        onAuthenticated(user)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '다시 시도해 주세요.')
    } finally { setBusy(false) }
  }
  return <main className="auth-page"><div className="auth-brand"><img src="/j-logo.png" alt="JJin.T"/><strong>JJin.T</strong></div><p className="eyebrow">가까운 사람과 지키는 약속</p><h1>{mode === 'login' ? '다시 만났어요.' : '함께 시작해요.'}</h1><p className="auth-copy">{mode === 'login' ? '로그인하고 오늘의 운동을 이어가요.' : '계정을 만들고 나만의 챌린지를 시작해요.'}</p><div className="auth-form"><label>이메일<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/></label><label>비밀번호<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="6자 이상" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/></label>{error && <p className="auth-error">{error}</p>}<button className="primary" disabled={busy} onClick={submit}>{busy ? '확인 중…' : mode === 'login' ? '로그인하기' : '회원가입하기'} <span>→</span></button></div><button className="auth-switch" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError('') }}>{mode === 'login' ? '처음이라면 회원가입' : '이미 계정이 있다면 로그인'}</button></main>
}


const people: Person[] = []

function Character({ person, small = false }: { person: Person; small?: boolean }) {
  return <div className={`character ${person.shape} ${small ? 'small' : ''}`} style={{ background: person.color }}><i/><i/><span>{person.shape === 'flower' ? '⌣' : '•'}</span></div>
}

function formatTime(seconds: number) { const m = Math.floor(seconds / 60).toString().padStart(2, '0'); const s = (seconds % 60).toString().padStart(2, '0'); return `${m}:${s}` }
function embedUrl(url: string) {
  const youtube = url.match(/(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([^?&/#]+)/i)
  if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}?rel=0`
  const instagram = url.match(/instagram\.com\/(p|reel|tv)\/([^/?#]+)/)
  if (instagram) return `https://www.instagram.com/${instagram[1]}/${instagram[2]}/embed`
  return null
}
function isVerticalVideo(url: string) { return /youtube\.com\/shorts\//i.test(url) || /instagram\.com\/(reel|tv)\//i.test(url) }

export default function Page() {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  useEffect(() => { try { const saved = getCookie('jjin.auth'); if (saved) setAuthUser(JSON.parse(saved)) } catch {} finally { setAuthLoading(false) } }, [])
  if (authLoading) return <main className="auth-page auth-loading"><p>JJin.T를 준비하고 있어요…</p></main>
  if (!authUser) return <AuthScreen onAuthenticated={setAuthUser} />
  return <AppContent onLogout={() => { removeCookie('jjin.auth'); setAuthUser(null) }} />
}


function currentAuthUser() { try { return JSON.parse(getCookie('jjin.auth') || 'null') as AuthUser | null } catch { return null } }
function authToken() { return currentAuthUser()?.access_token || '' }
function userIdFromToken(token: string) { try { const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return payload.sub as string } catch { return '' } }
async function normalizedDataRequest(method: 'GET' | 'POST' | 'DELETE', body?: { profile?: { name: string; shape: string; color: string }; challenges?: Challenge[]; saved_videos?: SavedVideo[]; playlists?: WorkoutPlaylist[]; invite_email?: string; invite_emails?: string[]; challenge_id?: string }) {
  let token = authToken(); const user = currentAuthUser(); const base = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!token || !base || !key) throw new Error('Supabase 인증 정보가 없어요.')
  let authResponse = await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } })
  if (authResponse.status === 401 || authResponse.status === 403) {
    if (!user?.refresh_token) throw new Error('로그인 세션이 만료됐어요. 다시 로그인해 주세요.')
    const refreshResponse = await fetch(`${base}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: user.refresh_token }) })
    if (!refreshResponse.ok) throw new Error('로그인 세션이 만료됐어요. 다시 로그인해 주세요.')
    const refreshed = await refreshResponse.json() as { access_token: string; refresh_token?: string; user?: { id?: string; email?: string } }
    token = refreshed.access_token
    setCookie('jjin.auth', JSON.stringify({ ...user, access_token: token, refresh_token: refreshed.refresh_token || user.refresh_token, id: refreshed.user?.id || user.id, email: refreshed.user?.email || user.email }))
    authResponse = await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } })
  }
  if (!authResponse.ok) throw new Error(`Supabase 사용자 확인 실패: ${authResponse.status}`)
  const authData = await authResponse.json() as { id?: string; email?: string }; const userId = authData.id || user?.id || userIdFromToken(token); if (!userId) throw new Error('Supabase 사용자 ID를 확인할 수 없어요.')
  if (!user?.id || user.id !== userId || user.access_token !== token) setCookie('jjin.auth', JSON.stringify({ ...(user || {}), id: userId, email: authData.email || user?.email || '', access_token: token }))
  const headers = { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }
  const request = async (path: string, options: RequestInit = {}) => { const response = await fetch(`${base}/rest/v1/${path}`, { ...options, headers: { ...headers, ...(options.headers || {}) } }); if (!response.ok) { const detail = await response.text(); throw new Error(`Supabase 요청 실패 (${response.status}): ${detail.slice(0, 180)}`) } return response }
  if (method === 'GET') {
    const [profileResponse, challengesResponse, participantResponse] = await Promise.all([
      request(`account_profiles?select=*&user_id=eq.${userId}`),
      request(`challenges?select=*&user_id=eq.${userId}&order=created_at.asc`),
      request(`challenge_participants?select=challenge_id&user_id=eq.${userId}`)
    ])
    const profiles = await profileResponse.json(); const ownerRows = await challengesResponse.json(); const participantRows = await participantResponse.json() as Array<{ challenge_id: string }>
    const participantIds = participantRows.map(row => row.challenge_id)
    const joinedRows = participantIds.length ? await (await request(`challenges?select=*&id=in.(${participantIds.join(',')})`)).json() : []
    const rows = [...ownerRows, ...joinedRows.filter((joined: { id: string }) => !ownerRows.some((owned: { id: string }) => owned.id === joined.id))]
    const challenges = rows.map((row: { id: string; name: string; goal: string; category: '운동' | '독서'; status: Challenge['status'] }) => ({ id: row.id, name: row.name, goal: row.goal, type: row.category, status: row.status }))
    const activeId = challenges.find((item: Challenge) => item.status === 'active')?.id || challenges[0]?.id
    let workouts: Array<{ challenge_id: string; saved_videos?: SavedVideo[]; playlists?: WorkoutPlaylist[] }> = []
    try { const workoutResponse = await request('challenge_workout_details?select=*'); workouts = await workoutResponse.json() } catch {}
    const workout = workouts.find(item => item.challenge_id === activeId)
    return { profile: profiles[0] ? { name: profiles[0].nickname, shape: profiles[0].character_shape, color: profiles[0].character_color } : null, challenges, saved_videos: workout?.saved_videos || [], playlists: workout?.playlists || [] }
  }
  if (method === 'DELETE') { if (!body?.challenge_id) throw new Error('삭제할 챌린지가 없어요.'); const conversationsResponse = await request(`chat_conversations?select=id&challenge_id=eq.${body.challenge_id}`); const conversations = await conversationsResponse.json() as Array<{ id: string }>; for (const conversation of conversations) { const membersResponse = await request(`chat_members?select=user_id&conversation_id=eq.${conversation.id}`); const members = await membersResponse.json() as Array<{ user_id: string }>; if (members.some(member => member.user_id !== userId)) throw new Error('참여자가 있는 챌린지는 삭제할 수 없어요.'); } await request(`challenges?id=eq.${body.challenge_id}&user_id=eq.${userId}`, { method: 'DELETE' }); return true }
  const profile = body?.profile || { name: '', shape: 'star', color: '#EE8068' }
  const profileResponse = await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) }); if (!profileResponse.ok) throw new Error(await profileResponse.text())
  const challenges = body?.challenges || []
  if (challenges.length) {
    await request('challenges?on_conflict=id', { method: 'POST', body: JSON.stringify(challenges.map(item => ({ id: item.id, user_id: userId, name: item.name, category: item.type, goal: item.goal, status: item.status }))) })
    const active = challenges.find(item => item.status === 'active') || challenges[0]
    if (active?.type === '운동') await request('challenge_workout_details?on_conflict=challenge_id', { method: 'POST', body: JSON.stringify({ challenge_id: active.id, duration_minutes: 30, exercise_kind: '스트레칭', saved_videos: body?.saved_videos || [], playlists: body?.playlists || [] }) })
    if (active?.type === '독서') await request('challenge_reading_details?on_conflict=challenge_id', { method: 'POST', body: JSON.stringify({ challenge_id: active.id, daily_minutes: 30 }) })
    const inviteEmails = Array.from(new Set([...(body?.invite_emails || []), body?.invite_email || ''].map(email => email.trim().toLowerCase()).filter(Boolean))); for (const invitee_email of inviteEmails) await request('challenge_invitations', { method: 'POST', body: JSON.stringify({ challenge_id: active.id, inviter_user_id: userId, invitee_email }) })
  }
  return true
}

function AppContent({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('home')
  const [seconds, setSeconds] = useState(30 * 60)
  const [running, setRunning] = useState(false)
  const [toast, setToast] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showEditChallenge, setShowEditChallenge] = useState(false)
  const [challengeAlerts, setChallengeAlerts] = useState(true); const [showInviteModal, setShowInviteModal] = useState(false)
  const [showShareCode, setShowShareCode] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false); const [showTutorial, setShowTutorial] = useState(false)
  const [sessionComplete, setSessionComplete] = useState(false); const [showCertification, setShowCertification] = useState(false)
  const [videoComplete, setVideoComplete] = useState(false)
  const [exerciseKind, setExerciseKind] = useState('스트레칭')
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false)
  const [showChallengePicker, setShowChallengePicker] = useState(false)
  const [showAllChallenges, setShowAllChallenges] = useState(false)
  const [activeChallenge, setActiveChallenge] = useState<Challenge>({ id: '', name: '우리의 아침 운동', goal: '주 3회 · 하루 30분 운동', type: '운동', status: 'active' })
  const [profileName, setProfileName] = useState(''); const [profileShape, setProfileShape] = useState<Person['shape']>('star'); const [profileColor, setProfileColor] = useState('#EE8068'); const [showProfileEdit, setShowProfileEdit] = useState(false)
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null)
  const [challengeRecords, setChallengeRecords] = useState<Challenge[]>([]); const [challengeHydrated, setChallengeHydrated] = useState(false)
  const [showSaveVideo, setShowSaveVideo] = useState(false)
  const [showCreatePlaylist, setShowCreatePlaylist] = useState(false)
  const [editingPlaylist, setEditingPlaylist] = useState<WorkoutPlaylist | null>(null)
  const [savedVideos, setSavedVideos] = useState<SavedVideo[]>([])
  const [todayPlaylist, setTodayPlaylist] = useState<SavedVideo[]>([])
  const [playlists, setPlaylists] = useState<WorkoutPlaylist[]>([])
  const [selectedPlaylistId, setSelectedPlaylistId] = useState(0)
  const [playingIndex, setPlayingIndex] = useState(0)
  const [cheerCount, setCheerCount] = useState(2); const [userDataHydrated, setUserDataHydrated] = useState(false); const [remoteHydrated, setRemoteHydrated] = useState(false)

  useEffect(() => { let cancelled = false; normalizedDataRequest('GET').then(data => { if (cancelled) return; if (data === true) return; if (!data) { setProfileName(''); setProfileShape('star'); setProfileColor('#EE8068'); setChallengeRecords([]); setSavedVideos([]); setPlaylists([]); return } const profile = (data.profile || {}) as { name?: string; shape?: string; color?: string }; if (profile.name !== undefined) setProfileName(profile.name); if (profile.shape) setProfileShape(profile.shape as Person['shape']); if (profile.color) setProfileColor(profile.color); if (Array.isArray(data.challenges)) { setChallengeRecords(data.challenges); if (data.challenges.length) setActiveChallenge(data.challenges.find((item: Challenge) => item.status === 'active') || data.challenges[0]) } if (Array.isArray(data.saved_videos)) setSavedVideos(data.saved_videos); if (Array.isArray(data.playlists)) setPlaylists(data.playlists) }).then(() => { if (!cancelled) setRemoteHydrated(true) }).catch(() => { if (!cancelled) setRemoteHydrated(false) }); return () => { cancelled = true } }, [])
  useEffect(() => { if (remoteHydrated) normalizedDataRequest('POST', { profile: { name: profileName, shape: profileShape, color: profileColor }, challenges: challengeRecords, saved_videos: savedVideos, playlists }).catch(() => setToast('Supabase 저장에 실패했어요. 환경변수를 확인해 주세요.')) }, [profileName, profileShape, profileColor, challengeRecords, savedVideos, playlists, remoteHydrated])
  useEffect(() => { if (!running) return; const id = window.setInterval(() => setSeconds(s => { if (s <= 1) { setRunning(false); setToast('운동 시간이 끝났어요! 인증을 남겨볼까요?'); return 0 } return s - 1 }), 1000); return () => clearInterval(id) }, [running])
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(''), 2600); return () => clearTimeout(id) }, [toast])
  useEffect(() => { if (getCookie('jjin.tutorialSeen') !== '1') setShowTutorial(true) }, [])
  useEffect(() => { if (seconds === 0) setSessionComplete(true) }, [seconds])
  useEffect(() => { const ring = document.querySelector('.timer-ring') as HTMLElement | null; if (ring) ring.style.setProperty('--timer-progress', `${Math.max(0, Math.min(100, (seconds / (30 * 60)) * 100))}%`) }, [seconds])
  const progress = useMemo(() => 0, [])
  const removeFromPlaylist = (id: number) => { const next = todayPlaylist.filter(video => video.id !== id); setTodayPlaylist(next); setPlayingIndex(i => Math.max(0, Math.min(i, next.length - 1))); setToast('오늘의 운동에서 영상을 뺐어요.') }
  const loadPlaylist = (playlist: WorkoutPlaylist) => { setSelectedPlaylistId(playlist.id) }
  const playSelectedPlaylist = () => { const playlist = playlists.find(list => list.id === selectedPlaylistId); if (!playlist) return; const videos = playlist.videoIds.map(id => savedVideos.find(video => video.id === id)).filter(Boolean) as SavedVideo[]; setTodayPlaylist(videos); setPlayingIndex(0); setToast(`'${playlist.name}' 플레이리스트를 재생해요.`) }
  const deleteSavedVideo = (id: number) => { setSavedVideos(items => items.filter(item => item.id !== id)); setTodayPlaylist(items => items.filter(item => item.id !== id)); setPlaylists(items => items.map(list => ({ ...list, videoIds: list.videoIds.filter(videoId => videoId !== id) }))); setToast('운동 보관함에서 영상을 삭제했어요.') }
  const joinInvitation = async (code: string) => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; const token = authToken(); const user = currentAuthUser()
    if (!base || !key || !token || !user?.id) { setToast('로그인 세션이 없어요. 다시 로그인해 주세요.'); return }
    try {
      const headers = { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
      const invitationResponse = await fetch(base + '/rest/v1/challenge_invitations?select=id,challenge_id&invite_token=eq.' + encodeURIComponent(code) + '&status=eq.pending', { headers })
      if (!invitationResponse.ok) throw new Error('초대 코드를 확인할 수 없어요.')
      const invitations = await invitationResponse.json() as Array<{ id: string; challenge_id: string }>
      const invitation = invitations[0]; if (!invitation) throw new Error('유효하지 않거나 이미 처리된 초대 코드예요.')
      const participantResponse = await fetch(base + '/rest/v1/challenge_participants', { method: 'POST', headers: { ...headers, Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ challenge_id: invitation.challenge_id, user_id: user.id }) })
      if (!participantResponse.ok) throw new Error('챌린지 참여에 실패했어요.')
      const updateResponse = await fetch(base + '/rest/v1/challenge_invitations?id=eq.' + invitation.id, { method: 'PATCH', headers, body: JSON.stringify({ status: 'accepted', accepted_at: new Date().toISOString() }) })
      if (!updateResponse.ok) throw new Error('초대 상태 저장에 실패했어요.')
      const challengeResponse = await fetch(base + '/rest/v1/challenges?select=id,name,goal,category,status&id=eq.' + invitation.challenge_id, { headers })
      const rows = await challengeResponse.json() as Array<{ id: string; name: string; goal: string; category: '운동' | '독서'; status: Challenge['status'] }>
      const joined = rows[0]; if (joined) { const next = { id: joined.id, name: joined.name, goal: joined.goal, type: joined.category, status: joined.status }; setChallengeRecords(items => [...items.filter(item => item.id !== next.id), next]); setActiveChallenge(next); setSelectedChallenge(next) }
      setShowInviteModal(false); setToast('챌린지에 참여했어요.')
    } catch (error) { setToast(error instanceof Error ? error.message : '초대 코드 처리에 실패했어요.') }
  }

  const handleShellClick = (event: React.MouseEvent<HTMLElement>) => { const target = event.target as HTMLElement; const button = target.closest('.exercise-options button'); if (tab === 'exercise' && button?.textContent?.includes('운동 보관함')) { setSelectedChallenge(activeChallenge); setTab('challenge') } if (tab === 'exercise' && target.closest('.timer-actions .secondary')) { setRunning(false); setSessionComplete(false); setSeconds(30 * 60) } }

  return <main className="shell" onClick={handleShellClick}>
    <header className="topbar"><div className="brand"><img src="/j-logo.png" alt="JJin.T"/><span>JJin.T</span></div><div className="date">12월 10일 수요일 <button className="icon-btn" aria-label="알림" onClick={() => { setShowNotifications(true); setHasUnreadNotifications(false) }}>🔔{hasUnreadNotifications && <b/>}</button></div></header>
    {tab === 'exercise' && challengeRecords.length > 0 && <p className="challenge-menu-label">챌린지 메뉴</p>}
    {tab !== 'me' && tab !== 'challenge' && challengeRecords.length > 0 && <section className="challenge-switch"><button className="challenge-current" onClick={() => setShowChallengePicker(true)}><small>지금 진행 중인 챌린지</small><strong>{activeChallenge.name} <span>⌄</span></strong></button><button className="circle-btn" onClick={() => setShowCreate(true)}>＋</button></section>}
    {showChallengePicker && <ChallengePicker challenges={challengeRecords} activeId={activeChallenge.id} onClose={() => setShowChallengePicker(false)} onSelect={(challenge) => { setActiveChallenge(challenge); setShowChallengePicker(false); setToast(`'${challenge.name}' 챌린지를 선택했어요.`) }} />}
    {tab === 'exercise' && challengeRecords.length > 0 && activeChallenge.type !== '독서' && <div className="timer-setting"><label>운동 시간 <input type="number" min="1" max="180" defaultValue="30" onChange={e => { if (!running) setSeconds(Math.max(1, Number(e.target.value)) * 60) }}/>분</label><label>운동 종류 <select value={exerciseKind} onChange={e => setExerciseKind(e.target.value)}><option>스트레칭</option><option>러닝</option><option>걷기</option><option>헬스</option><option>요가</option><option>필라테스</option><option>홈트레이닝</option><option>기타</option></select></label></div>}
    {tab === 'challenge' && selectedChallenge && <section className="challenge-detail"><button className="back-link" onClick={() => setTab('me')}>← 나의 챌린지</button><p className="eyebrow">진행 중인 챌린지</p><h1>{selectedChallenge.name}</h1><p className="detail-goal">{selectedChallenge.goal}</p><div className="detail-stats"><div><strong>0</strong><small>이번 달 {selectedChallenge.type}</small></div><div><strong>0</strong><small>누적 {selectedChallenge.type} 분</small></div></div><div className="detail-section"><div className="section-title"><h2>내 플레이리스트</h2><button onClick={() => setTab('exercise')}>운동에서 보기 →</button></div>{playlists.map(list => <article key={list.id}><div><strong>{list.name}</strong><small>{list.videoIds.length}개 영상 · 저장된 운동 루틴</small></div><span className="challenge-badge active">준비됨</span></article>)}</div><div className="detail-section"><div className="section-title"><h2>내 운동 보관함</h2><button onClick={() => setTab('me')}>전체 보기 →</button></div>{savedVideos.map(video => <article key={video.id}><div className="video-thumb">▶</div><div><strong>{video.title}</strong><small>{video.kind} · {video.note}</small></div></article>)}</div></section>}
    {tab === 'challenge' && selectedChallenge && <button className="challenge-edit-trigger" onClick={() => setShowEditChallenge(true)}>수정</button>}
    {tab === 'challenge' && selectedChallenge && <button className="challenge-share-trigger" onClick={() => setShowShareCode(true)}>공유</button>}
    {tab === 'challenge' && selectedChallenge && <button className="challenge-alert-inline" aria-label="챌린지 알림" onClick={() => setChallengeAlerts(value => !value)}>{challengeAlerts ? '🔔' : '🔕'}</button>}
    {tab === 'challenge' && selectedChallenge && <div className="challenge-settings"><button onClick={() => setChallengeAlerts(value => !value)}>이 챌린지 알림 설정 <span className={`toggle ${challengeAlerts ? 'on' : ''}`}>{challengeAlerts ? 'ON' : 'OFF'}</span></button><button onClick={() => setShowInviteModal(true)}>이 챌린지 초대 코드 <span>입력 →</span></button></div>}
    {tab === 'me' && <section className="challenge-history"><div className="section-title"><h2>나의 챌린지</h2><button onClick={() => setShowAllChallenges(true)}>전체 보기</button></div><div className="challenge-group"><p>진행 중</p>{challengeRecords.filter(item => item.status === 'active').map(item => <article key={item.id} onClick={() => { setSelectedChallenge(item); setTab('challenge') }}><div><strong>{item.name}</strong><small>{item.goal}</small></div><span className="challenge-badge active">진행 중</span></article>)}</div></section>}
    {tab === 'me' && <section className="challenge-stats">{challengeRecords.filter(item => item.status === 'active').map((item, index) => <div className="challenge-stat-card" key={item.id}><p>{item.name}</p><div><strong>{item.type === '독서' ? 4 : 6}</strong><small>이번 달 {item.type}</small></div><div><strong>{item.type === '독서' ? '320' : '148'}</strong><small>누적 {item.type} 분</small></div></div>)}</section>}
    {tab === 'me' && <section className="playlist-library top-playlists"><div className="section-title"><h2>내 플레이리스트</h2><button onClick={() => { setEditingPlaylist(null); setShowCreatePlaylist(true) }}>＋ 만들기</button></div>{playlists.map(list => <article key={list.id}><div><strong>{list.name}</strong><small>{list.videoIds.length}개 영상 · 저장된 운동 루틴</small></div><div className="playlist-card-actions"><button className="edit-playlist" onClick={() => { setEditingPlaylist(list); setShowCreatePlaylist(true) }}>수정</button><button className="delete-playlist" onClick={() => { setPlaylists(items => items.filter(item => item.id !== list.id)); setToast('플레이리스트를 삭제했어요.') }}>삭제</button></div></article>)}</section>}
    {tab === 'exercise' && challengeRecords.length > 0 && activeChallenge.type !== '독서' && <div className="playlist-picker"><label>재생할 플레이리스트<select value={selectedPlaylistId} onChange={e => setSelectedPlaylistId(Number(e.target.value))}>{playlists.map(list => <option key={list.id} value={list.id}>{list.name} · {list.videoIds.length}개 영상</option>)}</select></label><button onClick={playSelectedPlaylist}>재생</button></div>}

    {tab === 'home' && <>
      <section className="hero"><div><p className="greeting-name">{profileName ? `${profileName}님` : '환영합니다!'}</p><h1>오늘도<br/><em>함께해요;)</em></h1></div><div className="hero-art"><div className="sun"/><div className="hill"/><Character person={{ name: profileName, color: profileColor, shape: profileShape, done: false, minutes: 0 }}/></div></section>
      {challengeRecords.length === 0 && <section className="empty-state"><p className="eyebrow">아직 등록된 챌린지가 없어요</p><h2>나만의 약속을<br/>만들어볼까요?</h2><button className="primary" onClick={() => setShowCreate(true)}>챌린지 만들기 <span>→</span></button></section>}<section className="section"><div className="section-title"><h2>우리의 친구</h2><button>전체 보기 <span>→</span></button></div><div className="people-row">{people.slice(0, 2).map((p) => <div className="person" key={p.name}><div className="char-wrap"><Character person={p}/>{p.done && <span className="status">✓</span>}</div><strong>{p.name}</strong><small>{p.done ? '오늘 운동 완료' : `${p.minutes}분 운동했어요`}</small></div>)}</div></section>
      {challengeRecords.length > 0 && <section className="promise-card"><div className="card-heading"><div><p className="eyebrow">이번 주 우리의 약속</p><h2>주 3회 · 하루 30분 운동</h2></div><span className="sticker">{progress}%</span></div><div className="progress"><span style={{ width: `${progress}%` }}/></div><div className="promise-meta"><span><b>0회</b> 실천했어요</span><span><b>3회</b> 남았어요</span><span>일요일까지</span></div><button className="primary" onClick={() => setTab('exercise')}>오늘 운동 시작하기 <span>→</span></button></section>}
      {challengeRecords.length > 0 && people.length > 0 && <section className="section recent"><div className="section-title"><h2>최근 운동 인증</h2><button>더 보기 <span>→</span></button></div><div className="feed"><article><Character person={people[0]} small/><div><strong>민지 <i>방금 전</i></strong><p>가볍게 아침 러닝 완료! ☀️</p><small>러닝 · 28분</small></div><button className="cheer" onClick={() => { setCheerCount(c => c + 1); setToast('민지에게 응원을 보냈어요!') }}>👏 {cheerCount}</button></article><article><Character person={people[1]} small/><div><strong>준호 <i>어제 오후 8:20</i></strong><p>오늘도 끝까지 해냈다!</p><small>홈트레이닝 · 20분</small></div><button className="cheer" onClick={() => setToast('준호에게 응원을 보냈어요!')}>💛 응원</button></article></div></section>}
    </>}

    {tab === 'exercise' && challengeRecords.length === 0 && <section className="exercise-page no-challenge-page"><div className="no-active-challenge"><strong>진행 중인 챌린지가 없습니다</strong><small>챌린지를 만든 뒤 오늘의 운동을 시작해보세요.</small></div></section>}
    {tab === 'exercise' && challengeRecords.length > 0 && activeChallenge.type === '독서' && <section className="reading-page"><p className="eyebrow">오늘의 독서</p><h1>천천히 읽으며<br/><em>오늘의 문장을 만나요</em></h1><div className="reading-card"><div className="book-icon">▤</div><strong>{activeChallenge.goal}</strong><p>오늘 읽을 시간을 정하고<br/>나만의 독서 기록을 남겨보세요.</p><div className="reading-time"><span>{formatTime(seconds)}</span><small>남은 시간</small></div><div className="timer-actions"><button className="secondary" onClick={() => { setRunning(false); setSeconds(20 * 60) }}>리셋</button><button className="primary" onClick={() => setRunning(v => !v)}>{running ? '일시정지' : '독서 시작'} <span>{running ? 'Ⅱ' : '▶'}</span></button></div></div><div className="reading-note"><strong>오늘의 독서 기록</strong><small>독서를 마친 뒤 한 줄 감상을 남겨보세요.</small></div></section>}
    {tab === 'exercise' && challengeRecords.length > 0 && activeChallenge.type !== '독서' && <section className="exercise-page"><p className="eyebrow">오늘의 운동</p><h1>내 몸에 귀 기울이는<br/><em>오늘의 플레이리스트</em></h1>{todayPlaylist.length > 0 && <div className="video-player"><div className={`video-frame ${isVerticalVideo(todayPlaylist[playingIndex].url) ? 'vertical' : ''}`}>{embedUrl(todayPlaylist[playingIndex].url) ? <iframe src={embedUrl(todayPlaylist[playingIndex].url)!} title={todayPlaylist[playingIndex].title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/> : <a href={todayPlaylist[playingIndex].url} target="_blank">이 링크에서 영상 열기 ↗</a>}</div><strong>{playingIndex + 1}. {todayPlaylist[playingIndex].title}</strong><small>{todayPlaylist[playingIndex].note}</small><div className="playlist-controls"><button className="secondary" disabled={playingIndex === 0} onClick={() => setPlayingIndex(i => i - 1)}>이전 영상</button><button className="primary" onClick={() => setPlayingIndex(i => i < todayPlaylist.length - 1 ? i + 1 : i)}>다음 영상 <span>→</span></button></div><button className="remove-video" onClick={() => removeFromPlaylist(todayPlaylist[playingIndex].id)}>담기 취소 · 오늘의 운동에서 빼기</button><div className="playlist-dots">{todayPlaylist.map((video, i) => <button key={video.id} className={i === playingIndex ? 'selected' : ''} onClick={() => setPlayingIndex(i)}>{i + 1}. {video.title}</button>)}</div></div>}<div className="timer-card"><div className="timer-ring"><span>{formatTime(seconds)}</span><small>남은 시간</small></div><div className="timer-label">자유 운동 <span>· 스트레칭</span></div><div className="timer-actions"><button className="secondary" onClick={() => setSeconds(20 * 60)}>리셋</button><button className="primary" onClick={() => setRunning(v => !v)}>{running ? '일시정지' : seconds === 0 ? '다시 시작' : '운동 시작'} <span>{running ? 'Ⅱ' : '▶'}</span></button></div></div><div className="today-card"><span>오늘 누적 운동 시간</span><strong>0분</strong><div><span className="mini-dot green"/> 아직 기록이 없어요 <b>0분</b></div></div><div className="exercise-options"><button onClick={() => { if (savedVideos.length) { setTodayPlaylist(savedVideos); setPlayingIndex(0); setToast('저장된 영상으로 오늘의 운동을 만들었어요!') } else setToast('마이페이지에서 운동 영상을 먼저 저장해 주세요.') }}><span>▰</span><b>영상 운동</b><small>{savedVideos.length}개의 저장 영상으로 플레이리스트 만들기</small><i>→</i></button><button onClick={() => setTab('me')}><span>♧</span><b>운동 보관함</b><small>저장한 링크와 한 줄 메모 관리</small><i>→</i></button></div></section>}

    {tab === 'chat' && <ChatPage challenge={activeChallenge} />}

    {tab === 'me' && <section className="me-page"><div className="profile"><Character person={{ name: profileName, color: profileColor, shape: profileShape, done: false, minutes: 0 }}/><p className="eyebrow">나의 프로필</p><h1>{profileName ? `${profileName}님` : '환영합니다!'} </h1><button className="outline" onClick={() => setShowProfileEdit(true)}>프로필 편집</button>{!profileName && <p className="profile-hint">닉네임을 설정하면 나만의 홈 화면이 완성돼요.</p>}</div><div className="stats"><div><strong>1</strong><small>함께하는 챌린지</small></div><div><strong>6</strong><small>이번 달 운동</small></div><div><strong>148</strong><small>누적 운동 분</small></div></div><div className="settings"><button>알림 설정 <span>→</span></button><button>챌린지 초대 코드 <span>→</span></button><button onClick={onLogout}>로그아웃 <span>→</span></button></div></section>}

    <nav className="bottom-nav"><button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}><span>⌂</span>홈</button><button className={tab === 'exercise' ? 'active' : ''} onClick={() => setTab('exercise')}><span>◒</span>챌린지</button><button className={tab === 'chat' ? 'active' : ''} onClick={() => setTab('chat')}><span>▱</span>채팅</button><button className={tab === 'me' ? 'active' : ''} onClick={() => setTab('me')}><span>♟</span>마이페이지</button></nav>
    {tab === 'me' && <section className="playlist-library"><div className="section-title"><h2>내 플레이리스트</h2><button onClick={() => { setEditingPlaylist(null); setShowCreatePlaylist(true) }}>＋ 만들기</button></div>{playlists.map(list => <article key={list.id}><div><strong>{list.name}</strong><small>{list.videoIds.length}개 영상 · 저장된 운동 루틴</small></div><div className="playlist-card-actions"><button className="edit-playlist" onClick={() => { setEditingPlaylist(list); setShowCreatePlaylist(true) }}>수정</button><button onClick={() => { loadPlaylist(list); setTab('exercise') }}>재생</button></div></article>)}</section>}
    {showTutorial && <TutorialModal onClose={() => { setCookie('jjin.tutorialSeen', '1'); setShowTutorial(false) }} />}
    {toast && <div className="toast">{toast}</div>}
    {showCreate && <ChallengeModal onClose={() => setShowCreate(false)} onCreate={async (challenge) => { const { inviteEmails, ...challengeData } = challenge; const next = { ...challengeData, id: crypto.randomUUID(), status: 'active' as const }; try { await normalizedDataRequest('POST', { profile: { name: profileName, shape: profileShape, color: profileColor }, challenges: [next], saved_videos: savedVideos, playlists, invite_emails: inviteEmails || [] }); setActiveChallenge(next); setChallengeRecords(items => [...items.filter(item => item.id !== next.id), next]); setShowCreate(false); setToast(`'${challenge.name}' 챌린지를 만들었어요.`) } catch (error) { setShowCreate(false); setToast(error instanceof Error ? error.message : '챌린지 저장에 실패했어요.') } }} />}
    {showAllChallenges && <ChallengeListModal challenges={challengeRecords} onClose={() => setShowAllChallenges(false)} />}
    {tab === 'me' && <button className="invite-card" onClick={() => setShowInviteModal(true)}><span className="invite-card-icon">✉</span><span><strong>새로운 챌린지 초대가 있어요</strong><small>초대 코드를 입력해 참여해보세요</small></span><b>→</b></button>}
    {showProfileEdit && <ProfileEditModal name={profileName} shape={profileShape} color={profileColor} onClose={() => setShowProfileEdit(false)} onSave={async (name, shape, color) => { try { await normalizedDataRequest('POST', { profile: { name, shape, color }, challenges: challengeRecords, saved_videos: savedVideos, playlists }); setProfileName(name); setProfileShape(shape); setProfileColor(color); setShowProfileEdit(false); setToast('프로필을 저장했어요.') } catch (error) { setToast(error instanceof Error ? error.message : '프로필 저장에 실패했어요.') } }} />}
    {showEditChallenge && selectedChallenge && <EditChallengeModal challenge={selectedChallenge} onClose={() => setShowEditChallenge(false)} onSave={(updated) => { setSelectedChallenge(updated); setActiveChallenge(updated); setChallengeRecords(items => items.map(item => item.id === updated.id ? updated : item)); setShowEditChallenge(false); setToast('챌린지를 수정했어요.') }} onDelete={async () => { try { await normalizedDataRequest('DELETE', { challenge_id: selectedChallenge.id }); setChallengeRecords(items => items.filter(item => item.id !== selectedChallenge.id)); setSelectedChallenge(null); setActiveChallenge({ id: '', name: '우리의 아침 운동', goal: '주 3회 · 하루 30분 운동', type: '운동', status: 'active' }); setShowEditChallenge(false); setToast('챌린지를 삭제했어요.') } catch (error) { setToast(error instanceof Error ? error.message : '챌린지 삭제에 실패했어요.') } }} />}
    {showInviteModal && <InviteCodeModal onClose={() => setShowInviteModal(false)} onJoin={joinInvitation} />}
    {showShareCode && selectedChallenge && <ShareCodeModal challenge={selectedChallenge} onClose={() => setShowShareCode(false)} />}
    {showNotifications && <NotificationPanel onClose={() => setShowNotifications(false)} />}
    {tab === 'exercise' && sessionComplete && <button className="certify-trigger" onClick={() => setShowCertification(true)}>운동 인증하기 <span>→</span></button>}
    {tab === 'exercise' && todayPlaylist.length > 0 && playingIndex === todayPlaylist.length - 1 && !videoComplete && <button className="video-complete-trigger" onClick={() => { setVideoComplete(true); setShowCertification(true) }}>영상 시청 완료 · 인증하기 <span>→</span></button>}
    {showCertification && <CertificationModal minutes={todayPlaylist.length ? todayPlaylist.reduce((sum, video) => sum + (video.duration ?? 0), 0) || 30 : 30} onClose={() => setShowCertification(false)} onSave={() => { setShowCertification(false); setSessionComplete(false); setVideoComplete(false); setSeconds(30 * 60); setToast('운동 인증을 남겼어요.') }} />}
    {showSaveVideo && <SaveVideoModal onClose={() => setShowSaveVideo(false)} onSave={(video) => { setSavedVideos(v => [...v, { ...video, id: Date.now() }]); setShowSaveVideo(false); setToast('운동 영상을 보관함에 저장했어요.') }} />}
    {showCreatePlaylist && <CreatePlaylistModal videos={savedVideos} existing={editingPlaylist} onClose={() => setShowCreatePlaylist(false)} onDelete={editingPlaylist ? () => { setPlaylists(items => items.filter(item => item.id !== editingPlaylist.id)); setShowCreatePlaylist(false); setEditingPlaylist(null); setToast('플레이리스트를 삭제했어요.') } : undefined} onCreate={(playlist) => { setPlaylists(list => editingPlaylist ? list.map(item => item.id === editingPlaylist.id ? { ...item, ...playlist } : item) : [...list, { ...playlist, id: Date.now() }]); setShowCreatePlaylist(false); setEditingPlaylist(null); setToast(editingPlaylist ? '플레이리스트를 수정했어요.' : '새 플레이리스트를 만들었어요.') }} />}
  </main>
}

function TutorialModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const steps = [
    { eyebrow: 'JJin.T에 오신 걸 환영해요', title: '가까운 사람과\n운동 약속을 지켜요.', body: '처음에는 닉네임과 캐릭터를 정하고, 나만의 챌린지를 만들어보세요.' },
    { eyebrow: '첫 번째로 할 일', title: '프로필을\n완성해요.', body: '마이페이지에서 닉네임과 캐릭터를 설정하면 홈 화면이 나만의 모습으로 바뀌어요.' },
    { eyebrow: '이제 시작해볼까요?', title: '나만의 약속을\n만들어봐요.', body: '챌린지를 만든 뒤 운동 메뉴에서 오늘의 운동을 시작할 수 있어요.' },
  ]
  const current = steps[step]
  return <div className="modal-backdrop tutorial-backdrop"><div className="modal tutorial-modal"><div className="tutorial-dots">{steps.map((_, i) => <span key={i} className={i === step ? 'active' : ''}/>)}</div><p className="eyebrow">{current.eyebrow}</p><h2>{current.title}</h2><p className="tutorial-body">{current.body}</p><button className="primary" onClick={() => step === steps.length - 1 ? onClose() : setStep(step + 1)}>{step === steps.length - 1 ? '시작하기' : '다음'} <span>→</span></button><button className="tutorial-skip" onClick={onClose}>건너뛰기</button></div></div>
}

function ChallengeModal({ onClose, onCreate }: { onClose: () => void; onCreate: (challenge: Omit<Challenge, 'id' | 'status'> & { inviteEmails?: string[] }) => void }) {
  const [name, setName] = useState('우리의 아침 운동'); const [type, setType] = useState<'운동' | '독서'>('운동'); const [frequency, setFrequency] = useState('3'); const [minutes, setMinutes] = useState('30'); const [email, setEmail] = useState(''); const [emails, setEmails] = useState<string[]>([])
  const goal = `주 ${frequency}회 · 하루 ${minutes}분 ${type}`
  const addEmail = () => { const next = email.trim().toLowerCase(); if (next && !emails.includes(next)) setEmails(list => [...list, next]); setEmail('') }
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">새로운 약속 만들기</p><h2>함께할 챌린지를 정해볼까요?</h2><label>챌린지 유형<select value={type} onChange={e => setType(e.target.value as '운동' | '독서')}><option>운동</option><option>독서</option></select></label><label>챌린지 이름<input value={name} onChange={e => setName(e.target.value)}/></label><div className="goal-row"><label>주 몇 회<select value={frequency} onChange={e => setFrequency(e.target.value)}>{[1,2,3,4,5,6,7].map(value => <option key={value} value={value}>{value}회</option>)}</select></label><label>하루 몇 분<select value={minutes} onChange={e => setMinutes(e.target.value)}>{[10,20,30,40,50,60,90].map(value => <option key={value} value={value}>{value}분</option>)}</select></label></div><p className="goal-preview">{goal}</p><label>함께할 사람 이메일<div className="invite-email-row"><input type="email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addEmail() } }} placeholder="friend@example.com"/><button type="button" onClick={addEmail}>추가</button></div></label>{emails.length > 0 && <div className="invite-email-list">{emails.map(item => <button type="button" key={item} onClick={() => setEmails(list => list.filter(emailItem => emailItem !== item))}>{item} ×</button>)}</div>}<button className="primary" disabled={!name.trim()} onClick={() => onCreate({ name, goal, type, inviteEmails: emails })}>챌린지 만들기 <span>→</span></button></div></div>
}

function ChallengeListModal({ challenges, onClose }: { challenges: Challenge[]; onClose: () => void }) {
  return <div className="modal-backdrop" onClick={onClose}><div className="modal challenge-modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">나의 챌린지</p><h2>함께한 약속을<br/>모아봤어요.</h2><div className="challenge-modal-list">{challenges.map(item => <article key={item.id}><div><strong>{item.name}</strong><small>{item.goal}</small></div><span className={`challenge-badge ${item.status === 'active' ? 'active' : 'completed'}`}>{item.status === 'active' ? '진행 중' : item.status === 'completed' ? '완료' : '잠시 멈춤'}</span></article>)}</div><button className="primary" onClick={onClose}>닫기 <span>×</span></button></div></div>
}

function EditChallengeModal({ challenge, onClose, onSave, onDelete }: { challenge: Challenge; onClose: () => void; onSave: (challenge: Challenge) => void; onDelete: () => void }) {
  const [name, setName] = useState(challenge.name); const [type, setType] = useState(challenge.type); const [goal, setGoal] = useState(challenge.goal)
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">챌린지 설정</p><h2>챌린지를<br/>수정해요.</h2><label>챌린지 유형<select value={type} onChange={e => setType(e.target.value as '운동' | '독서')}><option>운동</option><option>독서</option></select></label><label>챌린지 이름<input value={name} onChange={e => setName(e.target.value)}/></label><label>{type} 약속<input value={goal} onChange={e => setGoal(e.target.value)}/></label><button className="primary" disabled={!name.trim()} onClick={() => onSave({ ...challenge, name, type, goal })}>수정하기 <span>→</span></button><button className="delete-modal" onClick={onDelete}>삭제하기 <span>×</span></button></div></div>
}

function ProfileEditModal({ name, shape, color, onClose, onSave }: { name: string; shape: Person['shape']; color: string; onClose: () => void; onSave: (name: string, shape: Person['shape'], color: string) => void }) {
  const [nextName, setNextName] = useState(name); const [nextShape, setNextShape] = useState(shape); const [nextColor, setNextColor] = useState(color)
  const options: Array<{ shape: Person['shape']; color: string }> = [{ shape: 'circle', color: '#65A66F' }, { shape: 'flower', color: '#83AED5' }, { shape: 'star', color: '#EE8068' }, { shape: 'square', color: '#F2CE77' }, { shape: 'triangle', color: '#B69BD4' }]
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">나의 프로필</p><h2>프로필을<br/>수정해요.</h2><label>닉네임<input value={nextName} onChange={e => setNextName(e.target.value)} placeholder="닉네임을 입력해 주세요"/></label><label>나의 캐릭터<div className="character-options">{options.map(option => <button key={option.shape} className={nextShape === option.shape && nextColor === option.color ? 'selected' : ''} onClick={() => { setNextShape(option.shape); setNextColor(option.color) }}><Character person={{ name: '', color: option.color, shape: option.shape, done: false, minutes: 0 }}/></button>)}</div></label><button className="primary" disabled={!nextName.trim()} onClick={() => onSave(nextName.trim(), nextShape, nextColor)}>프로필 저장하기 <span>→</span></button></div></div>
}

function InviteCodeModal({ onClose, onJoin }: { onClose: () => void; onJoin: (code: string) => void }) {
  const [code, setCode] = useState('')
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">챌린지 참여</p><h2>초대 코드를 입력하고<br/>함께 시작해요.</h2><label>초대 코드<input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="예: JJIN-2026"/></label><button className="primary" disabled={!code.trim()} onClick={() => onJoin(code.trim())}>챌린지 참여하기 <span>→</span></button></div></div>
}

function ShareCodeModal({ challenge, onClose }: { challenge: Challenge; onClose: () => void }) {
  return <div className="modal-backdrop" onClick={onClose}><div className="modal share-code-modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">{challenge.name}</p><h2>친구를 초대해<br/>같이 시작해요.</h2><p className="share-code-label">초대 코드</p><strong className="share-code">JJIN-2026</strong><button className="primary" onClick={onClose}>확인 <span>✓</span></button></div></div>
}

function NotificationPanel({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<Array<{ id: string; kind: string; title: string; body: string; read_at: string | null; invitation_id?: string; challenge_id?: string }>>([])
  useEffect(() => {
    const load = async () => {
      const base = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; const token = authToken()
      if (!base || !key || !token) return
      const response = await fetch(base + '/rest/v1/app_notifications?select=id,kind,title,body,read_at,invitation_id,challenge_id&order=created_at.desc', { headers: { apikey: key, Authorization: 'Bearer ' + token } })
      if (response.ok) setItems(await response.json())
    }
    load()
  }, [])
  const headers = () => ({ apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '', Authorization: 'Bearer ' + authToken(), 'Content-Type': 'application/json' })
  const acceptInvite = async (item: { id: string; invitation_id?: string; challenge_id?: string }) => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL; const user = currentAuthUser()
    if (!base || !user?.id || !item.invitation_id || !item.challenge_id) return
    await fetch(base + '/rest/v1/challenge_participants', { method: 'POST', headers: { ...headers(), Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ challenge_id: item.challenge_id, user_id: user.id }) })
    await fetch(base + '/rest/v1/challenge_invitations?id=eq.' + item.invitation_id, { method: 'PATCH', headers: headers(), body: JSON.stringify({ status: 'accepted', accepted_at: new Date().toISOString() }) })
    await fetch(base + '/rest/v1/app_notifications?id=eq.' + item.id, { method: 'PATCH', headers: headers(), body: JSON.stringify({ read_at: new Date().toISOString() }) })
    window.location.reload()
  }
  const declineInvite = async (item: { id: string; invitation_id?: string }) => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL; if (!base || !item.invitation_id) return
    await fetch(base + '/rest/v1/challenge_invitations?id=eq.' + item.invitation_id, { method: 'PATCH', headers: headers(), body: JSON.stringify({ status: 'declined' }) })
    await fetch(base + '/rest/v1/app_notifications?id=eq.' + item.id, { method: 'PATCH', headers: headers(), body: JSON.stringify({ read_at: new Date().toISOString() }) })
    setItems(list => list.filter(entry => entry.id !== item.id))
  }
  const read = async (id: string) => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL; if (base) await fetch(base + '/rest/v1/app_notifications?id=eq.' + id, { method: 'PATCH', headers: headers(), body: JSON.stringify({ read_at: new Date().toISOString() }) })
    setItems(list => list.filter(item => item.id !== id))
  }
  return <div className="modal-backdrop notification-backdrop" onClick={onClose}><div className="notification-panel" onClick={e => e.stopPropagation()}><div className="section-title"><h2>알림</h2><button onClick={onClose}>닫기</button></div>{items.length ? items.map(item => <article key={item.id}><span className="notice-icon">{item.kind === 'mention' ? '@' : item.kind === 'challenge_invite' ? '✉' : '✦'}</span><div><strong>{item.title}</strong><small>{item.body}</small>{item.kind === 'challenge_invite' ? <div className="notice-actions"><button onClick={() => acceptInvite(item)}>수락</button><button onClick={() => declineInvite(item)}>거절</button></div> : <button className="notice-read" onClick={() => read(item.id)}>확인</button>}</div></article>) : <p className="empty-notice">모든 알림을 확인했어요.</p>}</div></div>
}

function CertificationModal({ minutes, onClose, onSave }: { minutes: number; onClose: () => void; onSave: () => void }) {
  const [note, setNote] = useState(''); const [isPublic, setIsPublic] = useState(true)
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">운동 완료</p><h2>오늘의 운동을<br/>인증할까요?</h2><div className="cert-summary"><strong>{minutes}분</strong><span>자유 운동 · 스트레칭</span></div><label>한 줄 소감<input value={note} onChange={e => setNote(e.target.value)} placeholder="오늘의 기분을 남겨보세요"/></label><label className="check-row"><input type="checkbox" checked={isPublic} onChange={e => setIsPublic(e.target.checked)}/> 챌린지 친구들에게 공개하기</label><button className="primary" onClick={onSave}>운동 인증 남기기 <span>→</span></button></div></div>
}

function ChatPage({ challenge }: { challenge: Challenge }) {
  const [conversationId, setConversationId] = useState('')
  const [messages, setMessages] = useState<Array<{ id: string; body: string; sender_id: string; created_at: string }>>([])
  const [text, setText] = useState('')
  const [pushEnabled, setPushEnabled] = useState(true)
  const [busy, setBusy] = useState(false)
  const api = async (path: string, options: RequestInit = {}) => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL; const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; const token = authToken()
    if (!base || !key || !token) throw new Error('로그인 정보가 없어요.')
    const response = await fetch(base + '/rest/v1/' + path, { ...options, headers: { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(options.headers || {}) } })
    if (!response.ok) throw new Error('채팅 요청에 실패했어요.')
    return response
  }
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!challenge.id) return
      try {
        const existing = await api('chat_conversations?select=id&challenge_id=eq.' + challenge.id)
        const rows = await existing.json()
        let id = rows[0]?.id as string | undefined
        const user = currentAuthUser()
        if (!id && user?.id) {
          const created = await api('chat_conversations', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ challenge_id: challenge.id, created_by: user.id }) })
          id = (await created.json())[0]?.id
          if (id) await api('chat_members', { method: 'POST', body: JSON.stringify({ conversation_id: id, user_id: user.id }) })
        }
        if (!id || cancelled) return
        setConversationId(id)
        const response = await api('chat_messages?select=id,body,sender_id,created_at&conversation_id=eq.' + id + '&order=created_at.asc')
        setMessages(await response.json())
        const prefs = await api('notification_preferences?select=push_enabled&user_id=eq.' + user?.id)
        const prefRows = await prefs.json()
        if (prefRows[0] && !cancelled) setPushEnabled(prefRows[0].push_enabled)
      } catch {}
    }
    load()
    return () => { cancelled = true }
  }, [challenge.id])
  const send = async () => {
    const body = text.trim(); const user = currentAuthUser()
    if (!body || !conversationId || !user?.id || busy) return
    setBusy(true)
    try {
      const profilesResponse = await api('account_profiles?select=user_id,nickname'); const profiles = await profilesResponse.json() as Array<{ user_id: string; nickname: string }>; const names = Array.from(body.matchAll(/@([^\\s@]+)/g)).map(match => match[1].toLowerCase()); const mentioned_user_ids = profiles.filter(profile => names.includes(profile.nickname.toLowerCase())).map(profile => profile.user_id); const response = await api('chat_messages', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ conversation_id: conversationId, sender_id: user.id, body, mentioned_user_ids }) })
      const sent = (await response.json())[0]
      setMessages(items => [...items, sent])
      setText('')
    } catch {} finally { setBusy(false) }
  }
  const savePush = async (enabled: boolean) => {
    const user = currentAuthUser(); if (!user?.id) return
    setPushEnabled(enabled)
    await api('notification_preferences?on_conflict=user_id', { method: 'POST', body: JSON.stringify({ user_id: user.id, push_enabled: enabled }) }).catch(() => setPushEnabled(!enabled))
  }
  return <section className="chat-page"><div className="chat-header"><div><p className="eyebrow">우리의 대화</p><h1>채팅</h1></div><span className="chat-count">{messages.length ? messages.length + '개의 메시지' : '새 대화'}</span></div><div className="chat-room-card"><span className="chat-room-icon">✦</span><div><strong>{challenge.id ? challenge.name : '챌린지 대화방'}</strong><small>{challenge.id ? '챌린지 친구들과 함께하는 공간' : '챌린지를 만들면 대화방이 생겨요.'}</small></div><button className={pushEnabled ? 'push-toggle on' : 'push-toggle'} onClick={() => savePush(!pushEnabled)}>{pushEnabled ? '알림 켜짐' : '알림 꺼짐'}</button></div><div className="chat-messages">{messages.length ? messages.map(item => <article key={item.id} className={item.sender_id === currentAuthUser()?.id ? 'mine' : ''}><p>{item.body}</p><small>{new Date(item.created_at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</small></article>) : <div className="chat-empty"><span>✦</span><strong>아직 대화가 없어요</strong><small>첫 메시지를 보내 친구들과 이야기를 시작해보세요.</small></div>}</div><div className="chat-compose"><input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') send() }} placeholder="메시지를 입력해 주세요"/><button className="primary" onClick={send} disabled={!text.trim() || busy}>보내기 <span>→</span></button></div><p className="chat-notice">@멘션 알림은 알림을 꺼도 앱 알림함에서 확인할 수 있어요.</p></section>
}

function ChallengePicker({ challenges, activeId, onClose, onSelect }: { challenges: Challenge[]; activeId: string; onClose: () => void; onSelect: (challenge: Challenge) => void }) {
  return <div className="modal-backdrop" onClick={onClose}><div className="modal challenge-picker-modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">챌린지 전환</p><h2>함께할 챌린지를<br/>선택해요.</h2><div className="challenge-picker-list">{challenges.filter(item => item.status === 'active').map(item => <button key={item.id} className={item.id === activeId ? 'selected' : ''} onClick={() => onSelect(item)}><div><strong>{item.name}</strong><small>{item.type} · {item.goal}</small></div><span>{item.id === activeId ? '✓' : '→'}</span></button>)}</div><button className="secondary full" onClick={() => { onClose() }}>닫기</button></div></div>
}

function SaveVideoModal({ onClose, onSave }: { onClose: () => void; onSave: (video: Omit<SavedVideo, 'id'>) => void }) {
  const [title, setTitle] = useState(''); const [url, setUrl] = useState(''); const [note, setNote] = useState(''); const [kind, setKind] = useState('홈트레이닝'); const [duration, setDuration] = useState('20')
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">내 운동 보관함</p><h2>좋은 운동 영상을<br/>다음에도 꺼내 쓰도록 저장해요.</h2><label>영상 링크<input placeholder="YouTube, Shorts 또는 Instagram 링크" value={url} onChange={e => setUrl(e.target.value)}/></label><label>영상 제목<input placeholder="예: 아침 전신 스트레칭" value={title} onChange={e => setTitle(e.target.value)}/></label><label>영상 길이(분)<input type="number" min="1" value={duration} onChange={e => setDuration(e.target.value)}/></label><label>한 줄 메모<input placeholder="내일 아침에 하기" value={note} onChange={e => setNote(e.target.value)}/></label><label>운동 종류<select value={kind} onChange={e => setKind(e.target.value)}><option>홈트레이닝</option><option>스트레칭</option><option>러닝</option><option>요가</option><option>필라테스</option></select></label><button className="primary" disabled={!url || !title} onClick={() => onSave({ title, url, note: note || '메모 없음', kind, duration: Number(duration) || 20 })}>보관함에 저장하기 <span>→</span></button></div></div>
}

function CreatePlaylistModal({ videos, existing, onClose, onDelete, onCreate }: { videos: SavedVideo[]; existing: WorkoutPlaylist | null; onClose: () => void; onDelete?: () => void; onCreate: (playlist: Omit<WorkoutPlaylist, 'id'>) => void }) {
  const [name, setName] = useState(existing?.name ?? '저녁 운동 루틴'); const [selected, setSelected] = useState<number[]>(existing?.videoIds ?? videos.map(video => video.id))
  const toggle = (id: number) => setSelected(list => list.includes(id) ? list.filter(item => item !== id) : [...list, id])
  return <div className="modal-backdrop" onClick={onClose}><div className="modal" onClick={e => e.stopPropagation()}><button className="close" onClick={onClose}>×</button><p className="eyebrow">내 플레이리스트</p><h2>{existing ? '플레이리스트를\n수정해요.' : '운동 영상을\n하나의 루틴으로 묶어요.'}</h2><label>플레이리스트 이름<input value={name} onChange={e => setName(e.target.value)}/></label><div className="playlist-select-list">{videos.map(video => <button key={video.id} className={selected.includes(video.id) ? 'checked' : ''} onClick={() => toggle(video.id)}><span>{selected.includes(video.id) ? '✓' : '＋'}</span>{video.title}</button>)}</div><div className="modal-actions"><button className="primary" disabled={!name || selected.length === 0} onClick={() => onCreate({ name, videoIds: selected })}>{existing ? '수정하기' : '플레이리스트 저장하기'} <span>→</span></button>{existing && <button className="delete-modal" onClick={onDelete}>삭제 <span>×</span></button>}</div></div></div>
}
