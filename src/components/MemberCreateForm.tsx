// src/components/MemberCreateForm.tsx

'use client'

import { createMember } from '@/app/actions'
import { useState } from 'react'
import { UserPlus } from 'lucide-react'

export default function MemberCreateForm({ teamId }: { teamId: string }) {
  const [loading, setLoading] = useState(false)
  
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    
    const formData = new FormData(e.currentTarget)
    // チームIDを埋め込む
    formData.set('teamId', teamId)
    
    await createMember(formData)
    
    e.currentTarget.reset()
    setLoading(false)
  }

  return (
    <div className="rounded-xl border border-outline/20 bg-surface p-4 shadow-sm">
      <h3 className="mb-4 font-bold text-surface-on flex items-center gap-2">
        <UserPlus className="h-5 w-5 text-primary" />
        メンバー追加
      </h3>
      
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <input 
            name="name" 
            type="text" 
            required 
            placeholder="名前 (例: 佐藤 太郎)" 
            className="w-full rounded-md border border-outline bg-surface-variant/30 p-2 text-sm"
          />
        </div>
        <div className="w-full sm:w-24">
          <input 
            name="gradeLevel" 
            type="number" 
            required 
            placeholder="学年Lv" 
            className="w-full rounded-md border border-outline bg-surface-variant/30 p-2 text-sm"
          />
        </div>
        <button 
          type="submit" 
          disabled={loading}
          className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90 disabled:opacity-70"
        >
          {loading ? '追加...' : '追加'}
        </button>
      </form>
    </div>
  )
}