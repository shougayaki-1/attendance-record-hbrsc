import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// 画像リサイズ用ヘルパー
export function getResizedImageUrl(url: string | null | undefined, width: number = 100, quality: number = 80): string {
  if (!url) return "";
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;

  // Supabase StorageのURLかどうかを判定
  // publicバケットのURL形式: .../storage/v1/object/public/...
  if (url.includes("/storage/v1/object/public/")) {
    // 変換用エンドポイント: .../storage/v1/render/image/public/...
    // ※ プロジェクト設定でImage Transformationが有効になっている必要があります
    const baseUrl = url.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/");
    const separator = baseUrl.includes("?") ? "&" : "?";

    // ★修正: heightパラメータにもwidthと同じ値を指定し、正方形にクロップされるようにする
    return `${baseUrl}${separator}width=${width}&height=${width}&quality=${quality}&resize=cover`;
  }

  return url;
}