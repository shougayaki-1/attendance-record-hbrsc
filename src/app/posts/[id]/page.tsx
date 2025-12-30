// src/app/posts/[id]/page.tsx

import { createClient } from '@/utils/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Clock } from 'lucide-react'
import PostReader from '@/components/PostReader' // 自動既読用

export default async function PostDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const supabase = await createClient()

    // お知らせ取得
    const { data: post } = await supabase
        .from('posts')
        .select('*, teams(name)')
        .eq('id', id)
        .single()

    if (!post) notFound()

    // 日付フォーマット
    const dateStr = new Date(post.created_at).toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })

    return (
        <main className="min-h-screen bg-surface pb-20">
            {/* 自動既読トリガー (画面には表示されません) */}
            <PostReader postId={post.id} />

            <header className="sticky top-0 z-10 bg-surface/95 px-4 py-4 backdrop-blur border-b border-outline/10">
                <div className="mx-auto flex max-w-lg items-center gap-4">
                    <Link href="/" className="rounded-full p-2 hover:bg-surface-variant">
                        <ArrowLeft className="h-6 w-6 text-surface-on" />
                    </Link>
                    <span className="text-sm font-bold text-surface-on/60">{post.teams.name}</span>
                </div>
            </header>

            <div className="mx-auto max-w-lg p-4 space-y-4">
                <div>
                    <h1 className="text-2xl font-bold text-surface-on leading-tight">{post.title}</h1>
                    <div className="mt-2 flex items-center gap-2 text-xs text-surface-on/60">
                        <Clock className="h-3 w-3" />
                        {dateStr}
                    </div>
                </div>

                <hr className="border-outline/10" />

                <div className="whitespace-pre-wrap text-base leading-relaxed text-surface-on/90">
                    {post.content}
                </div>
            </div>
        </main>
    )
}