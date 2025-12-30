// src/components/PostReader.tsx

'use client'

import { markPostAsRead } from '@/app/actions'
import { useEffect } from 'react'

export default function PostReader({ postId }: { postId: string }) {
    useEffect(() => {
        // コンポーネントがマウントされたら（ページが開かれたら）実行
        markPostAsRead(postId)
    }, [postId])

    return null // 何も描画しない
}