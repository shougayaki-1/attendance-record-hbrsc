// src/components/CreatePostForm.tsx

'use client'

import { createPost } from '@/app/actions'
import { useState } from 'react'
import { Send } from 'lucide-react'

type Props = {
    managedTeams: { teamId: string; teamName: string }[]
}

export default function CreatePostForm({ managedTeams }: Props) {
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')
    const [isError, setIsError] = useState(false)

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setLoading(true)
        setMessage('')
        setIsError(false)

        const formData = new FormData(e.currentTarget)
        const result = await createPost(formData)

        if (result.error) {
            setMessage(result.error)
            setIsError(true)
        } else {
            setMessage(result.message!)
            // フォームをリセット
            e.currentTarget.reset()
        }
        setLoading(false)
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">

            <div>
                <label className="block text-sm font-medium text-surface-on/80 mb-1">配信するチーム</label>
                <select name="teamId" className="w-full rounded-md border border-outline bg-surface p-3 text-surface-on">
                    {managedTeams.map(t => (
                        <option key={t.teamId} value={t.teamId}>{t.teamName}</option>
                    ))}
                </select>
            </div>

            <div className="space-y-4 rounded-xl border border-outline/20 bg-surface p-4">
                <div>
                    <label className="block text-sm font-medium text-surface-on/80 mb-1">タイトル</label>
                    <input name="title" type="text" required placeholder="例: 夏合宿のお知らせ"
                        className="w-full rounded-md border border-outline bg-surface p-3 font-bold" />
                </div>

                <div>
                    <label className="block text-sm font-medium text-surface-on/80 mb-1">本文</label>
                    <textarea name="content" rows={12} required placeholder="内容を入力してください"
                        className="w-full rounded-md border border-outline bg-surface p-3" />
                </div>
            </div>

            {message && (
                <div className={`rounded-md p-4 text-sm font-bold ${isError ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'}`}>
                    {message}
                </div>
            )}

            <div className="fixed bottom-6 left-0 right-0 px-4 pointer-events-none">
                <div className="mx-auto max-w-lg pointer-events-auto">
                    <button
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 font-bold text-white shadow-lg active:scale-95 disabled:opacity-70"
                    >
                        <Send className="h-5 w-5" />
                        {loading ? '送信中...' : '配信する'}
                    </button>
                </div>
            </div>

        </form>
    )
}