// src/app/roster/[teamId]/page.tsx

import { getTeamRoster } from '@/app/actions'
import { createClient } from '@/utils/supabase/server'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2, AlertCircle, Copy } from 'lucide-react'
import MemberCreateForm from '@/components/MemberCreateForm'
import { notFound } from 'next/navigation'

export default async function RosterPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params
  const supabase = await createClient()

  // チーム名取得
  const { data: team } = await supabase.from('teams').select('name').eq('id', teamId).single()
  if (!team) notFound()

  // 名簿取得
  const members = await getTeamRoster(teamId)

  return (
    <main className="min-h-screen bg-surface pb-20">
      <header className="sticky top-0 z-10 bg-surface/95 px-4 py-4 backdrop-blur border-b border-outline/10">
        <div className="mx-auto flex max-w-lg items-center gap-4">
          <Link href="/roster" className="rounded-full p-2 hover:bg-surface-variant">
            <ArrowLeft className="h-6 w-6 text-surface-on" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-surface-on truncate">{team.name}</h1>
            <p className="text-xs text-surface-on/60">名簿・招待コード管理</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-lg p-4 space-y-6">
        
        {/* 新規追加フォーム */}
        <MemberCreateForm teamId={teamId} />

        {/* メンバーリスト */}
        <div>
          <h2 className="mb-2 text-lg font-bold text-surface-on">
            所属メンバー ({members.length}名)
          </h2>
          
          <div className="space-y-3">
            {members.map((member) => (
              <div key={member.id} className="flex flex-col gap-2 rounded-xl border border-outline/10 bg-surface p-4 shadow-sm">
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-full text-lg font-bold text-white ${member.isLinked ? 'bg-primary' : 'bg-outline'}`}>
                      {member.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-surface-on">{member.name}</div>
                      <div className="text-xs text-surface-on/60">学年Lv.{member.grade_level}</div>
                    </div>
                  </div>
                  
                  {/* 連携ステータス */}
                  <div className="flex items-center gap-1">
                    {member.isLinked ? (
                      <span className="flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700">
                        <CheckCircle2 className="h-3 w-3" /> 連携済
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                        <AlertCircle className="h-3 w-3" /> 未連携
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2 border-t border-dashed border-outline/20 pt-2">
                  <div className="flex items-center justify-between rounded bg-surface-variant/30 px-3 py-2">
                    <span className="text-xs text-surface-on/60">招待コード</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold tracking-widest text-primary">
                        {member.invitation_code}
                      </span>
                    </div>
                  </div>
                </div>

              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}