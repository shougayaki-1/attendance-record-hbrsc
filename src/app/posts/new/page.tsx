// src/app/posts/new/page.tsx

import { getManagedTeams } from '@/app/actions'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import CreatePostForm from '@/components/CreatePostForm' // 追加

export default async function NewPostPage() {
    const managedTeams = await getManagedTeams()

    if (managedTeams.length === 0) {
        return (
            <div className="p-8 text-center">
                <p className="text-surface-on">権限がありません。</p>
                <Link href="/" className="mt-4 inline-block text-primary underline">トップへ戻る</Link>
            </div>
        )
    }

    return (
        <main className="min-h-screen bg-surface pb-20">
            <header className="sticky top-0 z-10 bg-surface/95 px-4 py-4 backdrop-blur border-b border-outline/10">
                <div className="mx-auto flex max-w-lg items-center gap-4">
                    <Link href="/" className="rounded-full p-2 hover:bg-surface-variant">
                        <ArrowLeft className="h-6 w-6 text-surface-on" />
                    </Link>
                    <h1 className="text-xl font-bold text-surface-on">お知らせ配信</h1>
                </div>
            </header>

            <div className="mx-auto max-w-lg p-4">
                {/* クライアントコンポーネントを呼び出す */}
                <CreatePostForm managedTeams={managedTeams} />
            </div>
        </main>
    )
}