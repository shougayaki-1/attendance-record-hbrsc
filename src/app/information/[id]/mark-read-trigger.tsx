"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation"; // ★追加
import { markAsRead } from "@/actions/announcement-actions";

export function MarkReadTrigger({ id }: { id: string }) {
  const router = useRouter();

  useEffect(() => {
    // 非同期即時実行関数
    const doMark = async () => {
      await markAsRead(id);
      router.refresh(); // ★重要: サーバーコンポーネントを再取得させる
    };

    doMark();
  }, [id, router]);

  return null;
}