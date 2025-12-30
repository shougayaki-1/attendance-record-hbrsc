// src/app/roster/page.tsx

import { getManagedTeams } from '@/app/actions'
import Link from 'next/link'
import { ArrowLeft, Users } from 'lucide-react'

export default async function RosterTeamSelectPage() {
  const managedTeams = await getManagedTeams()

  return (
    <main className="min-h-screen bg-surface pb-20">
      <header className="sticky top-0 z-10 bg-surface/95 px-4 py-4 backdrop-blur border-b border-outline/10">
        <div className="mx-auto flex max-w-lg items-center gap-4">
          <Link href="/" className="rounded-full p-2 hover:bg-surface-variant">
            <ArrowLeft className="h-6 w-6 text-surface-on" />
          </Link>
          <h1 className="text-xl font-bold text-surface-on">名簿管理</h1>
        </div>
      </header>

      <div className="mx-auto max-w-lg p-4">
        <h2 className="mb-4 text-sm font-bold text-surface-on/60">管理するチームを選択</h2>
        
        {managedTeams.length > 0 ? (
          <div className="space-y-3">
            {managedTeams.map(t => (
              <Link 
                key={t.teamId} 
                href={`/roster/${t.teamId}`}
                className="flex items-center gap-4 rounded-xl border border-outline/20 bg-surface p-5 shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/5"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-container text-primary">
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-bold text-lg text-surface-on">{t.teamName}</div>
                  <div className="text-xs text-surface-on/60">
                    権限: {t.role === 'admin' ? '管理者' : 'マネージャー'}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-surface-on/60">
            管理権限のあるチームがありません。
          </div>
        )}
      </div>
    </main>
  )
}