"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import Image from "next/image";
import { cn, getResizedImageUrl } from "@/lib/utils";

type Props = {
    src: string | null | undefined;
    fallback: string;
    className?: string;
    alt?: string;
    size?: number; // 画質調整用のサイズ指定 (px)
};

export function OptimizedAvatar({ src, fallback, className, alt = "Avatar", size = 100 }: Props) {
    // リサイズURLを生成
    const optimizedSrc = getResizedImageUrl(src, size);

    return (
        <Avatar className={cn("relative overflow-hidden", className)}>
            {src ? (
                <Image
                    src={optimizedSrc}
                    alt={alt}
                    fill
                    sizes="(max-width: 768px) 33vw, 100px" // 適切なsizesを指定
                    className="object-cover"
                    priority={false} // 遅延読み込み
                />
            ) : null}
            <AvatarFallback className="bg-slate-100 text-slate-500 font-bold">
                {fallback}
            </AvatarFallback>
        </Avatar>
    );
}