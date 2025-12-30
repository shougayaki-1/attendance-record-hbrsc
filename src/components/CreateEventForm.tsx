// src/components/CreateEventForm.tsx

'use client'

import { createEvent } from '@/app/actions'
import { useState } from 'react'
import { Save } from 'lucide-react'

// 型定義
type Template = {
    id: string
    name: string
    default_title?: string | null
    default_start_time?: string | null
    default_end_time?: string | null
    default_location_id?: string | null
    default_description?: string | null
    day_offset?: number // 追加: 基準日からのズレ
    default_target_grades?: number[] // 追加: 対象学年
}

type Snippet = {
    id: string
    title: string
    content: string
}

type Props = {
    managedTeams: { teamId: string; teamName: string }[]
    defaultTeamId: string
    locations: { id: string; name: string }[] | null
    templates: Template[]
    snippets: Snippet[]
}

export default function CreateEventForm({ managedTeams, defaultTeamId, locations, templates, snippets }: Props) {
    const [message, setMessage] = useState('')
    const [isError, setIsError] = useState(false)
    const [loading, setLoading] = useState(false)

    // フォームの状態管理
    // 基準日（Base Date）: これを元にテンプレートの日付ズレを計算します
    const [baseDate, setBaseDate] = useState('')

    const [title, setTitle] = useState('')
    const [startTime, setStartTime] = useState('') // 時間だけ管理 (HH:mm)
    const [endTime, setEndTime] = useState('')     // 時間だけ管理 (HH:mm)

    // 計算された実際の日付
    const [startDate, setStartDate] = useState('')
    const [endDate, setEndDate] = useState('')

    const [locationId, setLocationId] = useState('')
    const [description, setDescription] = useState('')
    const [targetGrades, setTargetGrades] = useState<string>('') // "1,2,3" のような文字列で管理

    // 基準日が変更されたら、開始日・終了日も一旦それに合わせる
    const handleBaseDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value
        setBaseDate(val)
        // 時間が入力されていれば、日付と結合してセット
        if (startTime) setStartDate(val)
        if (endTime) setEndDate(val)
    }

    // テンプレート選択時の処理
    const handleTemplateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const templateId = e.target.value
        const tmpl = templates.find(t => t.id === templateId)
        if (!tmpl) return

        // タイトル・場所・説明
        if (tmpl.default_title) setTitle(tmpl.default_title)
        if (tmpl.default_location_id) setLocationId(tmpl.default_location_id)
        if (tmpl.default_description) setDescription(tmpl.default_description)
        if (tmpl.default_target_grades) setTargetGrades(tmpl.default_target_grades.join(','))

        // 時間のセット
        if (tmpl.default_start_time) setStartTime(tmpl.default_start_time)
        if (tmpl.default_end_time) setEndTime(tmpl.default_end_time)

        // 日付計算ロジック
        // 基準日(baseDate)が入力されていれば、そこから offset 分ずらす
        if (baseDate) {
            const target = new Date(baseDate)
            const offset = tmpl.day_offset || 0
            target.setDate(target.getDate() + offset)

            // YYYY-MM-DD
            const y = target.getFullYear()
            const m = String(target.getMonth() + 1).padStart(2, '0')
            const d = String(target.getDate()).padStart(2, '0')
            const dateStr = `${y}-${m}-${d}`

            setStartDate(dateStr)
            setEndDate(dateStr) // 通常、終了日も同日
        }
    }

    const insertSnippet = (content: string) => {
        setDescription(prev => prev ? `${prev}\n\n${content}` : content)
    }

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setLoading(true)
        setMessage('')
        setIsError(false)

        const formData = new FormData(e.currentTarget)

        // 日付と時間を結合して送信用の文字列を作る
        // input type="hidden" で送る手もあるが、formDataにappendする方が確実
        formData.set('startAt', `${startDate}T${startTime}`)
        formData.set('endAt', `${endDate}T${endTime}`)

        // 対象学年を配列文字列として処理（actions側で解析が必要だが、今回は簡易的に送る）
        // ※本来は actions.ts で `formData.get('targetGrades')` をパースしてDBに入れる処理が必要
        // 今回はDBへの保存ロジックが actions.ts 側で省略されているため、補足が必要になります。
        // ★重要: actions.ts の createEvent に target_grades の保存処理を追加してください。

        const result = await createEvent(formData)

        if (result.error) {
            setMessage(result.error)
            setIsError(true)
        } else {
            setMessage(result.message!)
            // 連続作成しやすいように、基準日以外をリセット
            setTitle('')
            setDescription('')
            // setBaseDate('') // あえて残す（次の日の分を作りやすくするため）
        }
        setLoading(false)
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">

            {/* チーム選択 */}
            <div>
                <label className="block text-sm font-medium text-surface-on/80 mb-1">作成するチーム</label>
                <select
                    name="teamId"
                    className="w-full rounded-md border border-outline bg-surface p-3 text-surface-on"
                    defaultValue={defaultTeamId}
                >
                    {managedTeams.map(t => (
                        <option key={t.teamId} value={t.teamId}>{t.teamName}</option>
                    ))}
                </select>
            </div>

            {/* 基準日入力エリア（ここが重要） */}
            <div className="rounded-xl bg-primary/5 p-4 border border-primary/10">
                <label className="block text-sm font-bold text-primary mb-1">基準日（今週の土曜など）</label>
                <input
                    type="date"
                    required
                    value={baseDate}
                    onChange={handleBaseDateChange}
                    className="w-full rounded-md border border-outline bg-white p-3 font-bold"
                />
                <p className="mt-1 text-xs text-surface-on/60">
                    ※テンプレートを選ぶと、この日を基準に自動計算されます
                </p>
            </div>

            {/* テンプレート選択 */}
            {templates && templates.length > 0 && (
                <div className="rounded-lg bg-surface-variant/30 p-4 border border-outline/10">
                    <label className="block text-sm font-bold text-surface-on mb-2">テンプレートを選択</label>
                    <select
                        onChange={handleTemplateChange}
                        className="w-full rounded-md border-0 bg-white p-2 text-sm text-surface-on shadow-sm ring-1 ring-inset ring-gray-300"
                    >
                        <option value="">-- 選択してください --</option>
                        {templates.map(t => (
                            <option key={t.id} value={t.id}>
                                {t.name} {t.day_offset ? `(+${t.day_offset}日)` : ''}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* 詳細編集エリア */}
            <div className="space-y-4 rounded-xl border border-outline/20 bg-surface p-4">
                <div>
                    <label className="block text-sm font-medium text-surface-on/80 mb-1">イベント名</label>
                    <input
                        name="title"
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full rounded-md border border-outline bg-surface p-3"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-surface-on/80 mb-1">開始日</label>
                        <input
                            type="date"
                            required
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full rounded-md border border-outline bg-surface p-2 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-surface-on/80 mb-1">開始時間</label>
                        <input
                            type="time"
                            required
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="w-full rounded-md border border-outline bg-surface p-2 text-sm"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-surface-on/80 mb-1">終了日</label>
                        <input
                            type="date"
                            required
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full rounded-md border border-outline bg-surface p-2 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-surface-on/80 mb-1">終了時間</label>
                        <input
                            type="time"
                            required
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="w-full rounded-md border border-outline bg-surface p-2 text-sm"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-surface-on/80 mb-1">場所</label>
                    <select
                        name="locationId"
                        value={locationId}
                        onChange={(e) => setLocationId(e.target.value)}
                        className="w-full rounded-md border border-outline bg-surface p-3"
                    >
                        <option value="">-- 未定・手入力 --</option>
                        {locations?.map(loc => (
                            <option key={loc.id} value={loc.id}>{loc.name}</option>
                        ))}
                    </select>
                </div>

                {/* 対象学年入力 */}
                <div>
                    <label className="block text-sm font-medium text-surface-on/80 mb-1">
                        対象学年Lv (カンマ区切り: 1,2,3...) <span className="text-xs text-outline">空欄で全員</span>
                    </label>
                    <input
                        name="targetGrades"
                        type="text"
                        placeholder="例: 1,2,3"
                        value={targetGrades}
                        onChange={(e) => setTargetGrades(e.target.value)}
                        className="w-full rounded-md border border-outline bg-surface p-3"
                    />
                </div>
            </div>

            {/* 詳細・連絡事項 */}
            <div>
                <label className="block text-sm font-medium text-surface-on/80 mb-1">詳細・連絡事項</label>
                <textarea
                    name="description"
                    rows={6}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-md border border-outline bg-surface p-3"
                ></textarea>

                {snippets && snippets.length > 0 && (
                    <div className="mt-2 flex gap-2 overflow-x-auto pb-2">
                        {snippets.map(snippet => (
                            <button
                                key={snippet.id}
                                type="button"
                                onClick={() => insertSnippet(snippet.content)}
                                className="shrink-0 rounded-full border border-primary/30 bg-primary-container px-3 py-1 text-xs text-primary"
                            >
                                ＋{snippet.title}
                            </button>
                        ))}
                    </div>
                )}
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
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 font-bold text-white shadow-lg transition-transform active:scale-95 disabled:opacity-70"
                    >
                        <Save className="h-5 w-5" />
                        {loading ? '保存中...' : 'イベントを作成'}
                    </button>
                </div>
            </div>

        </form>
    )
}