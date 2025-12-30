// src/components/EventCard.tsx

'use client'

import { updateAttendance } from '@/app/actions'
import { MapPin, Calendar, Clock, ChevronRight } from 'lucide-react' // ChevronRight追加
import { useTransition } from 'react'
import type { Event, Member, Attendance } from '@/types'
import Link from 'next/link' // 追加

type EventProps = {
    event: Event
    members: Member[]
    attendances: Attendance[]
}

export default function EventCard({ event, members, attendances }: EventProps) {
    const [isPending, startTransition] = useTransition()

    // (日付フォーマット処理などはそのまま...)
    const dateStr = new Date(event.start_at).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric', weekday: 'short' })
    const timeStr = `${new Date(event.start_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} - ${new Date(event.end_at).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}`
    const targetMembers = members.filter(m => m.team_id === event.team_id)

    // (handleUpdate 関数もそのまま...)
    const handleUpdate = (memberId: string, currentStatus: Attendance['status'], newStatus: 'attend' | 'absent') => {
        const statusToSend = currentStatus === newStatus ? 'undecided' : newStatus
        startTransition(async () => {
            await updateAttendance(event.id, memberId, statusToSend)
        })
    }

    return (
        <div className="flex flex-col gap-4 rounded-xl border border-outline/20 bg-surface p-5 shadow-sm">

            {/* ▼▼▼ リンクエリア開始: ここをクリックで詳細へ ▼▼▼ */}
            <Link href={`/events/${event.id}`} className="block group">
                <div className="flex justify-between items-start">
                    <div>
                        <div className="mb-1 flex items-center gap-2 text-sm font-medium text-primary">
                            <span className="flex items-center gap-1 rounded-md bg-primary-container px-2 py-0.5 text-primary-on-container">
                                <Calendar className="h-3 w-3" /> {dateStr}
                            </span>
                            <span className="text-surface-on/60 text-xs">{event.teams.name}</span>
                        </div>
                        <h3 className="text-xl font-bold text-surface-on group-hover:text-primary transition-colors">
                            {event.title}
                        </h3>
                    </div>
                    <ChevronRight className="text-outline/30 group-hover:text-primary" />
                </div>

                <div className="mt-2 flex flex-col gap-2 text-sm text-surface-on/80">
                    <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-outline" />
                        {timeStr}
                    </div>
                    <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-outline" />
                        <span>{event.locations?.name || event.location_text || '場所未定'}</span>
                    </div>
                </div>
            </Link>
            {/* ▲▲▲ リンクエリア終了 ▲▲▲ */}

            <hr className="border-outline/20" />

            {/* 回答ボタンエリア（ここはリンクに反応させない） */}
            <div className="grid gap-3">
                {targetMembers.map((member) => {
                    const currentStatus = attendances.find(a => a.member_id === member.id)?.status || 'undecided'
                    return (
                        <div key={member.id} className="flex items-center justify-between">
                            <div className="font-medium text-surface-on">{member.name}</div>
                            <div className="flex gap-2 rounded-full bg-surface-variant/50 p-1">
                                <button
                                    onClick={(e) => {
                                        e.preventDefault() // リンク遷移を防ぐ
                                        handleUpdate(member.id, currentStatus, 'attend')
                                    }}
                                    disabled={isPending}
                                    className={`rounded-full px-4 py-1.5 text-sm font-bold transition-all ${currentStatus === 'attend' ? 'bg-primary text-white shadow-sm' : 'text-surface-on/60 hover:bg-surface-on/5'
                                        }`}
                                >
                                    出席
                                </button>
                                <button
                                    onClick={(e) => {
                                        e.preventDefault() // リンク遷移を防ぐ
                                        handleUpdate(member.id, currentStatus, 'absent')
                                    }}
                                    disabled={isPending}
                                    className={`rounded-full px-4 py-1.5 text-sm font-bold transition-all ${currentStatus === 'absent' ? 'bg-error text-white shadow-sm' : 'text-surface-on/60 hover:bg-surface-on/5'
                                        }`}
                                >
                                    欠席
                                </button>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}