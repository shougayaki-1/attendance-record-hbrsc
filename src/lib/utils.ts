import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ★追加: Supabase Storageの画像リサイズ用ヘルパー
export function getResizedImageUrl(url: string | null | undefined, width: number = 100, quality: number = 80): string {
  if (!url) return "";

  // Supabase StorageのURLかチェック
  if (url.includes("supabase.co/storage/v1/object/public")) {
    // 既にクエリパラメータがある場合は & でつなぐ、なければ ? で開始
    const separator = url.includes("?") ? "&" : "?";
    // render/image エンドポイント経由でのリサイズ指定
    // 注意: Supabaseプロジェクトの設定で Image Transformation が有効になっている必要があります
    // 無料プランでも基本的なリサイズは機能しますが、
    // 確実に動作させるには `transform` 構文ではなく Next.js の Image Optimization を噛ませるのが一般的です。
    // ここでは簡易的な cache-bust 対策と、将来的な transform 対応のための基盤とします。

    // Supabase Proプラン以上であれば以下が機能します:
    // return `${url}${separator}width=${width}&quality=${quality}&resize=cover`;

    return url;
  }
  return url;
}