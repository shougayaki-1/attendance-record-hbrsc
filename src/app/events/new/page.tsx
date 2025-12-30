// src/app/events/new/page.tsx

import { createClient } from '@/utils/supabase/server'
import { getManagedTeams } from '@/app/actions'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import CreateEventForm from '@/components/CreateEventForm'

export default async function NewEventPage() {
    const supabase = await createClient()

    const managedTeams = await getManagedTeams()

    if (managedTeams.length === 0) {
        return (
            <div className="p-8 text-center">
                <p className="text-surface-on">イベントを作成できる権限（マネージャー）がありません。</p>
                <Link href="/" className="mt-4 inline-block text-primary underline">トップへ戻る</Link>
            </div>
        )
    }

    const defaultTeamId = managedTeams[0].teamId

    // 場所マスタ取得
    const { data: locations } = await supabase
        .from('locations')
        .select('id, name')
        .eq('team_id', defaultTeamId)

    // 【変更】テンプレートの全カラムを取得
    const { data: templates } = await supabase
        .from('event_templates')
        .select('*') // id, name だけでなく全部取る
        .eq('team_id', defaultTeamId)

    // 【追加】定型文（スニペット）を取得
    const { data: snippets } = await supabase
        .from('text_snippets')
        .select('*')
        .eq('team_id', defaultTeamId)
        .order('display_order', { ascending: true })

    return (
        <main className="min-h-screen bg-surface pb-20">
            <header className="sticky top-0 z-10 bg-surface/95 px-4 py-4 backdrop-blur border-b border-outline/10">
                <div className="mx-auto flex max-w-lg items-center gap-4">
                    <Link href="/" className="rounded-full p-2 hover:bg-surface-variant">
                        <ArrowLeft className="h-6 w-6 text-surface-on" />
                    </Link>
                    <h1 className="text-xl font-bold text-surface-on">イベント作成</h1>
                </div>
            </header>

            <div className="mx-auto max-w-lg p-4">
                <CreateEventForm
                    managedTeams={managedTeams}
                    defaultTeamId={defaultTeamId}
                    locations={locations || []}
                    templates={templates || []} // 全データ渡す
                    snippets={snippets || []}   // 追加
                />
            </div>
        </main>
    )
}