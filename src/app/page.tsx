// src/app/page.tsx

import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import JoinTeamForm from '@/components/JoinTeamForm'
import { signOut } from './actions'
import { UserCircle } from 'lucide-react'
import EventCard from '@/components/EventCard'
import Link from 'next/link'
import type { MyMemberInfo, Member, Event, Attendance } from '@/types'

export default async function Home() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 1. 自分の管理メンバーを取得
  const { data: myMembersData } = await supabase
    .from('member_users')
    .select(`
      member_id,
      relationship,
      members (
        id,
        name,
        grade_level,
        team_id,
        teams (id, name)
      )
    `)
    .eq('user_id', user.id)

  const myMembers = (myMembersData as unknown) as MyMemberInfo[] || []

  // メンバーリストの抽出
  const memberList: Member[] = myMembers
    .map(m => m.members)
    .filter((m): m is Member => m !== null && m !== undefined)

  const memberIds: string[] = memberList.map(m => m.id)
  const teamIds: string[] = Array.from(new Set(memberList.map(m => m.team_id)))

  // 2. 関連するチームのイベントを取得
  let events: Event[] = []
  if (teamIds.length > 0) {
    const { data: eventsData } = await supabase
      .from('events')
      .select(`
        *,
        teams (id, name),
        locations (id, name, map_url)
      `)
      .in('team_id', teamIds)
      .gte('start_at', new Date().toISOString())
      .order('start_at', { ascending: true })
      .limit(10)
      
    events = (eventsData as unknown) as Event[] || []
  }

  // 3. 自分のメンバーの出欠状況を取得
  let myAttendances: Attendance[] = []
  if (memberIds.length > 0) {
    const { data: myAttendancesData } = await supabase
      .from('attendances')
      .select('event_id, member_id, status')
      .in('member_id', memberIds)

    myAttendances = (myAttendancesData as unknown) as Attendance[] || []
  }

  // 4. お知らせを取得 (未読判定ロジック付き)
  let posts: any[] = []
  if (teamIds.length > 0) {
    const { data: postsData } = await supabase
      .from('posts')
      .select(`
        id, title, created_at, team_id, teams(name),
        post_reads(member_id)
      `)
      .in('team_id', teamIds)
      .order('created_at', { ascending: false })
      .limit(5)
    
    // データ整形: 「未読」かどうか判定
    posts = postsData?.map((p: any) => {
      // この投稿を読んだメンバーIDのリスト
      const readMemberIds = p.post_reads.map((r: any) => r.member_id)
      // 管理メンバーの中で、まだ読んでいない人がいるか？
      const isUnread = memberIds.some(id => !readMemberIds.includes(id))
      return { ...p, isUnread }
    }) || []
  }

  return (
    <main className="min-h-screen pb-20">
      <header className="sticky top-0 z-10 bg-surface/95 px-4 py-4 backdrop-blur supports-[backdrop-filter]:bg-surface/60">
        <div className="mx-auto flex max-w-lg items-center justify-between">
          <h1 className="text-2xl font-normal text-surface-on">BBjr</h1>
          <form action={signOut}>
            <button className="rounded-full px-4 py-2 text-sm font-medium text-primary hover:bg-primary-container/50">
              ログアウト
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto max-w-lg space-y-8 p-4 pt-2">
        {/* ユーザー情報 */}
        <div className="flex items-center gap-3 rounded-xl bg-primary-container p-4 text-primary-on-container">
          <UserCircle className="h-8 w-8 text-primary" />
          <div className="flex flex-col">
            <span className="text-xs font-medium opacity-70">ログイン中</span>
            <span className="text-sm font-bold text-surface-on">{user.email}</span>
          </div>
        </div>

        {/* お知らせセクション */}
        <div>
          <div className="mb-4 flex items-center justify-between ml-1">
            <h2 className="text-lg font-medium text-surface-on">お知らせ</h2>
            <Link href="/posts/new" className="text-xs text-primary font-bold px-3 py-1 bg-primary/10 rounded-full hover:bg-primary/20">
              ＋作成
            </Link>
          </div>

          {posts.length > 0 ? (
            <div className="flex flex-col gap-3">
              {posts.map((post) => (
                <Link key={post.id} href={`/posts/${post.id}`} className="block">
                  <div className={`relative flex items-center justify-between rounded-xl border p-4 transition-colors ${post.isUnread ? 'bg-white border-primary/30 shadow-sm' : 'bg-surface-variant/20 border-transparent'}`}>
                    
                    {/* 未読バッジ */}
                    {post.isUnread && (
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-error opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-error"></span>
                      </span>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-surface-on/50">{post.teams.name}</span>
                        <span className="text-xs text-surface-on/40">
                          {new Date(post.created_at).toLocaleDateString('ja-JP')}
                        </span>
                      </div>
                      <h3 className={`truncate text-sm ${post.isUnread ? 'font-bold text-surface-on' : 'font-medium text-surface-on/70'}`}>
                        {post.title}
                      </h3>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
             <div className="rounded-xl border border-dashed border-outline/30 p-4 text-center text-xs text-surface-on/60">
              お知らせはありません
            </div>
          )}
        </div>

        {/* 今後の予定 */}
        <div>
          <h2 className="mb-4 ml-1 text-lg font-medium text-surface-on">今後の予定</h2>
          {events.length > 0 ? (
            <div className="space-y-4">
              {events.map((event) => (
                <EventCard 
                  key={event.id}
                  event={event}
                  members={memberList}
                  attendances={myAttendances}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-outline/30 p-8 text-center text-surface-on/60">
              予定はまだありません
              {teamIds.length === 0 && <span className="block text-sm mt-2 text-error">※メンバーを連携すると予定が表示されます</span>}
            </div>
          )}
        </div>

        {/* 家族・メンバー設定 */}
        <div>
          <h2 className="mb-4 ml-1 text-lg font-medium text-surface-on">家族・メンバー設定</h2>
          {myMembers.length > 0 ? (
            <div className="grid gap-3">
              {myMembers.map((item) => (
                <div key={item.member_id} className="flex items-center justify-between rounded-xl border border-outline/20 bg-surface-variant/30 p-4">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white text-lg font-bold">
                      {item.members.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-surface-on">{item.members.name}</div>
                      <div className="text-xs text-surface-on/60">
                        {item.members.teams.name}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <JoinTeamForm />

        {/* 管理者メニュー (ここを追加しました) */}
        <div className="mt-8 border-t border-outline/10 pt-6">
          <h2 className="mb-3 text-sm font-bold text-surface-on/60">管理者メニュー</h2>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/events/new" className="rounded-lg bg-surface-variant/30 p-3 text-center text-sm font-bold text-primary hover:bg-primary/5">
              イベント作成
            </Link>
            <Link href="/posts/new" className="rounded-lg bg-surface-variant/30 p-3 text-center text-sm font-bold text-primary hover:bg-primary/5">
              お知らせ配信
            </Link>
            <Link href="/roster" className="col-span-2 rounded-lg bg-surface-variant/30 p-3 text-center text-sm font-bold text-primary hover:bg-primary/5">
              名簿・招待コード管理
            </Link>
          </div>
        </div>
        
      </div>

      {/* イベント作成FAB */}
      <div className="fixed bottom-6 right-6 z-20">
        <Link 
          href="/events/new" 
          className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-xl transition-all hover:bg-primary/90 hover:scale-105"
        >
          <span className="text-3xl font-light mb-1">＋</span>
        </Link>
      </div>

    </main>
  )
}