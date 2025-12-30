// src/app/events/[id]/page.tsx

import { createClient } from '@/utils/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, MapPin, Clock, Calendar, CheckCircle2, XCircle, HelpCircle } from 'lucide-react'

// サーバーコンポーネントとして実装
export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const supabase = await createClient()

    // 1. ログインチェック
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    // 2. イベント詳細を取得
    const { data: event } = await supabase
        .from('events')
        .select(`
      *,
      teams (name),
      locations (name, map_url)
    `)
        .eq('id', id)
        .single()

    if (!event) notFound()

    // 3. このチームのメンバー全員を取得 (学年順)
    const { data: allMembersData } = await supabase
        .from('members')
        .select('id, name, grade_level, tags')
        .eq('team_id', event.team_id)
        .order('grade_level', { ascending: true })
        .order('name', { ascending: true })

    // 4. このイベントへの回答を全て取得
    const { data: attendancesData } = await supabase
        .from('attendances')
        .select('member_id, status, comment, is_late, is_early')
        .eq('event_id', id)

    // --- データの加工・集計処理 ---

    // イベントの対象メンバーだけに絞り込む
    // target_grades が null または空配列なら「全員対象」
    // それ以外なら、grade_level が含まれているメンバーだけ対象
    const targetMembers = (allMembersData || []).filter(m => {
        if (!event.target_grades || event.target_grades.length === 0) return true
        return event.target_grades.includes(m.grade_level)
    })

    // メンバーIDをキーにした回答マップを作成
    const attendanceMap = new Map()
    attendancesData?.forEach(a => {
        attendanceMap.set(a.member_id, a)
    })

    // 集計用変数
    let countAttend = 0
    let countAbsent = 0
    let countUndecided = 0

    // メンバーごとにステータスを結合したリストを作成
    const memberStatusList = targetMembers.map(member => {
        const record = attendanceMap.get(member.id)
        const status = record?.status || 'undecided'

        // カウントアップ
        if (status === 'attend') countAttend++
        else if (status === 'absent') countAbsent++
        else countUndecided++

        return {
            ...member,
            status,
            comment: record?.comment,
            is_late: record?.is_late,
            is_early: record?.is_early
        }
    })

    // 日付・時間フォーマット
    const dateStr = new Date(event.start_at).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric', weekday: 'short' })
    const timeStr = `${new Date(event.start_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} - ${new Date(event.end_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}`

    return (
        <main className="min-h-screen bg-surface pb-20">
            {/* ヘッダー */}
            <header className="sticky top-0 z-10 bg-surface/95 px-4 py-4 backdrop-blur border-b border-outline/10">
                <div className="mx-auto flex max-w-lg items-center gap-4">
                    <Link href="/" className="rounded-full p-2 hover:bg-surface-variant">
                        <ArrowLeft className="h-6 w-6 text-surface-on" />
                    </Link>
                    <h1 className="text-lg font-bold text-surface-on truncate">{event.title}</h1>
                </div>
            </header>

            <div className="mx-auto max-w-lg p-4 space-y-6">

                {/* イベント詳細カード */}
                <div className="rounded-xl bg-surface-variant/30 p-5 border border-outline/10">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="flex items-center gap-1 rounded-md bg-primary-container px-2 py-0.5 text-sm font-bold text-primary-on-container">
                            <Calendar className="h-4 w-4" /> {dateStr}
                        </span>
                        <span className="text-xs text-surface-on/60">{event.teams.name}</span>
                    </div>
                    <div className="space-y-2 text-sm text-surface-on/80">
                        <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-outline" />
                            {timeStr}
                        </div>
                        <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-outline" />
                            {event.locations?.map_url ? (
                                <a href={event.locations.map_url} target="_blank" rel="noreferrer" className="text-primary underline">
                                    {event.locations.name}
                                </a>
                            ) : (
                                <span>{event.location_text || '場所未定'}</span>
                            )}
                        </div>
                    </div>
                    {event.description && (
                        <div className="mt-4 border-t border-outline/10 pt-4 text-sm whitespace-pre-wrap text-surface-on">
                            {event.description}
                        </div>
                    )}
                </div>

                {/* 集計サマリー */}
                <div className="grid grid-cols-3 gap-3">
                    <div className="flex flex-col items-center justify-center rounded-xl bg-primary/10 p-4 border border-primary/20">
                        <span className="text-2xl font-bold text-primary">{countAttend}</span>
                        <span className="text-xs text-primary/80 font-bold">出席</span>
                    </div>
                    <div className="flex flex-col items-center justify-center rounded-xl bg-error/10 p-4 border border-error/20">
                        <span className="text-2xl font-bold text-error">{countAbsent}</span>
                        <span className="text-xs text-error/80 font-bold">欠席</span>
                    </div>
                    <div className="flex flex-col items-center justify-center rounded-xl bg-surface-variant p-4 border border-outline/10">
                        <span className="text-2xl font-bold text-surface-on/60">{countUndecided}</span>
                        <span className="text-xs text-surface-on/60 font-bold">未回答</span>
                    </div>
                </div>

                {/* メンバーリスト (学年ごとに表示) */}
                <div>
                    <h2 className="mb-4 text-lg font-bold text-surface-on">回答状況一覧</h2>
                    <div className="space-y-2">
                        {memberStatusList.map((member) => (
                            <div key={member.id} className="flex items-start gap-3 rounded-lg border border-outline/10 bg-surface p-3 shadow-sm">

                                {/* ステータスアイコン */}
                                <div className="mt-1">
                                    {member.status === 'attend' && <CheckCircle2 className="h-6 w-6 text-primary" />}
                                    {member.status === 'absent' && <XCircle className="h-6 w-6 text-error" />}
                                    {member.status === 'undecided' && <HelpCircle className="h-6 w-6 text-outline/40" />}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-surface-on">{member.name}</span>
                                        <span className="text-xs px-1.5 py-0.5 rounded bg-surface-variant text-surface-on/60">
                                            Lv.{member.grade_level}
                                        </span>
                                    </div>

                                    {/* コメントや遅刻情報の表示 */}
                                    {(member.comment || member.is_late || member.is_early) && (
                                        <div className="mt-1 text-sm text-surface-on/80 bg-surface-variant/30 rounded p-2">
                                            <div className="flex gap-2 mb-0.5">
                                                {member.is_late && <span className="text-xs font-bold text-orange-600 bg-orange-100 px-1 rounded">遅刻</span>}
                                                {member.is_early && <span className="text-xs font-bold text-orange-600 bg-orange-100 px-1 rounded">早退</span>}
                                            </div>
                                            {member.comment && <span>{member.comment}</span>}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>
        </main>
    )
}