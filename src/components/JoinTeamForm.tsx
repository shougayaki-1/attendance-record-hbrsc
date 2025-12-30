'use client'

import { joinMember } from '@/app/actions'
import { useState } from 'react'

export default function JoinTeamForm() {
  const [message, setMessage] = useState('')

  const handleSubmit = async (formData: FormData) => {
    const result = await joinMember(formData)
    if (result?.error) {
      setMessage(result.error)
    } else if (result?.success) {
      setMessage(result.message!)
      const form = document.getElementById('join-form') as HTMLFormElement
      form.reset()
    }
  }

  return (
    <div className="rounded-xl border border-outline/20 bg-white p-6 shadow-sm">
      <h3 className="text-lg font-bold text-surface-on">メンバー連携</h3>
      <p className="mb-6 text-sm text-surface-on/70">
        管理者から受け取った招待コードを入力してください。
      </p>

      <form id="join-form" action={handleSubmit} className="flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <input
            name="code"
            type="text"
            placeholder="招待コード (例: 1111)"
            required
            className="w-full rounded-md border border-outline bg-surface px-4 py-3 text-base text-surface-on placeholder:text-surface-on/40 focus:border-2 focus:border-primary focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="flex items-center justify-center rounded-full bg-primary px-8 py-3 font-medium text-white shadow-md transition-colors hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
        >
          連携
        </button>
      </form>
      {message && (
        <p className={`mt-4 text-sm font-medium ${message.includes('失敗') ? 'text-error' : 'text-primary'}`}>
          {message}
        </p>
      )}
    </div>
  )
}