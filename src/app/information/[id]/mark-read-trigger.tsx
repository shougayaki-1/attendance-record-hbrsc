"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markAsRead } from "@/actions/announcement-actions";

export function MarkReadTrigger({ id }: { id: string }) {
  const router = useRouter();

  useEffect(() => {
    // ページが開かれたら即座に実行
    const doMark = async () => {
      await markAsRead(id);
      router.refresh(); // 画面を更新してNEWを消す
    };

    doMark();
  }, [id, router]);

  return null; // 画面には何も表示しない
}